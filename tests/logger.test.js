import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { formatShellConsoleError, sanitizeUrlForLog } from '../src/main/logger.js';

test('removes query strings and fragments from logged URLs', () => {
  assert.equal(sanitizeUrlForLog('https://chatgpt.com/c/abc?secret=yes#part'), 'https://chatgpt.com/c/abc');
  assert.equal(sanitizeUrlForLog('not a url'), '<invalid-url>');
});

test('formats shell renderer console errors from the Electron 45 event object', () => {
  assert.equal(formatShellConsoleError({ level: 'error', message: 'boom' }), '[ChatDesk] Shell renderer: boom');
  for (const event of [
    { level: 'warning', message: 'careful' },
    { level: 'info', message: 'hello' },
    { level: 'debug', message: 'trace' },
    { level: 'error' },
    { level: 'error', message: 42 },
    null,
  ]) assert.equal(formatShellConsoleError(event), null);
});

test('console-message listener uses the single-event Electron 45 signature', () => {
  const main = fs.readFileSync(new URL('../src/main/index.js', import.meta.url), 'utf8');
  assert.match(main, /webContents\.on\('console-message', \(event\) => \{\s*const line = formatShellConsoleError\(event\);/);
  assert.doesNotMatch(main, /console-message', \(_event, details\)/);
});
