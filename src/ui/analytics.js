// Battle Analytics & Round-by-Round HP-Swing Chart modal (lazy-loaded by src/main.js).

import '../styles/analytics.css';
import { Overlay } from './overlay.js';
import { loadLastAnalytics } from '../game/analytics.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'analytics';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'an-head');
  el.innerHTML = '<div class="overlay-card an-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

function buildSwingSvg(series) {
  const w = 680;
  const h = 140;
  const pad = 22;
  const maxVal = Math.max(10, ...series.flatMap((s) => [s.dealt, s.taken]));
  const stepX = series.length > 1 ? (w - pad * 2) / (series.length - 1) : 0;
  const pt = (i, v) => {
    const x = series.length > 1 ? pad + i * stepX : w / 2;
    const y = h - pad - (v / maxVal) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const dealtPts = series.map((s, i) => pt(i, s.dealt)).join(' ');
  const takenPts = series.map((s, i) => pt(i, s.taken)).join(' ');
  const dots = series.map((s, i) => {
    const [dx, dy] = pt(i, s.dealt).split(',');
    const [tx, ty] = pt(i, s.taken).split(',');
    return `<circle cx="${dx}" cy="${dy}" r="3.5" fill="#f0cf7b"/>`
      + `<circle cx="${tx}" cy="${ty}" r="3.5" fill="#ff5c77"/>`
      + `<text x="${dx}" y="${h - 5}" text-anchor="middle" fill="rgba(235,224,200,0.65)" font-size="10">R${s.round}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Round-by-round damage swing chart">
    <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="rgba(255,255,255,0.12)"/>
    <line x1="${pad}" y1="${pad}" x2="${w - pad}" y2="${pad}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="4 4"/>
    <polyline fill="none" stroke="#f0cf7b" stroke-width="2.5" points="${dealtPts}"/>
    <polyline fill="none" stroke="#ff5c77" stroke-width="2.5" points="${takenPts}"/>
    ${dots}
  </svg>`;
}

function exportAnalyticsPng(data) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 520;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#110f1a';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#f0cf7b66';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);

  ctx.fillStyle = '#f0cf7b';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(`CRYPT SKIRMISH · BATTLE ANALYTICS`, 42, 68);
  ctx.fillStyle = '#d9ccb2';
  ctx.font = '16px sans-serif';
  ctx.fillText(`${data.roomName} · ${data.result.toUpperCase()} in ${data.rounds} rounds · ${data.totalDealt} dealt / ${data.totalTaken} taken`, 42, 98);

  const maxDealt = Math.max(1, ...data.heroes.map((h) => h.dealt));
  data.heroes.forEach((h, i) => {
    const y = 148 + i * 54;
    ctx.fillStyle = '#f6e7c1';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${h.name} (${h.cls})`, 42, y);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(240, y - 14, 430, 18);
    ctx.fillStyle = '#f0cf7b';
    ctx.fillRect(240, y - 14, Math.max(8, (h.dealt / maxDealt) * 430), 18);
    ctx.fillStyle = '#cceeff';
    ctx.font = '14px sans-serif';
    ctx.fillText(`${h.dealt} dmg · ${h.kills} kills · ${h.taken} taken`, 688, y);
  });

  ctx.fillStyle = '#a99bb8';
  ctx.font = '14px sans-serif';
  ctx.fillText(`Combos: ${data.combos}   ·   Max Hit: ${data.maxHit}   ·   Shrines: ${data.shrines}   ·   Synchros: ${data.synchros}`, 42, 465);

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `crypt-skirmish-analytics.png`;
  a.click();
}

export function openAnalytics({ opener = null, data = null } = {}) {
  const p = ensurePanel();
  const card = el.querySelector('.an-card');
  const snap = data ?? loadLastAnalytics();
  const maxDealt = Math.max(1, ...snap.heroes.map((h) => h.dealt));

  card.innerHTML = `
    <header style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <p style="margin:0 0 2px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#60c8ff">Post-Fight Telemetry · ${esc(snap.result.toUpperCase())}</p>
        <h2 id="an-head" style="margin:0;font-family:var(--display,Cinzel,serif);font-size:24px;color:#f0cf7b">Battle Analytics</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:rgba(235,224,200,0.78)">${esc(snap.roomName)} · ${snap.rounds} rounds · Max Hit ${snap.maxHit}</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>

    <div class="an-kpis">
      <div class="an-kpi"><div class="an-kpi-label">Damage Dealt</div><div class="an-kpi-val">${snap.totalDealt}</div></div>
      <div class="an-kpi"><div class="an-kpi-label">Damage Taken</div><div class="an-kpi-val" style="color:#ff8a9b">${snap.totalTaken}</div></div>
      <div class="an-kpi"><div class="an-kpi-label">Combos / Shrines</div><div class="an-kpi-val" style="color:#60c8ff">${snap.combos} / ${snap.shrines}</div></div>
      <div class="an-kpi"><div class="an-kpi-label">Synchro Bursts</div><div class="an-kpi-val" style="color:#c084fc">${snap.synchros}</div></div>
    </div>

    <div>
      <h3 style="margin:0 0 8px;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#f0cf7b">Hero Damage &amp; Tanking Breakdown</h3>
      <div class="an-bars">
        ${snap.heroes.map((h) => `
          <div class="an-hero-row">
            <span><b style="color:#f6e7c1">${esc(h.name)}</b> <span style="opacity:0.65;font-size:11px">${esc(h.cls)}</span></span>
            <div class="an-track"><div class="an-bar-dealt" style="width:${Math.max(4, Math.round((h.dealt / maxDealt) * 100))}%"></div></div>
            <span style="text-align:right;font-variant-numeric:tabular-nums"><b>${h.dealt}</b> dmg · ${h.kills}K</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="an-chart-wrap">
      <div class="an-chart-head">
        <strong style="color:#f0cf7b;text-transform:uppercase;letter-spacing:0.08em">Round-by-Round Damage Swing</strong>
        <div class="an-legend">
          <span style="color:#f0cf7b">● Hero Dealt</span>
          <span style="color:#ff5c77">● Hero Taken</span>
        </div>
      </div>
      ${buildSwingSvg(snap.series)}
    </div>

    <footer class="an-foot">
      <span style="font-size:12px;opacity:0.75">Share your battle breakdown infographic with friends.</span>
      <button type="button" class="an-export" id="an-export-btn">⬇ Export Analytics PNG</button>
    </footer>
  `;

  card.querySelector('#an-export-btn')?.addEventListener('click', () => exportAnalyticsPng(snap));
  p.open(opener);
}
