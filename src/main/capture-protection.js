const UNSAFE_BACKENDS = new Set(['basic_text', 'unknown']);

async function defaultStorage() {
  const electron = await import('electron');
  return electron.safeStorage;
}

export function shouldUseKeyring(settings = {}, { safeMode = false, uiSmokeTest = false, platform = process.platform } = {}) {
  return settings.keyringEnabled === true && !safeMode && !uiSmokeTest && platform === 'linux';
}

export function configurePasswordStore({ useKeyring = false, platform = process.platform, commandLine } = {}) {
  if (platform !== 'linux' || useKeyring) return false;
  const target = commandLine ?? globalThis.process?.electronApp?.commandLine;
  if (!target?.appendSwitch) return false;
  target.appendSwitch('password-store', 'basic');
  return true;
}

export async function createCaptureProtectionCodec({ useKeyring = false, storage } = {}) {
  if (!useKeyring) return null;
  try {
    const safeStorage = storage ?? await defaultStorage();
    const available = typeof safeStorage.isEncryptionAvailableAsync === 'function'
      ? await safeStorage.isEncryptionAvailableAsync()
      : await safeStorage.isAsyncEncryptionAvailable();
    if (!available) return null;
    const backend = typeof safeStorage.getSelectedStorageBackend === 'function' ? safeStorage.getSelectedStorageBackend() : 'unknown';
    if (UNSAFE_BACKENDS.has(backend)) return null;
    return {
      name: backend,
      encrypt: (plainText) => safeStorage.encryptStringAsync(plainText),
      decrypt: (encrypted) => safeStorage.decryptStringAsync(encrypted),
    };
  } catch (error) {
    console.warn('[ChatDesk] Capture history encryption unavailable:', error.message);
    return null;
  }
}
