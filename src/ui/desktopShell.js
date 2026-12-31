// Steam Desktop Wrapper UI Controls (mounted dynamically from main.js — 0 bytes on title).
// Activates automatically inside Electron (`window.cryptDesktop?.isDesktop`) or with `?desktop=1`.

import '../styles/desktopShell.css';
import { steamBridge } from '../steam/bridge.js';
import { STEAM_LOCALES, loadSteamLocale, saveSteamLocale, tSteam, applySteamLocaleToDom } from '../game/steamLocale.js';
import { GRAPHICS_PRESETS, FPS_CAPS, loadPerfProfile, savePerfProfile } from '../game/perfProfile.js';
import { loadHapticsEnabled, saveHapticsEnabled, triggerRumble } from '../game/haptics.js';

const RESOLUTIONS = [
  { id: '1280x720',  width: 1280, height: 720,  label: '1280 × 720' },
  { id: '1280x800',  width: 1280, height: 800,  label: '1280 × 800' },
  { id: '1600x900',  width: 1600, height: 900,  label: '1600 × 900' },
  { id: '1920x1080', width: 1920, height: 1080, label: '1920 × 1080' },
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

/** Mount Steam Desktop Display settings, Steam Deck Perf/Haptics & Quit to Desktop controls cleanly. */
export function mountDesktopShell({ onToast = null, onPerfChange = null } = {}) {
  if (typeof document === 'undefined' || !isDesktopRuntime()) return null;
  const api = getBridge();
  let state = { mode: 'windowed', width: 1280, height: 800, platform: api.platform ?? 'desktop', version: '0.1.0' };
  let steamInfo = { connected: false, appId: 480, personaName: 'Offline', isSteamDeck: false, syncedAchievements: 0, cloudSavedAt: null };
  let perf = loadPerfProfile();
  let rumbleOn = loadHapticsEnabled();

  // 1. Settings panel: Desktop Display & Quit to Desktop section
  const settings = document.getElementById('settings');
  let box = document.getElementById('desktop-display-row');
  if (settings && !box) {
    box = document.createElement('div');
    box.id = 'desktop-display-row';
    box.className = 'setting-row steam-desk';

    const render = () => {
      const curRes = `${state.width}x${state.height}`;
      const loc = loadSteamLocale();
      const platLabel = api.preview ? 'Preview' : (state.platform === 'darwin' ? 'macOS' : state.platform === 'win32' ? 'Windows' : 'Linux / Deck');
      const steamBadge = steamInfo.connected
        ? `${steamInfo.personaName}`
        : `AppID ${steamInfo.appId} · Local Cloud`;
      const cloudNote = steamInfo.cloudSavedAt
        ? `Synced ${new Date(steamInfo.cloudSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Ready';
      const fpsLabel = (c) => (c.value === 40 ? '40 FPS · Deck' : c.value === 30 ? '30 FPS · Battery' : c.value === 60 ? '60 FPS' : 'Unlimited');
      box.innerHTML = `
        <div class="sd-head">
          <strong class="sd-title">${tSteam('desktopHeading', loc)}</strong>
          <span class="sd-meta"><span>${platLabel}</span><kbd class="sd-kbd">F11</kbd></span>
        </div>

        <div class="sd-status">
          <span class="sd-status-left">
            <span class="sd-dot ${steamInfo.connected ? 'online' : ''}" aria-hidden="true"></span>
            <span>${steamBadge}</span>
          </span>
          <span id="steam-cloud-note" class="sd-cloud-note">${cloudNote}</span>
        </div>

        <div class="sd-seg" role="group" aria-label="Display Mode">
          ${MODES.map((m) => {
            const on = state.mode === m.id;
            return `<button type="button" data-dmode="${m.id}" class="${on ? 'active' : ''}" aria-pressed="${on}">${tSteam(m.id, loc)}</button>`;
          }).join('')}
        </div>

        <div class="sd-grid">
          <label class="sd-field">
            <span class="sd-label">${tSteam('resolutionLabel', loc)}</span>
            <select id="desktop-res-sel" class="sd-select" aria-label="Window Resolution">
              ${RESOLUTIONS.map((r) => `<option value="${r.id}" ${curRes === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </label>
          <label class="sd-field">
            <span class="sd-label">${tSteam('languageLabel', loc)}</span>
            <select id="desktop-locale-sel" class="sd-select" aria-label="Steam Language">
              ${STEAM_LOCALES.map((l) => `<option value="${l.code}" ${loc === l.code ? 'selected' : ''}>${l.native}</option>`).join('')}
            </select>
          </label>
          <label class="sd-field">
            <span class="sd-label">${tSteam('qualityLabel', loc)}</span>
            <select id="desktop-quality-sel" class="sd-select" aria-label="Graphics Quality">
              ${Object.values(GRAPHICS_PRESETS).map((g) => `<option value="${g.id}" ${perf.quality === g.id ? 'selected' : ''}>${g.label}</option>`).join('')}
            </select>
          </label>
          <label class="sd-field">
            <span class="sd-label">${tSteam('fpsCapLabel', loc)}</span>
            <select id="desktop-fps-sel" class="sd-select" aria-label="FPS Cap">
              ${FPS_CAPS.map((c) => `<option value="${c.value}" ${perf.fpsCap === c.value ? 'selected' : ''}>${fpsLabel(c)}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="sd-toggle-row">
          <span class="sd-toggle-label">${tSteam('rumbleLabel', loc)}</span>
          <button type="button" id="desktop-rumble-btn" class="sd-switch" aria-label="${tSteam('rumbleLabel', loc)}" aria-pressed="${rumbleOn}"></button>
        </div>

        <div class="sd-actions">
          <button type="button" id="desktop-cloud-btn" class="sd-btn">☁ ${tSteam('syncCloud', loc)}</button>
          <button type="button" id="desktop-saves-btn" class="sd-btn">📁 ${tSteam('savesFolder', loc)}</button>
        </div>
        <button type="button" id="desktop-community-btn" class="sd-btn">💬 ${tSteam('communityHub', loc)}</button>
        <button type="button" id="desktop-quit-btn" class="sd-quit">⏻ ${tSteam('quitDesktop', loc)}</button>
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
        applySteamLocaleToDom(code);
        const info = STEAM_LOCALES.find((l) => l.code === code);
        render();
        onToast?.(`🌐 ${tSteam('languageLabel', code)}: ${info?.native || code}`);
      });

      box.querySelector('#desktop-quality-sel')?.addEventListener('change', (ev) => {
        perf = savePerfProfile({ ...perf, quality: ev.target.value });
        onPerfChange?.(perf);
        render();
        onToast?.(`⚡ Graphics: ${GRAPHICS_PRESETS[perf.quality]?.label || perf.quality}`);
      });

      box.querySelector('#desktop-fps-sel')?.addEventListener('change', (ev) => {
        perf = savePerfProfile({ ...perf, fpsCap: Number(ev.target.value) });
        onPerfChange?.(perf);
        render();
        const cap = FPS_CAPS.find((c) => c.value === perf.fpsCap);
        onToast?.(`🔋 ${cap?.label || `${perf.fpsCap} FPS`}`);
      });

      box.querySelector('#desktop-rumble-btn')?.addEventListener('click', () => {
        rumbleOn = saveHapticsEnabled(!rumbleOn);
        if (rumbleOn) triggerRumble('hit', { enabled: true });
        render();
        onToast?.(`🎮 ${tSteam('rumbleLabel')}: ${rumbleOn ? tSteam('on') : tSteam('off')}`);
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

      box.querySelector('#desktop-community-btn')?.addEventListener('click', () => {
        steamBridge.openCommunityHub();
        onToast?.(`💬 ${tSteam('communityHub')}`);
      });

      box.querySelector('#desktop-quit-btn')?.addEventListener('click', () => {
        if (api.preview) onToast?.('⏻ Quit to Desktop closes the Steam desktop app');
        else api.quit();
      });
    };

    render();
    applySteamLocaleToDom(loadSteamLocale());
    onPerfChange?.(perf);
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
