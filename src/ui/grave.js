// Grave mode's screens (game/grave.js has the rules), loaded only when needed, off the title's
// budget: the New campaign switch, a fallen hero's card in camp (Raise and Recruit), the
// memorial under the party, and the Grave runs in Past runs.

import { unitIcon } from './icons.js';
import { announce } from './announce.js';
import { CLASS_BLURB } from './camp.js';
import { TEMPLATES, CLASS_CHOICES, classOf } from '../game/units.js';
import { NODES, nodeName, heroName, levelForXp } from '../game/campaign.js';
import { canRaise, raiseCost, RECRUIT_NAMES } from '../game/grave.js';
import '../styles/grave.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const roomName = (id) => (NODES[id] ? nodeName(id) : id);
const killer = (code) => TEMPLATES[code]?.name?.toLowerCase();
const article = (w) => (/^[aeiou]/.test(w) ? 'an' : 'a');
/** A recruit's class in a few words. */
const ROLE = {
  F: 'Heavy armour, Second Wind', P: 'Smites, lays on hands', Z: 'Rage and Reckless Attack',
  W: 'Spells and Shield', K: 'Eldritch Blast, hexes', S: 'Fire, Quickened Spell',
  R: 'Sneak Attack, Cunning Action', A: 'Longbow, Hunter’s Mark', M: 'Fast, Flurry of Blows',
  C: 'Healer in heavy armour', B: 'Inspiration, Cutting Words', D: 'Entangle, healing',
};
const STONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V9a6 6 0 0 1 12 0v12M4 21h16M12 8v6M9.5 10.5h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>';
const BANNER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3M6 4h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** The New campaign step's Grave mode switch (once); its state is `camp.grave`, passed to onNewCampaign. */
export function graveSwitch(camp) {
  if (document.getElementById('grave-switch')) return;
  const el = document.createElement('label');
  el.id = 'grave-switch';
  el.className = 'grave-switch';
  el.innerHTML = `<input type="checkbox" role="switch"${camp.grave ? ' checked' : ''}>
    <span class="grave-ico">${STONE}</span>
    <span class="grave-switch-text"><b>Grave mode</b><small>Heroes who die stay dead</small></span>
    <span class="grave-knob" aria-hidden="true"></span>`;
  el.dataset.hint = 'The temple can raise them at a long rest, for gold. Recruits fill empty places.';
  el.querySelector('input').addEventListener('change', (ev) => { camp.grave = ev.target.checked; });
  document.querySelector('#title-setup .title-tips').before(el);
}

/** A fallen hero's card: how they died, the temple's price and a recruit to take their place. */
function cardHtml(camp, state, code) {
  const rec = state.party[code];
  const name = heroName(code, rec);
  const cls = classOf(code, rec);
  const { room, round, by } = rec.dead;
  const foe = killer(by);
  const cost = raiseCost(state);
  const why = canRaise(state, code);
  const note = why === 'Only at a long rest' ? 'The temple raises the dead at a long rest: a rest stop or an act’s end.'
    : why === 'Not enough gold' ? `The temple asks ${cost} gold; the party has ${state.gold ?? 0}.` : '';
  const open = camp.recruit?.code === code ? camp.recruit : null;
  let recruit = '';
  if (open) {
    const level = Math.max(3, levelForXp(state.xp) - 2);
    const fallback = RECRUIT_NAMES[code][(state.fallen?.length ?? 0) % RECRUIT_NAMES[code].length];
    const who = open.name?.trim() || fallback;
    const buttons = CLASS_CHOICES[code].map((c) => {
      const role = ROLE[c] ?? '';
      return `<button type="button" data-recruit-cls="${c}" aria-pressed="${c === open.cls}" data-hint="${esc(CLASS_BLURB[c])}"><span class="grave-face small">${unitIcon({ code: c })}</span><b>${esc(TEMPLATES[c].cls)}</b><small>${esc(role)}</small></button>`;
    }).join('');
    recruit = `<div class="grave-recruit">
      <div class="give-label">A level ${level} recruit takes ${esc(name)}’s place</div>
      <div class="give" role="group" aria-label="The recruit’s class">${buttons}</div>
      <label class="grave-name"><span>Name</span><input type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="${esc(fallback)}" value="${esc(open.name ?? '')}"></label>
      <p class="grave-warn">${esc(name)} will be gone for good.</p>
      <div class="grave-confirm"><button type="button" data-recruit-cancel>Not now</button><button type="button" class="primary" data-recruit="${code}">Take on ${esc(who)}</button></div>
    </div>`;
  }
  return `<div class="grave-top">
      <span class="grave-face">${unitIcon({ code: cls })}</span>
      <span class="grave-who"><b>${esc(name)}</b><small>${esc(TEMPLATES[cls].cls)} · Lv ${rec.level}</small></span>
      <span class="grave-seal">${STONE}Fallen</span>
    </div>
    <p class="grave-epitaph">Fell in <b>${esc(roomName(room))}</b>, round ${round}${foe ? `, to ${article(foe)} ${esc(foe)}` : ''}.</p>
    <div class="grave-acts">
      <button type="button" class="grave-raise" data-raise="${code}"${why ? ' disabled' : ''}>${SUN}<span>Raise ${esc(name)} · ${cost} gold</span></button>
      <button type="button" class="grave-hire" data-recruit-open="${code}" aria-expanded="${!!open}"${open ? ' hidden' : ''}>${BANNER}<span>Recruit</span></button>
    </div>
    ${note ? `<p class="grave-note">${esc(note)}</p>` : ''}
    ${recruit}`;
}

