// Electron main process for Crypt Skirmish (Steam Desktop Wrapper: Windows, macOS, Linux / Steam Deck).
// Serves `dist-steam/` over a privileged `app://crypt-skirmish/` protocol so ES modules, Web Audio,
// GLB models, and persistent localStorage behave identically to HTTPS with zero file:// CORS issues.

import { app, BrowserWindow, ipcMain, protocol, shell } from 'electron';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
const ICON_PATH = existsSync(join(DIST_DIR, 'icon-512.png'))
  ? join(DIST_DIR, 'icon-512.png')
  : join(DIST_DIR, 'icon-192.png');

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

let mainWindow = null;
let currentState = readWindowState();

function applyDisplayMode(win, mode) {
  if (!win || win.isDestroyed() || !DISPLAY_MODES.includes(mode)) return currentState;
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
  return currentState;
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

  win.loadURL('app://crypt-skirmish/index.html');
  mainWindow = win;
}

app.whenReady().then(async () => {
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

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
