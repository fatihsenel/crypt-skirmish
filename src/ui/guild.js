// The guild hall's panel (game/guild.js), opened from camp: the hall and its stage, the bench
// (heroes kept beyond the party's four, each to swap in or send out), an open place to hire
// into, and the jobs on the board. Built on first open, like the village's panel; loaded with
// the game, its styles in styles/guild.css.

import { Overlay } from './overlay.js';
import { announce } from './announce.js';
import { unitIcon } from './icons.js';
import { HERO_CODES, heroUnit, heroName } from '../game/campaign.js';
import { CLASS_CHOICES, TEMPLATES, classOf } from '../game/units.js';
import {
  guildOf, BENCH_MAX, OUT_MAX, HALL_COSTS, HALL_LOOK, HIRE_COST, MISSIONS, abilityName, missionsFor, missionBonus, missionGold,
  hireProblem, hire, swapProblem, swap, sendProblem, send, expandProblem, expand,
} from '../game/guild.js';
import '../styles/guild.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const signed = (n) => (n < 0 ? `${n}` : `+${n}`);
const rooms = (n) => `${n} room${n === 1 ? '' : 's'}`;

/** What growing the hall to stage `s` brings. */
const GROWS = [
  '',
  'Room for four on the bench, two out at once, and the barrow on the board.',
  'Three out at once, and the cult’s tower on the board.',
];

export class Guild {
  /** `get()` is the campaign now; `onChange(next, sound, [what, choice])` keeps a changed campaign (saved, camp redrawn, counted). */
  constructor(get, onChange) {
    this.get = get;
    this.onChange = onChange;
    this.place = 'F';
    this.el = document.createElement('section');
    this.el.id = 'guild';
    this.el.className = 'overlay';
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-labelledby', 'guild-head');
    this.el.innerHTML = `<div class="overlay-card guild-card">
      <header class="camp-head"><h2 id="guild-head">The Guild Hall</h2><button type="button" class="close-x" data-close aria-label="Close">✕</button></header>
      <div class="guild-body"></div>
    </div>`;
    document.body.append(this.el);
    this.panel = new Overlay(this.el);
    this.el.addEventListener('click', (ev) => this.onClick(ev));
    this.el.addEventListener('change', (ev) => {
      if (ev.target.id === 'guild-place') {
        this.place = ev.target.value;
        this.draw('#guild-place');
      }
    });
  }

  open(opener) {
    this.news = '';
    this.draw();
    this.panel.open(opener);
  }

  get isOpen() { return !this.el.hidden; }

  close() {
    if (this.isOpen) this.panel.close();
  }

  draw(focus) {
    const state = this.get();
    const g = guildOf(state);
    const out = g.bench.filter((h) => h.away).length;
    const body = this.el.querySelector('.guild-body');
    body.innerHTML = `
      <div class="guild-hall">
        <div class="guild-crest" aria-hidden="true">${CREST}</div>
        <div>
          <p class="guild-look">${esc(HALL_LOOK[g.stage])}</p>
          <p class="guild-facts"><span class="gold-coin">${state.gold ?? 0} gold</span><span>Bench ${g.bench.length}/${BENCH_MAX[g.stage]}</span><span>Out ${out}/${OUT_MAX[g.stage]}</span>
            <span class="pips" role="img" aria-label="Hall stage ${g.stage + 1} of ${HALL_COSTS.length + 1}">${[0, ...HALL_COSTS].map((_, i) => `<i class="${i <= g.stage ? 'on' : ''}"></i>`).join('')}</span></p>
          ${g.stage < HALL_COSTS.length ? `<div class="guild-grow"><span><small>Grow the hall</small> ${esc(GROWS[g.stage + 1])}</span>${this.button(`data-expand`, `Build · ${HALL_COSTS[g.stage]} gold`, expandProblem(state))}</div>` : ''}
        </div>
      </div>
      ${this.news ? `<p class="guild-news">${this.news}</p>` : ''}
      <h3 class="guild-sub">The bench</h3>
      <ul class="guild-bench">${g.bench.map((h, i) => this.benchCard(state, h, i)).join('')}${g.bench.length < BENCH_MAX[g.stage] ? this.hireCard(state) : ''}</ul>
      <h3 class="guild-sub">On the board</h3>
      <ul class="guild-jobs">${Object.keys(MISSIONS).map((id) => this.jobCard(state, id)).join('')}</ul>`;
    if (focus) (body.querySelector(focus) ?? this.el.querySelector('[data-close]')).focus();
  }

  button(attr, label, problem, cls = '') {
    return `<button type="button" ${attr}${cls ? ` class="${cls}"` : ''}${problem ? ` disabled data-hint="${esc(problem)}"` : ''}>${label}</button>`;
  }

