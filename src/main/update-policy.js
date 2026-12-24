import { ALLOWED_UPDATE_CHECK_CATEGORIES } from './settings-store.js';

export const UPDATE_STARTUP_DELAY_MS = 15_000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_BACKOFF_MS = 24 * HOUR_MS;
const PAUSE_AFTER_FAILURES = 3;
const MAX_RECORDED_FAILURES = 5;
const FAILURE_CATEGORIES = new Set([...ALLOWED_UPDATE_CHECK_CATEGORIES].filter(Boolean));

export function shouldFetchGitHub({ settings = {}, safeMode = false, uiSmokeTest = false, manual = false } = {}) {
  if (safeMode || uiSmokeTest || settings.githubFetchEnabled === false) return false;
  return manual || settings.autoCheckUpdates !== false;
}

export function nextUpdateCheckDelay({
  now = Date.now(),
  lastAttemptAt = '',
  intervalHours = 24,
  failures = 0,
  category = '',
  startupDelayMs = UPDATE_STARTUP_DELAY_MS,
} = {}) {
  const intervalMs = Math.max(1, Number(intervalHours) || 24) * HOUR_MS;
  const last = Date.parse(lastAttemptAt || '');
  if (!Number.isFinite(last)) return startupDelayMs;

  const failureCount = Math.max(0, Number(failures) || 0);
  const paused = category === 'rate-limited' || failureCount >= PAUSE_AFTER_FAILURES;
  const cooldownMs = failureCount > 0 || category
    ? (paused ? intervalMs : Math.min(startupDelayMs * 2 ** failureCount, intervalMs, MAX_BACKOFF_MS))
    : intervalMs;
  return Math.max(startupDelayMs, cooldownMs - (now - last));
}

export function recordUpdateCheckResult({ ok = false, category = '', failures = 0, now = new Date().toISOString() } = {}) {
  return {
    ...(ok ? { lastUpdateCheckAt: now } : {}),
    lastUpdateCheckAttemptAt: now,
    lastUpdateCheckCategory: ok ? '' : (FAILURE_CATEGORIES.has(category) ? category : 'network'),
    updateCheckFailures: ok ? 0 : Math.min(MAX_RECORDED_FAILURES, Math.max(0, Number(failures) || 0) + 1),
  };
}

export function updateFailureLogKey({ category = 'network', failures = 0 } = {}) {
  const kind = FAILURE_CATEGORIES.has(category) ? category : 'network';
  return `${kind}:${failures >= PAUSE_AFTER_FAILURES ? 'paused' : 'active'}`;
}
