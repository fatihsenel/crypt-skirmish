// Visual Custom Dungeon Forge & Community Gallery modal (lazy-loaded by src/main.js).

import '../styles/dungeonForge.css';
import { Overlay } from './overlay.js';
import {
  FORGE_W,
  FORGE_H,
  FORGE_PALETTE,
  starterBlueprint,
  paintTile,
  validateBlueprint,
  encodeCryptCode,
  decodeCryptCode,
  loadBlueprints,
  saveBlueprint,
  deleteBlueprint,
} from '../game/dungeonForge.js';
import {
  fetchCommunityMaps,
  publishCommunityMap,
  upvoteCommunityMap,
  hasVoted,
} from '../game/communityGallery.js';
import { loadCallsign } from '../leaderboard.js';
import { serializeCryptMapPack, parseCryptMapPack, cryptMapFilename } from '../game/workshopPack.js';
import { steamBridge } from '../steam/bridge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let bp = starterBlueprint('skirmish');
let brush = '~';
let painting = false;
let msg = '';
let tab = 'editor';
let communityMaps = [];
let loadingGallery = false;
let onPlaytestFn = null;
let onPlayCommunityFn = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'dungeon-forge';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'df-head');
  el.innerHTML = '<div class="overlay-card df-card"></div>';
  document.body.append(el);
  window.addEventListener('pointerup', () => { painting = false; });
  panel = new Overlay(el);
  return panel;
}

function updateGridOnly() {
  const gridEl = el.querySelector('.df-grid');
  if (gridEl) {
    for (const btn of gridEl.querySelectorAll('.df-cell')) {
      const x = Number(btn.dataset.x);
      const z = Number(btn.dataset.z);
      const ch = bp.rows[z][x];
      btn.dataset.ch = ch;
      btn.textContent = ch === '.' ? '·' : ch;
    }
  }
  const statusEl = el.querySelector('.df-status');
  const playBtn = el.querySelector('#df-play');
  const pubBtn = el.querySelector('#df-publish');
  const v = validateBlueprint(bp);
  if (statusEl) {
    statusEl.className = `df-status ${v.ok ? 'ok' : 'bad'}`;
    statusEl.textContent = v.ok
      ? `✓ Ready · ${v.heroCount} Hero${v.heroCount === 1 ? '' : 'es'} · ${v.monsterCount} Foe${v.monsterCount === 1 ? '' : 's'}`
      : `⚠ ${v.errors[0]}`;
  }
  if (playBtn) playBtn.disabled = !v.ok;
  if (pubBtn) pubBtn.disabled = !v.ok;
}

async function refreshGallery() {
  loadingGallery = true;
  render();
  communityMaps = await fetchCommunityMaps();
  loadingGallery = false;
  render();
}

function renderGalleryHtml() {
  if (loadingGallery && !communityMaps.length) {
    return '<p style="margin:12px 0;color:var(--muted)">Loading community dungeons…</p>';
  }
  return `<div class="df-gallery">${communityMaps.map((m) => {
    const rate = m.plays > 0 ? `${Math.round((m.clears / m.plays) * 100)}% clear (${m.clears}/${m.plays})` : 'Unplayed';
    const voted = hasVoted(m.id);
    return `<article class="df-gcard">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <h3>${esc(m.name)}</h3>
          <span style="font-size:11px;color:#f6e09a">${m.featured ? '✦ Featured' : 'Community'}</span>
        </div>
        <div class="df-gmeta" style="margin-top:4px">
          <span>by <b>${esc(m.author)}</b></span>
          <span>Lv ${m.partyLevel}</span>
          <span>${esc(m.weather === 'none' ? 'Clear' : m.weather)}</span>
          <span>${rate}</span>
        </div>
      </div>
      <div class="df-gactions">
        <div style="display:flex;gap:6px">
          <button type="button" class="quiet" data-vote="${esc(m.id)}" ${voted ? 'disabled' : ''}>▲ ${m.upvotes ?? 1}</button>
          <button type="button" class="quiet" data-edit-map="${esc(m.id)}">Edit Copy</button>
        </div>
        <button type="button" class="primary" data-play-map="${esc(m.id)}">⚔ Play 3D</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}

