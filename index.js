/*
 * sticky-notes - Sticky Notes & Project Tasks for DeepSeek Harness
 * Copyright (C) 2026 Saiful Pantho
 * SPDX-License-Identifier: GPL-2.0-only
 *
 * This program is free software; you can redistribute it and/or modify it under the
 * terms of the GNU General Public License, version 2. See the LICENSE file.
 */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

export const name = 'sticky-notes';

const DEFAULT_MAX_NOTES = 200;
const DEFAULT_WALL_WIDTH_PX = 360;
const DEFAULT_SECONDARY_SHORTCUT = 'Alt+Shift+N';
const DEFAULT_BASE_DIR = path.join(os.homedir(), '.dsh', 'sticky-notes');
const DEFAULT_CSV_PATH = path.join(DEFAULT_BASE_DIR, 'sticky-notes.csv');
const STATE_DIR_NAME = '.state';
const BACKUPS_DIR_NAME = '.backups';
const MAX_BACKUPS = 15;
const MAX_EMPTY_CSV_RETRIES = 5;
const ROUTE_PREFIX = '/api/sticky-notes';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const VALID_KINDS = new Set(['note', 'task']);
const VALID_IMPORTANCE = new Set(['critical', 'high', 'normal', 'low', 'subtle']);
const VALID_COLORS = new Set(['auto', 'pink', 'amber', 'yellow', 'blue', 'lavender']);
const VALID_SORTS = new Set(['importance', 'newest', 'updated', 'date-asc', 'date-desc']);
const VALID_CRIT_VIS = new Set(['always', 'when-present']);
const VALID_DENSITY = new Set(['comfortable', 'compact']);
const IMPORTANCE_RANK = { critical: 0, high: 1, normal: 2, low: 3, subtle: 4 };

const CSV_COLUMNS = [
  'id',
  'kind',
  'project',
  'importance',
  'starred',
  'color',
  'text',
  'due_date',
  'completed',
  'completed_at',
  'created_at',
  'updated_at',
  'revision',
  'deleted',
  'workspace',
  'source_session_id',
];

/* ------------------------------------------------------------------ *
 * Synchronous Schemastery Config (safe under ESM and jiti)
 * ------------------------------------------------------------------ */

let Schema = null;
try {
  const req = createRequire(import.meta.url);
  const mod = req('@deepseek-ai/schemastery');
  Schema = mod?.default ?? mod?.Schema ?? null;
} catch {
  Schema = null;
}

function withDesc(schema, text) {
  let next = schema;
  if (typeof next.description === 'function') next = next.description(text);
  if (typeof next.volatile === 'function') next = next.volatile();
  return next;
}

function buildConfigSchema() {
  if (!Schema || typeof Schema.object !== 'function') return undefined;

  let maxSchema = Schema.number().min(10).max(5000);
  if (typeof maxSchema.step === 'function') maxSchema = maxSchema.step(1);
  maxSchema = maxSchema.default(DEFAULT_MAX_NOTES);

  let widthSchema = Schema.number().min(260).max(640);
  if (typeof widthSchema.step === 'function') widthSchema = widthSchema.step(10);
  widthSchema = widthSchema.default(DEFAULT_WALL_WIDTH_PX);

  return Schema.object({
    csvFilePath: withDesc(
      Schema.string().default(''),
      'Path to the unified Master CSV file (leave empty for ~/.dsh/sticky-notes/sticky-notes.csv). Point to a Google Drive, OneDrive, or Dropbox folder for cloud sync.',
    ),
    maxNotes: withDesc(
      maxSchema,
      'Maximum number of active notes/tasks before oldest non-critical, non-starred items are trimmed.',
    ),
    secondaryShortcut: withDesc(
      Schema.string().default(DEFAULT_SECONDARY_SHORTCUT),
      'Secondary global shortcut to open and focus Sticky Notes (useful in browsers that reserve Ctrl+Shift+N for Incognito). Example: Alt+Shift+N or Ctrl+Alt+N. Must contain at least one modifier. A value saved from the panel Settings view takes precedence over this field.',
    ),
    wallWidthPx: withDesc(
      widthSchema,
      'Width (px) for the fallback overlay drawer when no session right dock is active.',
    ),
    requireDraftApproval: withDesc(
      Schema.boolean().default(true),
      'Stage AI note/task mutations as Pending AI Drafts in the panel (no chat pop-up) before writing to sticky-notes.csv. A value saved from the panel Settings view takes precedence over this field.',
    ),
    blockBackgroundAiWrites: withDesc(
      Schema.boolean().default(true),
      'Block background/subagent AI runs from proposing or modifying sticky notes and tasks. A value saved from the panel Settings view takes precedence over this field.',
    ),
  });
}

export const Config = buildConfigSchema();

function readVal(value, fallback) {
  if (value && typeof value === 'object' && typeof value.get === 'function') {
    const v = value.get();
    return v === undefined ? fallback : v;
  }
  return value === undefined ? fallback : value;
}

function expandHomePath(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s) return DEFAULT_CSV_PATH;
  let resolved;
  if (s === '~') resolved = os.homedir();
  else if (s.startsWith('~/') || s.startsWith('~\\')) resolved = path.join(os.homedir(), s.slice(2));
  else resolved = path.resolve(s);
  if (!resolved.toLowerCase().endsWith('.csv')) {
    return path.join(resolved, 'sticky-notes.csv');
  }
  return resolved;
}

function resolveRuntimeConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {};
  const rawCsv = String(readVal(cfg.csvFilePath, '') || '').trim();
  const maxNotesRaw = Number(readVal(cfg.maxNotes, DEFAULT_MAX_NOTES));
  const widthRaw = Number(readVal(cfg.wallWidthPx, DEFAULT_WALL_WIDTH_PX));
  const shortcutRaw = String(readVal(cfg.secondaryShortcut, DEFAULT_SECONDARY_SHORTCUT) || '').trim();

  return {
    csvFilePath: expandHomePath(rawCsv),
    maxNotes: Number.isFinite(maxNotesRaw) && maxNotesRaw >= 10 ? Math.floor(maxNotesRaw) : DEFAULT_MAX_NOTES,
    secondaryShortcut: shortcutRaw || DEFAULT_SECONDARY_SHORTCUT,
    wallWidthPx: Number.isFinite(widthRaw) && widthRaw >= 260 ? Math.floor(widthRaw) : DEFAULT_WALL_WIDTH_PX,
    requireDraftApproval: Boolean(readVal(cfg.requireDraftApproval, true)),
    blockBackgroundAiWrites: Boolean(readVal(cfg.blockBackgroundAiWrites, true)),
  };
}

/* ------------------------------------------------------------------ *
 * Normalization & Helpers
 * ------------------------------------------------------------------ */

function makeId(prefix = 'n') {
  return prefix + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
}

function normalizeKind(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return VALID_KINDS.has(v) ? v : 'note';
}

function normalizeImportance(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return VALID_IMPORTANCE.has(v) ? v : 'normal';
}

function normalizeColor(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return VALID_COLORS.has(v) && v !== 'auto' ? v : '';
}

function normalizeProject(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 120);
}

function normalizeDueDate(value) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s) return '';
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!m) return '';
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return '';
  }
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function normalizeMonthFilter(value) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s) return '';
  if (s.toLowerCase() === '__none__') return '__none__';
  const m = s.match(/^(\d{4})-(\d{2})$/);
  if (!m) return '';
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return '';
  return `${m[1]}-${m[2]}`;
}

function readDueDateInput(obj) {
  if (!obj || typeof obj !== 'object') return undefined;
  if (obj.dueDate !== undefined) return obj.dueDate;
  if (obj.due_date !== undefined) return obj.due_date;
  if (obj.date !== undefined) return obj.date;
  return undefined;
}

function normalizeTimestamp(value, fallback = Date.now()) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value);
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) return Math.floor(parsed);
  }
  return fallback;
}

function parseBool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === '1' || v === 'yes') return true;
    if (v === 'false' || v === '0' || v === 'no' || v === '') return false;
  }
  return fallback;
}

function sanitizeExportSlug(project) {
  const clean = normalizeProject(project);
  if (!clean) return 'ungrouped';
  return (
    clean
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/\.{2,}/g, '.')
      .replace(/^[.\-]+|[.\-]+$/g, '')
      .slice(0, 64) || 'project'
  );
}

function sha256(text) {
  return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex');
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function openPathOnHostOs(targetPath) {
  return new Promise((resolve, reject) => {
    const platform = process.platform;
    let cmd;
    let args;
    let spawnOpts = {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    };
    if (platform === 'win32') {
      /*
       * cmd.exe re-parses its own command line, so shell metacharacters or unquoted
       * delimiters can break out of `start`. Reject metacharacters/leading flags and
       * wrap the path in verbatim quotes so spaces and parentheses remain literal.
       */
      if (
        typeof targetPath !== 'string' ||
        !targetPath.trim() ||
        /^[-/]/.test(targetPath.trim()) ||
        /[&|^<>"%\r\n!\0`]/.test(targetPath)
      ) {
        reject(
          new Error(
            `Refusing to open an unsafe path: ${targetPath}`,
          ),
        );
        return;
      }
      cmd = 'cmd.exe';
      args = ['/c', 'start', '""', `"${targetPath}"`];
      spawnOpts = { ...spawnOpts, windowsVerbatimArguments: true };
    } else if (platform === 'darwin') {
      cmd = 'open';
      args = [targetPath];
    } else {
      cmd = 'xdg-open';
      args = [targetPath];
    }

    const child = spawn(cmd, args, spawnOpts);

    let settled = false;
    child.once('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    child.once('spawn', () => {
      if (!settled) {
        settled = true;
        child.unref();
        resolve();
      }
    });
  });
}

/* ------------------------------------------------------------------ *
 * Strict RFC-4180 CSV Serializer & Parser (UTF-8 BOM)
 * ------------------------------------------------------------------ */

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/*
 * Spreadsheet formula neutralisation (CSV injection / DDE defence).
 *
 * Applied ONLY to one-way exports (`/export.csv`). It is deliberately NOT applied to
 * the Master CSV, because that file is parsed back by this plugin and must stay
 * byte-faithful: prefixing an apostrophe to a stored value would corrupt it on the
 * next read. A leading "-" is only neutralised when it looks formula-shaped (no space
 * follows), so ordinary Markdown bullet notes such as "- buy milk" are left untouched.
 */
function csvSanitizeCell(value) {
  const str = String(value ?? '');
  if (!str) return str;
  const first = str[0];
  if (first === '=' || first === '+' || first === '@' || first === '\t' || first === '\r') {
    return `'${str}`;
  }
  if (first === '-' && str.length > 1 && !/\s/.test(str[1])) {
    return `'${str}`;
  }
  return str;
}

function serializeCsvRows(items, columns = CSV_COLUMNS, options = {}) {
  const sanitize = options?.sanitize === true;
  const esc = (value) => csvEscape(sanitize ? csvSanitizeCell(value) : value);
  const lines = [columns.join(',')];
  for (const item of items) {
    const row = columns.map((col) => {
      switch (col) {
        case 'id':
          return esc(item.id);
        case 'kind':
          return esc(item.kind || 'note');
        case 'project':
          return esc(item.project || '');
        case 'importance':
          return esc(item.importance || 'normal');
        case 'starred':
          return esc(item.starred ? 'true' : 'false');
        case 'color':
          return esc(item.color || '');
        case 'text':
          return esc(item.text || '');
        case 'due_date':
          return esc(item.dueDate || '');
        case 'completed':
          return esc(item.completed ? 'true' : 'false');
        case 'completed_at':
          return esc(item.completedAt ? toIsoOrEmpty(item.completedAt) : '');
        case 'created_at':
          return esc(toIsoOrEmpty(item.createdAt) || toIsoOrEmpty(Date.now()));
        case 'updated_at':
          return esc(
            toIsoOrEmpty(item.updatedAt) ||
              toIsoOrEmpty(item.createdAt) ||
              toIsoOrEmpty(Date.now()),
          );
        case 'revision':
          return esc(Math.max(1, Math.floor(item.revision || 1)));
        case 'deleted':
          return esc(item.deleted ? 'true' : 'false');
        case 'workspace':
          return esc(item.workspace || '');
        case 'source_session_id':
          return esc(item.sourceSessionId || '');
        default:
          return '';
      }
    });
    lines.push(row.join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function parseRfc4180Csv(rawText) {
  let src = String(rawText || '');
  if (src.charCodeAt(0) === 0xfeff) {
    src = src.slice(1);
  }
  if (!src.trim()) return { headers: [], records: [], warnings: [] };

  const rows = [];
  const warnings = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let fieldStart = true;

  const endField = () => {
    row.push(field);
    field = '';
    fieldStart = true;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];

    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      /*
       * RFC 4180: a double quote opens a quoted field only at the very start of that
       * field. Anywhere else it is literal data. Treating a mid-field quote as an
       * opening quote used to swallow every following row into one field, so a single
       * stray inch-mark (hand edit, torn cloud write) destroyed the rest of the file.
       */
      if (fieldStart) {
        inQuotes = true;
      } else {
        field += ch;
      }
      fieldStart = false;
      continue;
    }

    if (ch === ',') {
      endField();
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      endRow();
      continue;
    }

    field += ch;
    fieldStart = false;
  }

  if (inQuotes) {
    warnings.push(
      'Unterminated quoted field at end of file: the final field was recovered as-is.',
    );
  }
  if (field.length > 0 || row.length > 0) {
    endRow();
  }

  if (rows.length === 0) return { headers: [], records: [], warnings };
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const records = [];

  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r];
    if (cells.length === 1 && cells[0].trim() === '') continue;
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      if (headers[c]) obj[headers[c]] = cells[c] !== undefined ? cells[c] : '';
    }
    if (cells.length > headers.length) {
      /* Data-preserving: fold surplus cells into the final column instead of dropping them. */
      const lastHeader = headers[headers.length - 1];
      if (lastHeader) {
        const surplus = cells.slice(headers.length).join(',');
        obj[lastHeader] = obj[lastHeader] ? `${obj[lastHeader]},${surplus}` : surplus;
      }
      warnings.push(
        `Row ${r + 1} has ${cells.length} cells but the header has ${headers.length} columns; surplus kept in the last column.`,
      );
    }
    records.push(obj);
  }
  return { headers, records, warnings };
}

