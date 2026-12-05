/**
 * Host-side regression tests. Each `test()` names the defect it locks down.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

import { loadHost, createTempStore } from './harness.mjs';

const H = loadHost();

/* ------------------------------------------------------------------ *
 * CSV parser: a stray quote must not swallow the rest of the file
 * ------------------------------------------------------------------ */

test('CSV: an unescaped quote in an unquoted field keeps every following row', () => {
  const raw = 'id,text\r\na,5" nail\r\nb,second note\r\nc,third note\r\n';
  const { records } = H.parseRfc4180Csv(raw);
  assert.equal(records.length, 3, 'all three rows must survive');
  assert.equal(records[0].text, '5" nail');
  assert.equal(records[1].text, 'second note');
  assert.equal(records[2].text, 'third note');
});

test('CSV: quoted fields with embedded quotes, commas and newlines round-trip', () => {
  const rows = [
    { id: 'a', text: 'he said "hi", loudly' },
    { id: 'b', text: 'line one\nline two' },
    { id: 'c', text: 'plain' },
  ];
  const csv = H.serializeCsvRows(rows, ['id', 'text']);
  const { records } = H.parseRfc4180Csv(csv);
  assert.equal(records.length, 3);
  assert.equal(records[0].text, 'he said "hi", loudly');
  assert.equal(records[1].text, 'line one\nline two');
});

test('CSV: a leading BOM is stripped and a missing trailing newline still parses', () => {
  const { records } = H.parseRfc4180Csv('\uFEFFid,text\r\na,one');
  assert.equal(records.length, 1);
  assert.equal(records[0].text, 'one');
});

test('CSV: surplus cells are folded into the last column instead of being dropped', () => {
  const { records, warnings } = H.parseRfc4180Csv('id,text\r\na,one,EXTRA1,EXTRA2\r\n');
  assert.equal(records.length, 1);
  assert.match(records[0].text, /EXTRA1/);
  assert.match(records[0].text, /EXTRA2/);
  assert.equal(warnings.length, 1, 'the column mismatch must be reported');
});

/* ------------------------------------------------------------------ *
 * Formula-injection neutralisation (export only)
 * ------------------------------------------------------------------ */

