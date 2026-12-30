// Draft Gauntlet & Boss Rush modal UI + live in-fight Gauntlet HUD (lazy-loaded by src/main.js).
// Uses .overlay + .overlay-card + .close-x from src/styles/overlays.css for consistent framing.

import '../styles/gauntlet.css';
import { Overlay } from './overlay.js';
import { HERO_CODES } from '../game/campaign.js';
import { TEMPLATES, classOf } from '../game/units.js';
import {
  PACTS, draftOffers, currentGauntletRoom, gauntletScore, pactMultiplier, loadBestGauntlet,
} from '../game/gauntlet.js';
import { saveRunCard } from './runCard.js';
import { levelById } from '../game/maps.js';
import { ITEMS } from '../game/items.js';
import { partySynergies } from '../game/synergies.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let panel = null;
let el = null;
let hudEl = null;

function ensurePanel() {
  if (panel) return panel;
  el = document.createElement('section');
  el.id = 'gauntlet';
  el.className = 'overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'gt-head');
  el.innerHTML = '<div class="overlay-card gt-card"></div>';
  document.body.append(el);
  panel = new Overlay(el);
  return panel;
}

/** Sync CSS offset so Controls (#help) always sits cleanly beneath #gauntlet-hud. */
function syncGauntletHudOffset() {
  if (typeof document === 'undefined') return;
  const visible = Boolean(hudEl && !hudEl.hidden);
  document.body.classList.toggle('gauntlet-live', visible);
  if (visible) {
    const h = Math.ceil(hudEl.getBoundingClientRect().height || hudEl.offsetHeight || 34);
    document.documentElement.style.setProperty('--gt-hud-h', `${h + 8}px`);
  } else {
    document.documentElement.style.removeProperty('--gt-hud-h');
  }
}

/** Update or hide the live Gauntlet / Boss Rush HUD pill during combat. */
export function updateGauntletHud(run, { onAbandon } = {}) {
  if (typeof document === 'undefined') return;
  if (!run) {
    if (hudEl) hudEl.hidden = true;
    syncGauntletHudOffset();
    return;
  }
  if (!hudEl) {
    hudEl = document.createElement('div');
    hudEl.id = 'gauntlet-hud';
    document.body.append(hudEl);
    window.addEventListener('resize', syncGauntletHudOffset, { passive: true });
  }
  const total = run.rooms.length;
  const od = run.overdrive ?? 0;
  const label = od > 0
    ? `Overdrive +${od} · Floor ${run.roomIndex + 1}`
    : run.variant === 'bossRush'
      ? `Boss Rush · ${run.roomIndex + 1}/${total}`
      : `Gauntlet · Room ${run.roomIndex + 1}/${total}`;
  const mult = pactMultiplier(run.pacts, od);
  const score = gauntletScore(run).total;
  const pactChips = run.pacts.map((id) => {
    const p = PACTS[id];
    const tip = p ? `${p.boon} | Curse: ${p.curse}` : id;
    return `<span title="${esc(tip)}" style="padding:1px 6px;border-radius:6px;background:#8f232344;border:1px solid #d96b6b66;color:#ffc4ba;font-size:10.5px">☠ ${esc(p?.name?.replace(/^Pact of (the )?|^Vow of (the )?/, '') ?? id)}</span>`;
  }).join('');
  hudEl.hidden = false;
  hudEl.innerHTML = `<strong style="color:#f0cf7b;font-family:var(--display,Cinzel,serif);letter-spacing:0.04em">${esc(label)}</strong>`
    + `<span style="opacity:0.75">·</span><span>${score.toLocaleString()} pts</span>`
    + (mult > 1 ? `<span style="padding:1px 6px;border-radius:999px;background:#8f232344;color:#ffb8b8;font-weight:600">${mult.toFixed(2)}×</span>` : '')
    + pactChips
    + (onAbandon ? '<button type="button" id="gt-hud-quit" title="Abandon Gauntlet run" style="margin-left:auto;padding:1px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.06);color:#e9dec4;font-size:11px;cursor:pointer">✕ Quit</button>' : '');
  if (onAbandon) hudEl.querySelector('#gt-hud-quit')?.addEventListener('click', () => onAbandon());
  requestAnimationFrame(syncGauntletHudOffset);
  syncGauntletHudOffset();
}

