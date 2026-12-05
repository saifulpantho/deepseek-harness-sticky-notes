/**
 * Client-side regression tests for the pure helpers in client.js.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { loadClient } from './harness.mjs';

const C = loadClient();

function key(overrides = {}) {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ *
 * Shortcut parsing: a stored value must always require a modifier
 * ------------------------------------------------------------------ */

test('parseShortcut: rejects a bare key, which used to swallow that letter globally', () => {
  assert.equal(C.parseShortcut('n'), null);
  assert.equal(C.parseShortcut('N'), null);
  assert.equal(C.parseShortcut(''), null);
  assert.equal(C.parseShortcut('   '), null);
});

test('parseShortcut: rejects modifier-only and unknown-token values', () => {
  assert.equal(C.parseShortcut('Ctrl'), null);
  assert.equal(C.parseShortcut('Alt+Shift'), null);
  assert.equal(C.parseShortcut('Hyper+N'), null);
  assert.equal(C.parseShortcut('Alt+Foo+N'), null);
});

test('parseShortcut: accepts real combinations and normalises case', () => {
  assert.deepEqual(C.parseShortcut('Alt+Shift+N'), { keyToken: 'n', modifiers: ['alt', 'shift'] });
  assert.deepEqual(C.parseShortcut('alt+shift+n'), { keyToken: 'n', modifiers: ['alt', 'shift'] });
  assert.deepEqual(C.parseShortcut('Ctrl+Alt+N'), { keyToken: 'n', modifiers: ['ctrl', 'alt'] });
  assert.deepEqual(C.parseShortcut('Cmd+N'), { keyToken: 'n', modifiers: ['cmd'] });
});

/* ------------------------------------------------------------------ *
 * Shortcut matching
 * ------------------------------------------------------------------ */

test('matchesShortcut: a stored bare key never matches a plain keystroke', () => {
  const plainN = key({ key: 'n', code: 'KeyN' });
  assert.equal(C.matchesShortcut(plainN, 'n'), false);
  assert.equal(C.matchesShortcut(plainN, 'N'), false);
});

test('matchesShortcut: the default Alt+Shift+N matches, plain typing does not', () => {
  const combo = key({ key: 'N', code: 'KeyN', altKey: true, shiftKey: true });
  assert.equal(C.matchesShortcut(combo, 'Alt+Shift+N'), true);
  assert.equal(C.matchesShortcut(key({ key: 'n', code: 'KeyN' }), 'Alt+Shift+N'), false);
  assert.equal(
    C.matchesShortcut(key({ key: 'n', code: 'KeyN', altKey: true }), 'Alt+Shift+N'),
    false,
    'shift is required by the shortcut',
  );
});

test('matchesShortcut: a different modifier set does not match', () => {
  const altShift = key({ key: 'N', code: 'KeyN', altKey: true, shiftKey: true });
  assert.equal(C.matchesShortcut(altShift, 'Ctrl+Shift+N'), false);
  const ctrlShift = key({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true });
  assert.equal(C.matchesShortcut(ctrlShift, 'Ctrl+Shift+N'), true);
  assert.equal(C.matchesShortcut(ctrlShift, 'Alt+Shift+N'), false);
});

test('eventKeyMatches: physical code wins for shifted digits and non-Latin layouts', () => {
  /* Shift+1 reports key "!" but code "Digit1". */
  assert.equal(C.eventKeyMatches(key({ key: '!', code: 'Digit1' }), '1'), true);
  /* A Cyrillic layout reports key "т" but code "KeyN". */
  assert.equal(C.eventKeyMatches(key({ key: 'т', code: 'KeyN' }), 'n'), true);
  /* Falls back to e.key when no code is available. */
  assert.equal(C.eventKeyMatches(key({ key: 'n' }), 'n'), true);
  assert.equal(C.eventKeyMatches(key({ key: 'm', code: 'KeyM' }), 'n'), false);
});

