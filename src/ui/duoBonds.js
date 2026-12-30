// Item 1: Fire Emblem-Style Hero Bonds, Campfire Support Skits & Duo Ultimates Modal (lazy-loaded).

import '../styles/duoBonds.css';
import { Overlay } from './overlay.js';
import {
  PAIR_ORDER,
  BOND_RANKS,
  DUO_TECHNIQUES,
  SUPPORT_SKITS,
  bondRankFor,
  loadDuoBonds,
  markSkitWatched,
} from '../game/duoBonds.js';
import { grantRuneshards } from '../game/runeforge.js';
import { grantSeasonXp } from '../game/seasonPass.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SHORT_NAME = { F: 'Brannoc', W: 'Ilsa', R: 'Wren', C: 'Maela' };
const RANK_MIN = Object.fromEntries(BOND_RANKS.map((r) => [r.rank, r.min]));

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'duo-bonds-modal';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'bonds-head');
  el.innerHTML = '<div class="overlay-card bonds-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

export function openDuoBondsModal({ opener = null, onReward = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.bonds-card');
  let activeSkit = null; // { pair, skit, rewardNote }

  function render() {
    const state = loadDuoBonds();
    const totalSkits = PAIR_ORDER.reduce((sum, k) => sum + (SUPPORT_SKITS[k]?.length ?? 0), 0);
    const watchedCount = state.watched.length;
    const unlockedDuos = PAIR_ORDER.filter((k) => (state.points[k] ?? 0) >= 3).length;

    const skitStageHtml = activeSkit ? `
      <section class="skit-stage" aria-live="polite">
        <div class="skit-head">
          <h3>🔥 Campfire Skit · ${esc(activeSkit.skit.title)} <span style="opacity:.7;font-size:12px">(Rank ${esc(activeSkit.skit.rank)})</span></h3>
          <div style="display:flex;align-items:center;gap:8px">
            ${activeSkit.rewardNote ? `<span class="skit-reward">${esc(activeSkit.rewardNote)}</span>` : ''}
            <button type="button" class="quiet" id="skit-close-btn" style="padding:3px 9px;font-size:11.5px">Close Skit</button>
          </div>
        </div>
        <div class="skit-lines">
          ${activeSkit.skit.lines.map(([who, line]) => `
            <div class="skit-line">
              <span class="skit-speaker">${esc(who)}</span>
              <span class="skit-text">“${esc(line)}”</span>
            </div>
          `).join('')}
        </div>
      </section>
    ` : '';

    card.innerHTML = `
      <header class="bonds-header">
        <div>
          <p class="bonds-kicker">Campfire Support System · ${unlockedDuos}/6 Duo Ultimates · ${watchedCount}/${totalSkits} Skits</p>
          <h2 id="bonds-head" class="bonds-title">💞 Hero Bonds &amp; Duo Ultimates</h2>
          <p class="bonds-sub">Coordinate Assist Strikes &amp; fight side-by-side to raise pair Bonds (C → B → A → S). Stand within 10 ft of a Rank B+ partner in battle to unleash their once-per-fight Duo Ultimate!</p>
        </div>
        <button type="button" class="close-x" data-close aria-label="Close">✕</button>
      </header>
      <div class="bonds-scroll">
        ${skitStageHtml}
        <div class="bonds-grid">
          ${PAIR_ORDER.map((pairKey) => {
            const [a, b] = pairKey.split('-');
            const pts = state.points[pairKey] ?? 0;
            const rankInfo = bondRankFor(pts);
            const rankClass = rankInfo.rank === '—' ? 'rank-none' : `rank-${rankInfo.rank}`;
            const tech = DUO_TECHNIQUES[pairKey];
            const unlocked = pts >= 3;
            const empowered = pts >= 6;
            const skits = SUPPORT_SKITS[pairKey] ?? [];
            return `
              <article class="bond-pair-card" data-pair="${pairKey}">
                <div class="bond-pair-top">
                  <span class="bond-names">${esc(SHORT_NAME[a])} × ${esc(SHORT_NAME[b])}</span>
                  <span class="bond-rank-pill ${rankClass}">Rank ${esc(rankInfo.rank)} · ${esc(rankInfo.label)}</span>
                </div>
                <div class="bond-meter-row">
                  <div class="bond-meter"><i style="width:${Math.min(100, pts * 10)}%"></i></div>
                  <span style="font-variant-numeric:tabular-nums">${pts}/10 pts</span>
                </div>
                <div class="bond-duo-box" style="--duo-accent:${esc(tech.accent)}">
                  <div class="bond-duo-head">
                    <strong>${tech.icon} ${esc(tech.name)}</strong>
                    <span class="bond-duo-state ${unlocked ? 'unlocked' : ''}">${empowered ? '✦ Empowered A+' : unlocked ? '✦ Unlocked' : '🔒 Rank B'}</span>
                  </div>
                  <p>${esc(tech.desc)}</p>
                </div>
                <div class="bond-skits-row">
                  ${skits.map((sk) => {
                    const need = RANK_MIN[sk.rank] ?? 1;
                    const canRead = pts >= need;
                    const watched = state.watched.includes(`${pairKey}:${sk.rank}`);
                    return `
                      <button type="button" class="bond-skit-btn ${watched ? 'watched' : ''}" data-skit-pair="${pairKey}" data-skit-rank="${sk.rank}" ${canRead ? '' : 'disabled'}>
                        <span>${canRead ? (watched ? '✓' : '🔥') : '🔒'} ${esc(sk.title)}</span>
                        <small>${watched ? 'Read' : canRead ? '+10✦' : `Rank ${sk.rank}`}</small>
                      </button>
                    `;
                  }).join('')}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;

    card.querySelector('#skit-close-btn')?.addEventListener('click', () => {
      activeSkit = null;
      render();
    });

    card.querySelectorAll('[data-skit-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pair = btn.dataset.skitPair;
        const rank = btn.dataset.skitRank;
        const skit = (SUPPORT_SKITS[pair] ?? []).find((s) => s.rank === rank);
        if (!skit) return;
        const res = markSkitWatched(pair, rank);
        let rewardNote = 'Replaying Skit';
        if (res.newlyWatched) {
          grantRuneshards(res.shards);
          grantSeasonXp(res.seasonXp);
          rewardNote = `+${res.shards} Runeshards · +${res.seasonXp} Season XP!`;
          onReward?.(res);
        }
        activeSkit = { pair, skit, rewardNote };
        render();
        card.querySelector('.bonds-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  render();
  p.open(opener);
}