/** Fills the camp's fallen cards (`data-fallen`, drawn empty by partyHtml) and the memorial under them. */
export function fillGrave(camp) {
  const state = camp.state;
  const party = document.getElementById('camp-party');
  if (!state?.grave || !party) return;
  if (camp.recruit && !state.party[camp.recruit.code]?.dead) camp.recruit = null;
  const draw = (card) => {
    card.innerHTML = cardHtml(camp, state, card.dataset.fallen);
    card.classList.add('drawn');
  };
  for (const card of party.querySelectorAll('[data-fallen]')) {
    draw(card);
    card.onclick = (ev) => {
      const b = ev.target.closest('button');
      if (!b || b.disabled) return;
      const code = card.dataset.fallen;
      const name = heroName(code, state.party[code]);
      if (b.dataset.raise) return camp.h.onRaise(code);
      if (b.dataset.recruitOpen) camp.recruit = { code, cls: CLASS_CHOICES[code][0], name: '' };
      else if (b.dataset.recruitCls) camp.recruit.cls = b.dataset.recruitCls;
      else if (b.dataset.recruitCancel) camp.recruit = null;
      else if (b.dataset.recruit) {
        const { cls, name: chosen } = camp.recruit;
        camp.recruit = null;
        return camp.h.onRecruit(code, cls, chosen);
      } else return;
      draw(card);
      const focus = b.dataset.recruitCls ? `[data-recruit-cls="${b.dataset.recruitCls}"]` : b.dataset.recruitOpen ? '[aria-pressed="true"]' : '[data-recruit-open]';
      card.querySelector(focus)?.focus();
      if (b.dataset.recruitOpen) announce(`Choose a recruit to take ${name}’s place.`);
    };
    card.oninput = (ev) => {
      if (!camp.recruit || !ev.target.matches('input')) return;
      camp.recruit.name = ev.target.value;
      const fallback = ev.target.placeholder;
      card.querySelector('[data-recruit]').textContent = `Take on ${ev.target.value.trim() || fallback}`;
    };
  }
  party.querySelector('.memorial')?.remove();
  const fallen = state.fallen ?? [];
  if (!fallen.length) return;
  const list = fallen.map((f) => `<li><span class="memorial-cross" aria-hidden="true">✝</span><b>${esc(f.name)}</b><small>${esc(f.cls)} · Lv ${f.level} · ${esc(roomName(f.room))}</small></li>`).join('');
  party.insertAdjacentHTML('beforeend', `<section class="memorial" aria-label="In memory"><h4>${STONE}In memory</h4><ul>${list}</ul></section>`);
  document.dispatchEvent(new Event('grave-drawn')); // co-op marks the Raise votes
}

/** Past runs: a Grave run's mark, its end if all fell, its fallen heroes greyed and remembered. */
export function markRuns(box, runs) {
  const cards = box.querySelectorAll('.runs > li');
  runs.forEach((r, i) => {
    const li = cards[i];
    if (!r.grave || !li || li.classList.contains('grave')) return;
    li.classList.add('grave');
    if (r.result === 'fallen') {
      li.classList.add('fallen');
      li.querySelector('.run-crest').innerHTML = STONE;
      li.querySelector('.run-title b').textContent = 'All fallen';
    }
    li.querySelector('.run-diff')?.insertAdjacentHTML('beforebegin', '<span class="run-grave">Grave</span>');
    const fell = r.fallen ?? [];
    for (const hero of li.querySelectorAll('.run-hero')) {
      const f = fell.find((x) => x.name === hero.querySelector('.run-who b')?.textContent);
      if (f) hero.classList.add('fell');
    }
    if (fell.length) {
      li.querySelector('.run-stats').insertAdjacentHTML('afterend', `<p class="run-fallen"><span aria-hidden="true">✝</span> Remembered: ${fell.map((f) => `<b>${esc(f.name)}</b> <small>(${esc(f.room)})</small>`).join(', ')}</p>`);
    }
  });
}
