import assert from 'node:assert/strict';
import test from 'node:test';

import { configurePasswordStore, createCaptureProtectionCodec, shouldUseKeyring } from '../src/main/capture-protection.js';

test('shouldUseKeyring is opt-in, Linux-only, and disabled in safe/smoke modes', () => {
  assert.equal(shouldUseKeyring({ keyringEnabled: false }, { platform: 'linux' }), false);
  assert.equal(shouldUseKeyring({}, { platform: 'linux' }), false);
  assert.equal(shouldUseKeyring({ keyringEnabled: true }, { platform: 'linux' }), true);
  assert.equal(shouldUseKeyring({ keyringEnabled: true }, { platform: 'win32' }), false);
  assert.equal(shouldUseKeyring({ keyringEnabled: true }, { platform: 'linux', safeMode: true }), false);
  assert.equal(shouldUseKeyring({ keyringEnabled: true }, { platform: 'linux', uiSmokeTest: true }), false);
});

test('configurePasswordStore forces basic only for Linux when keyring is disabled', () => {
  const calls = [];
  const commandLine = { appendSwitch: (...args) => calls.push(args) };
  assert.equal(configurePasswordStore({ useKeyring: false, platform: 'linux', commandLine }), true);
  assert.deepEqual(calls, [['password-store', 'basic']]);

  const noCalls = [];
  const noop = { appendSwitch: (...args) => noCalls.push(args) };
  assert.equal(configurePasswordStore({ useKeyring: true, platform: 'linux', commandLine: noop }), false);
  assert.equal(configurePasswordStore({ useKeyring: false, platform: 'darwin', commandLine: noop }), false);
  assert.deepEqual(noCalls, []);
});

test('createCaptureProtectionCodec never touches safeStorage when keyring is disabled', async () => {
  const storage = {
    isEncryptionAvailableAsync: async () => { throw new Error('must not be called'); },
    isAsyncEncryptionAvailable: async () => { throw new Error('must not be called'); },
    getSelectedStorageBackend: () => { throw new Error('must not be called'); },
    encryptStringAsync: async () => { throw new Error('must not be called'); },
    decryptStringAsync: async () => { throw new Error('must not be called'); },
  };
  assert.equal(await createCaptureProtectionCodec({ useKeyring: false, storage }), null);
});

test('createCaptureProtectionCodec uses async safeStorage when explicitly enabled', async () => {
  const storage = {
    isEncryptionAvailableAsync: async () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptStringAsync: async (text) => Buffer.from(`enc:${text}`),
    decryptStringAsync: async (buf) => Buffer.from(buf).toString('utf8').replace(/^enc:/, ''),
  };
  const codec = await createCaptureProtectionCodec({ useKeyring: true, storage });
  assert.ok(codec);
  assert.equal(codec.name, 'gnome_libsecret');
  const encrypted = await codec.encrypt('secret');
  assert.equal(await codec.decrypt(encrypted), 'secret');
});

test('createCaptureProtectionCodec rejects unsafe backends and errors', async () => {
  const basic = {
    isEncryptionAvailableAsync: async () => true,
    getSelectedStorageBackend: () => 'basic_text',
    encryptStringAsync: async () => Buffer.from('x'),
    decryptStringAsync: async () => 'x',
  };
  assert.equal(await createCaptureProtectionCodec({ useKeyring: true, storage: basic }), null);

  const broken = {
    isEncryptionAvailableAsync: async () => { throw new Error('boom'); },
    getSelectedStorageBackend: () => 'gnome_libsecret',
  };
  assert.equal(await createCaptureProtectionCodec({ useKeyring: true, storage: broken }), null);
});
