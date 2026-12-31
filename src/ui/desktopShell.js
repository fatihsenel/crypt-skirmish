// Steam Desktop Wrapper UI Controls (mounted dynamically from main.js — 0 bytes on title).
// Activates automatically inside Electron (`window.cryptDesktop?.isDesktop`) or with `?desktop=1`.

import { steamBridge } from '../steam/bridge.js';
import { STEAM_LOCALES, loadSteamLocale, saveSteamLocale, tSteam } from '../game/steamLocale.js';

const RESOLUTIONS = [
  { id: '1280x720',  width: 1280, height: 720,  label: '1280 × 720 (HD)' },
  { id: '1280x800',  width: 1280, height: 800,  label: '1280 × 800 (Steam Deck)' },
  { id: '1600x900',  width: 1600, height: 900,  label: '1600 × 900 (HD+)' },
  { id: '1920x1080', width: 1920, height: 1080, label: '1920 × 1080 (Full HD)' },
];

const MODES = [
  { id: 'windowed',   label: 'Windowed' },
  { id: 'borderless', label: 'Borderless' },
  { id: 'fullscreen', label: 'Fullscreen' },
];

export function isDesktopRuntime(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  if (win.cryptDesktop?.isDesktop) return true;
  try {
    return new URLSearchParams(win.location?.search ?? '').get('desktop') === '1';
  } catch {
    return false;
  }
}

/** Return the active desktop bridge (or a safe preview mock when `?desktop=1` is used in browser). */
function getBridge() {
  if (typeof window !== 'undefined' && window.cryptDesktop?.isDesktop) return window.cryptDesktop;
  let state = { mode: 'windowed', width: 1280, height: 800, platform: 'preview', version: '0.1.0' };
  return {
    isDesktop: false,
    preview: true,
    platform: 'preview',
    getInfo: async () => ({ ...state }),
    setDisplayMode: async (mode) => { state = { ...state, mode }; return { ...state }; },
    setResolution: async (width, height) => { state = { ...state, width, height, mode: 'windowed' }; return { ...state }; },
    openSavesFolder: async () => true,
    quit: async () => false,
  };
}