function pipsHtml(run) {
  const total = run.rooms.length;
  const isBossRush = run.variant === 'bossRush';
  return Array.from({ length: total }, (_, i) => {
    const done = i < run.cleared;
    const now = i === run.roomIndex && run.phase !== 'won' && run.phase !== 'lost';
    const boss = isBossRush || i === total - 1;
    const cls = `gt-pip${done ? ' done' : ''}${now ? ' now' : ''}${boss ? ' boss' : ''}`;
    const prefix = done ? '✓ ' : boss ? '👑 ' : '';
    const text = isBossRush ? `${prefix}Boss ${i + 1}` : (boss ? `${prefix}Boss` : `${prefix}Room ${i + 1}`);
    const sep = i < total - 1 ? '<span class="gt-pip-sep" aria-hidden="true"></span>' : '';
    return `<span class="${cls}">${text}</span>${sep}`;
  }).join('');
}

const KIND_ICON = { hero: '🛡', relic: '✦', supply: '🧪', pact: '☠' };

function partyBarHtml(run) {
  const heroes = HERO_CODES.map((code) => {
    const rec = run.party[code];
    const t = TEMPLATES[classOf(code, rec)];
    return `<span class="gt-hero-chip"><b>${esc(t.cls)}</b> Lv${rec.level ?? 3} <span class="gt-hero-hp">${rec.hp ?? '?'} HP</span></span>`;
  }).join('');
  const pacts = run.pacts.map((id) => `<span class="gt-pact-chip">☠ ${esc(PACTS[id]?.name ?? id)}</span>`).join('');
  const syns = partySynergies(run.party, run.relics ?? [])
    .map((s) => `<span class="gt-syn-chip" title="${esc(s.detail)}">${s.icon} ${esc(s.label)}</span>`)
    .join('');
  return `<div class="gt-party"><span class="gt-party-label">Warband</span>${heroes}${pacts}${syns}</div>`;
}

const MODE_MENU = [
  { action: 'bossRush', icon: '⚔', title: 'Boss Rush', desc: '6 Act bosses back-to-back' },
  { action: 'sandbox',  icon: '🧪', title: 'Custom Sandbox', desc: 'Build any test fight' },
  { action: 'spire',    icon: '🗼', title: 'Abyssal Spire', desc: 'Weekly mutator tower' },
  { action: 'raids',    icon: '💀', title: 'Mythic Raids', desc: 'Multi-boss phylactery trials' },
  { action: 'race',     icon: '🏁', title: 'Race & Chaos', desc: 'Seeded speedrun & wheel' },
  { action: 'trials',   icon: '🏟', title: 'Champion Trials', desc: '4v4 async ghost PvP' },
];

const WARBAND_MENU = [
  { action: 'runeforge',    icon: '◆',  title: 'Runeforge', desc: 'Socket elemental runes' },
  { action: 'talents',      icon: '🌿', title: 'Hero Talents', desc: '3-tier skill trees' },
  { action: 'artifactSets', icon: '✦',  title: 'Artifact Sets', desc: 'Awaken relic bonuses' },
  { action: 'companions',   icon: '🐾', title: 'Menagerie', desc: '3D battle companions' },
  { action: 'profiles',     icon: '📋', title: 'Build Profiles', desc: 'Save & swap loadouts' },
  { action: 'seasonPass',   icon: '🔥', title: 'Season Pass', desc: '20-tier ember rewards' },
  { action: 'legends',      icon: '🏆', title: 'Hall of Legends', desc: 'Class prestige ranks' },
  { action: 'bounties',     icon: '📜', title: 'Bounties', desc: 'Daily slayer contracts' },
  { action: 'expeditions',  icon: '🧭', title: 'Expeditions', desc: 'Idle guild missions' },
  { action: 'cosmetics',    icon: '🎨', title: 'Hero Style', desc: 'Outfits & callsign titles' },
  { action: 'analytics',    icon: '📊', title: 'Battle Analytics', desc: 'Last fight HP-swing chart' },
];