test('csvSanitizeCell: neutralises formula-shaped values but leaves text and bullets alone', () => {
  assert.equal(H.csvSanitizeCell('=cmd|\'/c calc\'!A0'), '\'=cmd|\'/c calc\'!A0');
  assert.equal(H.csvSanitizeCell('+1+1'), "'+1+1");
  assert.equal(H.csvSanitizeCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(H.csvSanitizeCell('-1+1'), "'-1+1");
  assert.equal(H.csvSanitizeCell('- buy milk'), '- buy milk', 'markdown bullets must survive');
  assert.equal(H.csvSanitizeCell('normal note'), 'normal note');
  assert.equal(H.csvSanitizeCell(''), '');
});

test('serializeCsvRows: sanitises only when asked, so the master CSV stays byte-faithful', () => {
  const items = [{ id: 'a', text: '=danger()' }];
  const plain = H.serializeCsvRows(items, ['id', 'text']);
  const exported = H.serializeCsvRows(items, ['id', 'text'], { sanitize: true });
  assert.ok(plain.includes('=danger()'), 'master CSV must keep the raw value');
  assert.ok(!plain.includes("'=danger"), 'master CSV must not be rewritten');
  assert.ok(exported.includes("'=danger"), 'export must be neutralised');
});

/* ------------------------------------------------------------------ *
 * Date safety: serialization must never throw on a bad timestamp
 * ------------------------------------------------------------------ */

test('toIsoOrEmpty: returns an ISO string or empty, never throws', () => {
  assert.match(H.toIsoOrEmpty(1700000000000), /^2023-/);
  assert.equal(H.toIsoOrEmpty('nonsense'), '');
  assert.equal(H.toIsoOrEmpty(''), '');
  assert.equal(H.toIsoOrEmpty(null), '');
  assert.equal(H.toIsoOrEmpty(0), '');
});

test('serializeCsvRows: a garbage createdAt no longer throws RangeError', () => {
  assert.doesNotThrow(() =>
    H.serializeCsvRows([{ id: 'a', text: 'x', createdAt: 'nonsense', updatedAt: {} }], [
      'id',
      'text',
      'created_at',
      'updated_at',
    ]),
  );
});

test('normalizeCachedItem: normalises a corrupt journal entry into a safe item', () => {
  const item = H.normalizeCachedItem({
    id: 'n1',
    text: 'cached',
    createdAt: 'nonsense',
    updatedAt: 'also bad',
    dueDate: '2026-12-05',
  });
  assert.ok(item);
  assert.equal(item.id, 'n1');
  assert.ok(Number.isFinite(item.createdAt), 'createdAt must fall back to a number');
  assert.equal(item.dueDate, '2026-12-05');
  assert.equal(H.normalizeCachedItem({ text: '' }), null, 'empty text is still rejected');
});

/* ------------------------------------------------------------------ *
 * Conflict resolution and due-date normalisation
 * ------------------------------------------------------------------ */

test('pickNewerRecord: a higher revision beats a newer timestamp', () => {
  const older = { id: 'n1', revision: 1, updatedAt: 900 };
  const newer = { id: 'n1', revision: 3, updatedAt: 100 };
  assert.equal(H.pickNewerRecord(older, newer), newer);
  assert.equal(H.pickNewerRecord(newer, older), newer);
});

test('pickNewerRecord: equal revisions fall back to the newer timestamp, then incoming', () => {
  const a = { id: 'n1', revision: 1, updatedAt: 100 };
  const b = { id: 'n1', revision: 1, updatedAt: 200 };
  assert.equal(H.pickNewerRecord(a, b), b);
  const same = { id: 'n1', revision: 1, updatedAt: 200 };
  assert.equal(H.pickNewerRecord(same, b), b, 'a full tie prefers the on-disk record');
});

test('normalizeDueDate: keeps valid dates verbatim and rejects impossible ones', () => {
  assert.equal(H.normalizeDueDate('2026-12-05'), '2026-12-05');
  assert.equal(H.normalizeDueDate('2026-12-05T10:00:00Z'), '2026-12-05');
  assert.equal(H.normalizeDueDate('2026-02-30'), '');
  assert.equal(H.normalizeDueDate('2026-13-01'), '');
  assert.equal(H.normalizeDueDate('2026-2-5'), '');
  assert.equal(H.normalizeDueDate(''), '');
});

test('normalizeMonthFilter: the __NONE__ sentinel is case-insensitive', () => {
  assert.equal(H.normalizeMonthFilter('__none__'), '__none__');
  assert.equal(H.normalizeMonthFilter('__NONE__'), '__none__');
  assert.equal(H.normalizeMonthFilter('2026-12'), '2026-12');
  assert.equal(H.normalizeMonthFilter('2026-13'), '');
});

test('sortItemsByMode: undated items sort last for both date orders', () => {
  const items = [
    { id: 'a', dueDate: '', importance: 'normal', starred: false, completed: false, updatedAt: 1 },
    { id: 'b', dueDate: '2026-01-01', importance: 'normal', starred: false, completed: false, updatedAt: 1 },
    { id: 'c', dueDate: '2026-06-01', importance: 'normal', starred: false, completed: false, updatedAt: 1 },
  ];
  const asc = H.sortItemsByMode(items, 'date-asc').map((n) => n.id);
  assert.deepEqual(asc, ['b', 'c', 'a']);
  const desc = H.sortItemsByMode(items, 'date-desc').map((n) => n.id);
  assert.deepEqual(desc, ['c', 'b', 'a']);
});

test('sanitizeExportSlug: strips path and header metacharacters', () => {
  assert.equal(H.sanitizeExportSlug('../../etc/passwd'), 'etc-passwd');
  assert.equal(H.sanitizeExportSlug('a"b/c\\d'), 'a-b-c-d');
  assert.equal(H.sanitizeExportSlug(''), 'ungrouped');
});

/* ------------------------------------------------------------------ *
 * DSH contract: background/subagent detection and workspace resolution
 * ------------------------------------------------------------------ */

test('isBackgroundOrNestedCall: detects nested dispatch and subagent sessions', () => {
  assert.equal(H.isBackgroundOrNestedCall({ name: 'sticky_notes_add' }), false);
  assert.equal(H.isBackgroundOrNestedCall({ parent: null }), false);
  assert.equal(H.isBackgroundOrNestedCall({ parent: false }), false);
  assert.equal(H.isBackgroundOrNestedCall({ parent: { callId: 'x' } }), true);
  assert.equal(H.isBackgroundOrNestedCall({ callId: 'c2', rootCallId: 'c1' }), true);
  assert.equal(H.isBackgroundOrNestedCall({ callId: 'c1', rootCallId: 'c1' }), false);
  assert.equal(H.isBackgroundOrNestedCall({ agent: { origin: 'subagent' } }), true);
  assert.equal(H.isBackgroundOrNestedCall({ agent: { parentSession: 's1' } }), true);
  assert.equal(H.isBackgroundOrNestedCall({ agent: { id: 's1' } }), false);
  assert.equal(H.isBackgroundOrNestedCall(null), false);
});

test('resolveWorkspaceName: uses the DSH workingDirectory service', async () => {
  const service = {
    ensure: async (agent) => {
      if (agent && agent.id === 'ok') return 'C:\\projects\\demo-app';
      if (agent && agent.id === 'posix') return '/home/dev/demo-app';
      return '';
    },
  };
  assert.equal(await H.resolveWorkspaceName(service, { id: 'ok' }, undefined), 'demo-app');
  assert.equal(await H.resolveWorkspaceName(service, { id: 'posix' }, undefined), 'demo-app');
  assert.equal(await H.resolveWorkspaceName(service, { id: 'nope' }, undefined), '');
  assert.equal(await H.resolveWorkspaceName(null, { id: 'x' }, undefined), '');
});

test('resolveWorkspaceName: a throwing service falls back instead of failing the tool call', async () => {
  const service = {
    ensure: async () => {
      throw new Error('no workspace');
    },
  };
  assert.equal(await H.resolveWorkspaceName(service, { id: 'x' }, undefined), '');
});

/* ------------------------------------------------------------------ *
 * Store: persistence round-trip
 * ------------------------------------------------------------------ */

test('store: create persists to CSV with a BOM and reloads losslessly', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ kind: 'note', text: 'first', project: 'Backend' });
    await t.store.create({ kind: 'task', text: 'second', dueDate: '2026-12-05', importance: 'critical' });

    const csv = await t.readCsv();
    assert.ok(csv.startsWith('\uFEFF'), 'CSV must start with a UTF-8 BOM');
    assert.ok(csv.includes('\r\n'), 'CSV must use CRLF');

    t.store.allRecords = [];
    await t.store.reloadFromDisk({ silent: true, isStartup: true });
    const notes = t.store.getState().notes;
    assert.equal(notes.length, 2);
    assert.equal(notes.find((n) => n.text === 'first').project, 'Backend');
    assert.equal(notes.find((n) => n.text === 'second').dueDate, '2026-12-05');
  } finally {
    await t.cleanup();
  }
});