/** Mount Steam Desktop Display settings & Quit to Desktop controls cleanly. */
export function mountDesktopShell({ onToast = null } = {}) {
  if (typeof document === 'undefined' || !isDesktopRuntime()) return null;
  const api = getBridge();
  let state = { mode: 'windowed', width: 1280, height: 800, platform: api.platform ?? 'desktop', version: '0.1.0' };
  let steamInfo = { connected: false, appId: 480, personaName: 'Offline', isSteamDeck: false, syncedAchievements: 0, cloudSavedAt: null };

  // 1. Settings panel: Desktop Display & Quit to Desktop section
  const settings = document.getElementById('settings');
  let box = document.getElementById('desktop-display-row');
  if (settings && !box) {
    box = document.createElement('div');
    box.id = 'desktop-display-row';
    box.className = 'setting-row';
    box.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:10px;padding:10px 11px;border-radius:10px;background:rgba(16,22,34,0.78);border:1px solid rgba(96,200,255,0.28)';

    const render = () => {
      const curRes = `${state.width}x${state.height}`;
      const loc = loadSteamLocale();
      const platLabel = api.preview ? 'Desktop Preview' : (state.platform === 'darwin' ? 'macOS' : state.platform === 'win32' ? 'Windows' : 'Linux / Deck');
      const steamBadge = steamInfo.connected
        ? `Steam Connected · ${steamInfo.personaName}`
        : `AppID ${steamInfo.appId} · Local Auto-Cloud`;
      const cloudNote = steamInfo.cloudSavedAt ? `Synced ${new Date(steamInfo.cloudSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Ready to sync';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <strong style="font-size:12px;color:#60c8ff;letter-spacing:0.03em">🖥 ${tSteam('desktopHeading', loc)}</strong>
          <span style="font-size:10.5px;color:rgba(215,242,255,0.75)">${platLabel} · F11</span>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 8px;border-radius:7px;background:rgba(10,14,24,0.8);border:1px solid rgba(96,200,255,0.2);font-size:11px">
          <span style="color:${steamInfo.connected ? '#7ee787' : '#bae6fd'}">🎮 ${steamBadge}</span>
          <span id="steam-cloud-note" style="color:rgba(235,224,200,0.68)">${cloudNote}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px">
          ${MODES.map((m) => {
            const on = state.mode === m.id;
            return `<button type="button" data-dmode="${m.id}" style="padding:5px 6px;border-radius:7px;font-size:11.5px;font-weight:${on ? 700 : 500};cursor:pointer;border:1px solid ${on ? 'rgba(96,200,255,0.85)' : 'rgba(255,255,255,0.14)'};background:${on ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.04)'};color:${on ? '#e6f7ff' : '#d8ccb2'}">${tSteam(m.id, loc)}</button>`;
          }).join('')}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <label style="display:grid;gap:4px">
            <span style="font-size:11px;color:#d8ccb2">Resolution</span>
            <select id="desktop-res-sel" aria-label="Window Resolution" style="width:100%;padding:6px 8px;border-radius:7px;background:#10141f;color:#f4e7c8;border:1px solid rgba(255,255,255,0.16);font-size:11.5px">
              ${RESOLUTIONS.map((r) => `<option value="${r.id}" ${curRes === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </label>
          <label style="display:grid;gap:4px">
            <span style="font-size:11px;color:#d8ccb2">🌐 ${tSteam('languageLabel', loc)}</span>
            <select id="desktop-locale-sel" aria-label="Steam Language" style="width:100%;padding:6px 8px;border-radius:7px;background:#10141f;color:#f4e7c8;border:1px solid rgba(255,255,255,0.16);font-size:11.5px">
              ${STEAM_LOCALES.map((l) => `<option value="${l.code}" ${loc === l.code ? 'selected' : ''}>${l.native}</option>`).join('')}
            </select>
          </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding-top:2px">
          <button type="button" id="desktop-cloud-btn" style="padding:6px 8px;border-radius:7px;font-size:11.5px;cursor:pointer;border:1px solid rgba(96,200,255,0.42);background:rgba(56,189,248,0.12);color:#d7f2ff">☁ ${tSteam('syncCloud', loc)}</button>
          <button type="button" id="desktop-saves-btn" style="padding:6px 8px;border-radius:7px;font-size:11.5px;cursor:pointer;border:1px solid rgba(240,207,123,0.34);background:rgba(240,207,123,0.1);color:#f6e7c4">📁 ${tSteam('savesFolder', loc)}</button>
        </div>
        <button type="button" id="desktop-quit-btn" style="width:100%;padding:6px 8px;border-radius:7px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid rgba(248,113,113,0.52);background:rgba(185,28,28,0.22);color:#ffd5d5">⏻ ${tSteam('quitDesktop', loc)}</button>
      `;

      box.querySelectorAll('[data-dmode]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const next = await api.setDisplayMode(btn.dataset.dmode);
          if (next) state = { ...state, ...next };
          render();
          onToast?.(`🖥 Display mode: ${btn.textContent}`);
        });
      });

      box.querySelector('#desktop-res-sel')?.addEventListener('change', async (ev) => {
        const picked = RESOLUTIONS.find((r) => r.id === ev.target.value);
        if (!picked) return;
        const next = await api.setResolution(picked.width, picked.height);
        if (next) state = { ...state, ...next };
        render();
        onToast?.(`🖥 Resolution set to ${picked.width}×${picked.height}`);
      });

      box.querySelector('#desktop-locale-sel')?.addEventListener('change', (ev) => {
        const code = saveSteamLocale(ev.target.value);
        const info = STEAM_LOCALES.find((l) => l.code === code);
        render();
        onToast?.(`🌐 Language: ${info?.native || code}`);
      });

      box.querySelector('#desktop-cloud-btn')?.addEventListener('click', async () => {
        const res = await steamBridge.syncCloudSave();
        if (res?.savedAt) steamInfo = { ...steamInfo, cloudSavedAt: res.savedAt };
        render();
        onToast?.(`☁ Steam Cloud synced (${res.keys ?? 0} save profiles)`);
      });

      box.querySelector('#desktop-saves-btn')?.addEventListener('click', async () => {
        await api.openSavesFolder();
        onToast?.(api.preview ? '📁 Saves folder opens in Electron desktop build' : '📁 Opened desktop saves folder');
      });

      box.querySelector('#desktop-quit-btn')?.addEventListener('click', () => {
        if (api.preview) onToast?.('⏻ Quit to Desktop closes the Steam desktop app');
        else api.quit();
      });
    };

    render();
    api.getInfo?.().then((info) => {
      if (info) { state = { ...state, ...info }; render(); }
    }).catch(() => {});
    api.onWindowStateChange?.((next) => {
      if (next) { state = { ...state, ...next }; render(); }
    });
    steamBridge.status().then((st) => {
      if (st) { steamInfo = { ...steamInfo, ...st }; render(); }
    }).catch(() => {});

    const foot = settings.querySelector('.settings-foot');
    if (foot) foot.before(box);
    else settings.append(box);
  }

  // 2. Title screen: Quit to Desktop button
  const titleBtns = document.querySelector('#title .title-actions, #title .actions, #title-actions');
  if (titleBtns && !document.getElementById('title-quit-desktop')) {
    const quit = document.createElement('button');
    quit.id = 'title-quit-desktop';
    quit.type = 'button';
    quit.className = 'quiet';
    quit.textContent = '⏻ Quit to Desktop';
    quit.addEventListener('click', () => {
      if (api.preview) onToast?.('⏻ Quit to Desktop closes the Steam desktop app');
      else api.quit();
    });
    titleBtns.append(quit);
  }

  return { api };
}