function render() {
  const card = el.querySelector('.df-card');
  const v = validateBlueprint(bp);
  const saved = loadBlueprints();

  const cells = [];
  for (let z = 0; z < FORGE_H; z++) {
    for (let x = 0; x < FORGE_W; x++) {
      const ch = bp.rows[z][x];
      const border = x === 0 || z === 0 || x === FORGE_W - 1 || z === FORGE_H - 1;
      cells.push(`<button type="button" class="df-cell ${border ? 'border' : ''}" data-x="${x}" data-z="${z}" data-ch="${esc(ch)}" aria-label="Tile ${x},${z}">${ch === '.' ? '·' : esc(ch)}</button>`);
    }
  }

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f0cf7b">Visual Encounter Editor · Community Gallery</p>
        <h2 id="df-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Dungeon Forge</h2>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="df-tabs">
      <button type="button" class="df-tab ${tab === 'editor' ? 'active' : ''}" data-tab="editor">🔨 Forge Editor</button>
      <button type="button" class="df-tab ${tab === 'gallery' ? 'active' : ''}" data-tab="gallery">🌐 Community Gallery (${communityMaps.length || 4})</button>
    </div>
    ${tab === 'gallery' ? renderGalleryHtml() : `
    <div class="df-body">
      <div class="df-stage">
        <div class="df-templates">
          <button type="button" class="quiet" data-tpl="skirmish">Crypt Arena</button>
          <button type="button" class="quiet" data-tpl="flooded">Flooded Cistern</button>
          <button type="button" class="quiet" data-tpl="chasm">Abyssal Span</button>
          <button type="button" class="quiet" data-tpl="blank">Blank</button>
        </div>
        <div class="df-grid">${cells.join('')}</div>
        <div class="df-status ${v.ok ? 'ok' : 'bad'}">${v.ok ? `✓ Ready · ${v.heroCount} Hero${v.heroCount === 1 ? '' : 'es'} · ${v.monsterCount} Foe${v.monsterCount === 1 ? '' : 's'}` : `⚠ ${esc(v.errors[0])}`}</div>
        <div class="df-import">
          <input id="df-code" type="text" placeholder="Paste CRYPT- code to import..." />
          <button type="button" class="quiet" id="df-import-btn">Load</button>
        </div>
        ${msg ? `<div style="font-size:12px;color:#fde68a">${esc(msg)}</div>` : ''}
        ${saved.length ? `<div class="df-saved">${saved.map((m) => `<span class="df-saved-pill"><button type="button" data-load="${esc(m.id)}">${esc(m.name)}</button><button type="button" data-del="${esc(m.id)}" aria-label="Delete">×</button></span>`).join('')}</div>` : ''}
      </div>
      <aside class="df-side">
        <div class="df-meta">
          <input id="df-name" type="text" maxlength="28" value="${esc(bp.name)}" placeholder="Chamber name" />
          <select id="df-level">
            ${[3, 4, 5, 6, 7, 8].map((l) => `<option value="${l}" ${Number(bp.partyLevel) === l ? 'selected' : ''}>Lv ${l}</option>`).join('')}
          </select>
          <select id="df-weather">
            ${[['none', 'Clear'], ['rain', 'Rain'], ['storm', 'Storm'], ['blizzard', 'Blizzard'], ['ashfall', 'Ashfall'], ['bloodmoon', 'Bloodmoon']].map(([id, label]) => `<option value="${id}" ${bp.weather === id ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </div>
        <div class="df-palette">
          ${FORGE_PALETTE.map((grp) => `<div>
            <div class="df-group-label">${grp.group}</div>
            <div class="df-brushes">
              ${grp.items.map((it) => `<button type="button" class="df-brush ${brush === it.ch ? 'active' : ''}" data-brush="${esc(it.ch)}">${esc(it.short)} ${esc(it.label)}</button>`).join('')}
            </div>
          </div>`).join('')}
        </div>
      </aside>
    </div>
    <footer class="df-foot">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="quiet" id="df-save">💾 Save Map</button>
        <button type="button" class="quiet" id="df-copy">📋 Copy CRYPT- Code</button>
        <button type="button" class="quiet" id="df-export-pack" ${v.ok ? '' : 'disabled'}>📦 Export .cryptmap</button>
        <button type="button" class="quiet" id="df-import-pack">📂 Import .cryptmap</button>
        <input id="df-pack-file" type="file" accept=".cryptmap,.json" hidden />
        <button type="button" class="quiet" id="df-publish" ${v.ok ? '' : 'disabled'}>🌐 Publish</button>
      </div>
      <div style="display:flex;gap:8px">
        <button type="button" class="quiet" data-close>Close</button>
        <button type="button" class="primary" id="df-play" ${v.ok ? '' : 'disabled'}>⚔ Playtest in 3D</button>
      </div>
    </footer>`}
  `;

  for (const btn of card.querySelectorAll('[data-tab]')) {
    btn.addEventListener('click', () => {
      tab = btn.dataset.tab;
      if (tab === 'gallery') refreshGallery();
      else render();
    });
  }

  if (tab === 'gallery') {
    for (const btn of card.querySelectorAll('[data-vote]')) {
      btn.addEventListener('click', async () => {
        const m = communityMaps.find((x) => x.id === btn.dataset.vote);
        if (!m) return;
        const r = await upvoteCommunityMap(m);
        if (r.ok) {
          m.upvotes = (m.upvotes ?? 1) + 1;
          render();
        }
      });
    }
    for (const btn of card.querySelectorAll('[data-edit-map]')) {
      btn.addEventListener('click', () => {
        const m = communityMaps.find((x) => x.id === btn.dataset.editMap);
        const decoded = m ? decodeCryptCode(m.code) : null;
        if (!decoded) return;
        bp = decoded;
        tab = 'editor';
        msg = `Loaded copy of "${decoded.name}".`;
        render();
      });
    }
    for (const btn of card.querySelectorAll('[data-play-map]')) {
      btn.addEventListener('click', () => {
        const m = communityMaps.find((x) => x.id === btn.dataset.playMap);
        const decoded = m ? decodeCryptCode(m.code) : null;
        if (!decoded) return;
        panel.close();
        if (onPlayCommunityFn) onPlayCommunityFn({ map: m, bp: decoded });
        else onPlaytestFn?.(decoded);
      });
    }
    return;
  }

  for (const btn of card.querySelectorAll('.df-cell')) {
    const apply = () => {
      const x = Number(btn.dataset.x);
      const z = Number(btn.dataset.z);
      bp = { ...bp, rows: paintTile(bp.rows, x, z, brush) };
      updateGridOnly();
    };
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      painting = true;
      apply();
    });
    btn.addEventListener('pointerenter', () => {
      if (painting) apply();
    });
  }

  for (const btn of card.querySelectorAll('[data-brush]')) {
    btn.addEventListener('click', () => {
      brush = btn.dataset.brush;
      for (const b of card.querySelectorAll('[data-brush]')) b.classList.toggle('active', b.dataset.brush === brush);
    });
  }

  for (const btn of card.querySelectorAll('[data-tpl]')) {
    btn.addEventListener('click', () => {
      bp = starterBlueprint(btn.dataset.tpl);
      msg = `Loaded template: ${bp.name}`;
      render();
    });
  }

  card.querySelector('#df-name')?.addEventListener('input', (ev) => { bp = { ...bp, name: ev.target.value }; });
  card.querySelector('#df-level')?.addEventListener('change', (ev) => { bp = { ...bp, partyLevel: Number(ev.target.value) }; });
  card.querySelector('#df-weather')?.addEventListener('change', (ev) => { bp = { ...bp, weather: ev.target.value }; });

  card.querySelector('#df-save')?.addEventListener('click', () => {
    saveBlueprint(bp);
    msg = `Saved "${bp.name}" locally.`;
    render();
  });

  card.querySelector('#df-publish')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    const res = await publishCommunityMap(bp, loadCallsign());
    if (res.ok) {
      msg = res.synced ? `Published "${res.entry.name}" to Community Gallery!` : `Published "${res.entry.name}" to local Gallery!`;
      communityMaps = await fetchCommunityMaps();
    } else {
      msg = `⚠ ${res.reason}`;
    }
    render();
  });

  card.querySelector('#df-copy')?.addEventListener('click', async (ev) => {
    const code = encodeCryptCode(bp);
    const btn = ev.currentTarget;
    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = '✓ Copied!';
      msg = `Copied ${code.slice(0, 18)}… (${code.length} chars)`;
    } catch {
      msg = code;
    }
    const input = card.querySelector('#df-code');
    if (input) input.value = code;
    setTimeout(() => { btn.textContent = '📋 Copy CRYPT- Code'; }, 1800);
  });

  card.querySelector('#df-export-pack')?.addEventListener('click', async () => {
    try {
      const content = serializeCryptMapPack(bp, { author: loadCallsign() });
      const filename = cryptMapFilename(bp.name);
      if (steamBridge.available) {
        await steamBridge.publishWorkshopPack({ filename, content, title: bp.name });
      }
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      msg = `Exported Workshop pack ${filename}${steamBridge.available ? ' (synced to Steam Workshop folder)' : ''}.`;
    } catch (err) {
      msg = `⚠ ${err.message || 'Could not export .cryptmap'}`;
    }
    render();
  });

  const fileInput = card.querySelector('#df-pack-file');
  card.querySelector('#df-import-pack')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const text = await f.text();
    const res = parseCryptMapPack(text);
    if (res.ok) {
      bp = res.bp;
      msg = `Imported Workshop pack "${res.meta.name}" by ${res.meta.author}.`;
    } else {
      msg = `⚠ ${res.error}`;
    }
    render();
  });

  card.querySelector('#df-import-btn')?.addEventListener('click', () => {
    const raw = card.querySelector('#df-code')?.value ?? '';
    const decoded = decodeCryptCode(raw);
    if (!decoded) {
      msg = '⚠ Invalid CRYPT- code.';
      render();
      return;
    }
    bp = decoded;
    msg = `Imported "${bp.name}".`;
    render();
  });

  for (const btn of card.querySelectorAll('[data-load]')) {
    btn.addEventListener('click', () => {
      const found = loadBlueprints().find((m) => m.id === btn.dataset.load);
      if (found) {
        bp = { ...found, rows: [...found.rows] };
        msg = `Loaded "${bp.name}".`;
        render();
      }
    });
  }
  for (const btn of card.querySelectorAll('[data-del]')) {
    btn.addEventListener('click', () => {
      deleteBlueprint(btn.dataset.del);
      msg = 'Deleted saved map.';
      render();
    });
  }

  card.querySelector('#df-play')?.addEventListener('click', () => {
    if (!validateBlueprint(bp).ok) return;
    panel.close();
    onPlaytestFn?.({ ...bp, rows: [...bp.rows] });
  });
}

export function openDungeonForgeModal({ opener = null, onPlaytest = null, onPlayCommunity = null, initialTab = 'editor' } = {}) {
  if (onPlaytest) onPlaytestFn = onPlaytest;
  if (onPlayCommunity) onPlayCommunityFn = onPlayCommunity;
  tab = initialTab;
  msg = '';
  ensurePanel();
  if (tab === 'gallery') refreshGallery();
  else {
    fetchCommunityMaps().then((maps) => { communityMaps = maps; }).catch(() => {});
    render();
  }
  panel.open(opener);
}