test('store: the master CSV keeps raw text while exportProjectCsv sanitises it', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: '=cmd|\'/c calc\'!A0' });
    const csv = await t.readCsv();
    assert.ok(csv.includes('=cmd'), 'master CSV must store the raw text');
    const exported = t.store.exportProjectCsv('__all__', 'all');
    assert.ok(exported.content.includes("'=cmd"), 'export must neutralise the formula');
    assert.match(exported.filename, /^sticky-notes-all\.csv$/);
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Store: an emptied CSV must not be read as "all notes deleted"
 * ------------------------------------------------------------------ */

test('store: an externally emptied CSV keeps the in-memory records', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'kept one' });
    await t.store.create({ text: 'kept two' });
    assert.equal(t.store.getState().notes.length, 2);

    await t.writeCsv('');
    await t.store.reloadFromDisk({ silent: false, isStartup: false });
    assert.equal(t.store.getState().notes.length, 2, 'records must survive an empty file');

    /* Only a bounded number of retries may be scheduled; stop the pending timer. */
    t.store.stopWatcher();
  } finally {
    await t.cleanup();
  }
});

test('store: retries for an empty CSV are bounded, not an endless loop', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'kept' });
    await t.writeCsv('');
    for (let i = 0; i < 8; i += 1) {
      await t.store.reloadFromDisk({ silent: true, isStartup: false });
    }
    /* After the cap the counter stops growing and the data is still intact. */
    assert.equal(t.store.getState().notes.length, 1);
    assert.ok(
      t.store.emptyCsvRetries >= H.MAX_EMPTY_CSV_RETRIES,
      'the retry counter must reach the cap and stop',
    );
    t.store.stopWatcher();
  } finally {
    await t.cleanup();
  }
});

