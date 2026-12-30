import { WebContentsView } from 'electron';
import { computeActivityBounds, ACTIVITY_WIDTH } from './activity-bounds.js';
import { activityWindowHeight, isTerminalDownload, shouldShowActivity } from './activity-state.js';

const COMPLETED_LIFETIME_MS = 6500;
const FAILED_LIFETIME_MS = 9000;
const CONNECTING_DELAY_MS = 900;
const CONNECTED_LIFETIME_MS = 1800;

export class ActivityWindow {
  constructor({ parent, htmlPath, preloadPath, iconPath, safeMode = false, getSettings, getDark, getLanguage, getProfile }) {
    this.parent = parent;
    this.htmlPath = htmlPath;
    this.preloadPath = preloadPath;
    this.iconPath = iconPath;
    this.safeMode = safeMode;
    this.getSettings = getSettings;
    this.getDark = getDark;
    this.getLanguage = getLanguage;
    this.getProfile = getProfile;
    this.view = null;
    this.downloads = new Map();
    this.connection = null;
    this.toast = null;
    this.suppressed = true;
    this.loaded = false;
    this.connectingTimer = null;
    this.connectionTimer = null;
    this.toastTimer = null;
    this.downloadTimers = new Map();
  }

  isSender(sender) {
    return Boolean(this.view && !this.view.webContents.isDestroyed() && sender === this.view.webContents);
  }