function recordToItem(rec) {
  const text = typeof rec.text === 'string' ? rec.text.replace(/\r\n/g, '\n') : '';
  if (!text.trim()) return null;
  const now = Date.now();
  const createdAt = normalizeTimestamp(rec.created_at ?? rec.createdat, now);
  const updatedAt = normalizeTimestamp(rec.updated_at ?? rec.updatedat, createdAt);
  const completed = parseBool(rec.completed, false);
  const completedAtRaw = rec.completed_at ?? rec.completedat;
  const completedAt = completed ? normalizeTimestamp(completedAtRaw, updatedAt) : 0;
  const revNum = Number(rec.revision);
  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : makeId('n'),
    kind: normalizeKind(rec.kind),
    text: text.trim(),
    dueDate: normalizeDueDate(rec.due_date ?? rec.duedate ?? rec.date),
    project: normalizeProject(rec.project),
    importance: normalizeImportance(rec.importance),
    starred: parseBool(rec.starred, false),
    color: normalizeColor(rec.color),
    completed,
    completedAt,
    createdAt,
    updatedAt,
    revision: Number.isFinite(revNum) && revNum >= 1 ? Math.floor(revNum) : 1,
    deleted: parseBool(rec.deleted, false),
    workspace: typeof rec.workspace === 'string' ? rec.workspace.trim() : '',
    sourceSessionId: typeof rec.source_session_id === 'string' ? rec.source_session_id.trim() : '',
  };
}

/*
 * Serialization must never throw on a hand-edited file: `new Date('nonsense').toISOString()`
 * raises RangeError and previously wedged every later save. Returns '' for unusable input.
 */
function toIsoOrEmpty(value) {
  let t = NaN;
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    t = value;
  } else if (typeof value === 'string' && value.trim()) {
    t = Date.parse(value);
  }
  if (!Number.isFinite(t) || t <= 0) return '';
  return new Date(t).toISOString();
}

/*
 * Conflict resolution between two records that share an id: the higher revision wins,
 * then the newer updatedAt, then the incoming (on-disk) record for a full tie.
 * The previous inline condition let `updatedAt` override a strictly higher revision.
 */
function pickNewerRecord(existing, incoming) {
  const er = Number.isFinite(existing?.revision) ? existing.revision : 1;
  const ir = Number.isFinite(incoming?.revision) ? incoming.revision : 1;
  if (er !== ir) return er > ir ? existing : incoming;
  const eu = Number.isFinite(existing?.updatedAt) ? existing.updatedAt : 0;
  const iu = Number.isFinite(incoming?.updatedAt) ? incoming.updatedAt : 0;
  if (eu !== iu) return eu > iu ? existing : incoming;
  return incoming;
}

/*
 * The journal cache stores camelCase item objects; normalize them through the same
 * validator the CSV path uses so a corrupt cache entry cannot reach serialization.
 */
function normalizeCachedItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return recordToItem({
    id: raw.id,
    kind: raw.kind,
    project: raw.project,
    importance: raw.importance,
    starred: raw.starred,
    color: raw.color,
    text: raw.text,
    due_date: raw.dueDate,
    completed: raw.completed,
    completed_at: raw.completedAt,
    created_at: raw.createdAt,
    updated_at: raw.updatedAt,
    revision: raw.revision,
    deleted: raw.deleted,
    workspace: raw.workspace,
    source_session_id: raw.sourceSessionId,
  });
}

/* ------------------------------------------------------------------ *
 * Legacy .md frontmatter migration (for seamless v0.2 -> v0.3 upgrade)
 * ------------------------------------------------------------------ */

function parseLegacyMdFile(raw, fallbackProject, stats) {
  const normalized = raw.replace(/\r\n/g, '\n');
  const fm = {};
  let body = normalized;
  if (normalized.startsWith('---\n')) {
    const match = /\n---(?:\n|$)/.exec(normalized.slice(4));
    if (match) {
      const endOffset = 4 + match.index;
      const header = normalized.slice(4, endOffset);
      body = normalized.slice(endOffset + match[0].length);
      if (body.startsWith('\n')) body = body.slice(1);
      for (const line of header.split('\n')) {
        const colon = line.indexOf(':');
        if (colon <= 0) continue;
        const k = line.slice(0, colon).trim();
        let v = line.slice(colon + 1).trim();
        if (v.startsWith('"') && v.endsWith('"')) {
          try {
            v = JSON.parse(v);
          } catch {
            v = v.slice(1, -1);
          }
        }
        fm[k] = v;
      }
    }
  }
  const text = body.trim();
  if (!text) return null;
  const fallbackTs = stats?.mtimeMs ? Math.floor(stats.mtimeMs) : Date.now();
  const createdAt = normalizeTimestamp(fm.createdAt, fallbackTs);
  return {
    id: typeof fm.id === 'string' && fm.id.trim() ? fm.id.trim() : makeId('n'),
    kind: 'note',
    text,
    dueDate: normalizeDueDate(fm.dueDate ?? fm.due_date ?? fm.date),
    project: normalizeProject(typeof fm.project === 'string' ? fm.project : fallbackProject || ''),
    importance: normalizeImportance(fm.importance),
    starred: parseBool(fm.starred, false),
    color: normalizeColor(fm.color),
    completed: false,
    completedAt: 0,
    createdAt,
    updatedAt: normalizeTimestamp(fm.updatedAt, createdAt),
    revision: Number(fm.revision) >= 1 ? Math.floor(Number(fm.revision)) : 1,
    deleted: false,
    workspace: typeof fm.workspace === 'string' ? fm.workspace : '',
    sourceSessionId: typeof fm.sourceSessionId === 'string' ? fm.sourceSessionId : '',
  };
}

/* ------------------------------------------------------------------ *
 * MasterCsvNotesAdapter (implements NotesStorageAdapter contract)
 * ------------------------------------------------------------------ */

function sortItemsByMode(list, sortMode = 'importance') {
  return list.slice().sort((a, b) => {
    if (sortMode === 'newest') return b.createdAt - a.createdAt;
    if (sortMode === 'updated') return b.updatedAt - a.updatedAt;
    if (Boolean(a.completed) !== Boolean(b.completed)) return a.completed ? 1 : -1;

    if (sortMode === 'date-asc' || sortMode === 'date-desc') {
      const aHas = Boolean(a.dueDate);
      const bHas = Boolean(b.dueDate);
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (aHas && bHas && a.dueDate !== b.dueDate) {
        return sortMode === 'date-asc'
          ? a.dueDate.localeCompare(b.dueDate)
          : b.dueDate.localeCompare(a.dueDate);
      }
    }

    const aCrit = a.importance === 'critical' ? 0 : 1;
    const bCrit = b.importance === 'critical' ? 0 : 1;
    if (aCrit !== bCrit) return aCrit - bCrit;
    if (a.starred !== b.starred) return a.starred ? -1 : 1;
    const impDiff = (IMPORTANCE_RANK[a.importance] ?? 2) - (IMPORTANCE_RANK[b.importance] ?? 2);
    if (impDiff !== 0) return impDiff;
    return b.updatedAt - a.updatedAt;
  });
}

function sanitizePanelSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  if (typeof src.requireDraftApproval === 'boolean') {
    out.requireDraftApproval = src.requireDraftApproval;
  }
  if (typeof src.blockBackgroundAiWrites === 'boolean') {
    out.blockBackgroundAiWrites = src.blockBackgroundAiWrites;
  }
  if (typeof src.secondaryShortcut === 'string' && src.secondaryShortcut.trim()) {
    out.secondaryShortcut = src.secondaryShortcut.trim().slice(0, 40);
  }
  if (typeof src.defaultKind === 'string' && VALID_KINDS.has(src.defaultKind)) {
    out.defaultKind = src.defaultKind;
  }
  if (typeof src.autoFillWorkspace === 'boolean') {
    out.autoFillWorkspace = src.autoFillWorkspace;
  }
  if (typeof src.defaultSort === 'string' && VALID_SORTS.has(src.defaultSort)) {
    out.defaultSort = src.defaultSort;
  }
  if (typeof src.criticalVisibility === 'string' && VALID_CRIT_VIS.has(src.criticalVisibility)) {
    out.criticalVisibility = src.criticalVisibility;
  }
  if (typeof src.cardDensity === 'string' && VALID_DENSITY.has(src.cardDensity)) {
    out.cardDensity = src.cardDensity;
  }
  return out;
}

class MasterCsvNotesAdapter {
  constructor(getBaseConfig) {
    this.getBaseConfig = getBaseConfig;
    this.allRecords = [];
    this.drafts = [];
    this.panelSettings = {};
    this.undoEntry = null;
    this.legacyImported = false;
    this.backupCount = 0;
    this.lastSyncAt = 0;
    this.version = 1;
    this.listeners = new Set();
    this.writeChain = Promise.resolve();
    this.watcher = null;
    this.watchTimer = null;
    this.watchedPath = '';
    this.lastWrittenHash = '';
    this.lastKnownCsv = '';
    this.internalWriteDepth = 0;
    this.emptyCsvRetries = 0;
    this.emptyCsvWarned = false;
    this.tempSwept = false;
    this.markdownPending = [];
    this.approvalDecisions = new Map();
  }

