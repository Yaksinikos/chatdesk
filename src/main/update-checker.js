import { compareVersions } from './version-utils.js';

const LATEST_RELEASE_API = 'https://api.github.com/repos/MilMit/chatdesk-linux/releases/latest';
const RELEASES_URL = 'https://github.com/MilMit/chatdesk-linux/releases';
const FETCH_TIMEOUT_MS = 8_000;

export class UpdateCheckError extends Error {
  constructor(message, { status = 0, category = 'network' } = {}) {
    super(message);
    this.name = 'UpdateCheckError';
    this.status = status;
    this.category = category;
  }
}

function categoryForStatus(status) {
  if (status === 403 || status === 429) return 'rate-limited';
  if (status >= 500) return 'server-error';
  return 'network';
}

function supportedAssets(assets) {
  return (Array.isArray(assets) ? assets : [])
    .filter((asset) => /\.(AppImage|deb)$/i.test(asset?.name ?? ''))
    .map((asset) => ({ name: asset.name, url: asset.browser_download_url, size: asset.size ?? 0 }));
}

export async function checkForUpdates(currentVersion, { fetchImpl } = {}) {
  const fetch = fetchImpl ?? (await import('electron')).net.fetch;
  let response;
  try {
    response = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': `ChatDesk-Linux/${currentVersion}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    const category = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'network';
    throw new UpdateCheckError(`GitHub release check failed: ${error.message}`, { category });
  }
  if (response.status === 404) return { status: 'none', message: 'No published release was found yet.', url: RELEASES_URL, assets: [] };
  if (!response.ok) throw new UpdateCheckError(`GitHub returned HTTP ${response.status}`, {
    status: response.status,
    category: categoryForStatus(response.status),
  });
  const release = await response.json();
  const latestVersion = String(release.tag_name ?? '').replace(/^v/i, '');
  if (!latestVersion) throw new UpdateCheckError('The release did not contain a version tag.', {
    status: response.status,
    category: 'invalid-release',
  });
  return {
    status: compareVersions(latestVersion, currentVersion) > 0 ? 'available' : 'current',
    currentVersion,
    latestVersion,
    name: release.name || `v${latestVersion}`,
    url: release.html_url || RELEASES_URL,
    changelog: String(release.body || '').slice(0, 6000),
    publishedAt: release.published_at || '',
    assets: supportedAssets(release.assets),
  };
}
