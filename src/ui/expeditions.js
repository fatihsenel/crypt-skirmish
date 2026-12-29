// Guild Hall Expeditions modal (lazy-loaded by src/main.js).

import '../styles/expeditions.css';
import { Overlay } from './overlay.js';
import {
  EXPEDITIONS, ROSTER_HEROES, expeditionOdds, loadExpeditions, startExpedition, collectExpedition,
} from '../game/expeditions.js';
import { grantRuneshards } from '../game/runeforge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let picked = ['W', 'R'];
let timer = null;
let notice = '';

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'expeditions';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'ex-head');
  el.innerHTML = '<div class="overlay-card ex-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function render() {
  const card = el.querySelector('.ex-card');
  const st = loadExpeditions();
  const active = st.active;
  const now = Date.now();
  const leftSec = active ? Math.max(0, Math.ceil((active.endsAt - now) / 1000)) : 0;
  const ready = active && leftSec === 0;

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">Bench Hero Contracts · ${st.completed} Completed</p>
        <h2 id="ex-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Guild Hall Expeditions</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">Assign 2 bench heroes from your 12-class roster to run crypt contracts for Runeshards.</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    ${notice ? `<div style="padding:8px 12px;border-radius:8px;background:rgba(56,189,248,0.14);border:1px solid rgba(96,200,255,0.45);color:#cceeff;font-size:12.5px">${esc(notice)}</div>` : ''}

    ${active ? `
      <div class="ex-item" style="border-color:rgba(96,200,255,0.6)">
        <div>
          <h3>Active: ${esc(EXPEDITIONS.find((e) => e.id === active.id)?.name ?? active.id)}</h3>
          <p>Squad: <b>${active.squad.map((c) => ROSTER_HEROES.find((h) => h.code === c)?.name ?? c).join(' + ')}</b> · Success Odds: <b>${active.odds}%</b> · ${ready ? 'Ready to collect!' : `${leftSec}s remaining`}</p>
        </div>
        <button type="button" class="ex-btn" id="ex-collect"${ready ? '' : ' disabled'}>${ready ? 'Collect Rewards →' : `${leftSec}s...`}</button>
      </div>
    ` : `
      <div>
        <div style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.08em;color:#f0cf7b;margin-bottom:6px">Select 2 Bench Heroes (${picked.length}/2)</div>
        <div class="ex-roster">
          ${ROSTER_HEROES.map((h) => `<button type="button" class="ex-hero${picked.includes(h.code) ? ' picked' : ''}" data-hero="${h.code}">${esc(h.name)}</button>`).join('')}
        </div>
      </div>
      <div class="ex-list">
        ${EXPEDITIONS.map((e) => {
          const odds = expeditionOdds(e, picked);
          return `<article class="ex-item">
            <div>
              <h3>${e.icon} ${esc(e.name)} <span style="font-size:11.5px;color:#60c8ff;font-family:sans-serif">+${e.rewardShards} ◆ · ${e.durationSec}s</span></h3>
              <p>${esc(e.desc)} · Success Odds: <b>${odds}%</b></p>
            </div>
            <button type="button" class="ex-btn" data-dispatch="${e.id}"${picked.length < 2 ? ' disabled' : ''}>Dispatch →</button>
          </article>`;
        }).join('')}
      </div>
    `}
  `;

  card.querySelectorAll('[data-hero]').forEach((b) => b.addEventListener('click', () => {
    const code = b.dataset.hero;
    if (picked.includes(code)) picked = picked.filter((c) => c !== code);
    else if (picked.length < 2) picked = [...picked, code];
    else picked = [picked[1], code];
    render();
  }));
  card.querySelectorAll('[data-dispatch]').forEach((b) => b.addEventListener('click', () => {
    notice = '';
    startExpedition(b.dataset.dispatch, picked);
    render();
  }));
  card.querySelector('#ex-collect')?.addEventListener('click', () => {
    const res = collectExpedition();
    if (res.ok) {
      grantRuneshards(res.rewardShards);
      notice = res.success
        ? `✓ ${res.expName} succeeded! Earned +${res.rewardShards} ◆ Runeshards.`
        : `⚠ ${res.expName} ran into trouble — salvaged +${res.rewardShards} ◆ Runeshards.`;
      render();
    }
  });
}

export function openExpeditions({ opener = null } = {}) {
  const p = ensurePanel();
  notice = '';
  render();
  clearInterval(timer);
  timer = setInterval(() => {
    if (el.hidden) { clearInterval(timer); return; }
    if (loadExpeditions().active) render();
  }, 1000);
  p.open(opener);
}