test('store: a truncated CSV at startup does not discard records it lost', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'one' });
    await t.store.create({ text: 'two' });
    await t.store.create({ text: 'three' });
    const full = await t.readCsv();

    /* Simulate a torn cloud sync: only the header plus the first data row survive. */
    const lines = full.split('\r\n').filter(Boolean);
    await t.writeCsv(lines.slice(0, 2).join('\r\n') + '\r\n');

    await t.store.reloadFromDisk({ silent: true, isStartup: false });
    const texts = t.store.getState().notes.map((n) => n.text).sort();
    assert.deepEqual(texts, ['one', 'three', 'two'], 'missing rows must be recovered from memory');
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Store: cap policy
 * ------------------------------------------------------------------ */

test('store: the cap trims the oldest non-critical item and never a critical one', async () => {
  const t = await createTempStore({ maxNotes: 10 });
  try {
    await t.store.create({ text: 'oldest normal' });
    await t.store.create({ text: 'critical one', importance: 'critical' });
    for (let i = 0; i < 8; i += 1) await t.store.create({ text: `filler ${i}` });

    assert.equal(t.store.getState().notes.length, 10);
    await t.store.create({ text: 'newest' });

    const notes = t.store.getState().notes;
    assert.equal(notes.length, 10, 'the cap must hold exactly maxNotes');
    assert.ok(notes.some((n) => n.importance === 'critical'), 'critical items must survive');
    assert.ok(!notes.some((n) => n.text === 'oldest normal'), 'the oldest normal item is trimmed');
    assert.ok(notes.some((n) => n.text === 'newest'), 'the new item must survive');
  } finally {
    await t.cleanup();
  }
});