  getConfig() {
    const base = this.getBaseConfig();
    const s = this.panelSettings || {};
    return {
      csvFilePath: base.csvFilePath,
      maxNotes: base.maxNotes,
      wallWidthPx: base.wallWidthPx,
      secondaryShortcut:
        typeof s.secondaryShortcut === 'string' && s.secondaryShortcut.trim()
          ? s.secondaryShortcut.trim()
          : base.secondaryShortcut,
      requireDraftApproval:
        typeof s.requireDraftApproval === 'boolean'
          ? s.requireDraftApproval
          : base.requireDraftApproval,
      blockBackgroundAiWrites:
        typeof s.blockBackgroundAiWrites === 'boolean'
          ? s.blockBackgroundAiWrites
          : base.blockBackgroundAiWrites,
      defaultKind: s.defaultKind || 'note',
      autoFillWorkspace: Boolean(s.autoFillWorkspace),
      defaultSort: s.defaultSort || 'importance',
      criticalVisibility: s.criticalVisibility || 'always',
      cardDensity: s.cardDensity || 'comfortable',
    };
  }

  enqueue(fn) {
    const next = this.writeChain.then(fn, fn);
    this.writeChain = next.catch(() => {});
    return next;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  bump(reason = 'update') {
    this.version += 1;
    const payload = { version: this.version, reason };
    for (const fn of Array.from(this.listeners)) {
      try {
        fn(payload);
      } catch {
        /* isolate subscriber */
      }
    }
  }

  getPaths() {
    const { csvFilePath } = this.getBaseConfig();
    const baseDir = path.dirname(csvFilePath);
    const stateDir = path.join(baseDir, STATE_DIR_NAME);
    const backupsDir = path.join(baseDir, BACKUPS_DIR_NAME);
    return {
      csvFilePath,
      baseDir,
      stateDir,
      backupsDir,
      cachePath: path.join(stateDir, 'journal.json'),
      draftsPath: path.join(stateDir, 'drafts.json'),
      metaPath: path.join(stateDir, 'meta.json'),
      settingsPath: path.join(stateDir, 'settings.json'),
    };
  }

  async refreshBackupCount(backupsDir) {
    try {
      const entries = await fs.readdir(backupsDir, { withFileTypes: true });
      this.backupCount = entries.filter((e) => e.isFile() && e.name.endsWith('.csv')).length;
    } catch {
      this.backupCount = 0;
    }
  }

  async ensureCsvFileExists() {
    return this.enqueue(async () => {
      const { csvFilePath } = this.getPaths();
      try {
        await fs.access(csvFilePath);
      } catch {
        await this.persistAll();
      }
      return csvFilePath;
    });
  }

  async atomicWriteWithRetry(targetPath, content) {
    const dir = path.dirname(targetPath);
    await fs.mkdir(dir, { recursive: true });
    let lastErr = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const tmpPath = path.join(
        dir,
        `.${path.basename(targetPath)}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`,
      );
      this.internalWriteDepth += 1;
      try {
        await fs.writeFile(tmpPath, content, 'utf8');
        await fs.rename(tmpPath, targetPath);
        return;
      } catch (err) {
        lastErr = err;
        await fs.unlink(tmpPath).catch(() => {});
        const code = err?.code;
        if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') {
          await delay(90 * (attempt + 1));
          continue;
        }
        throw err;
      } finally {
        this.internalWriteDepth = Math.max(0, this.internalWriteDepth - 1);
      }
    }
    throw lastErr || new Error(`Failed writing ${targetPath}`);
  }

  async saveBackupSnapshot(backupsDir, rawCsvContent) {
    if (!rawCsvContent || !rawCsvContent.trim()) return;
    try {
      await fs.mkdir(backupsDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const snapName = `sticky-notes-${stamp}-${crypto.randomBytes(2).toString('hex')}.csv`;
      await this.atomicWriteWithRetry(path.join(backupsDir, snapName), rawCsvContent);

      const entries = await fs.readdir(backupsDir, { withFileTypes: true }).catch(() => []);
      const files = entries
        .filter((e) => e.isFile() && e.name.endsWith('.csv'))
        .map((e) => e.name)
        .sort();
      if (files.length > MAX_BACKUPS) {
        const toDelete = files.slice(0, files.length - MAX_BACKUPS);
        for (const oldFile of toDelete) {
          await fs.unlink(path.join(backupsDir, oldFile)).catch(() => {});
        }
        this.backupCount = MAX_BACKUPS;
      } else {
        this.backupCount = files.length;
      }
    } catch {
      /* backup failure must not break main operation */
    }
  }

  async persistAll() {
    const paths = this.getPaths();
    await fs.mkdir(paths.baseDir, { recursive: true });
    await fs.mkdir(paths.stateDir, { recursive: true });

    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const undoIds = new Set((this.undoEntry?.notes || []).map((n) => n.id));
    this.allRecords = this.allRecords.filter(
      (r) => !r.deleted || undoIds.has(r.id) || r.updatedAt >= cutoff,
    );

    const csvText = serializeCsvRows(this.allRecords);
    const hash = sha256(csvText);

    /*
     * Write first, then record what is on disk. Updating lastWrittenHash before the write
     * meant a failed write still looked "already persisted", so a later external change
     * could be misclassified as our own and skipped.
     */
    await this.atomicWriteWithRetry(paths.csvFilePath, csvText);
    this.lastWrittenHash = hash;
    this.lastKnownCsv = csvText;
    this.lastSyncAt = Date.now();
    await this.atomicWriteWithRetry(
      paths.cachePath,
      JSON.stringify({ version: 2, hash, updatedAt: this.lastSyncAt, records: this.allRecords }, null, 2),
    );
  }

  async saveMeta() {
    const { metaPath } = this.getPaths();
    await this.atomicWriteWithRetry(
      metaPath,
      JSON.stringify(
        {
          version: 2,
          legacyImported: this.legacyImported,
          markdownPending: this.markdownPending || [],
        },
        null,
        2,
      ),
    );
  }

  async saveDrafts() {
    const { draftsPath } = this.getPaths();
    await this.atomicWriteWithRetry(
      draftsPath,
      JSON.stringify({ version: 2, drafts: this.drafts }, null, 2),
    );
  }

  async saveSettings() {
    const { settingsPath } = this.getPaths();
    await this.atomicWriteWithRetry(
      settingsPath,
      JSON.stringify({ version: 1, settings: this.panelSettings }, null, 2),
    );
  }

  updatePanelSettings(patch) {
    return this.enqueue(async () => {
      const clean = sanitizePanelSettings(patch);
      this.panelSettings = { ...this.panelSettings, ...clean };
      await this.saveSettings();
      this.bump('settings-update');
      return this.getConfig();
    });
  }

  async migrateLegacyMarkdownIfPresent(baseDir) {
    const migrated = [];
    const skipped = [];
    const entries = await fs.readdir(baseDir, { withFileTypes: true }).catch(() => []);

    const consider = async (full, fallbackProj) => {
      const rel = path.relative(baseDir, full);
      try {
        const [raw, stats] = await Promise.all([fs.readFile(full, 'utf8'), fs.stat(full)]);
        const parsed = parseLegacyMdFile(raw, fallbackProj, stats);
        if (parsed) {
          migrated.push(parsed);
          return;
        }
        skipped.push({ path: rel, reason: 'no usable text or front matter' });
      } catch (err) {
        skipped.push({ path: rel, reason: err?.message || 'read failed' });
      }
    };

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(baseDir, entry.name);
      if (entry.isDirectory()) {
        const fallbackProj = entry.name === 'ungrouped' ? '' : entry.name;
        const files = await fs.readdir(full, { withFileTypes: true }).catch(() => []);
        for (const f of files) {
          if (!f.isFile() || !f.name.endsWith('.md') || f.name.startsWith('.')) continue;
          await consider(path.join(full, f.name), fallbackProj);
        }
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        await consider(full, '');
      }
    }

    /*
     * Queue what could not be read (locked by a sync client, transient error) instead of
     * losing it silently: once the CSV exists the one-time migration never runs again.
     */
    this.markdownPending = Array.from(
      new Set([...(this.markdownPending || []), ...skipped.map((s) => s.path)]),
    );
    if (skipped.length > 0) {
      console.warn(
        `[sticky-notes] legacy .md migration skipped ${skipped.length} file(s) and queued them for retry: ` +
          skipped.map((s) => `${s.path} (${s.reason})`).join(', '),
      );
    }
    return migrated;
  }

  /*
   * Retry legacy .md files an earlier partial migration could not read. Without this they
   * were lost for good, because the CSV now exists so `migrateLegacyMarkdownIfPresent`
   * never runs again.
   */
  async retryPendingMarkdown(baseDir) {
    const pending = Array.isArray(this.markdownPending) ? this.markdownPending.slice() : [];
    if (pending.length === 0) return [];

    const root = path.resolve(baseDir);
    const recovered = [];
    const stillPending = [];
    for (const rel of pending) {
      const full = path.resolve(root, rel);
      if (full !== root && !full.startsWith(root + path.sep)) {
        stillPending.push(rel);
        continue;
      }
      try {
        const [raw, stats] = await Promise.all([fs.readFile(full, 'utf8'), fs.stat(full)]);
        const dirName = path.basename(path.dirname(full));
        const fallbackProj = path.dirname(full) === root || dirName === 'ungrouped' ? '' : dirName;
        const parsed = parseLegacyMdFile(raw, fallbackProj, stats);
        if (parsed) recovered.push(parsed);
        else stillPending.push(rel);
      } catch {
        stillPending.push(rel);
      }
    }

    this.markdownPending = stillPending;
    return recovered;
  }

  async init() {
    await this.reloadFromDisk({ silent: true, isStartup: true });
    this.ensureWatcher();
  }

  ensureWatcher() {
    const { csvFilePath, baseDir } = this.getPaths();
    if (this.watchedPath === csvFilePath && this.watcher) return;
    this.stopWatcher();
    try {
      fsSync.mkdirSync(baseDir, { recursive: true });
      const targetName = path.basename(csvFilePath);
      this.watcher = fsSync.watch(baseDir, (_eventType, filename) => {
        if (this.internalWriteDepth > 0) return;
        if (filename && filename !== targetName) return;
        if (this.watchTimer) clearTimeout(this.watchTimer);
        this.watchTimer = setTimeout(() => {
          this.reloadFromDisk({ silent: false, isStartup: false }).catch(() => {});
        }, 300);
      });
      this.watcher.on('error', () => {});
      this.watchedPath = csvFilePath;
    } catch {
      /* watcher fallback via SSE/poll */
    }
  }

  stopWatcher() {
    if (this.watchTimer) {
      clearTimeout(this.watchTimer);
      this.watchTimer = null;
    }
    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {
        /* ignore */
      }
      this.watcher = null;
    }
    this.watchedPath = '';
  }

  /*
   * Remove `.<name>.tmp-<pid>-<hex>` leftovers from a write that was killed between
   * writeFile and rename. Previously they accumulated in the data folder forever.
   */
  async sweepStaleTempFiles(dir) {
    if (this.tempSwept) return;
    this.tempSwept = true;
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        if (/^\..+\.tmp-\d+-[0-9a-f]+$/i.test(entry.name)) {
          await fs.unlink(path.join(dir, entry.name)).catch(() => {});
        }
      }
    } catch {
      /* best effort */
    }
  }

  /*
   * Merge the file's records into what we already hold instead of replacing it.
   * A file that has FEWER records than memory is treated as a torn or stale cloud
   * write, so in-memory records it no longer carries are preserved. Real deletions
   * travel as tombstones and keep the row count, so an intentional hand-prune is
   * still honoured when the file has at least as many rows as memory.
   */
  mergeReloadedRecords(fileItems) {
    const current = Array.isArray(this.allRecords) ? this.allRecords : [];
    const incoming = new Map((fileItems || []).map((item) => [item.id, item]));
    const merged = new Map();

    for (const item of current) {
      const replacement = incoming.get(item.id);
      if (!replacement) {
        if (fileItems.length < current.length) merged.set(item.id, item);
        continue;
      }
      merged.set(item.id, pickNewerRecord(item, replacement));
      incoming.delete(item.id);
    }
    for (const [id, item] of incoming) merged.set(id, item);
    return Array.from(merged.values());
  }

  reloadFromDisk({ silent = false, isStartup = false, force = false } = {}) {
    return this.enqueue(async () => {
      const paths = this.getPaths();
      await fs.mkdir(paths.baseDir, { recursive: true });
      await fs.mkdir(paths.stateDir, { recursive: true });
      await this.sweepStaleTempFiles(paths.baseDir);

      let csvRaw = null;
      try {
        csvRaw = await fs.readFile(paths.csvFilePath, 'utf8');
      } catch (err) {
        if (err?.code !== 'ENOENT') throw err;
      }

      let changed = false;
      const csvEmpty = csvRaw !== null && csvRaw.trim().length === 0;

      if (csvEmpty && this.allRecords.length > 0 && !isStartup) {
        /*
         * An externally emptied CSV (or a cloud placeholder) must never be read as
         * "all notes deleted". Retry a bounded number of times to ride out a torn write,
         * then keep the in-memory copy. The previous version re-scheduled itself every
         * 450 ms forever — surviving plugin disposal — and returned early, so the
         * meta/drafts/settings load below never ran on any of those passes.
         */
        this.emptyCsvRetries = (this.emptyCsvRetries || 0) + 1;
        if (this.emptyCsvRetries <= MAX_EMPTY_CSV_RETRIES) {
          if (this.watchTimer) clearTimeout(this.watchTimer);
          this.watchTimer = setTimeout(() => {
            this.watchTimer = null;
            this.reloadFromDisk({ silent: false, isStartup: false }).catch(() => {});
          }, 450 * this.emptyCsvRetries);
        } else if (!this.emptyCsvWarned) {
          this.emptyCsvWarned = true;
          console.warn(
            `[sticky-notes] ${paths.csvFilePath} is empty after ${MAX_EMPTY_CSV_RETRIES} checks; keeping the in-memory copy instead of treating it as a mass delete.`,
          );
        }
      } else if (csvRaw !== null && !csvEmpty) {
        this.emptyCsvRetries = 0;
        this.emptyCsvWarned = false;
        const incomingHash = sha256(csvRaw);
        if (isStartup || force || incomingHash !== this.lastWrittenHash) {
          /* Snapshot what we are about to replace — including at startup, which used to skip this. */
          if (this.lastKnownCsv && incomingHash !== sha256(this.lastKnownCsv)) {
            await this.saveBackupSnapshot(paths.backupsDir, this.lastKnownCsv);
          }

          const { headers, records, warnings } = parseRfc4180Csv(csvRaw);
          for (const warning of warnings) console.warn(`[sticky-notes] ${warning}`);

          const parsed = new Map();
          for (const rec of records) {
            const item = recordToItem(rec);
            if (!item) continue;
            const prev = parsed.get(item.id);
            parsed.set(item.id, prev ? pickNewerRecord(prev, item) : item);
          }

          const corruptNonEmptyCsv =
            !headers.includes('text') || (records.length > 0 && parsed.size === 0);

          if (corruptNonEmptyCsv) {
            console.warn(
              `[sticky-notes] ${paths.csvFilePath} appears corrupted (unusable header or rows); preserving recovery cache.`,
            );
            await this.saveBackupSnapshot(paths.backupsDir, csvRaw);
            if (this.allRecords.length === 0) {
              let recovered = [];
              try {
                const cacheRaw = await fs.readFile(paths.cachePath, 'utf8');
                const parsedCache = JSON.parse(cacheRaw);
                if (Array.isArray(parsedCache?.records)) {
                  recovered = parsedCache.records
                    .map((rec) => normalizeCachedItem(rec))
                    .filter(Boolean);
                }
              } catch {
                recovered = [];
              }
              if (recovered.length > 0) {
                this.allRecords = recovered;
                changed = true;
              }
            }
          } else {
            this.allRecords = this.mergeReloadedRecords(Array.from(parsed.values()));
            this.lastKnownCsv = csvRaw;
            this.lastWrittenHash = incomingHash;
            this.lastSyncAt = Date.now();
            changed = true;
            await this.atomicWriteWithRetry(
              paths.cachePath,
              JSON.stringify(
                { version: 2, hash: incomingHash, updatedAt: this.lastSyncAt, records: this.allRecords },
                null,
                2,
              ),
            );
          }
        }
      } else {
        /*
         * No CSV at all, or a zero-byte one at startup: recover from the journal cache so
         * an emptied file does not silently erase every note, and normalise each cached
         * record so a hand-edited entry cannot reach serialization unvalidated.
         */
        let loaded = [];
        try {
          const cacheRaw = await fs.readFile(paths.cachePath, 'utf8');
          const parsedCache = JSON.parse(cacheRaw);
          if (Array.isArray(parsedCache?.records)) {
            loaded = parsedCache.records.map((rec) => normalizeCachedItem(rec)).filter(Boolean);
          }
        } catch {
          loaded = [];
        }
        if (loaded.length === 0) {
          loaded = await this.migrateLegacyMarkdownIfPresent(paths.baseDir);
        }
        this.allRecords = loaded;
        changed = true;
        await this.persistAll();
      }

      try {
        const metaRaw = await fs.readFile(paths.metaPath, 'utf8');
        const meta = JSON.parse(metaRaw);
        this.legacyImported = Boolean(meta?.legacyImported);
        const fromMeta = Array.isArray(meta?.markdownPending)
          ? meta.markdownPending.filter((rel) => typeof rel === 'string' && rel)
          : [];
        /* Union, not replace: the migration that just ran in this same pass may have queued
           files that the file on disk does not know about yet. */
        this.markdownPending = Array.from(
          new Set([...(this.markdownPending || []), ...fromMeta]),
        );
      } catch {
        this.legacyImported = false;
        /* Keep anything the migration queued above; a missing meta file is not an empty queue. */
      }

      try {
        const draftsRaw = await fs.readFile(paths.draftsPath, 'utf8');
        const parsedDrafts = JSON.parse(draftsRaw);
        this.drafts = Array.isArray(parsedDrafts?.drafts) ? parsedDrafts.drafts : [];
      } catch {
        this.drafts = [];
      }

      try {
        const settingsRaw = await fs.readFile(paths.settingsPath, 'utf8');
        const parsedSettings = JSON.parse(settingsRaw);
        this.panelSettings = sanitizePanelSettings(parsedSettings?.settings);
      } catch {
        this.panelSettings = {};
      }

      /* Retry legacy .md files queued by an earlier partial migration. */
      if (this.markdownPending.length > 0) {
        const recovered = await this.retryPendingMarkdown(paths.baseDir);
        const knownIds = new Set(this.allRecords.map((r) => r.id));
        const additions = recovered.filter((item) => !knownIds.has(item.id));
        if (additions.length > 0) {
          this.allRecords = [...this.allRecords, ...additions];
          await this.persistAll();
          changed = true;
        }
        await this.saveMeta();
      }

      await this.refreshBackupCount(paths.backupsDir);
      if (!this.lastSyncAt) this.lastSyncAt = Date.now();

      if (!silent && (changed || force)) this.bump('disk-sync');
    });
  }

  activeItems() {
    return sortItemsByMode(this.allRecords.filter((r) => !r.deleted), 'importance');
  }

  getState() {
    const cfg = this.getConfig();
    return {
      version: this.version,
      notes: this.activeItems(),
      drafts: this.drafts,
      undo: this.undoEntry,
      legacyImported: this.legacyImported,
      backupCount: this.backupCount,
      lastSyncAt: this.lastSyncAt,
      config: cfg,
    };
  }

  list({ kind, project, importance, completed, starred, month, dueDate, query, sort } = {}) {
    let out = this.activeItems();
    if (kind && VALID_KINDS.has(String(kind).trim().toLowerCase())) {
      const k = normalizeKind(kind);
      out = out.filter((n) => n.kind === k);
    }
    if (project !== undefined && project !== null) {
      const p = String(project).trim();
      if (p === '__ungrouped__') out = out.filter((n) => !n.project);
      else if (p !== '' && p !== '__all__') out = out.filter((n) => n.project === p);
    }
    if (importance) {
      const imp = normalizeImportance(importance);
      out = out.filter((n) => n.importance === imp);
    }
    if (typeof completed === 'boolean') {
      out = out.filter((n) => Boolean(n.completed) === completed);
    }
    if (typeof starred === 'boolean') {
      out = out.filter((n) => Boolean(n.starred) === starred);
    }
    if (dueDate !== undefined && dueDate !== null && String(dueDate).trim()) {
      const exactDate = normalizeDueDate(String(dueDate));
      if (exactDate) out = out.filter((n) => n.dueDate === exactDate);
    }
    if (month !== undefined && month !== null && String(month).trim()) {
      const monthNorm = normalizeMonthFilter(String(month));
      if (monthNorm === '__none__') {
        out = out.filter((n) => !n.dueDate);
      } else if (monthNorm) {
        out = out.filter((n) => Boolean(n.dueDate) && n.dueDate.startsWith(monthNorm));
      }
    }
    if (query && String(query).trim()) {
      const q = String(query).trim().toLowerCase();
      out = out.filter(
        (n) =>
          n.text.toLowerCase().includes(q) ||
          n.project.toLowerCase().includes(q) ||
          (n.dueDate && n.dueDate.includes(q)),
      );
    }
    const sortMode = typeof sort === 'string' && VALID_SORTS.has(sort) ? sort : 'importance';
    return sortItemsByMode(out, sortMode);
  }

  get(id) {
    return this.allRecords.find((n) => n.id === id && !n.deleted) || null;
  }

  enforceCapIfNeeded(protectId) {
    const protect = new Set(
      (Array.isArray(protectId) ? protectId : [protectId]).filter(
        (id) => typeof id === 'string' && id,
      ),
    );
    const { maxNotes } = this.getConfig();
    const active = this.allRecords.filter((r) => !r.deleted);
    if (active.length <= maxNotes) return [];

    const candidates = active
      .filter((n) => !protect.has(n.id))
      .sort((a, b) => {
        if (a.importance === 'critical' && b.importance !== 'critical') return -1;
        if (b.importance === 'critical' && a.importance !== 'critical') return 1;
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });

    /* Protect every id produced by the current operation, not just the first. */
    const protectedCount = active.filter((n) => protect.has(n.id)).length;
    const keepCount = Math.max(0, maxNotes - protectedCount);
    const dropped = candidates.slice(keepCount);
    if (dropped.length === 0) return [];

    const dropIds = new Set(dropped.map((d) => d.id));
    const now = Date.now();
    this.allRecords = this.allRecords.map((r) =>
      dropIds.has(r.id) ? { ...r, deleted: true, updatedAt: now, revision: (r.revision || 1) + 1 } : r,
    );
    return dropped;
  }

  async _createUnlocked(input) {
    const text = typeof input.text === 'string' ? input.text.trim() : '';
    if (!text) throw new Error('Note text must not be empty');
    const now = Date.now();
    const kind = normalizeKind(input.kind);
    const completed = kind === 'task' ? Boolean(input.completed) : false;
    const rawDue = readDueDateInput(input);
    const requestedId =
      typeof input.id === 'string' && input.id.trim() ? input.id.trim() : '';
    const safeId =
      requestedId && !this.allRecords.some((r) => r.id === requestedId)
        ? requestedId
        : makeId('n');
    const item = {
      id: safeId,
      kind,
      text,
      dueDate: normalizeDueDate(rawDue),
      project: normalizeProject(input.project),
      importance: normalizeImportance(input.importance),
      starred: Boolean(input.starred),
      color: normalizeColor(input.color),
      completed,
      completedAt: completed ? now : 0,
      createdAt: normalizeTimestamp(input.createdAt, now),
      updatedAt: now,
      revision: 1,
      deleted: false,
      workspace: typeof input.workspace === 'string' ? input.workspace : '',
      sourceSessionId: typeof input.sourceSessionId === 'string' ? input.sourceSessionId : '',
    };

    this.allRecords = [item, ...this.allRecords.filter((r) => r.id !== item.id)];
    const dropped = this.enforceCapIfNeeded(item.id);
    this.undoEntry = dropped.length > 0 ? { kind: 'trim', notes: dropped } : null;
    await this.persistAll();
    this.bump('create');
    return item;
  }

  create(input) {
    return this.enqueue(() => this._createUnlocked(input));
  }

  createBatch(itemsInput) {
    return this.enqueue(async () => {
      if (!Array.isArray(itemsInput) || itemsInput.length === 0) return [];
      const created = [];
      const now = Date.now();
      for (const input of itemsInput) {
        const text = typeof input?.text === 'string' ? input.text.trim() : '';
        if (!text) continue;
        const kind = normalizeKind(input.kind);
        const completed = kind === 'task' ? Boolean(input.completed) : false;
        const item = {
          id: makeId('n'),
          kind,
          text,
          dueDate: normalizeDueDate(readDueDateInput(input)),
          project: normalizeProject(input.project),
          importance: normalizeImportance(input.importance),
          starred: Boolean(input.starred),
          color: normalizeColor(input.color),
          completed,
          completedAt: completed ? now : 0,
          createdAt: now,
          updatedAt: now,
          revision: 1,
          deleted: false,
          workspace: typeof input.workspace === 'string' ? input.workspace : '',
          sourceSessionId: typeof input.sourceSessionId === 'string' ? input.sourceSessionId : '',
        };
        this.allRecords.unshift(item);
        created.push(item);
      }
      if (created.length === 0) return [];
      const dropped = this.enforceCapIfNeeded(created.map((item) => item.id));
      this.undoEntry = dropped.length > 0 ? { kind: 'trim', notes: dropped } : null;
      await this.persistAll();
      this.bump('batch-create');
      return created;
    });
  }

  async _updateUnlocked(id, patch) {
    const existing = this.allRecords.find((n) => n.id === id && !n.deleted);
    if (!existing) throw new Error(`Item not found: ${id}`);

    const nextText = patch.text !== undefined ? String(patch.text).trim() : existing.text;
    if (!nextText) throw new Error('Item text must not be empty');

    const nextKind = patch.kind !== undefined ? normalizeKind(patch.kind) : existing.kind;
    let nextCompleted =
      patch.completed !== undefined ? Boolean(patch.completed) : existing.completed;
    if (nextKind === 'note') nextCompleted = false;
    const now = Date.now();
    const nextCompletedAt =
      nextKind === 'task' && nextCompleted
        ? existing.completed && existing.completedAt
          ? existing.completedAt
          : now
        : 0;

    const rawDue = readDueDateInput(patch);
    const nextDueDate =
      rawDue !== undefined ? normalizeDueDate(rawDue) : existing.dueDate || '';

    const nextItem = {
      ...existing,
      kind: nextKind,
      text: nextText,
      dueDate: nextDueDate,
      project: patch.project !== undefined ? normalizeProject(patch.project) : existing.project,
      importance:
        patch.importance !== undefined
          ? normalizeImportance(patch.importance)
          : existing.importance,
      starred: patch.starred !== undefined ? Boolean(patch.starred) : existing.starred,
      color: patch.color !== undefined ? normalizeColor(patch.color) : existing.color,
      completed: nextCompleted,
      completedAt: nextCompletedAt,
      updatedAt: now,
      revision: (existing.revision || 1) + 1,
      deleted: false,
    };

    this.allRecords = this.allRecords.map((n) => (n.id === id ? nextItem : n));
    this.undoEntry = null;
    await this.persistAll();
    this.bump('update');
    return nextItem;
  }

  update(id, patch) {
    return this.enqueue(() => this._updateUnlocked(id, patch));
  }

  toggleCompleted(id) {
    return this.enqueue(async () => {
      const existing = this.allRecords.find((n) => n.id === id && !n.deleted);
      if (!existing) throw new Error(`Item not found: ${id}`);
      const nextCompleted = !existing.completed;
      return this._updateUnlocked(id, {
        kind: 'task',
        completed: nextCompleted,
      });
    });
  }

  convertKind(id, targetKind) {
    return this.enqueue(async () => {
      const existing = this.allRecords.find((n) => n.id === id && !n.deleted);
      if (!existing) throw new Error(`Item not found: ${id}`);
      const nextKind = targetKind
        ? normalizeKind(targetKind)
        : existing.kind === 'task'
          ? 'note'
          : 'task';
      return this._updateUnlocked(id, {
        kind: nextKind,
        completed: nextKind === 'task' ? existing.completed : false,
      });
    });
  }

  async _removeUnlocked(id) {
    const existing = this.allRecords.find((n) => n.id === id && !n.deleted);
    if (!existing) return null;

    const now = Date.now();
    this.allRecords = this.allRecords.map((r) =>
      r.id === id ? { ...r, deleted: true, updatedAt: now, revision: (r.revision || 1) + 1 } : r,
    );
    this.undoEntry = { kind: 'delete', notes: [existing] };
    await this.persistAll();
    this.bump('delete');
    return existing;
  }

  remove(id) {
    return this.enqueue(() => this._removeUnlocked(id));
  }

  clearCompletedTasks() {
    return this.enqueue(async () => {
      const targets = this.allRecords.filter(
        (r) => !r.deleted && r.kind === 'task' && Boolean(r.completed),
      );
      if (targets.length === 0) return [];
      const targetIds = new Set(targets.map((t) => t.id));
      const now = Date.now();
      this.allRecords = this.allRecords.map((r) =>
        targetIds.has(r.id)
          ? { ...r, deleted: true, updatedAt: now, revision: (r.revision || 1) + 1 }
          : r,
      );
      this.undoEntry = { kind: 'delete', notes: targets };
      await this.persistAll();
      this.bump('clear-completed');
      return targets;
    });
  }

  restoreUndo() {
    return this.enqueue(async () => {
      if (!this.undoEntry || !Array.isArray(this.undoEntry.notes) || this.undoEntry.notes.length === 0) {
        return [];
      }
      const toRestore = this.undoEntry.notes;
      this.undoEntry = null;

      const restoreMap = new Map(toRestore.map((item) => [item.id, item]));
      const now = Date.now();
      const restored = [];
      const seen = new Set();

      this.allRecords = this.allRecords.map((r) => {
        if (!restoreMap.has(r.id)) return r;
        seen.add(r.id);
        const restoredItem = {
          ...r,
          deleted: false,
          updatedAt: now,
          revision: (r.revision || 1) + 1,
        };
        restored.push(restoredItem);
        return restoredItem;
      });

      for (const item of toRestore) {
        if (!seen.has(item.id)) {
          const added = { ...item, deleted: false, updatedAt: now, revision: (item.revision || 1) + 1 };
          this.allRecords.unshift(added);
          restored.push(added);
        }
      }

      await this.persistAll();
      this.bump('undo');
      return restored;
    });
  }

  dismissUndo() {
    if (this.undoEntry) {
      this.undoEntry = null;
      this.bump('undo-dismiss');
    }
  }

  importLegacy(legacyNotes) {
    return this.enqueue(async () => {
      if (!Array.isArray(legacyNotes)) {
        this.legacyImported = true;
        await this.saveMeta();
        return { importedCount: 0 };
      }

      const existingIds = new Set(this.allRecords.map((n) => n.id));
      let importedCount = 0;

      for (const raw of legacyNotes) {
        if (!raw || typeof raw.text !== 'string' || !raw.text.trim()) continue;
        const candidateId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : makeId('n');
        if (existingIds.has(candidateId)) continue;

        const now = Date.now();
        const kind = normalizeKind(raw.kind);
        const item = {
          id: candidateId,
          kind,
          text: raw.text.trim(),
          dueDate: normalizeDueDate(readDueDateInput(raw)),
          project: normalizeProject(raw.project),
          importance: normalizeImportance(raw.importance),
          starred: Boolean(raw.starred),
          color: normalizeColor(raw.color),
          completed: kind === 'task' ? Boolean(raw.completed) : false,
          completedAt: kind === 'task' && raw.completed ? normalizeTimestamp(raw.completedAt, now) : 0,
          createdAt: normalizeTimestamp(raw.createdAt, now),
          updatedAt: normalizeTimestamp(raw.updatedAt, normalizeTimestamp(raw.createdAt, now)),
          revision: 1,
          deleted: false,
          workspace: typeof raw.workspace === 'string' ? raw.workspace : '',
          sourceSessionId: typeof raw.sourceSessionId === 'string' ? raw.sourceSessionId : '',
        };
        this.allRecords.push(item);
        existingIds.add(item.id);
        importedCount += 1;
      }

      this.legacyImported = true;
      await this.saveMeta();
      if (importedCount > 0) {
        const importedIds = this.allRecords.slice(-importedCount).map((item) => item.id);
        this.enforceCapIfNeeded(importedIds);
        await this.persistAll();
        this.bump('import');
      }
      return { importedCount };
    });
  }

  /*
   * The approval decision is captured once, in `tools/pre-execute`, and read back here, so
   * the gate cannot be bypassed by flipping the setting between the waterfall and the body.
   */
  rememberApprovalDecision(callId, requireApproval) {
    if (!callId || typeof callId !== 'string') return;
    this.approvalDecisions.set(callId, {
      requireApproval: Boolean(requireApproval),
      at: Date.now(),
    });
    if (this.approvalDecisions.size > 512) {
      const cutoff = Date.now() - 10 * 60 * 1000;
      for (const [key, value] of this.approvalDecisions) {
        if (value.at < cutoff) this.approvalDecisions.delete(key);
      }
    }
  }

  resolveApprovalDecision(callId, fallback) {
    const entry = callId ? this.approvalDecisions.get(callId) : undefined;
    if (entry) {
      this.approvalDecisions.delete(callId);
      return entry.requireApproval;
    }
    return Boolean(fallback);
  }

  addDraft(draftInput) {
    return this.enqueue(async () => {
      const draft = {
        draftId: makeId('d'),
        action: draftInput.action,
        targetId: draftInput.targetId || null,
        proposed: draftInput.proposed || null,
        previous: draftInput.previous || null,
        reason: typeof draftInput.reason === 'string' ? draftInput.reason : '',
        toolCallId: typeof draftInput.toolCallId === 'string' ? draftInput.toolCallId : '',
        createdAt: Date.now(),
      };
      this.drafts = [draft, ...this.drafts];
      await this.saveDrafts();
      this.bump('draft-added');
      return draft;
    });
  }

  approveDraft(draftId, overrides = {}) {
    return this.enqueue(async () => {
      const draft = this.drafts.find((d) => d.draftId === draftId);
      if (!draft) throw new Error(`Draft not found: ${draftId}`);

      let result = null;
      try {
        if (draft.action === 'add') {
          const merged = { ...(draft.proposed || {}), ...(overrides || {}) };
          result = await this._createUnlocked(merged);
        } else if (draft.action === 'update') {
          const merged = { ...(draft.proposed || {}), ...(overrides || {}) };
          result = await this._updateUnlocked(draft.targetId, merged);
        } else if (draft.action === 'delete') {
          result = await this._removeUnlocked(draft.targetId);
        }
      } catch (err) {
        /*
         * Discard the draft before rethrowing. A draft whose target was deleted (or whose
         * merged text became empty) could otherwise never be applied and never be removed,
         * leaving an Approve button that failed on every click with no way out but Reject.
         */
        this.drafts = this.drafts.filter((d) => d.draftId !== draftId);
        await this.saveDrafts();
        this.bump('draft-failed');
        throw new Error(
          `Draft ${draftId} could not be applied and was discarded: ${err?.message || String(err)}`,
        );
      }

      this.drafts = this.drafts.filter((d) => d.draftId !== draftId);
      await this.saveDrafts();
      this.bump('draft-approved');
      return result;
    });
  }

  rejectDraft(draftId) {
    return this.enqueue(async () => {
      const before = this.drafts.length;
      this.drafts = this.drafts.filter((d) => d.draftId !== draftId);
      if (this.drafts.length !== before) {
        await this.saveDrafts();
        this.bump('draft-rejected');
        return true;
      }
      return false;
    });
  }

  exportProjectCsv(projectParam, kindFilter = 'all') {
    let items = this.activeItems();
    if (projectParam === '__ungrouped__') {
      items = items.filter((n) => !n.project);
    } else if (projectParam && projectParam !== '__all__') {
      items = items.filter((n) => n.project === projectParam);
    }

    const filterNorm = String(kindFilter || 'all').toLowerCase();
    if (filterNorm === 'tasks') {
      items = items.filter((n) => n.kind === 'task');
    } else if (filterNorm === 'notes') {
      items = items.filter((n) => n.kind === 'note');
    }

    const projSlug =
      projectParam === '__ungrouped__'
        ? 'ungrouped'
        : projectParam && projectParam !== '__all__'
          ? sanitizeExportSlug(projectParam)
          : 'all';
    const kindSlug = filterNorm === 'tasks' || filterNorm === 'notes' ? `-${filterNorm}` : '';

    return {
      filename: `sticky-notes-${projSlug}${kindSlug}.csv`,
      content: serializeCsvRows(items, CSV_COLUMNS, { sanitize: true }),
    };
  }
}

