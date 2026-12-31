// Electron main process for Crypt Skirmish (Steam Desktop Wrapper: Windows, macOS, Linux / Steam Deck).
// Serves `dist-steam/` over a privileged `app://crypt-skirmish/` protocol so ES modules, Web Audio,
// GLB models, and persistent localStorage behave identically to HTTPS with zero file:// CORS issues.

import { app, BrowserWindow, ipcMain, nativeImage, protocol, shell } from 'electron';
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DISPLAY_MODES,
  mimeFor,
  normalizeWindowState,
  resolveAppAsset,
} from './windowState.mjs';
import { createSteamworksHost } from './steamworks.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST_DIR = app.isPackaged
  ? join(process.resourcesPath, 'app-dist')
  : resolve(HERE, '..', 'dist-steam');
const ICON_PATH = [
  join(HERE, 'icons', 'icon-512.png'),
  join(process.resourcesPath || '', 'icon-512.png'),
  join(DIST_DIR, 'icon-512.png'),
  resolve(HERE, '..', 'public', 'icon-512.png'),
].find((p) => p && existsSync(p));

app.setName('Crypt Skirmish');

// Allow immediate game audio playback without waiting for an extra browser gesture,
// and register `app://` as a secure, fetch-capable standard scheme before app ready.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32' || process.argv.includes('--steam-overlay')) {
  app.commandLine.appendSwitch('in-process-gpu');
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function stateFilePath() {
  return join(app.getPath('userData'), 'window-state.json');
}

function readWindowState() {
  try {
    return normalizeWindowState(JSON.parse(readFileSync(stateFilePath(), 'utf8')));
  } catch {
    return normalizeWindowState(null);
  }
}

function writeWindowState(st) {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(stateFilePath(), JSON.stringify(normalizeWindowState(st), null, 2));
  } catch { /* ignore read-only profile errors */ }
}

function logDesktopError(tag, err) {
  try {
    const logDir = join(app.getPath('userData'), 'logs');
    mkdirSync(logDir, { recursive: true });
    const msg = err instanceof Error ? (err.stack || err.message) : String(err);
    appendFileSync(join(logDir, 'main.log'), `[${new Date().toISOString()}] [${tag}] ${msg}\n`, 'utf8');
  } catch { /* ignore read-only fs errors */ }
}

process.on('uncaughtException', (err) => logDesktopError('uncaughtException', err));
process.on('unhandledRejection', (err) => logDesktopError('unhandledRejection', err));

let mainWindow = null;
let currentState = readWindowState();

function broadcastWindowState(win) {
  if (!win || win.isDestroyed()) return;
  const fullscreen = win.isFullScreen();
  const payload = { ...currentState, fullscreen };
  try {
    win.webContents.send('desktop:window-state', payload);
  } catch { /* window closing */ }
}

function applyDisplayMode(win, mode) {
  if (!win || win.isDestroyed() || !DISPLAY_MODES.includes(mode)) return { ...currentState, fullscreen: false };
  currentState = { ...currentState, mode };
  if (mode === 'fullscreen') {
    win.setFullScreen(true);
  } else if (mode === 'borderless') {
    if (win.isFullScreen()) win.setFullScreen(false);
    win.maximize();
  } else {
    if (win.isFullScreen()) win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
    win.setContentSize(currentState.width, currentState.height);
    win.center();
  }
  writeWindowState(currentState);
  broadcastWindowState(win);
  return { ...currentState, fullscreen: mode === 'fullscreen' || win.isFullScreen() };
}