  benchCard(state, h, i) {
    const u = heroUnit(h.code, h);
    const pct = Math.max(0, Math.min(100, (h.hp / u.maxHp) * 100));
    const them = state.party[h.code];
    const theirs = them.dead ? `${heroName(h.code, them)}’s grave` : heroName(h.code, them);
    const status = h.away
      ? `<span class="guild-status away">${esc(MISSIONS[h.away.id].name)} · back in ${rooms(h.away.left)}</span>`
      : h.hurt ? '<span class="guild-status hurt" data-hint="Can’t go out again until a long rest; a built temple mends them after a room.">Hurt</span>'
        : '<span class="guild-status ready">Ready</span>';
    const jobs = missionsFor(state);
    const pick = !h.away && !h.hurt
      ? `<div class="guild-send"><label class="sr-only" for="guild-job-${i}">Job for ${esc(u.name)}</label><select id="guild-job-${i}">${jobs.map((id) => `<option value="${id}">${esc(MISSIONS[id].name)} · ${signed(missionBonus(h, id))} vs ${MISSIONS[id].dc}</option>`).join('')}</select>
        ${this.button(`data-send="${i}"`, 'Send out', sendProblem(state, i, jobs[0]))}</div>`
      : '';
    return `<li class="guild-hero ${h.away ? 'is-away' : ''}">
      <span class="guild-icon ${h.code}" aria-hidden="true">${unitIcon({ code: classOf(h.code, h) })}</span>
      <div class="guild-who"><b>${esc(u.name)}</b><small>${esc(u.cls)} · Lv ${u.level}</small>${status}
        <div class="hp-line"><span class="hpbar"><i style="width:${pct}%"></i></span><span>${Math.round(h.hp)}/${u.maxHp} HP</span></div></div>
      <div class="guild-acts">${this.button(`data-swap="${i}"`, them.dead ? 'Take the empty place' : `Swap for ${esc(theirs)}`, swapProblem(state, i), 'quiet')}${pick}</div>
    </li>`;
  }

  hireCard(state) {
    const place = this.place;
    const classes = CLASS_CHOICES[place];
    return `<li class="guild-hero guild-hire">
      <span class="guild-icon open" aria-hidden="true">+</span>
      <div class="guild-who"><b>An open place</b><small>A fresh hero, two levels under the party, with no gear</small></div>
      <div class="guild-acts guild-form">
        <label><span>For</span><select id="guild-place">${HERO_CODES.map((c) => `<option value="${c}"${c === place ? ' selected' : ''}>${esc(heroName(c, state.party[c]))}’s place</option>`).join('')}</select></label>
        <label><span>Class</span><select id="guild-class">${classes.map((c) => `<option value="${c}">${esc(TEMPLATES[c].cls)}</option>`).join('')}</select></label>
        <label><span>Name</span><input id="guild-name" maxlength="14" autocomplete="off" placeholder="Their name" /></label>
        ${this.button('data-hire', `Hire · ${HIRE_COST} gold`, hireProblem(state, place, classes[0]), 'primary')}
      </div>
    </li>`;
  }

  jobCard(state, id) {
    const m = MISSIONS[id];
    const open = missionsFor(state).includes(id);
    const pay = [m.gold ? `${missionGold(state, id)} gold` : '', m.potions ? `${m.potions} potions` : '', m.item ? 'a piece of gear' : ''].filter(Boolean).join(' and ');
    return `<li class="guild-job${open ? '' : ' locked'}">
      <div class="guild-job-top"><b>${esc(m.name)}</b>${m.deadly && state.grave === true ? '<span class="tag deadly" data-hint="Grave mode: failing it by 5 or more kills the hero.">Deadly</span>' : ''}</div>
      <p>${esc(m.desc)}</p>
      <p class="guild-terms"><span>${rooms(m.rooms)}</span><span>${abilityName(m.ability)} DC ${m.dc}</span><span class="pay">${esc(pay)}</span></p>
      ${open ? '' : '<p class="guild-locked">Needs a bigger hall.</p>'}
    </li>`;
  }

  onClick(ev) {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    const state = this.get();
    const g = guildOf(state);
    if (b.matches('[data-expand]')) {
      this.commit(expand(state), 'chest', `The hall grows. ${HALL_LOOK[guildOf(state).stage + 1]}`, '[data-expand]', ['expand', guildOf(state).stage + 1]);
    } else if (b.matches('[data-hire]')) {
      const cls = this.el.querySelector('#guild-class').value;
      const next = hire(state, this.place, cls, this.el.querySelector('#guild-name').value);
      const h = guildOf(next).bench.at(-1);
      this.commit(next, 'ui', h && `<b>${esc(heroName(h.code, h))}</b> signs on, a ${esc(TEMPLATES[cls].cls.toLowerCase())} of level ${h.level}.`, '[data-hire]', ['hire', cls]);
    } else if (b.dataset.swap !== undefined) {
      const h = g.bench[+b.dataset.swap];
      this.commit(swap(state, +b.dataset.swap), 'ui', `<b>${esc(heroName(h.code, h))}</b> joins the party.`, '[data-close]', ['swap', classOf(h.code, h)]);
    } else if (b.dataset.send !== undefined) {
      const i = +b.dataset.send;
      const id = this.el.querySelector(`#guild-job-${i}`).value;
      const problem = sendProblem(state, i, id);
      if (problem) {
        this.news = esc(problem);
        this.draw();
        announce(problem);
        return;
      }
      const h = g.bench[i];
      this.commit(send(state, i, id), 'ui', `<b>${esc(heroName(h.code, h))}</b> sets out: ${esc(MISSIONS[id].name.toLowerCase())}, back in ${rooms(MISSIONS[id].rooms)}.`, '[data-close]', ['send', id]);
    }
  }

  commit(next, sound, line, focus, event) {
    if (next === this.get()) return;
    this.onChange(next, sound, event);
    this.news = line ?? '';
    this.draw(focus);
    if (line) announce(line.replace(/<[^>]+>/g, ''));
  }
}

/** A shield with crossed keys: the guild's sign. */
const CREST = `<svg viewBox="0 0 48 48"><path d="M24 4 40 9v13c0 11-7 18-16 22C15 40 8 33 8 22V9z" fill="rgba(217,180,90,.12)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  <path d="M16 31 31 16M17 16l15 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="31" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
