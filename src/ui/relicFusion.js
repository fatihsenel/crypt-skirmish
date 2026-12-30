// Item 1: Relic Fusion & Cursed Tarot Alchemy Table Modal (lazy-loaded).

import '../styles/relicFusion.css';
import { Overlay } from './overlay.js';
import {
  ALCHEMY_COMPONENTS,
  COMPONENT_ORDER,
  FUSION_RECIPES,
  FUSION_COST,
  MAX_EQUIPPED_FUSIONS,
  findFusionRecipe,
  loadFusionState,
  craftFusion,
  toggleEquipFusion,
} from '../game/relicFusion.js';
import { loadRuneforge, saveRuneforge } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'relic-fusion-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'alchemy-head');
  el.innerHTML = '<div class="overlay-card alchemy-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openRelicFusionModal({ opener = null, onFused = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.alchemy-card');
  let slotA = 'ember';
  let slotB = 'cursed';
  let flashMsg = '';

  function render() {
    const state = loadFusionState();
    const rf = loadRuneforge();
    const shards = rf.shards ?? 0;
    const compA = ALCHEMY_COMPONENTS[slotA] ?? null;
    const compB = ALCHEMY_COMPONENTS[slotB] ?? null;
    const preview = findFusionRecipe(slotA, slotB);
    const alreadyCrafted = preview ? state.crafted.includes(preview.id) : false;

    const previewHtml = preview ? `
      <div class="crucible-preview" style="--preview-accent:${esc(preview.accent)}">
        <h3>${preview.icon} ${esc(preview.name)} ${preview.cursed ? '<span class="cursed-tag">CURSED TAROT</span>' : ''}</h3>
        <p>${esc(preview.desc)}</p>
        <small style="font-size:11px;color:${alreadyCrafted ? '#7ee787' : '#f6e09a'}">${alreadyCrafted ? '✓ Already Transmuted — equip it on the right!' : `Transmutation Cost: ${FUSION_COST} Runeshards`}</small>
      </div>
    ` : `
      <div class="crucible-preview" style="--preview-accent:#64748b">
        <h3>⚗ Select Two Distinct Essences</h3>
        <p>${slotA && slotB ? 'Those two essences do not resonate — try pairing another Relic or the Cursed Tarot!' : 'Pick two relics or the Cursed Tarot below to preview a Mythic Hybrid recipe.'}</p>
      </div>
    `;

    card.innerHTML = `
      <header class="alchemy-head">
        <div>
          <p class="alchemy-kicker">Runeshards: ${shards}✦ · ${state.crafted.length}/${FUSION_RECIPES.length} Mythic Hybrids Discovered · ${state.equipped.length}/${MAX_EQUIPPED_FUSIONS} Equipped</p>
          <h2 id="alchemy-head" class="alchemy-title">⚗ Relic Fusion &amp; Cursed Tarot Alchemy</h2>
          <p class="alchemy-sub">Combine Relic Essences &amp; Cursed Tarot cards to forge Mythic Hybrid Artifacts. Equip up to ${MAX_EQUIPPED_FUSIONS} active hybrids for your warband's battles!</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>

      <div class="alchemy-body">
        <section class="alchemy-altar">
          <div class="crucible-slots">
            <button type="button" class="crucible-slot ${compA ? 'filled' : ''}" id="crucible-a" style="--slot-accent:${esc(compA?.accent || '#f0cf7b')}">
              <span class="c-ico">${compA ? compA.icon : '◇'}</span>
              <strong>${compA ? esc(compA.name) : 'Slot A'}</strong>
              <small>${compA ? 'Click to clear' : 'Pick below'}</small>
            </button>
            <span class="crucible-plus" aria-hidden="true">+</span>
            <button type="button" class="crucible-slot ${compB ? 'filled' : ''}" id="crucible-b" style="--slot-accent:${esc(compB?.accent || '#e879f9')}">
              <span class="c-ico">${compB ? compB.icon : '◇'}</span>
              <strong>${compB ? esc(compB.name) : 'Slot B'}</strong>
              <small>${compB ? 'Click to clear' : 'Pick below'}</small>
            </button>
          </div>

          ${previewHtml}

          <button type="button" class="alchemy-fuse-btn" id="alchemy-fuse-btn" ${(!preview || alreadyCrafted || shards < FUSION_COST) ? 'disabled' : ''}>
            ${alreadyCrafted ? '✓ Transmuted' : preview ? `⚗ Transmute ${esc(preview.name)} (${FUSION_COST}✦)` : '⚗ Transmute Artifacts'}
          </button>
          ${flashMsg ? `<p style="margin:0;font-size:12px;color:#7ee787;text-align:center">${esc(flashMsg)}</p>` : ''}

          <div class="alchemy-components">
            ${COMPONENT_ORDER.map((id) => {
              const c = ALCHEMY_COMPONENTS[id];
              const picked = id === slotA || id === slotB;
              return `
                <button type="button" class="comp-btn ${picked ? 'picked' : ''} ${c.cursed ? 'cursed' : ''}" data-comp="${id}" style="--comp-accent:${esc(c.accent)}">
                  <span style="font-size:17px">${c.icon}</span>
                  <span><b>${esc(c.name)}</b><small>${esc(c.tag)}</small></span>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <section class="hybrids-col">
          <div class="hybrids-head">
            <strong>Mythic Hybrid Grimoire (${state.crafted.length}/${FUSION_RECIPES.length})</strong>
            <span style="color:#f6e09a">Active Slots: ${state.equipped.length}/${MAX_EQUIPPED_FUSIONS}</span>
          </div>
          <div class="hybrids-list">
            ${FUSION_RECIPES.map((rec) => {
              const crafted = state.crafted.includes(rec.id);
              const equipped = state.equipped.includes(rec.id);
              const [p1, p2] = rec.pair.map((k) => ALCHEMY_COMPONENTS[k]);
              return `
                <article class="hybrid-row ${crafted ? '' : 'locked'} ${equipped ? 'equipped' : ''}" style="--hyb-accent:${esc(rec.accent)}" data-hybrid="${rec.id}">
                  <div class="hybrid-info">
                    <h4>${rec.icon} ${esc(rec.name)} ${rec.cursed ? '<span class="cursed-tag">CURSED</span>' : ''}</h4>
                    <p>${esc(rec.desc)}</p>
                    <p style="font-size:10.5px;opacity:0.72">Recipe: ${p1.icon} ${esc(p1.name)} + ${p2.icon} ${esc(p2.name)}</p>
                  </div>
                  ${crafted ? `
                    <button type="button" class="hybrid-equip-btn ${equipped ? 'active' : ''}" data-equip="${rec.id}">
                      ${equipped ? '✓ Equipped' : 'Equip'}
                    </button>
                  ` : `
                    <button type="button" class="hybrid-equip-btn" data-load-pair="${rec.pair[0]}:${rec.pair[1]}">Load</button>
                  `}
                </article>
              `;
            }).join('')}
          </div>
        </section>
      </div>
    `;

    card.querySelector('#crucible-a')?.addEventListener('click', () => { slotA = null; flashMsg = ''; render(); });
    card.querySelector('#crucible-b')?.addEventListener('click', () => { slotB = null; flashMsg = ''; render(); });

    card.querySelectorAll('[data-comp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.comp;
        flashMsg = '';
        if (slotA === id) slotA = null;
        else if (slotB === id) slotB = null;
        else if (!slotA) slotA = id;
        else if (!slotB) slotB = id;
        else { slotA = slotB; slotB = id; }
        render();
      });
    });

    card.querySelectorAll('[data-load-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [a, b] = btn.dataset.loadPair.split(':');
        slotA = a;
        slotB = b;
        flashMsg = '';
        render();
      });
    });

    card.querySelector('#alchemy-fuse-btn')?.addEventListener('click', () => {
      const curRf = loadRuneforge();
      const res = craftFusion(slotA, slotB, curRf.shards ?? 0);
      if (!res.ok) {
        flashMsg = res.reason;
        render();
        return;
      }
      if (!res.alreadyCrafted && res.cost > 0) {
        curRf.shards = Math.max(0, (curRf.shards ?? 0) - res.cost);
        saveRuneforge(curRf);
      }
      flashMsg = `✨ Forged ${res.recipe.icon} ${res.recipe.name}!`;
      onFused?.(res.recipe);
      render();
    });

    card.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.equip;
        toggleEquipFusion(id);
        flashMsg = '';
        render();
      });
    });
  }

  render();
  p.open(opener);
}