function createMainWindow() {
  currentState = readWindowState();
  const win = new BrowserWindow({
    title: 'Crypt Skirmish',
    width: currentState.width,
    height: currentState.height,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#0d0b10',
    autoHideMenuBar: true,
    show: false,
    icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: join(HERE, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  win.setMenuBarVisibility(false);

  // Open external links (itch, Discord, GitHub, Steam store) in the user's OS browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Never allow the primary game window to navigate away from the bundled app:// origin.
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://crypt-skirmish/')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  win.webContents.on('render-process-gone', (_ev, details) => {
    logDesktopError('render-process-gone', JSON.stringify(details));
  });

  // F11 or Alt+Enter toggles fullscreen natively.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const isF11 = input.key === 'F11';
    const isAltEnter = input.alt && input.key === 'Enter';
    if (isF11 || isAltEnter) {
      event.preventDefault();
      const next = win.isFullScreen() ? 'windowed' : 'fullscreen';
      applyDisplayMode(win, next);
    }
  });

  win.once('ready-to-show', () => {
    if (currentState.mode === 'fullscreen') win.setFullScreen(true);
    else if (currentState.mode === 'borderless') win.maximize();
    win.show();
  });

  win.on('resize', () => {
    if (win.isFullScreen() || win.isMaximized()) return;
    const [w, h] = win.getContentSize();
    currentState = normalizeWindowState({ ...currentState, width: w, height: h });
    writeWindowState(currentState);
  });

  // Sync native OS fullscreen/maximize transitions (e.g. macOS green traffic light / Ctrl+Cmd+F)
  // straight back to the renderer so both the corner Full screen toggle and Settings stay in sync.
  win.on('enter-full-screen', () => {
    currentState = normalizeWindowState({ ...currentState, mode: 'fullscreen' });
    writeWindowState(currentState);
    broadcastWindowState(win);
  });
  win.on('leave-full-screen', () => {
    const nextMode = win.isMaximized() ? 'borderless' : 'windowed';
    currentState = normalizeWindowState({ ...currentState, mode: nextMode });
    writeWindowState(currentState);
    broadcastWindowState(win);
  });
  win.on('maximize', () => {
    if (win.isFullScreen()) return;
    currentState = normalizeWindowState({ ...currentState, mode: 'borderless' });
    writeWindowState(currentState);
    broadcastWindowState(win);
  });
  win.on('unmaximize', () => {
    if (win.isFullScreen()) return;
    currentState = normalizeWindowState({ ...currentState, mode: 'windowed' });
    writeWindowState(currentState);
    broadcastWindowState(win);
  });
  win.webContents.on('did-finish-load', () => broadcastWindowState(win));

  win.loadURL('app://crypt-skirmish/index.html');
  mainWindow = win;
}

app.whenReady().then(async () => {
  if (process.platform === 'darwin' && app.dock && ICON_PATH) {
    const img = nativeImage.createFromPath(ICON_PATH);
    if (!img.isEmpty()) app.dock.setIcon(img);
  }
  const steam = await createSteamworksHost({ userDataDir: app.getPath('userData') });

  protocol.handle('app', (request) => {
    const filePath = resolveAppAsset(request.url, DIST_DIR, { resolve, sep: process.platform === 'win32' ? '\\' : '/' });
    if (!filePath || !existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }
    const data = readFileSync(filePath);
    return new Response(data, {
      status: 200,
      headers: {
        'content-type': mimeFor(filePath),
        'cache-control': 'no-cache',
      },
    });
  });

  ipcMain.handle('desktop:get-info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    ...currentState,
    fullscreen: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen()),
  }));

  ipcMain.handle('desktop:set-display-mode', (_ev, mode) => applyDisplayMode(mainWindow, mode));

  ipcMain.handle('desktop:set-resolution', (_ev, { width, height }) => {
    currentState = normalizeWindowState({ ...currentState, width, height, mode: 'windowed' });
    applyDisplayMode(mainWindow, 'windowed');
    return currentState;
  });

  ipcMain.handle('desktop:open-saves', () => shell.openPath(app.getPath('userData')));
  ipcMain.handle('desktop:quit', () => { app.quit(); });

  ipcMain.handle('steam:status', () => steam.status());
  ipcMain.handle('steam:unlock-achievement', (_ev, id) => steam.unlockAchievement(id));
  ipcMain.handle('steam:sync-achievements', (_ev, ids) => steam.syncAllAchievements(ids));
  ipcMain.handle('steam:rich-presence', (_ev, { status, details }) => steam.setRichPresence(status, details));
  ipcMain.handle('steam:cloud-save', (_ev, payload) => steam.cloudSave(payload));
  ipcMain.handle('steam:cloud-load', () => steam.cloudLoad());
  ipcMain.handle('steam:open-store', (_ev, targetAppId) => {
    const res = steam.openStoreOverlay(targetAppId);
    if (!res.overlay && /^https?:\/\//i.test(res.url)) shell.openExternal(res.url);
    return res;
  });
  ipcMain.handle('steam:open-community', (_ev, targetAppId) => {
    const res = steam.openCommunityHub(targetAppId);
    if (!res.overlay && /^https?:\/\//i.test(res.url)) shell.openExternal(res.url);
    return res;
  });
  ipcMain.handle('steam:leaderboard-submit', (_ev, { board, score, details }) =>
    steam.submitLeaderboardScore(board, score, details));
  ipcMain.handle('steam:leaderboard-get', (_ev, { board, scope }) =>
    steam.getLeaderboard(board, scope));
  ipcMain.handle('steam:workshop-publish', (_ev, payload) =>
    steam.publishWorkshopPack(payload));

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