/* ------------------------------------------------------------------ *
 * HTTP Helpers
 * ------------------------------------------------------------------ */

function isRequestRejected(ctx, req, res) {
  let conn = null;
  try {
    conn = typeof ctx.get === 'function' ? ctx.get('connection') : ctx.connection;
  } catch {
    conn = null;
  }
  if (conn && typeof conn.requestRejection === 'function') {
    const status = conn.requestRejection(req);
    if (status !== undefined) {
      res.statusCode = status;
      res.end();
      return true;
    }
    return false;
  }

  /* Defense-in-depth when the connection service is unavailable: only allow same-origin loopback requests. */
  const remote = req?.socket?.remoteAddress;
  if (
    remote &&
    remote !== '127.0.0.1' &&
    remote !== '::1' &&
    remote !== '::ffff:127.0.0.1'
  ) {
    res.statusCode = 403;
    res.end();
    return true;
  }
  const secFetchSite = String(req?.headers?.['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    res.statusCode = 403;
    res.end();
    return true;
  }
  const origin = req?.headers?.origin;
  const host = req?.headers?.host;
  if (origin && host) {
    try {
      const originHost = new URL(String(origin)).host;
      if (originHost !== String(host)) {
        res.statusCode = 403;
        res.end();
        return true;
      }
    } catch {
      res.statusCode = 403;
      res.end();
      return true;
    }
  }
  return false;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

/* ------------------------------------------------------------------ *
 * Slash Command Parser (/note)
 * ------------------------------------------------------------------ */

function parseSlashNoteCommand(rawInput) {
  let rest = String(rawInput || '').trim();
  if (!rest) return { kind: 'help' };

  const lower = rest.toLowerCase();
  if (lower === 'help' || lower === '-h' || lower === '--help') {
    return { kind: 'help' };
  }
  if (lower === 'list' || lower.startsWith('list ')) {
    const project = rest.slice(4).trim();
    return { kind: 'list', project: project || null };
  }

  let itemKind = 'note';
  let importance = 'normal';
  let starred = false;
  let project = '';
  let dueDate = '';

  let changed = true;
  while (changed && rest.length > 0) {
    changed = false;

    const kindMatch = rest.match(/^(task|note)(?=\s+\S)/i);
    if (kindMatch) {
      itemKind = kindMatch[1].toLowerCase();
      rest = rest.slice(kindMatch[0].length).trimStart();
      changed = true;
      continue;
    }

    const dueMatch = rest.match(/^(?:@|(?:due|date):)(\d{4}-\d{2}-\d{2})(?=\s|$)/i);
    if (dueMatch) {
      const parsedDate = normalizeDueDate(dueMatch[1]);
      if (parsedDate) {
        dueDate = parsedDate;
        rest = rest.slice(dueMatch[0].length).trimStart();
        changed = true;
        continue;
      }
    }

    const bangMatch = rest.match(/^!(critical|high|normal|low|subtle):?(?=\s|$)/i);
    if (bangMatch) {
      importance = bangMatch[1].toLowerCase();
      if (importance === 'critical') starred = true;
      rest = rest.slice(bangMatch[0].length).trimStart();
      changed = true;
      continue;
    }

    const colonTierMatch = rest.match(/^(critical|high|normal|low|subtle):(?=\s|$)/i);
    if (colonTierMatch) {
      importance = colonTierMatch[1].toLowerCase();
      if (importance === 'critical') starred = true;
      rest = rest.slice(colonTierMatch[0].length).trimStart();
      changed = true;
      continue;
    }

    const bareCriticalMatch = rest.match(/^critical(?=\s+\S)/i);
    if (bareCriticalMatch) {
      importance = 'critical';
      starred = true;
      rest = rest.slice(bareCriticalMatch[0].length).trimStart();
      changed = true;
      continue;
    }

    if (rest.startsWith('*') && (rest.length === 1 || /\s/.test(rest[1]))) {
      starred = true;
      rest = rest.slice(1).trimStart();
      changed = true;
      continue;
    }

    if (rest.startsWith('[')) {
      const endBracket = rest.indexOf(']');
      if (endBracket > 0) {
        project = normalizeProject(rest.slice(1, endBracket));
        rest = rest.slice(endBracket + 1).trimStart();
        changed = true;
        continue;
      }
    }
  }

  if (!rest) return { kind: 'error', message: 'Note or task text is required after options.' };
  return { kind: 'add', itemKind, text: rest, project, dueDate, importance, starred };
}

/* ------------------------------------------------------------------ *
 * Plugin Entry
 * ------------------------------------------------------------------ */

/*
 * Detect a nested (subagent / programmatic multi-call) tool dispatch from the execution
 * token itself. The previous guard tested `agent.parentId`, `agent.isSubagent` and
 * `agent.isBackground`, none of which exist on a DSH Agent (it carries only `id`), so
 * `blockBackgroundAiWrites` never fired. `parent` and a callId that differs from
 * rootCallId are set by the nested-dispatch path; `origin`/`parentSession` are the
 * session-header markers. The old property checks are kept for forward compatibility.
 */
function isBackgroundOrNestedCall(exec) {
  if (!exec) return false;
  if (exec.parent !== undefined && exec.parent !== null && exec.parent !== false) return true;
  if (exec.callId && exec.rootCallId && String(exec.callId) !== String(exec.rootCallId)) {
    return true;
  }
  const agent = exec.agent;
  if (!agent) return false;
  if (agent.origin === 'subagent') return true;
  if (agent.parentSession !== undefined && agent.parentSession !== null) return true;
  if (agent.parentId || agent.isSubagent || agent.isBackground) return true;
  return false;
}

/*
 * Resolve the caller's workspace name through DSH's `workingDirectory` service.
 * `agent.workingDirectory` is not a DSH property, so the previous read always produced ''.
 * The service is optional: without it we simply fall back, never fail the tool call.
 */
function extractWorkspaceBasename(dirPath) {
  const s = String(dirPath || '').trim();
  if (!s) return '';
  return /^[a-zA-Z]:/.test(s) || (s.includes('\\') && !s.includes('/'))
    ? path.win32.basename(s)
    : path.basename(s);
}

async function resolveWorkspaceName(service, agent, signal) {
  try {
    if (service && typeof service.ensure === 'function') {
      const dir = await service.ensure(agent, signal);
      if (dir) return extractWorkspaceBasename(dir);
    }
  } catch {
    /* fall through to the legacy field */
  }
  return agent?.workingDirectory ? extractWorkspaceBasename(agent.workingDirectory) : '';
}

export function apply(ctx, rawConfig = {}) {
  let baseConfig = resolveRuntimeConfig(rawConfig);
  const store = new MasterCsvNotesAdapter(() => baseConfig);

  /*
   * Captured in its own inject rather than added to the tools' inject list: the workspace
   * name is a best-effort detail, and a missing service must never be able to prevent the
   * tools from registering at all.
   */
  let workingDirectoryService = null;
  ctx.inject(['workingDirectory'], (wdCtx) => {
    workingDirectoryService = wdCtx.workingDirectory;
  });

  ctx.effect(() => {
    void store.init();
    return () => {
      store.stopWatcher();
    };
  }, 'sticky-notes:storage');

  if (typeof ctx.on === 'function') {
    ctx.effect(() => {
      return ctx.on('loader/volatile-update', () => {
        baseConfig = resolveRuntimeConfig(rawConfig);
        store.ensureWatcher();
        void store.reloadFromDisk({ silent: false, isStartup: false });
      });
    }, 'sticky-notes:volatile-config');
  }

  // 1. WebServer HTTP + SSE routes (fenced by connection.requestRejection)
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const sseClients = new Set();
      const unsubStore = store.subscribe((ev) => {
        const frame = `event: update\ndata: ${JSON.stringify(ev)}\n\n`;
        for (const res of Array.from(sseClients)) {
          try {
            res.write(frame);
          } catch {
            sseClients.delete(res);
          }
        }
      });

      const unregisterRoute = webCtx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: async (req, res) => {
          if (isRequestRejected(webCtx, req, res)) return;

          try {
            /* Parsing inside the try: a malformed absolute-form request target throws here,
               and that rejection used to escape the handler instead of answering 400. */
            const parsedUrl = new URL(String(req.url || '/'), 'http://localhost');
            const subPath = parsedUrl.pathname.slice(ROUTE_PREFIX.length) || '/';
            if (subPath === '/events') {
              if (req.method !== 'GET' && req.method !== 'HEAD') {
                res.writeHead(405);
                res.end();
                return;
              }
              res.writeHead(200, {
                'content-type': 'text/event-stream',
                'cache-control': 'no-cache',
                connection: 'keep-alive',
              });
              res.write(': connected\n\n');
              res.write(
                `event: update\ndata: ${JSON.stringify({ version: store.version, reason: 'init' })}\n\n`,
              );
              sseClients.add(res);
              const cleanup = () => sseClients.delete(res);
              req.on('close', cleanup);
              res.on('close', cleanup);
              return;
            }

            if (subPath === '/state' && req.method === 'GET') {
              sendJson(res, 200, { ok: true, ...store.getState() });
              return;
            }

            if (subPath === '/settings' && req.method === 'POST') {
              const body = await readJsonBody(req);
              await store.updatePanelSettings(body);
              sendJson(res, 200, { ok: true, state: store.getState() });
              return;
            }

            if (subPath === '/sync' && req.method === 'POST') {
              await store.reloadFromDisk({ silent: false, isStartup: false, force: true });
              sendJson(res, 200, { ok: true, state: store.getState() });
              return;
            }

            if (subPath === '/open-csv' && req.method === 'POST') {
              const csvFilePath = await store.ensureCsvFileExists();
              await openPathOnHostOs(csvFilePath);
              sendJson(res, 200, { ok: true, path: csvFilePath });
              return;
            }

            if (subPath === '/open-folder' && req.method === 'POST') {
              const { baseDir } = store.getPaths();
              await fs.mkdir(baseDir, { recursive: true });
              await openPathOnHostOs(baseDir);
              sendJson(res, 200, { ok: true, path: baseDir });
              return;
            }

            if (subPath === '/open-backups' && req.method === 'POST') {
              const { backupsDir } = store.getPaths();
              await fs.mkdir(backupsDir, { recursive: true });
              await openPathOnHostOs(backupsDir);
              sendJson(res, 200, { ok: true, path: backupsDir });
              return;
            }

            if (subPath === '/clear-completed' && req.method === 'POST') {
              const cleared = await store.clearCompletedTasks();
              sendJson(res, 200, {
                ok: true,
                clearedCount: cleared.length,
                state: store.getState(),
              });
              return;
            }

            if (subPath === '/export.csv' && req.method === 'GET') {
              const projectParam = parsedUrl.searchParams.has('project')
                ? parsedUrl.searchParams.get('project')
                : '__all__';
              const kindFilter = parsedUrl.searchParams.get('kind') || 'all';
              const { filename, content } = store.exportProjectCsv(projectParam, kindFilter);
              res.writeHead(200, {
                'content-type': 'text/csv; charset=utf-8',
                'content-disposition': `attachment; filename="${filename.replace(/"/g, '')}"`,
                'cache-control': 'no-store',
              });
              res.end(content);
              return;
            }

            if (subPath === '/notes' && req.method === 'POST') {
              const body = await readJsonBody(req);
              const note = await store.create(body);
              sendJson(res, 201, { ok: true, note, state: store.getState() });
              return;
            }

            if (subPath === '/notes/batch' && req.method === 'POST') {
              const body = await readJsonBody(req);
              const created = await store.createBatch(body?.items);
              sendJson(res, 201, { ok: true, created, state: store.getState() });
              return;
            }

            if (subPath.startsWith('/notes/')) {
              const rest = subPath.slice('/notes/'.length);
              const parts = rest.split('/');
              const id = decodeURIComponent(parts[0] || '');
              const action = parts[1] || '';
              if (!id) return sendJson(res, 400, { ok: false, error: 'Missing item id' });

              if (action === 'toggle' && req.method === 'POST') {
                const note = await store.toggleCompleted(id);
                sendJson(res, 200, { ok: true, note, state: store.getState() });
                return;
              }
              if (action === 'convert' && req.method === 'POST') {
                const body = await readJsonBody(req);
                const note = await store.convertKind(id, body?.kind);
                sendJson(res, 200, { ok: true, note, state: store.getState() });
                return;
              }
              if (!action && (req.method === 'PATCH' || req.method === 'PUT')) {
                const body = await readJsonBody(req);
                const note = await store.update(id, body);
                sendJson(res, 200, { ok: true, note, state: store.getState() });
                return;
              }
              if (!action && req.method === 'DELETE') {
                const removed = await store.remove(id);
                sendJson(res, 200, { ok: true, removed, state: store.getState() });
                return;
              }
            }

            if (subPath === '/undo' && req.method === 'POST') {
              const restored = await store.restoreUndo();
              sendJson(res, 200, { ok: true, restored, state: store.getState() });
              return;
            }

            if (subPath === '/undo/dismiss' && req.method === 'POST') {
              store.dismissUndo();
              sendJson(res, 200, { ok: true, state: store.getState() });
              return;
            }

            if (subPath === '/import' && req.method === 'POST') {
              const body = await readJsonBody(req);
              const result = await store.importLegacy(body?.notes);
              sendJson(res, 200, { ok: true, ...result, state: store.getState() });
              return;
            }

            if (subPath.startsWith('/drafts/') && req.method === 'POST') {
              const parts = subPath.slice('/drafts/'.length).split('/');
              const draftId = decodeURIComponent(parts[0] || '');
              const action = parts[1];
              if (!draftId) return sendJson(res, 400, { ok: false, error: 'Missing draft id' });
              if (action === 'approve') {
                const body = await readJsonBody(req);
                const applied = await store.approveDraft(draftId, body);
                sendJson(res, 200, { ok: true, applied, state: store.getState() });
                return;
              }
              if (action === 'reject') {
                const rejected = await store.rejectDraft(draftId);
                sendJson(res, 200, { ok: true, rejected, state: store.getState() });
                return;
              }
            }

            sendJson(res, 404, { ok: false, error: 'Not found' });
          } catch (err) {
            const status = err?.status || (String(err?.message).includes('not found') ? 404 : 400);
            const message = err?.message || 'Request failed';
            /*
             * The SSE branch writes headers before it can throw. A late error must not try to
             * send a second response (ERR_HTTP_HEADERS_SENT would escape the handler), and an
             * aborted response must not be written to at all.
             */
            if (res.headersSent || res.writableEnded) {
              try {
                res.end();
              } catch {
                /* ignore */
              }
              return;
            }
            sendJson(res, status, { ok: false, error: message });
          }
        },
      });

      return () => {
        unregisterRoute();
        unsubStore();
        for (const res of Array.from(sseClients)) {
          try {
            res.end();
          } catch {
            /* ignore */
          }
        }
        sseClients.clear();
      };
    }, 'sticky-notes:webserver');
  });

  // 2. System prompt guidance for AI sticky notes & tasks
  ctx.inject(['systemPrompt'], (promptCtx) => {
    promptCtx.effect(() => {
      const order =
        typeof promptCtx.systemPrompt.getSectionOrder === 'function'
          ? promptCtx.systemPrompt.getSectionOrder('TOOL_DEFAULT') ?? 5000
          : 5000;
      return promptCtx.systemPrompt.section({
        name: 'plugin:sticky-notes',
        order,
        text: [
          'Sticky Notes & Project Tasks (`sticky_notes_*` tools):',
          '- Read existing notes and tasks with `sticky_notes_list` before proposing changes or duplicates (supports `month: "YYYY-MM"` and `sort: "date-asc" | "date-desc"`).',
          '- Items have `kind`: `"note"` or `"task"` (`completed`: boolean, optional `dueDate`: `"YYYY-MM-DD"`). Importance tiers: `critical` (canary-yellow paper + ★), `high`, `normal`, `low`, `subtle`.',
          '- Match existing project names whenever adding to an existing project; omit `project` for ungrouped items.',
          '- You must NEVER write directly to sticky-notes.csv. Mutating calls stage a Pending AI Draft (or ask explicit confirmation) with your `reason` so the user can review, edit, and approve.',
        ].join('\n'),
      });
    }, 'sticky-notes:system-prompt');
  });

  // 3. Model Tools + Option A Approval Gate (tools/pre-execute waterfall + ctx.tools.guard)
  ctx.inject(['tools'], (toolCtx) => {
    const MUTATING_TOOLS = new Set(['sticky_notes_add', 'sticky_notes_update', 'sticky_notes_delete']);

    toolCtx.effect(() => {
      const disposers = [];

      if (typeof toolCtx.tools.guard === 'function') {
        disposers.push(
          toolCtx.tools.guard((exec) => {
            if (!MUTATING_TOOLS.has(exec.name)) return undefined;
            const eff = store.getConfig();
            if (!eff.blockBackgroundAiWrites) return undefined;
            if (isBackgroundOrNestedCall(exec)) {
              return 'Sticky-note mutations from background or subagent runs are blocked by sticky-notes policy.';
            }
            return undefined;
          }),
        );
      }

      // Option A:
      // - For ALL non-sticky-notes tools, immediately delegate via next() (zero effect on other plugins).
      // - When requireDraftApproval is true (default), staging a Pending Draft does NOT touch sticky-notes.csv,
      //   so delegate via next() to avoid double-prompting.
      // - When requireDraftApproval is false (Direct Chat Confirmation), enforce 'ask' pop-up before CSV write.
      disposers.push(
        toolCtx.on('tools/pre-execute', async (exec, next) => {
          if (!MUTATING_TOOLS.has(exec.name)) return next();
          const eff = store.getConfig();
          const requireApproval = Boolean(eff.requireDraftApproval);
          /*
           * Record the decision for this call so the tool body applies exactly the same one.
           * Re-reading the setting in the body let a mid-call settings flip skip the gate
           * entirely (pre-execute saw "stage a draft, no prompt" and the body saw "write now").
           */
          store.rememberApprovalDecision(exec?.id ? String(exec.id) : '', requireApproval);
          if (requireApproval) {
            return next();
          }
          const enDirect = `Allow ${exec.name} to update ${eff.csvFilePath}?`;
          const zhDirect = `是否允许 ${exec.name} 更新 ${eff.csvFilePath}？`;
          return {
            kind: 'ask',
            reason: enDirect,
            displayReason: { en: enDirect, zh: zhDirect },
          };
        }),
      );

      disposers.push(
        toolCtx.tools.register({
          name: 'sticky_notes_list',
          description:
            'List sticky notes and project tasks from the unified Master CSV store, optionally filtered by kind, project, importance, completed status, starred state, dueDate, month (YYYY-MM), or keyword, and sorted by importance or dueDate.',
          parameters: {
            type: 'object',
            additionalProperties: false,
            properties: {
              kind: { type: 'string', enum: ['note', 'task'], description: 'Filter by item kind.' },
              project: {
                type: 'string',
                description: 'Filter by exact project name, or "__ungrouped__" for items without a project.',
              },
              importance: {
                type: 'string',
                enum: ['critical', 'high', 'normal', 'low', 'subtle'],
                description: 'Filter by importance tier.',
              },
              completed: { type: 'boolean', description: 'Filter tasks by completion status.' },
              starred: { type: 'boolean', description: 'Filter by starred status.' },
              dueDate: { type: 'string', description: 'Filter by exact due date (YYYY-MM-DD).' },
              month: {
                type: 'string',
                description: 'Filter by due-date month ("YYYY-MM") or "__none__" for undated items.',
              },
              sort: {
                type: 'string',
                enum: ['importance', 'date-asc', 'date-desc', 'newest', 'updated'],
                description: 'Sort order (default: importance).',
              },
              query: { type: 'string', description: 'Case-insensitive substring search in text, project, or date.' },
            },
          },
          output: {
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['count', 'notes'],
              properties: {
                count: { type: 'number' },
                notes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['id', 'kind', 'text', 'dueDate', 'project', 'importance', 'starred', 'completed'],
                    properties: {
                      id: { type: 'string' },
                      kind: { type: 'string' },
                      text: { type: 'string' },
                      dueDate: { type: 'string' },
                      project: { type: 'string' },
                      importance: { type: 'string' },
                      starred: { type: 'boolean' },
                      completed: { type: 'boolean' },
                      updatedAt: { type: 'number' },
                    },
                  },
                },
              },
            },
            render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
          },
          isConcurrencySafe: () => true,
          presentCall: (args) => ({
            card: 'generic',
            title: 'List sticky notes & tasks',
            kind: 'read',
            rawInput: args,
          }),
          async execute(args) {
            const notes = store.list(args || {}).map((n) => ({
              id: n.id,
              kind: n.kind,
              text: n.text,
              dueDate: n.dueDate || '',
              project: n.project,
              importance: n.importance,
              starred: n.starred,
              completed: Boolean(n.completed),
              updatedAt: n.updatedAt,
            }));
            return { count: notes.length, notes };
          },
        }),
      );

      disposers.push(
        toolCtx.tools.register({
          name: 'sticky_notes_add',
          description:
            'Propose adding a new sticky note or project task (with optional dueDate YYYY-MM-DD). In draft-approval mode, stages a Pending AI Draft for review before writing to sticky-notes.csv.',
          parameters: {
            type: 'object',
            additionalProperties: false,
            required: ['text'],
            properties: {
              kind: { type: 'string', enum: ['note', 'task'], description: 'Item kind (default: note).' },
              text: { type: 'string', description: 'Markdown text of the note or task.' },
              dueDate: { type: 'string', description: 'Optional due date for tasks in YYYY-MM-DD format.' },
              project: { type: 'string', description: 'Optional project name.' },
              importance: {
                type: 'string',
                enum: ['critical', 'high', 'normal', 'low', 'subtle'],
                description: 'Importance tier (default: normal; critical uses canary-yellow+star styling).',
              },
              starred: { type: 'boolean', description: 'Star/pin item to top.' },
              reason: { type: 'string', description: 'Short explanation shown to the user for approval.' },
            },
          },
          output: {
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['status', 'message'],
              properties: {
                status: { type: 'string' },
                draftId: { type: 'string' },
                noteId: { type: 'string' },
                message: { type: 'string' },
              },
            },
            render: (_args, value) => [{ type: 'text', text: value.message }],
          },
          presentCall: (args) => ({
            card: 'generic',
            title: store.getConfig().requireDraftApproval
              ? `Stage draft (${args?.kind === 'task' ? 'task' : 'note'})`
              : `Add ${args?.kind === 'task' ? 'task' : 'note'}`,
            kind: 'other',
            rawInput: args,
          }),
          async execute(args, exec) {
            const text = typeof args?.text === 'string' ? args.text.trim() : '';
            if (!text) throw new Error('Text is required.');
            const proposed = {
              kind: normalizeKind(args.kind),
              text,
              dueDate: normalizeDueDate(args.dueDate),
              project: normalizeProject(args.project),
              importance: normalizeImportance(args.importance),
              starred: Boolean(args.starred) || normalizeImportance(args.importance) === 'critical',
              completed: false,
              sourceSessionId: exec?.agent?.session?.id ? String(exec.agent.session.id) : '',
              workspace: await resolveWorkspaceName(workingDirectoryService, exec?.agent, exec?.signal),
            };
            if (
              store.resolveApprovalDecision(
                exec?.id ? String(exec.id) : '',
                store.getConfig().requireDraftApproval,
              )
            ) {
              const draft = await store.addDraft({
                action: 'add',
                proposed,
                reason: args.reason || 'Proposed by AI assistant',
                toolCallId: exec?.id ? String(exec.id) : '',
              });
              return {
                status: 'pending_approval',
                draftId: draft.draftId,
                message: `Staged ${proposed.kind} draft (${draft.draftId}). Review and click Approve & Save in the Sticky Notes tab to write to sticky-notes.csv.`,
              };
            }
            const note = await store.create(proposed);
            return {
              status: 'saved',
              noteId: note.id,
              message: `Saved ${note.kind} ${note.id} to Master CSV.`,
            };
          },
        }),
      );

      disposers.push(
        toolCtx.tools.register({
          name: 'sticky_notes_update',
          description:
            'Propose updating an existing note or task (including setting/clearing dueDate YYYY-MM-DD, checking off a task with completed: true, or converting note/task). Stages a Pending AI Draft when draft-approval mode is active.',
          parameters: {
            type: 'object',
            additionalProperties: false,
            required: ['id'],
            properties: {
              id: { type: 'string', description: 'ID of the existing item to update.' },
              kind: { type: 'string', enum: ['note', 'task'], description: 'Updated item kind.' },
              text: { type: 'string', description: 'Updated Markdown text.' },
              dueDate: { type: 'string', description: 'Updated due date (YYYY-MM-DD, or empty string to clear).' },
              project: { type: 'string', description: 'Updated project name (empty string for ungrouped).' },
              importance: {
                type: 'string',
                enum: ['critical', 'high', 'normal', 'low', 'subtle'],
                description: 'Updated importance tier.',
              },
              starred: { type: 'boolean', description: 'Updated starred flag.' },
              completed: { type: 'boolean', description: 'Check off or reopen a task.' },
              reason: { type: 'string', description: 'Short explanation shown to the user for approval.' },
            },
          },
          output: {
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['status', 'message'],
              properties: {
                status: { type: 'string' },
                draftId: { type: 'string' },
                noteId: { type: 'string' },
                message: { type: 'string' },
              },
            },
            render: (_args, value) => [{ type: 'text', text: value.message }],
          },
          presentCall: (args) => ({
            card: 'generic',
            title: store.getConfig().requireDraftApproval
              ? 'Stage sticky-note edit draft'
              : 'Update sticky note / task',
            kind: 'other',
            rawInput: args,
          }),
          async execute(args, exec) {
            const existing = store.get(args?.id);
            if (!existing) throw new Error(`Sticky item not found: ${args?.id}`);
            const patch = {};
            if (args.kind !== undefined) patch.kind = normalizeKind(args.kind);
            if (args.text !== undefined) {
              const trimmed = String(args.text).trim();
              if (!trimmed) throw new Error('Updated text cannot be empty.');
              patch.text = trimmed;
            }
            if (args.dueDate !== undefined) patch.dueDate = normalizeDueDate(args.dueDate);
            if (args.project !== undefined) patch.project = normalizeProject(args.project);
            if (args.importance !== undefined) patch.importance = normalizeImportance(args.importance);
            if (args.starred !== undefined) patch.starred = Boolean(args.starred);
            if (args.completed !== undefined) patch.completed = Boolean(args.completed);

            if (
              store.resolveApprovalDecision(
                exec?.id ? String(exec.id) : '',
                store.getConfig().requireDraftApproval,
              )
            ) {
              const draft = await store.addDraft({
                action: 'update',
                targetId: existing.id,
                proposed: patch,
                previous: existing,
                reason: args.reason || 'Proposed edit by AI assistant',
                toolCallId: exec?.id ? String(exec.id) : '',
              });
              return {
                status: 'pending_approval',
                draftId: draft.draftId,
                message: `Staged edit draft (${draft.draftId}) for ${existing.id}. Awaiting Approve & Save in Sticky Notes.`,
              };
            }
            const updated = await store.update(existing.id, patch);
            return {
              status: 'saved',
              noteId: updated.id,
              message: `Updated ${updated.kind} ${updated.id} in Master CSV.`,
            };
          },
        }),
      );

      disposers.push(
        toolCtx.tools.register({
          name: 'sticky_notes_delete',
          description:
            'Propose deleting a sticky note or task by id. Stages a Pending AI Draft requiring explicit approval when draft-approval mode is active.',
          parameters: {
            type: 'object',
            additionalProperties: false,
            required: ['id'],
            properties: {
              id: { type: 'string', description: 'ID of the note or task to delete.' },
              reason: { type: 'string', description: 'Short explanation shown to the user for approval.' },
            },
          },
          output: {
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['status', 'message'],
              properties: {
                status: { type: 'string' },
                draftId: { type: 'string' },
                noteId: { type: 'string' },
                message: { type: 'string' },
              },
            },
            render: (_args, value) => [{ type: 'text', text: value.message }],
          },
          presentCall: (args) => ({
            card: 'generic',
            title: store.getConfig().requireDraftApproval
              ? 'Stage sticky-note deletion draft'
              : 'Delete sticky note / task',
            kind: 'other',
            rawInput: args,
          }),
          async execute(args, exec) {
            const existing = store.get(args?.id);
            if (!existing) throw new Error(`Sticky item not found: ${args?.id}`);
            if (
              store.resolveApprovalDecision(
                exec?.id ? String(exec.id) : '',
                store.getConfig().requireDraftApproval,
              )
            ) {
              const draft = await store.addDraft({
                action: 'delete',
                targetId: existing.id,
                previous: existing,
                reason: args.reason || 'Proposed deletion by AI assistant',
                toolCallId: exec?.id ? String(exec.id) : '',
              });
              return {
                status: 'pending_approval',
                draftId: draft.draftId,
                message: `Staged deletion draft (${draft.draftId}) for ${existing.id}. Awaiting Approve & Save in Sticky Notes.`,
              };
            }
            await store.remove(existing.id);
            return {
              status: 'deleted',
              noteId: existing.id,
              message: `Deleted ${existing.id} from Master CSV.`,
            };
          },
        }),
      );

      return () => {
        for (const dispose of disposers) {
          try {
            if (typeof dispose === 'function') dispose();
          } catch {
            /* ignore */
          }
        }
      };
    }, 'sticky-notes:tools');
  });

  // 4. Human slash command: /note
  ctx.inject(['commands'], (cmdCtx) => {
    cmdCtx.effect(() => {
      return cmdCtx.commands.register({
        definitionId: 'sticky-notes:note',
        name: 'note',
        description: 'Capture or list sticky notes & project tasks without calling the model',
        input: { hint: '[task|note] [@YYYY-MM-DD] [critical|!high|!low] [*] [Project] <text> | list [project] | help' },
        handler: async (invocation) => {
          const parsed = parseSlashNoteCommand(invocation.rawInput);
          if (parsed.kind === 'help') {
            return {
              kind: 'success',
              text: [
                'Usage:',
                '  /note <text> — Save a note (auto-tagged with current workspace if detected)',
                '  /note task @2026-11-30 !high [Project] <text> — Save a dated high-priority task under Project',
                '  /note critical [Project] <text> — Save a canary-yellow starred critical note under Project',
                '  /note list [project] — List active notes & tasks',
                'Date formats: @YYYY-MM-DD or due:YYYY-MM-DD',
                'Tiers: critical (or !critical) | !high | !normal | !low | !subtle',
              ].join('\n'),
            };
          }
          if (parsed.kind === 'error') {
            return { kind: 'error', text: parsed.message };
          }
          if (parsed.kind === 'list') {
            const matches = store.list({ project: parsed.project || undefined });
            if (matches.length === 0) {
              return { kind: 'success', text: 'No matching sticky notes or tasks.' };
            }
            const lines = matches.slice(0, 25).map((n) => {
              const star = n.starred || n.importance === 'critical' ? '★ ' : '';
              const check = n.kind === 'task' ? (n.completed ? '[x] ' : '[ ] ') : '';
              const dateTag = n.dueDate ? `[${n.dueDate}] ` : '';
              const proj = n.project ? `[${n.project}] ` : '';
              return `- ${check}${star}[${n.importance}] ${dateTag}${proj}${n.text.replace(/\s+/g, ' ').slice(0, 120)}`;
            });
            if (matches.length > 25) lines.push(`...and ${matches.length - 25} more.`);
            return { kind: 'success', text: lines.join('\n') };
          }

          const sessionId = invocation?.agent?.session?.id ? String(invocation.agent.session.id) : '';
          const workspace = await resolveWorkspaceName(
            workingDirectoryService,
            invocation?.agent,
            invocation?.signal,
          );

          const created = await store.create({
            kind: parsed.itemKind,
            text: parsed.text,
            dueDate: parsed.dueDate,
            project: parsed.project || workspace,
            importance: parsed.importance,
            starred: parsed.starred || parsed.importance === 'critical',
            sourceSessionId: sessionId,
            workspace,
          });
          const projTag = created.project ? ` [${created.project}]` : '';
          const dateTag = created.dueDate ? ` (${created.dueDate})` : '';
          return {
            kind: 'success',
            text: `Saved ${created.importance} ${created.kind}${projTag}${dateTag}: ${created.text.slice(0, 80)}`,
          };
        },
      });
    }, 'sticky-notes:command');
  });
}