test('store: a batch protects every item it just created', async () => {
  const t = await createTempStore({ maxNotes: 10 });
  try {
    for (let i = 0; i < 8; i += 1) await t.store.create({ text: `pre ${i}` });
    const created = await t.store.createBatch(
      Array.from({ length: 5 }, (_, i) => ({ text: `batch ${i}` })),
    );
    assert.equal(created.length, 5);

    const notes = t.store.getState().notes;
    assert.equal(notes.length, 10, 'the cap must still hold');
    for (const item of created) {
      assert.ok(
        notes.some((n) => n.id === item.id),
        `batch item ${item.text} must not be trimmed`,
      );
    }
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Store: drafts
 * ------------------------------------------------------------------ */

test('store: approving a draft whose target was deleted fails once and discards the draft', async () => {
  const t = await createTempStore();
  try {
    const note = await t.store.create({ text: 'target' });
    const draft = await t.store.addDraft({
      action: 'update',
      targetId: note.id,
      proposed: { text: 'edited' },
    });
    await t.store.remove(note.id);

    await assert.rejects(() => t.store.approveDraft(draft.draftId), /could not be applied/i);
    assert.equal(t.store.getState().drafts.length, 0, 'the dead draft must be cleaned up');
    /* A second attempt reports "not found" rather than a dead Approve button. */
    await assert.rejects(() => t.store.approveDraft(draft.draftId), /Draft not found/);
  } finally {
    await t.cleanup();
  }
});

test('store: the approval decision is captured once per call and read back', async () => {
  const t = await createTempStore();
  try {
    t.store.rememberApprovalDecision('call-1', false);
    assert.equal(t.store.resolveApprovalDecision('call-1', true), false);
    assert.equal(t.store.resolveApprovalDecision('unknown', true), true);
    assert.equal(t.store.resolveApprovalDecision('', false), false);
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Store: maintenance
 * ------------------------------------------------------------------ */

test('store: stale temp files from a killed write are swept', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sticky-notes-tmp-'));
  try {
    const stale = path.join(dir, '.sticky-notes.csv.tmp-4242-deadbeef');
    const keep = path.join(dir, 'sticky-notes.csv');
    await fs.writeFile(stale, 'partial', 'utf8');
    await fs.writeFile(keep, 'id,text\r\n', 'utf8');

    const store = new H.MasterCsvNotesAdapter(() => ({
      csvFilePath: keep,
      maxNotes: 200,
      requireDraftApproval: true,
      blockBackgroundAiWrites: true,
    }));
    await store.reloadFromDisk({ silent: true, isStartup: true });

    const left = await fs.readdir(dir);
    assert.ok(!left.includes(path.basename(stale)), 'the temp file must be removed');
    assert.ok(left.includes(path.basename(keep)), 'the CSV must be left alone');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('store: persistAll records the hash only after a successful write', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'hash check' });
    const disk = await t.readCsv();
    assert.equal(t.store.lastKnownCsv, disk, 'in-memory copy must match the file on disk');
    assert.equal(t.store.lastWrittenHash, H.sha256(disk));
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Store: legacy .md migration no longer loses files silently
 * ------------------------------------------------------------------ */

test('store: an unreadable legacy note is queued and later recovered', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sticky-notes-md-'));
  try {
    const csv = path.join(dir, 'sticky-notes.csv');
    const legacy = path.join(dir, 'Backend', 'note.md');
    await fs.mkdir(path.dirname(legacy), { recursive: true });
    /* Blank body: the parser yields nothing, so the file must be queued, not dropped. */
    await fs.writeFile(legacy, '   \n\n', 'utf8');

    const store = new H.MasterCsvNotesAdapter(() => ({
      csvFilePath: csv,
      maxNotes: 200,
      requireDraftApproval: true,
      blockBackgroundAiWrites: true,
    }));
    await store.reloadFromDisk({ silent: true, isStartup: true });

    assert.deepEqual(store.markdownPending, [path.join('Backend', 'note.md')]);
    const meta = JSON.parse(await fs.readFile(path.join(dir, '.state', 'meta.json'), 'utf8'));
    assert.equal(meta.markdownPending.length, 1, 'the queue must be persisted to meta.json');

    /* The file becomes readable later; the next startup must recover it. */
    await fs.writeFile(legacy, 'recovered body text', 'utf8');
    await store.reloadFromDisk({ silent: true, isStartup: true });

    assert.equal(store.markdownPending.length, 0, 'the queue must drain');
    const texts = store.getState().notes.map((n) => n.text);
    assert.ok(texts.includes('recovered body text'), 'the recovered note must appear');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/* ------------------------------------------------------------------ *
 * Store: export filename safety
 * ------------------------------------------------------------------ */

test('store: export filenames cannot traverse or inject headers', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'x', project: '../../etc/passwd' });
    const out = t.store.exportProjectCsv('../../etc/passwd', 'all');
    assert.ok(!out.filename.includes('/'), 'no path separators allowed');
    assert.ok(!out.filename.includes('\\'), 'no path separators allowed');
    assert.ok(!out.filename.includes('"'), 'no quotes allowed');
  } finally {
    await t.cleanup();
  }
});

/* ------------------------------------------------------------------ *
 * Security & data-integrity hardening
 * ------------------------------------------------------------------ */

test('store: create with an existing id does not overwrite the existing record', async () => {
  const t = await createTempStore();
  try {
    const orig = await t.store.create({ id: 'keep-me', text: 'original note' });
    const second = await t.store.create({ id: 'keep-me', text: 'replacement attempt' });
    assert.notEqual(second.id, orig.id);
    assert.equal(t.store.get(orig.id).text, 'original note');
    assert.equal(t.store.getState().notes.length, 2);
  } finally {
    await t.cleanup();
  }
});

test('store: a corrupt-header CSV at startup preserves journal.json instead of wiping it', async () => {
  const t = await createTempStore();
  try {
    await t.store.create({ text: 'must survive' });
    await t.writeCsv('not_a_valid_header,foo\r\n1,2\r\n');

    const reloaded = new H.MasterCsvNotesAdapter(() => t.config);
    await reloaded.reloadFromDisk({ silent: true, isStartup: true });
    const texts = reloaded.getState().notes.map((n) => n.text);
    assert.deepEqual(texts, ['must survive']);

    const cache = JSON.parse(await fs.readFile(t.store.getPaths().cachePath, 'utf8'));
    assert.equal(cache.records.length, 1, 'journal cache must remain intact');
  } finally {
    await t.cleanup();
  }
});

test('store: approval decision is consumed once per callId', async () => {
  const t = await createTempStore();
  try {
    t.store.rememberApprovalDecision('call-once', false);
    assert.equal(t.store.resolveApprovalDecision('call-once', true), false);
    assert.equal(t.store.resolveApprovalDecision('call-once', true), true);
  } finally {
    await t.cleanup();
  }
});

test('isRequestRejected: rejects non-loopback or cross-origin requests when connection is absent', () => {
  const fakeRes = { statusCode: 200, ended: false, end() { this.ended = true; } };
  const fakeCtx = { get: () => null };
  assert.equal(
    H.isRequestRejected(fakeCtx, { socket: { remoteAddress: '192.168.1.50' }, headers: {} }, fakeRes),
    true,
  );
  assert.equal(fakeRes.statusCode, 403);

  const crossOriginRes = { statusCode: 200, ended: false, end() { this.ended = true; } };
  assert.equal(
    H.isRequestRejected(
      fakeCtx,
      { socket: { remoteAddress: '127.0.0.1' }, headers: { host: '127.0.0.1:3000', origin: 'https://evil.example' } },
      crossOriginRes,
    ),
    true,
  );
  assert.equal(crossOriginRes.statusCode, 403);

  const okRes = { statusCode: 200, ended: false, end() { this.ended = true; } };
  assert.equal(
    H.isRequestRejected(
      fakeCtx,
      { socket: { remoteAddress: '127.0.0.1' }, headers: { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' } },
      okRes,
    ),
    false,
  );
});

if (process.platform === 'win32') {
  test('openPathOnHostOs: refuses Windows shell metacharacters and leading flags', async () => {
    await assert.rejects(() => H.openPathOnHostOs('C:\\notes\\a&calc.csv'), /unsafe path/i);
    await assert.rejects(() => H.openPathOnHostOs('C:\\notes\\!TEMP!\\a.csv'), /unsafe path/i);
    await assert.rejects(() => H.openPathOnHostOs('/c calc'), /unsafe path/i);
    await assert.rejects(() => H.openPathOnHostOs(''), /unsafe path/i);
  });
}