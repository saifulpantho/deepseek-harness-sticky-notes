/**
 * Test harness for the sticky-notes plugin.
 *
 * Nothing here re-implements plugin logic: the helpers below pull the real source text out
 * of `index.js` and `client.js` and evaluate exactly those declarations, so a test failure
 * points at shipping code rather than at a copy of it.
 *
 * `index.js` is an ES module whose only top-level side effect is `Config = buildConfigSchema()`
 * (which needs schemastery); that one statement and the import block are neutralised, the
 * pure helpers and the real `MasterCsvNotesAdapter` class are then evaluated with node
 * built-ins injected as parameters.
 *
 * `client.js` is a browser module whose internals are closure-scoped and not exported, so the
 * handful of pure functions under test are extracted by name.
 */
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = path.resolve(HERE, '..');

function readSource(relPath) {
  return fs.readFileSync(path.join(PLUGIN_DIR, relPath), 'utf8');
}

/** Slice `from` to the matching close of the first `{` at or after `from`. */
function matchBlock(src, from) {
  const open = src.indexOf('{', from);
  if (open === -1) throw new Error('no block opener found');
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\') i += 1;
        i += 1;
      }
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(from, i + 1);
    }
  }
  throw new Error('unbalanced block');
}

function extractNamed(src, kind, name) {
  const re = new RegExp(`^\\s*${kind}\\s+${name}\\b`, 'm');
  const m = re.exec(src);
  if (!m) throw new Error(`${kind} not found: ${name}`);
  return matchBlock(src, m.index);
}

function extractConst(src, name) {
  const re = new RegExp(`^\\s*(?:export\\s+)?const\\s+${name}\\s*=`, 'm');
  const m = re.exec(src);
  if (!m) throw new Error(`const not found: ${name}`);
  const start = m.index + m[0].length;
  let depth = 0;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\') i += 1;
        i += 1;
      }
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === ']' || ch === '}') depth -= 1;
    else if (ch === ';' && depth === 0) return src.slice(m.index, i + 1);
  }
  throw new Error(`unterminated const: ${name}`);
}

const HOST_EXPORTS = [
  'csvEscape',
  'csvSanitizeCell',
  'serializeCsvRows',
  'parseRfc4180Csv',
  'recordToItem',
  'normalizeKind',
  'normalizeImportance',
  'normalizeProject',
  'normalizeColor',
  'normalizeDueDate',
  'normalizeMonthFilter',
  'readDueDateInput',
  'normalizeTimestamp',
  'parseBool',
  'sanitizeExportSlug',
  'sha256',
  'toIsoOrEmpty',
  'pickNewerRecord',
  'normalizeCachedItem',
  'parseLegacyMdFile',
  'sortItemsByMode',
  'sanitizePanelSettings',
  'expandHomePath',
  'resolveRuntimeConfig',
  'parseSlashNoteCommand',
  'isBackgroundOrNestedCall',
  'resolveWorkspaceName',
  'openPathOnHostOs',
  'isRequestRejected',
  'MasterCsvNotesAdapter',
  'CSV_COLUMNS',
  'MAX_EMPTY_CSV_RETRIES',
  'MAX_BACKUPS',
  'DEFAULT_MAX_NOTES',
];

let hostCache = null;

/** Evaluate the real host-side declarations and return them. */
export function loadHost() {
  if (hostCache) return hostCache;

  let src = readSource('index.js');
  src = src.replace(/^import .*$/gm, '');
  /* Neutralise the schemastery bootstrap: it uses `import.meta`, illegal inside Function. */
  src = src.replace(
    /let Schema = null;\s*try\s*\{[\s\S]*?\}\s*catch\s*\{[\s\S]*?\}/,
    'let Schema = null;',
  );
  /* Do not build the Config schema at load time — it needs schemastery. */
  src = src.replace(/^\s*export const Config = buildConfigSchema\(\);\s*$/m, 'const Config = null;');
  src = src.replace(/^export /gm, '');

  const tail = `\nreturn { ${HOST_EXPORTS.join(', ')} };\n`;
  const factory = new Function(
    'fs',
    'fsSync',
    'path',
    'os',
    'crypto',
    'spawn',
    'createRequire',
    src + tail,
  );

  hostCache = factory(
    fsPromises,
    fs,
    path,
    os,
    crypto,
    () => {
      throw new Error('spawn is not available in the test harness');
    },
    () => {
      throw new Error('createRequire is not available in the test harness');
    },
  );
  return hostCache;
}

const CLIENT_CONSTS = ['DEFAULT_MAX_NOTES', 'DEFAULT_SECONDARY_SHORTCUT', 'SHORTCUT_MODIFIERS'];
const CLIENT_FUNCTIONS = [
  'parseShortcut',
  'eventKeyMatches',
  'isEditableTarget',
  'shortcutAllowsTyping',
  'isPrimaryShortcutEvent',
  'matchesShortcut',
  'trimToCap',
  'makeLocalEntry',
];

let clientCache = null;

/** Extract the pure client-side helpers and return them. */
export function loadClient() {
  if (clientCache) return clientCache;
  const src = readSource('client.js');

  const consts = CLIENT_CONSTS.map((name) => extractConst(src, name)).join('\n');
  const fns = CLIENT_FUNCTIONS.map((name) => extractNamed(src, 'function', name)).join('\n\n');
  const tail = `\nreturn { ${CLIENT_FUNCTIONS.join(', ')} };\n`;

  const factory = new Function(`${consts}\n\n${fns}\n${tail}`);
  clientCache = factory();
  return clientCache;
}

/** A ready-to-use store backed by a fresh temp directory. */
export async function createTempStore(overrides = {}) {
  const host = loadHost();
  const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'sticky-notes-test-'));
  const csvFilePath = path.join(dir, 'sticky-notes.csv');
  const config = {
    csvFilePath,
    maxNotes: 200,
    wallWidthPx: 360,
    secondaryShortcut: 'Alt+Shift+N',
    requireDraftApproval: true,
    blockBackgroundAiWrites: true,
    ...overrides,
  };
  const store = new host.MasterCsvNotesAdapter(() => config);
  await store.reloadFromDisk({ silent: true, isStartup: true });
  return {
    store,
    dir,
    csvFilePath,
    config,
    readCsv: () => fsPromises.readFile(csvFilePath, 'utf8'),
    writeCsv: (text) => fsPromises.writeFile(csvFilePath, text, 'utf8'),
    cleanup: () => fsPromises.rm(dir, { recursive: true, force: true }),
  };
}