  #settings() {
    return this.getSettings?.() ?? {};
  }

  #enabled() {
    return !this.safeMode && this.#settings().activityPopups !== false;
  }

  #ensureView() {
    if (this.view && !this.view.webContents.isDestroyed()) return this.view;
    if (!this.parent || this.parent.isDestroyed()) return null;
    const view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        webSecurity: true,
        preload: this.preloadPath,
      },
    });
    this.view = view;
    view.setBackgroundColor('#00000000');
    view.setVisible(false);
    this.parent.contentView.addChildView(view);
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    view.webContents.on('will-navigate', (event) => event.preventDefault());
    view.webContents.on('preload-error', (_event, preloadPath, error) => {
      console.error(`[ChatDesk] Activity preload failed: ${preloadPath}`, error);
    });
    view.webContents.once('did-finish-load', () => {
      if (this.view !== view) return;
      this.loaded = true;
      this.#pushState();
    });
    view.webContents.on('destroyed', () => {
      if (this.view !== view) return;
      this.view = null;
      this.loaded = false;
    });
    void view.webContents.loadFile(this.htmlPath);
    return view;
  }

  #visibleDownloads() {
    return [...this.downloads.values()]
      .sort((a, b) => {
        const activeDifference = Number(b.state === 'progressing') - Number(a.state === 'progressing');
        return activeDifference || String(b.startedAt).localeCompare(String(a.startedAt));
      })
      .slice(0, 3);
  }

  #payload() {
    const settings = this.#settings();
    return {
      animations: settings.motionMode !== 'off' && settings.animations !== false && !this.safeMode,
      motionMode: settings.motionMode || 'system',
      dark: this.getDark?.() !== false,
      language: this.getLanguage?.() || 'en',
      profile: this.getProfile?.() || null,
      downloads: this.#visibleDownloads(),
      hiddenDownloadCount: Math.max(0, this.downloads.size - 3),
      connection: settings.connectionActivity === false ? null : this.connection,
      toast: this.toast,
    };
  }

  #hasContent(payload = this.#payload()) {
    return shouldShowActivity({
      enabled: this.#enabled(),
      suppressed: this.suppressed || !this.parent?.isVisible() || this.parent?.isMinimized(),
      downloadCount: payload.downloads.length,
      hasConnection: Boolean(payload.connection),
      hasToast: Boolean(payload.toast),
    });
  }

  #pushState() {
    const payload = this.#payload();
    if (!this.#hasContent(payload)) {
      this.hide();
      return;
    }
    const view = this.#ensureView();
    if (!view) return;
    const height = activityWindowHeight({
      downloadCount: payload.downloads.length,
      hasConnection: Boolean(payload.connection),
      hasToast: Boolean(payload.toast),
    });
    const bounds = view.getBounds();
    if (bounds.height !== height || bounds.width !== ACTIVITY_WIDTH) {
      view.setBounds({ ...bounds, width: ACTIVITY_WIDTH, height });
    }
    this.reposition();
    if (this.loaded) view.webContents.send('activity:state', payload);
    view.setVisible(true);
  }

  updateSettings() {
    this.#pushState();
  }

  setSuppressed(value) {
    this.suppressed = value === true;
    this.#pushState();
  }

  setConnection(state, message = '') {
    clearTimeout(this.connectingTimer);
    clearTimeout(this.connectionTimer);
    this.connectingTimer = null;
    this.connectionTimer = null;

    if (!state || state === 'idle') {
      this.connection = null;
      this.#pushState();
      return;
    }

    if (state === 'connecting') {
      if (this.#settings().connectionActivity === false) return;
      this.connectingTimer = setTimeout(() => {
        this.connection = { state, message: message || 'Connecting to ChatGPT…' };
        this.#pushState();
      }, CONNECTING_DELAY_MS);
      return;
    }

    this.connection = { state, message };
    this.#pushState();
    if (state === 'connected') {
      this.connectionTimer = setTimeout(() => {
        this.connection = null;
        this.#pushState();
      }, CONNECTED_LIFETIME_MS);
    }
  }

  showToast(message, { type = 'info', duration = 3400, actionLabel = '', action = '' } = {}) {
    if (!message) return;
    clearTimeout(this.toastTimer);
    this.toast = { message: String(message), type, actionLabel, action };
    this.#pushState();
    if (duration > 0) {
      this.toastTimer = setTimeout(() => {
        this.toast = null;
        this.#pushState();
      }, duration);
    }
  }

  dismissToast() {
    clearTimeout(this.toastTimer);
    this.toast = null;
    this.#pushState();
  }

  updateDownload(item) {
    if (!item?.id) return;
    clearTimeout(this.downloadTimers.get(item.id));
    this.downloadTimers.delete(item.id);
    this.downloads.set(item.id, { ...item });
    this.#pushState();

    if (isTerminalDownload(item) && this.#settings().autoHideCompletedDownloads !== false) {
      const delay = item.state === 'completed' ? COMPLETED_LIFETIME_MS : FAILED_LIFETIME_MS;
      const timer = setTimeout(() => this.dismissDownload(item.id), delay);
      this.downloadTimers.set(item.id, timer);
    }
  }

  dismissDownload(id) {
    clearTimeout(this.downloadTimers.get(id));
    this.downloadTimers.delete(id);
    this.downloads.delete(id);
    this.#pushState();
  }

  showNow() {
    this.suppressed = false;
    this.#pushState();
  }

  bringToFront() {
    if (!this.view || !this.parent || this.parent.isDestroyed()) return;
    this.parent.contentView.removeChildView(this.view);
    this.parent.contentView.addChildView(this.view);
  }

  reposition() {
    if (!this.view || this.view.webContents.isDestroyed() || !this.parent || this.parent.isDestroyed()) return;
    const { width, height } = this.view.getBounds();
    const { width: parentWidth, height: parentHeight } = this.parent.getContentSize();
    this.view.setBounds(computeActivityBounds({ parentWidth, parentHeight, width, height }));
  }

  hide() {
    if (this.view && !this.view.webContents.isDestroyed()) this.view.setVisible(false);
  }

  destroy() {
    clearTimeout(this.connectingTimer);
    clearTimeout(this.connectionTimer);
    clearTimeout(this.toastTimer);
    for (const timer of this.downloadTimers.values()) clearTimeout(timer);
    this.downloadTimers.clear();
    if (!this.view) return;
    const view = this.view;
    this.view = null;
    this.loaded = false;
    try { if (!this.parent?.isDestroyed()) this.parent.contentView.removeChildView(view); } catch {}
    try { if (!view.webContents.isDestroyed()) view.webContents.close(); } catch {}
  }
}