test('isEditableTarget: fields are recognised so shortcuts do not eat typing', () => {
  assert.equal(C.isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(C.isEditableTarget({ tagName: 'textarea' }), true);
  assert.equal(C.isEditableTarget({ tagName: 'SELECT' }), true);
  assert.equal(C.isEditableTarget({ isContentEditable: true }), true);
  assert.equal(C.isEditableTarget({ tagName: 'DIV' }), false);
  assert.equal(C.isEditableTarget(null), false);
  assert.equal(C.isEditableTarget(undefined), false);
});

test('shortcutAllowsTyping: plain shortcuts are suppressed inside a field, Ctrl ones are not', () => {
  const plain = key({ key: 'N', code: 'KeyN', altKey: true, shiftKey: true });
  assert.equal(C.shortcutAllowsTyping(plain, true), false);
  const withCtrl = key({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true });
  assert.equal(C.shortcutAllowsTyping(withCtrl, true), true);
  assert.equal(C.shortcutAllowsTyping(plain, false), true);
});

test('isPrimaryShortcutEvent: fires on Ctrl/Cmd+Shift+N only', () => {
  assert.equal(
    C.isPrimaryShortcutEvent(key({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true }), false),
    true,
  );
  assert.equal(
    C.isPrimaryShortcutEvent(key({ key: 'N', code: 'KeyN', metaKey: true, shiftKey: true }), false),
    true,
    'Cmd+Shift+N must work on macOS',
  );
  assert.equal(C.isPrimaryShortcutEvent(key({ key: 'n', code: 'KeyN' }), false), false);
  assert.equal(
    C.isPrimaryShortcutEvent(key({ key: 'N', code: 'KeyN', ctrlKey: true }), false),
    false,
    'shift is required',
  );
});

test('isPrimaryShortcutEvent: Ctrl+Alt+Shift+N no longer hijacks', () => {
  assert.equal(
    C.isPrimaryShortcutEvent(
      key({ key: 'N', code: 'KeyN', ctrlKey: true, altKey: true, shiftKey: true }),
      false,
    ),
    false,
  );
});

test('isPrimaryShortcutEvent: does not fire while typing a plain letter in a field', () => {
  /* A plain "n" keystroke in a textarea must never open the panel. */
  assert.equal(
    C.isPrimaryShortcutEvent(key({ key: 'n', code: 'KeyN' }), true),
    false,
  );
  /* Ctrl+Shift+N from a focused field is still allowed: it cannot type a character. */
  assert.equal(
    C.isPrimaryShortcutEvent(key({ key: 'N', code: 'KeyN', ctrlKey: true, shiftKey: true }), true),
    true,
  );
});

/* ------------------------------------------------------------------ *
 * Fallback cap: mirrors the host policy instead of trimming by position
 * ------------------------------------------------------------------ */

test('trimToCap: never trims a critical item, and drops the oldest non-critical first', () => {
  const items = [
    { id: 'crit', importance: 'critical', starred: true, updatedAt: 1 },
    { id: 'old', importance: 'normal', starred: false, updatedAt: 2 },
    { id: 'mid', importance: 'normal', starred: false, updatedAt: 3 },
    { id: 'new', importance: 'normal', starred: false, updatedAt: 4 },
  ];
  const { kept, dropped } = C.trimToCap(items, 3, []);
  assert.deepEqual(
    kept.map((n) => n.id),
    ['crit', 'mid', 'new'],
    'kept order must follow the input order',
  );
  assert.deepEqual(
    dropped.map((n) => n.id),
    ['old'],
  );
});

test('trimToCap: starred beats unstarred before age is considered', () => {
  const items = [
    { id: 'a', importance: 'normal', starred: false, updatedAt: 10 },
    { id: 'b', importance: 'normal', starred: true, updatedAt: 1 },
    { id: 'c', importance: 'normal', starred: false, updatedAt: 9 },
  ];
  const { kept } = C.trimToCap(items, 2, []);
  assert.ok(kept.some((n) => n.id === 'b'), 'the starred item must survive');
  assert.ok(kept.some((n) => n.id === 'a'), 'the newest unstarred item must survive');
});

test('trimToCap: protected ids are always kept, even when they are the oldest', () => {
  const items = [
    { id: 'old', importance: 'normal', starred: false, updatedAt: 1 },
    { id: 'mid', importance: 'normal', starred: false, updatedAt: 2 },
    { id: 'new', importance: 'normal', starred: false, updatedAt: 3 },
  ];
  const { kept, dropped } = C.trimToCap(items, 2, ['old']);
  assert.ok(kept.some((n) => n.id === 'old'), 'a protected id must never be trimmed');
  assert.equal(kept.length, 2);
  assert.deepEqual(
    dropped.map((n) => n.id),
    ['mid'],
  );
});

test('trimToCap: a batch larger than the cap keeps every protected id', () => {
  const items = [
    { id: 'x1', importance: 'normal', starred: false, updatedAt: 10 },
    { id: 'x2', importance: 'normal', starred: false, updatedAt: 11 },
    { id: 'x3', importance: 'normal', starred: false, updatedAt: 12 },
    { id: 'pre1', importance: 'normal', starred: false, updatedAt: 1 },
    { id: 'pre2', importance: 'normal', starred: false, updatedAt: 2 },
  ];
  const { kept } = C.trimToCap(items, 3, ['x1', 'x2', 'x3']);
  assert.equal(kept.length, 3);
  for (const id of ['x1', 'x2', 'x3']) {
    assert.ok(kept.some((n) => n.id === id), `${id} must survive its own creation`);
  }
});

test('trimToCap: no trimming happens at or below the cap', () => {
  const items = [{ id: 'a', importance: 'normal', starred: false, updatedAt: 1 }];
  const { kept, dropped } = C.trimToCap(items, 5, []);
  assert.equal(kept.length, 1);
  assert.equal(dropped.length, 0);
});

/* ------------------------------------------------------------------ *
 * Fallback entry shape
 * ------------------------------------------------------------------ */

test('makeLocalEntry: fills the documented defaults', () => {
  const entry = C.makeLocalEntry({ text: 'hello' });
  assert.equal(entry.kind, 'note');
  assert.equal(entry.text, 'hello');
  assert.equal(entry.importance, 'normal');
  assert.equal(entry.dueDate, '');
  assert.equal(entry.completed, false);
  assert.equal(entry.revision, 1);
  assert.ok(entry.id.startsWith('n'));
  assert.ok(Number.isFinite(entry.createdAt));
});

test('makeLocalEntry: respects explicit task fields', () => {
  const entry = C.makeLocalEntry({
    kind: 'task',
    text: 'do it',
    dueDate: '2026-12-05',
    importance: 'critical',
    starred: true,
    completed: true,
  });
  assert.equal(entry.kind, 'task');
  assert.equal(entry.dueDate, '2026-12-05');
  assert.equal(entry.importance, 'critical');
  assert.equal(entry.starred, true);
  assert.equal(entry.completed, true);
  assert.ok(entry.completedAt > 0);
});