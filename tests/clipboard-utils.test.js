import assert from 'node:assert/strict';
import test from 'node:test';

import { readClipboardText, writeClipboardText } from '../src/main/clipboard-utils.js';

test('readClipboardText reads and normalizes clipboard text', async () => {
  const clipboardApi = { readText: async () => '  hello  ' };
  assert.equal(await readClipboardText('clipboard', { clipboardApi, platform: 'linux' }), 'hello');
});

test('readClipboardText reads Linux selection via clipboard.selection', async () => {
  let selectionReads = 0;
  let clipboardReads = 0;
  const clipboardApi = {
    readText: async () => { clipboardReads += 1; return 'clipboard'; },
    selection: { readText: async () => { selectionReads += 1; return '  selected  '; } },
  };
  assert.equal(await readClipboardText('selection', { clipboardApi, platform: 'linux' }), 'selected');
  assert.equal(selectionReads, 1);
  assert.equal(clipboardReads, 0);
});

test('readClipboardText falls back to clipboard on non-Linux selection', async () => {
  let clipboardReads = 0;
  const clipboardApi = {
    readText: async () => { clipboardReads += 1; return 'clipboard'; },
    selection: { readText: async () => 'selection' },
  };
  assert.equal(await readClipboardText('selection', { clipboardApi, platform: 'win32' }), 'clipboard');
  assert.equal(clipboardReads, 1);
});

test('readClipboardText returns empty string on read failure', async () => {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const clipboardApi = { readText: async () => { throw new Error('nope'); } };
    assert.equal(await readClipboardText('clipboard', { clipboardApi, platform: 'linux' }), '');
    assert.match(warnings[0], /Failed to read clipboard/);
  } finally {
    console.warn = originalWarn;
  }
});

test('writeClipboardText writes normalized text and rejects empty input', async () => {
  const writes = [];
  const clipboardApi = { writeText: async (text) => { writes.push(text); } };
  assert.equal(await writeClipboardText('  hello  ', { clipboardApi }), 'hello');
  assert.deepEqual(writes, ['hello']);
  await assert.rejects(() => writeClipboardText('   ', { clipboardApi }), /Clipboard text is empty/);
});
