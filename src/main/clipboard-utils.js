const MAX_CLIPBOARD_TEXT = 20_000;

function normalizeClipboardText(value) {
  return String(value ?? '').trim().slice(0, MAX_CLIPBOARD_TEXT);
}

export async function readClipboardText(
  source = 'clipboard',
  { clipboardApi, platform = process.platform } = {},
) {
  if (!clipboardApi) return '';
  const wantsSelection = source === 'selection' && platform === 'linux';
  try {
    const value = wantsSelection && clipboardApi.selection?.readText
      ? await clipboardApi.selection.readText()
      : await clipboardApi.readText();
    return normalizeClipboardText(value);
  } catch (error) {
    const label = wantsSelection ? 'selection' : 'clipboard';
    console.warn(`[ChatDesk] Failed to read ${label}:`, error.message);
    return '';
  }
}

export async function writeClipboardText(value, { clipboardApi } = {}) {
  const text = normalizeClipboardText(value);
  if (!text) throw new Error('Clipboard text is empty.');
  if (!clipboardApi?.writeText) throw new Error('Clipboard API unavailable.');
  await clipboardApi.writeText(text);
  return text;
}