/** Open the 3-card Draft Gauntlet / Boss Rush choice overlay before a room. */
export function openGauntletDraft(run, {
  opener = null, onPick, onReroll, onAbandon, onLeaderboard, onBossRush, onSandbox, onCosmetics, onTalents, onTrials, onRuneforge, onSpire, onBounties, onExpeditions, onRace, onAnalytics, onRaids, onCompanions, onLegends, onArtifactSets, onProfiles, onSeasonPass,
}) {
  const p = ensurePanel();
  const card = el.querySelector('.gt-card');
  const offers = draftOffers(run);
  const nextRoom = currentGauntletRoom(run);
  const od = run.overdrive ?? 0;
  const mult = pactMultiplier(run.pacts, od);
  const best = loadBestGauntlet();
  const isBossRush = run.variant === 'bossRush';
  const total = run.rooms.length;
  const rerolls = run.rerolls ?? 0;
  const isBossNext = isBossRush || run.roomIndex === total - 1;
  const modesItems = MODE_MENU.filter((m) => m.action !== 'bossRush' || (!isBossRush && run.step === 0));

  card.innerHTML = `
    <header class="gt-head">
      <div class="gt-head-text">
        <p class="gt-kicker">${od > 0 ? `🔥 Overdrive +${od} · Endless Floor ${run.roomIndex + 1}` : isBossRush ? `Boss Rush · Boss ${run.roomIndex + 1} of ${total}` : `Draft Gauntlet · Room ${run.roomIndex + 1} of ${total}`}</p>
        <h2 id="gt-head">${run.step === 0 ? (isBossRush ? 'Prepare for the Boss Rush' : 'Choose Your Opening Edge') : 'Draft 1 of 3 Upgrades'}</h2>
        <div class="gt-head-sub">
          <span class="gt-next-pill ${isBossNext ? 'boss' : ''}">${isBossNext ? '👑 Boss:' : '⚔ Next:'} ${esc(nextRoom.name)}</span>
          <span>Pick 1 card to march straight into combat.</span>
        </div>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="gt-progress">
      <div class="gt-pips">${pipsHtml(run)}</div>
      <div class="gt-meta">
        <span class="gt-meta-chip">${run.rounds} rnds</span>
        ${mult > 1 ? `<span class="gt-mult">${mult.toFixed(2)}× Score</span>` : ''}
        ${best ? `<span class="gt-meta-chip">Best ${best.score.toLocaleString()}</span>` : ''}
      </div>
    </div>
    <div class="gt-choices">
      ${offers.map((c, idx) => `
        <button type="button" class="gt-pick kind-${c.kind}" data-pick="${idx}">
          <div class="gt-card-top">
            <span class="gt-badge">${esc(c.badge)}</span>
            <span class="gt-card-ico" aria-hidden="true">${KIND_ICON[c.kind] ?? '✦'}</span>
          </div>
          <h3>${esc(c.title)}</h3>
          <p class="gt-subline">${c.kind === 'pact' ? `✓ ${esc(c.subtitle)}` : esc(c.subtitle)}</p>
          <p class="gt-desc">${c.kind === 'pact' ? `☠ ${esc(c.desc)}` : esc(c.desc)}</p>
          <span class="gt-cta">${c.kind === 'pact' ? 'Seal Pact & Enter →' : 'Draft & Enter Room →'}</span>
        </button>
      `).join('')}
    </div>
    ${partyBarHtml(run)}
    <footer class="gt-foot">
      <div class="gt-actions">
        ${rerolls > 0 ? `<button type="button" data-action="reroll">🎲 Reroll (${rerolls})</button>` : ''}
        <div class="gt-pop-wrap">
          <button type="button" class="quiet gt-pop-trigger" data-pop="modes" aria-expanded="false">⚔ Modes ▾</button>
          <div class="gt-pop-menu" data-pop-menu="modes" hidden>
            ${modesItems.map((m) => `<button type="button" class="gt-pop-item" data-action="${m.action}"><span>${m.icon}</span><span><b>${esc(m.title)}</b><small>${esc(m.desc)}</small></span></button>`).join('')}
          </div>
        </div>
        <div class="gt-pop-wrap">
          <button type="button" class="quiet gt-pop-trigger" data-pop="warband" aria-expanded="false">🛡 Warband ▾</button>
          <div class="gt-pop-menu" data-pop-menu="warband" hidden>
            ${WARBAND_MENU.map((w) => `<button type="button" class="gt-pop-item" data-action="${w.action}"><span>${w.icon}</span><span><b>${esc(w.title)}</b><small>${esc(w.desc)}</small></span></button>`).join('')}
          </div>
        </div>
        <button type="button" class="quiet" data-action="board">🏆 Leaderboard</button>
      </div>
      <div class="gt-actions-right">
        <button type="button" class="quiet gt-danger" data-action="abandon">✕ Abandon Run</button>
      </div>
    </footer>
  `;

  const closePops = () => {
    for (const m of card.querySelectorAll('[data-pop-menu]')) m.hidden = true;
    for (const t of card.querySelectorAll('[data-pop]')) t.setAttribute('aria-expanded', 'false');
  };

  card.onclick = (ev) => {
    const popBtn = ev.target.closest('button[data-pop]');
    if (popBtn) {
      ev.stopPropagation();
      const target = card.querySelector(`[data-pop-menu="${popBtn.dataset.pop}"]`);
      const opening = target?.hidden;
      closePops();
      if (target && opening) {
        target.hidden = false;
        popBtn.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    const pickBtn = ev.target.closest('button[data-pick]');
    if (pickBtn) {
      closePops();
      const chosen = offers[Number(pickBtn.dataset.pick)];
      if (chosen) {
        p.close();
        onPick?.(chosen);
      }
      return;
    }
    const act = ev.target.closest('button[data-action]')?.dataset.action;
    if (!act) {
      if (!ev.target.closest('.gt-pop-wrap')) closePops();
      return;
    }
    closePops();
    if (act === 'reroll') {
      onReroll?.();
    } else if (act === 'bossRush') {
      p.close();
      onBossRush?.(ev.target);
    } else if (act === 'sandbox') {
      p.close();
      onSandbox?.(ev.target);
    } else if (act === 'spire') {
      p.close();
      onSpire?.(ev.target);
    } else if (act === 'raids') {
      p.close();
      onRaids?.(ev.target);
    } else if (act === 'companions') {
      onCompanions?.(ev.target);
    } else if (act === 'artifactSets') {
      onArtifactSets?.(ev.target);
    } else if (act === 'profiles') {
      onProfiles?.(ev.target);
    } else if (act === 'seasonPass') {
      onSeasonPass?.(ev.target);
    } else if (act === 'legends') {
      onLegends?.(ev.target);
    } else if (act === 'race') {
      p.close();
      onRace?.(ev.target);
    } else if (act === 'analytics') {
      onAnalytics?.(ev.target);
    } else if (act === 'runeforge') {
      onRuneforge?.(ev.target);
    } else if (act === 'bounties') {
      onBounties?.(ev.target);
    } else if (act === 'expeditions') {
      onExpeditions?.(ev.target);
    } else if (act === 'trials') {
      p.close();
      onTrials?.(ev.target);
    } else if (act === 'talents') {
      onTalents?.(ev.target);
    } else if (act === 'cosmetics') {
      onCosmetics?.(ev.target);
    } else if (act === 'abandon') {
      p.close();
      onAbandon?.();
    } else if (act === 'board') {
      onLeaderboard?.(ev.target);
    }
  };

  p.open(opener);
}

/** Open the Draft Gauntlet / Boss Rush victory or defeat summary overlay with score breakdown. */
export function openGauntletSummary(run, { opener = null, onRestart, onOverdrive, onTitle, onLeaderboard }) {
  const p = ensurePanel();
  const card = el.querySelector('.gt-card');
  const sc = gauntletScore(run);
  const won = run.phase === 'won';
  const best = loadBestGauntlet();
  const isBossRush = run.variant === 'bossRush';
  const total = run.rooms.length;

  card.innerHTML = `
    <header class="gt-head">
      <div class="gt-head-text">
        <p class="gt-kicker">${isBossRush ? 'Boss Rush' : 'Draft Gauntlet'} · ${won ? 'Cleared' : 'Run Ended'}</p>
        <h2 id="gt-head">${won ? (isBossRush ? 'All 6 Bosses Vanquished!' : 'Victory in the Gauntlet!') : `Fallen in ${isBossRush ? 'Boss' : 'Room'} ${run.roomIndex + 1}`}</h2>
        <p class="gt-sub">${run.cleared} of ${total} cleared · ${run.rounds} total rounds · ${run.downed} hero fall${run.downed === 1 ? '' : 's'}</p>
      </div>
      <button type="button" class="close-x" data-close aria-label="Close">✕</button>
    </header>
    <div class="gt-score-box">
      <div class="gt-stat"><span>Final Score</span><b>${sc.total.toLocaleString()}</b></div>
      <div class="gt-stat"><span>Pact Multiplier</span><b>${sc.mult.toFixed(2)}×</b></div>
      <div class="gt-stat"><span>Speed Bonus</span><b>+${sc.speedPts.toLocaleString()}</b></div>
      <div class="gt-stat"><span>Personal Best</span><b>${(best?.score ?? sc.total).toLocaleString()}</b></div>
    </div>
    ${run.history.length ? `<p class="gt-sub"><b>Drafted:</b> ${run.history.map(esc).join(' · ')}</p>` : ''}
    ${partyBarHtml(run)}
    <footer class="gt-foot">
      <div class="gt-actions">
        ${won && onOverdrive ? '<button type="button" class="primary" data-action="overdrive">🔥 Enter Overdrive (Endless)</button>' : ''}
        <button type="button" class="${won && onOverdrive ? '' : 'primary'}" data-action="restart">${isBossRush ? 'New Boss Rush' : 'New Gauntlet'}</button>
        <button type="button" data-action="share">Save Share Card</button>
        <button type="button" data-action="board">Leaderboard</button>
        <button type="button" class="quiet" data-action="title">Back to title</button>
      </div>
    </footer>
  `;

  card.onclick = (ev) => {
    const act = ev.target.closest('button[data-action]')?.dataset.action;
    if (act === 'overdrive') {
      p.close();
      onOverdrive?.();
    } else if (act === 'restart') {
      p.close();
      onRestart?.();
    } else if (act === 'share') {
      const btn = ev.target.closest('button');
      btn.disabled = true;
      const summary = {
        modeBadge: isBossRush ? 'BOSS RUSH' : 'DRAFT GAUNTLET',
        score: sc.total,
        headline: won
          ? (isBossRush ? 'All 6 Act Bosses Vanquished' : '5-Room Draft Gauntlet Cleared')
          : `Reached ${isBossRush ? 'Boss' : 'Room'} ${run.roomIndex + 1} of ${total}`,
        difficulty: `${sc.mult.toFixed(2)}× Pact Multiplier`,
        won: run.cleared,
        lost: won ? 0 : 1,
        rounds: run.rounds,
        routeLabel: isBossRush ? 'BOSSES FACED' : 'GAUNTLET PATH',
        route: run.rooms.slice(0, Math.max(1, run.cleared + (won ? 0 : 1))).map((id) => levelById(id)?.name ?? id),
        pacts: run.pacts.map((id) => PACTS[id]?.name ?? id),
        heroes: HERO_CODES.map((code, idx) => {
          const rec = run.party[code];
          const t = TEMPLATES[classOf(code, rec)];
          return {
            name: rec.name || t.name,
            cls: t.cls,
            level: rec.level ?? 3,
            damage: 0,
            kills: 0,
            healing: 0,
            downed: 0,
            mvp: idx === 0,
            items: (rec.items ?? []).map((id) => ITEMS[id]?.name ?? id),
          };
        }),
      };
      saveRunCard(summary).then(() => {
        btn.textContent = 'Saved!';
        setTimeout(() => { btn.textContent = 'Save Share Card'; btn.disabled = false; }, 1600);
      }).catch(() => { btn.disabled = false; });
    } else if (act === 'title') {
      p.close();
      onTitle?.();
    } else if (act === 'board') {
      onLeaderboard?.(ev.target);
    }
  };

  p.open(opener);
}
