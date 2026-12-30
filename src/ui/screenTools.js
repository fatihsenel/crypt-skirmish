// Three small things loaded with the game, off the title's budget: the settings' Saves (a
// backup file of this browser's saves, `backup.js`), the corner's Full screen button, and on
// the itch.io build a line on the title pointing to the GitHub Pages copy.

import '../styles/screenTools.css';
import { makeBackup, readBackup, restoreBackup, backupName } from '../backup.js';
import { SITE, COMMUNITY } from '../links.js';

const $ = (sel) => document.querySelector(sel);

/** Download `text` as `name`. */
function saveFile(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const when = (d) => d?.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * The settings' Saves: Back up saves downloads a file, Load a backup reads one, says what's in
 * it and, once confirmed, replaces this browser's saves and reloads. What it says shows in the
 * panel, and goes to `say(text)` too if given.
 */
export function mountSaveBackup({ say, storage = localStorage, reload = () => location.reload() } = {}) {
  const box = $('#settings');
  const privacy = [...box.querySelectorAll('h3')].find((h) => h.textContent.trim() === 'Privacy');
  const part = document.createElement('div');
  part.className = 'saves';
  part.innerHTML = `<h3>Saves</h3>
    <div class="save-tools">
      <button type="button" data-save="out">Back up saves</button>
      <button type="button" data-save="in">Load a backup</button>
    </div>
    <p class="settings-note">Saves stay in this browser. A backup file keeps your runs safe, or carries them to another browser, device or site.</p>
    <p class="save-said" role="status" aria-live="polite"></p>
    <div class="save-ask" role="alertdialog" aria-labelledby="save-ask-text" hidden>
      <p id="save-ask-text"></p>
      <div class="save-tools">
        <button type="button" class="primary" data-save="yes">Load it</button>
        <button type="button" data-save="no">Cancel</button>
      </div>
    </div>
    <input type="file" accept=".json,application/json" hidden />`;
  box.insertBefore(part, privacy ?? $('.settings-foot'));
  const ask = part.querySelector('.save-ask');
  const said = part.querySelector('.save-said');
  const tell = (text) => { // in the panel: a toast would sit behind its dimming
    said.textContent = text;
    say?.(text);
  };
  const file = part.querySelector('input[type=file]');
  let pending = null;
  const close = () => {
    ask.hidden = true;
    pending = null;
  };

  part.addEventListener('click', (ev) => {
    const what = ev.target.closest('[data-save]')?.dataset.save;
    if (what === 'out') {
      const b = makeBackup(storage);
      if (!Object.keys(b.keys).length) return tell('Nothing is saved in this browser yet.');
      saveFile(JSON.stringify(b), backupName());
      tell('Backup saved. Keep the file somewhere safe.');
    } else if (what === 'in') {
      close();
      said.textContent = '';
      file.value = '';
      file.click();
    } else if (what === 'yes' && pending) {
      restoreBackup(storage, pending);
      reload();
    } else if (what === 'no') {
      close();
      part.querySelector('[data-save="in"]').focus();
    }
  });

  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    const r = readBackup(f.size > 6e6 ? null : await f.text());
    if (!r.ok) return tell(r.why);
    pending = r.backup;
    const from = r.made ? `the backup from ${when(r.made)}` : 'this backup';
    ask.querySelector('p').textContent = `Load ${from}? It replaces every save in this browser${
      r.campaign ? ', the run in progress too,' : ''} and starts the game again.`;
    ask.hidden = false;
    ask.querySelector('[data-save="yes"]').focus();
  });
}

const FULL_ICON = '<path class="out" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="in" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';

/**
 * The corner's Full screen button, before Settings. Not where the page can't go full screen
 * (an iPhone, or a frame that doesn't allow it). Call before the Hud, which adds the tip card.
 */
export function mountFullscreen() {
  const doc = document;
  const root = doc.documentElement;
  const desktop = typeof window !== 'undefined' && window.cryptDesktop?.isDesktop ? window.cryptDesktop : null;
  const enabled = Boolean(desktop) || doc.fullscreenEnabled || doc.webkitFullscreenEnabled;
  if (!enabled || $('#full-toggle')) return;
  const current = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  let desktopFull = false;
  const b = doc.createElement('button');
  b.id = 'full-toggle';
  b.type = 'button';
  b.setAttribute('aria-pressed', 'false');
  b.dataset.tip = 'Full screen';
  b.dataset.desc = desktop ? 'Fill the whole screen (F11 / Esc)' : 'Fill the whole screen (Esc leaves)';
  b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${FULL_ICON}</svg><span>Full screen</span>`;
  $('#settings-toggle').before(b);
  const sync = () => b.setAttribute('aria-pressed', String(Boolean(desktopFull || current())));
  b.addEventListener('click', () => {
    if (desktop?.setDisplayMode) {
      desktop.setDisplayMode(desktopFull ? 'windowed' : 'fullscreen').then((st) => {
        if (st) {
          desktopFull = Boolean(st.fullscreen || st.mode === 'fullscreen');
          sync();
        }
      }).catch(() => {});
      return;
    }
    try {
      const p = current()
        ? (doc.exitFullscreen ?? doc.webkitExitFullscreen).call(doc)
        : (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' });
      p?.catch?.(() => {});
    } catch { /* refused */ }
  });
  doc.addEventListener('fullscreenchange', sync);
  doc.addEventListener('webkitfullscreenchange', sync);
  if (desktop) {
    desktop.getInfo?.().then((info) => {
      if (info) {
        desktopFull = Boolean(info.fullscreen || info.mode === 'fullscreen');
        sync();
      }
    }).catch(() => {});
    desktop.onWindowStateChange?.((st) => {
      desktopFull = Boolean(st?.fullscreen || st?.mode === 'fullscreen');
      sync();
    });
  }
}

/**
 * The itch.io build's lines under the title's links: the GitHub Pages copy and moving a run there,
 * then the page's discussion board for bugs and talk. Links leave itch's frame in a new tab.
 */
export function mountItchNote() {
  if (!SITE || $('#title-itch')) return;
  const p = document.createElement('p');
  p.id = 'title-itch';
  p.className = 'title-itch';
  p.innerHTML = `Also at <a href="${SITE}" target="_blank" rel="noopener">GitHub Pages</a>, where it installs as an app and plays offline. Settings → Saves moves a run between them.${
    COMMUNITY ? `<span class="title-talk">Found a bug, or stuck on a room? Say so on the <a href="${COMMUNITY}" target="_blank" rel="noopener">community board</a>.</span>` : ''}`;
  $('#title .title-links')?.after(p);
}
