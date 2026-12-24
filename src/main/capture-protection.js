import { app, safeStorage } from 'electron';

const UNSAFE_BACKENDS = new Set(['basic_text', 'unknown']);

export function shouldUseKeyring(settings, { safeMode = false, uiSmokeTest = false, platform = process.platform } = {}) {
  return settings.keyringEnabled === true && !safeMode && !uiSmokeTest && platform === 'linux';
}

export function configurePasswordStore(useKeyring) {
  if (!useKeyring) app.commandLine.appendSwitch('password-store', 'basic');
}

export async function createCaptureProtectionCodec({ useKeyring, storage = safeStorage }) {
  if (!useKeyring) return null;
  try {
    if (!(await storage.isAsyncEncryptionAvailable())) return null;
    const backend = storage.getSelectedStorageBackend();
    if (UNSAFE_BACKENDS.has(backend)) return null;
    return {
      name: backend,
      encrypt: (plainText) => storage.encryptStringAsync(plainText),
      decrypt: (encrypted) => storage.decryptStringAsync(encrypted),
    };
  } catch (error) {
    console.warn('[ChatDesk] Capture history encryption unavailable:', error.message);
    return null;
  }
}
