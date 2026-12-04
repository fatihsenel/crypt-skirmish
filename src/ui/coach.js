// The training yard's coach (game/training.js): the offer before the first room, then a card
// under the turn order that shows the lesson's step, ticks it off when it's done and moves
// on, and the last word when the fight ends. Loaded with the game; styles in styles/coach.css.

import { Overlay } from './overlay.js';
import { announce } from './announce.js';
import { LESSON, DRILLS, lessonDone, lessonStep } from '../game/lesson.js';
import '../styles/coach.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A practice dummy on a post: the training yard's sign. */
const SIGN = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <path d="M24 16v26M12 22h24M18 42h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M17 28l14 6M31 28l-14 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></svg>`;

const DRILLS_KEY = 'crypt-skirmish:drills';

/** The class drills done on this device, by class code. */
export function drillsDone() {
  try {
    const v = JSON.parse(localStorage.getItem(DRILLS_KEY));
    return new Set(Array.isArray(v) ? v.filter((c) => DRILLS[c]) : []);
  } catch {
    return new Set();
  }
}

/** A drill won: remember it. */
export function markDrill(code) {
  const done = drillsDone().add(code);
  try { localStorage.setItem(DRILLS_KEY, JSON.stringify([...done])); } catch { /* private mode */ }
}

export class Coach {
  constructor() {
    this.card = null;
    this.done = new Set();
    this.names = null;
  }

  /**
   * Ask before the first room: `onTrain()` or `onSkip()`, once (Escape or a click outside
   * skips). `opener` gets focus back.
   */
  offer({ onTrain, onSkip }) {
    const el = document.createElement('section');
    el.id = 'coach-offer';
    el.className = 'overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'coach-offer-head');
    el.innerHTML = `<div class="overlay-card coach-offer-card">
      <div class="coach-sign">${SIGN}</div>
      <p class="coach-kicker">Before the crypt</p>
      <h2 id="coach-offer-head">New to tactics?</h2>
      <p>A three-minute fight in the training yard teaches the moves by doing them: walk, strike, cast, drink a potion and finish the fight. Nothing in it counts, and you can skip it at any time.</p>
      <ol class="coach-offer-steps">${LESSON.map((s) => `<li>${esc(s.title)}</li>`).join('')}</ol>
      <div class="coach-offer-buttons">
        <button type="button" class="primary" data-train>Train first</button>
        <button type="button" data-close>Straight to the crypt</button>
      </div>
    </div>`;
    document.body.append(el);
    const panel = new Overlay(el);
    let chosen = false;
    const close = panel.close.bind(panel);
    panel.close = () => { // Escape, the backdrop or the button: straight on
      close();
      el.remove();
      if (!chosen) { chosen = true; onSkip(); }
    };
    el.querySelector('[data-train]').addEventListener('click', () => {
      chosen = true;
      panel.close();
      onTrain();
    });
    panel.open();
    el.querySelector('[data-train]').focus();
  }

  /**
   * The lesson begins: `names` is `{ fighter, cleric }`, `onSkip()` leaves it. `drill`, a class
   * code, plays that class's drill (game/lesson.js `DRILLS`) instead.
   */
  start(names, { onSkip, touch = false, back = 'crypt', drill = null }) {
    this.back = back;
    this.drill = drill ? DRILLS[drill] : null;
    this.steps = this.drill?.steps ?? LESSON;
    this.close();
    this.done = new Set();
    this.names = names;
    this.touch = touch;
    const el = (this.card = document.createElement('aside'));
    el.id = 'coach';
    el.setAttribute('aria-label', 'Training');
    el.innerHTML = `<header><span class="coach-sign small">${SIGN}</span><span class="coach-kicker">${this.drill ? `${esc(this.drill.cls)} drill` : 'Training'}</span>
      <span class="coach-count"></span><button type="button" class="coach-skip">Skip training</button></header>
      <ol class="coach-pips" aria-hidden="true">${this.steps.map((s) => `<li data-step="${s.id}"></li>`).join('')}</ol>
      <div class="coach-body"><h3 class="coach-title"></h3><p class="coach-text"></p></div>`;
    el.querySelector('.coach-skip').addEventListener('click', () => onSkip());
    document.getElementById('app').append(el);
    // On a wide screen it stands in the left column under the controls, off the board.
    this.place = () => {
      const help = document.getElementById('help')?.getBoundingClientRect();
      const bar = document.getElementById('actionbar')?.getBoundingClientRect().top ?? innerHeight;
      const side = innerWidth >= 1000 && help?.width > 0 && help.bottom + 10 + el.offsetHeight < bar - 10;
      el.classList.toggle('side', !!side);
      el.classList.remove('low');
      if (side) {
        el.style.setProperty('--top', `${Math.round(help.bottom + 10)}px`);
        el.style.setProperty('--left', `${Math.round(help.left)}px`);
        el.style.setProperty('--width', `${Math.round(Math.max(help.width, 320))}px`);
        return;
      }
      // else just above the action bar, clear of the turn order and the round's mark
      el.classList.add('low');
      el.style.setProperty('--bottom', `${Math.round(Math.max(innerHeight - bar, 0) + 8)}px`);
    };
    this.watch = new ResizeObserver(this.place);
    for (const id of ['initiative', 'help']) { const at = document.getElementById(id); if (at) this.watch.observe(at); }
    window.addEventListener('resize', this.place);
    this.draw(true);
    this.place();
  }

  /** A hero's command: tick off what it did. Returns the steps it finished, by id. */
  acted(cmd) {
    if (!this.card) return [];
    const ids = lessonDone(this.done, cmd, this.steps);
    if (!ids.length) return [];
    for (const id of ids) this.done.add(id);
    this.draw(false, ids);
    return ids;
  }

  draw(first, ticked = []) {
    const el = this.card;
    const step = lessonStep(this.done, this.steps);
    for (const li of el.querySelectorAll('.coach-pips li')) {
      li.className = this.done.has(li.dataset.step) ? 'done' : li.dataset.step === step?.id ? 'now' : '';
    }
    if (!step) return;
    const n = this.steps.indexOf(step) + 1;
    el.querySelector('.coach-count').textContent = `Step ${n} of ${this.steps.length}`;
    const words = { ...this.names, touch: this.touch };
    const swap = () => {
      el.querySelector('.coach-title').innerHTML = `<span class="coach-num">${n}</span>${esc(step.title)}`;
      el.querySelector('.coach-text').textContent = step.text(words);
      el.classList.remove('ticked');
      document.body.dataset.lesson = this.drill ? 'drill' : step.id;
      this.glow(step.button);
      this.place?.();
    };
    if (first || !ticked.length) {
      swap();
    } else { // a moment on the tick before the next step comes in
      el.classList.add('ticked');
      el.querySelector('.coach-title').innerHTML = `<span class="coach-num check">✓</span>${esc(this.steps.find((s) => s.id === ticked.at(-1)).title)}`;
      el.querySelector('.coach-text').textContent = 'Done.';
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.card === el && swap(), document.documentElement.dataset.motion === 'reduce' ? 400 : 1100);
    }
    announce(`${this.drill ? `${this.drill.cls} drill` : 'Training'}, step ${n}: ${step.title}. ${step.text(words)}`);
  }

  /** The fight is over: `won`, and what to do next (`onGo` the crypt, `onAgain` another try). */
  finish(won, { onGo, onAgain }) {
    const el = this.card;
    if (!el) return;
    clearTimeout(this.timer);
    if (won) for (const s of this.steps) this.done.add(s.id);
    this.glow(null);
    for (const li of el.querySelectorAll('.coach-pips li')) li.className = this.done.has(li.dataset.step) ? 'done' : '';
    delete document.body.dataset.lesson;
    el.classList.remove('ticked');
    el.classList.add('finished', won ? 'won' : 'lost');
    el.querySelector('.coach-count').textContent = won ? 'All done' : `${this.done.size} of ${this.steps.length} done`;
    el.querySelector('.coach-skip').hidden = true;
    const d = this.drill;
    el.querySelector('.coach-body').innerHTML = won && d
      ? `<h3 class="coach-title"><span class="coach-num check">✓</span>Drill done</h3>
        <p class="coach-text">${esc(d.name)}: now you know them. The ${esc(d.cls.toLowerCase())}’s other moves are on the action bar, each with a card on hover or a long press.</p>`
      : won
      ? `<h3 class="coach-title"><span class="coach-num check">✓</span>Training done</h3>
        <p class="coach-text">That’s the heart of every fight. The rest (doors, traps, the dark) you’ll meet as you go, with a tip the first time.</p>`
      : `<h3 class="coach-title"><span class="coach-num">!</span>The yard won this time</h3>
        <p class="coach-text">No harm done: nothing here counts. Try again, or go on anyway.</p>`;
    el.querySelector('.coach-body').insertAdjacentHTML('beforeend', `<div class="coach-buttons">
      <button type="button" class="primary" data-go>${this.back === 'camp' ? 'Back to camp' : 'Into the Crypt Door'}</button>${won ? '' : '<button type="button" data-again>Try again</button>'}</div>`);
    el.querySelector('[data-go]').addEventListener('click', () => onGo());
    el.querySelector('[data-again]')?.addEventListener('click', () => onAgain());
    this.place?.();
    el.querySelector('[data-go]').focus();
    announce(won ? (d ? 'Drill done.' : 'Training done.') : `The training fight was lost. Try again, or ${this.back === 'camp' ? 'go back to camp' : 'go on to the crypt'}.`);
  }

  /**
   * Point at a spot on the board: `{ x, y, label }` in CSS px (main.js projects the lesson's
   * tile each frame), or null to hide. A ring on the spot and a bobbing chevron above it.
   */
  point(at) {
    let el = this.pointer;
    if (!at || !this.card) {
      if (el) el.hidden = true;
      return;
    }
    if (!el) {
      el = this.pointer = document.createElement('div');
      el.id = 'coach-point';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<span class="coach-point-label"></span><span class="coach-point-arrow"></span><span class="coach-point-ring"></span>';
      document.getElementById('app').append(el);
    }
    el.hidden = false;
    el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    el.classList.toggle('foe', !!at.foe);
    const label = el.querySelector('.coach-point-label');
    if (label.textContent !== at.label) label.textContent = at.label;
  }

  /** Light the action bar's button for a drill's step: `[kind, id]`, or null. */
  glow(button) {
    if (!button) return this.glowStyle?.remove();
    if (!this.glowStyle) {
      this.glowStyle = document.createElement('style');
      this.glowStyle.id = 'coach-glow';
    }
    const sel = `#actionbar .ability[data-kind="${button[0]}"][data-id="${button[1]}"]`;
    this.glowStyle.textContent = `#actionbar .ability { opacity: 0.5; } ${sel} { position: relative; border-color: var(--gold) !important; box-shadow: 0 0 0 2px rgba(217,180,90,.55), 0 0 18px rgba(217,180,90,.45) !important; animation: coach-glow 1.4s ease-in-out infinite alternate; opacity: 1 !important; }`;
    document.head.append(this.glowStyle);
  }

  /**
   * Camp's Training yard button: the basics again, or a drill for a class in the party.
   * `classes` is the party's class codes, `done` the drills already won; `onPick(code)` is null
   * for the basics. `opener` gets focus back when it closes.
   */
  choose({ classes, done, onPick, opener }) {
    const el = document.createElement('section');
    el.id = 'coach-choose';
    el.className = 'overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'coach-choose-head');
    const card = (code) => {
      const d = DRILLS[code];
      const ok = done.has(code);
      return `<button type="button" class="coach-drill ${ok ? 'done' : 'new'}" data-drill="${code}">
        <span class="coach-drill-cls">${esc(d.cls)}</span><span class="coach-drill-name">${esc(d.name)}</span>
        <span class="coach-drill-mark" aria-label="${ok ? 'done' : 'not tried yet'}">${ok ? '✓' : ''}</span></button>`;
    };
    el.innerHTML = `<div class="overlay-card coach-offer-card coach-choose-card">
      <div class="coach-sign">${SIGN}</div>
      <p class="coach-kicker">The training yard</p>
      <h2 id="coach-choose-head">What to practise?</h2>
      <p>A drill is a short fight that teaches one class its own two moves. Nothing in it counts.</p>
      <div class="coach-drills">
        <button type="button" class="coach-drill basics" data-drill=""><span class="coach-drill-cls">Basics</span><span class="coach-drill-name">Move, strike, cast, drink, end the turn</span></button>
        ${classes.map(card).join('')}
      </div>
      <div class="coach-offer-buttons"><button type="button" data-close>Back to camp</button></div>
    </div>`;
    document.body.append(el);
    const panel = new Overlay(el);
    const close = panel.close.bind(panel);
    panel.close = () => {
      close();
      el.remove();
      opener?.focus?.();
    };
    for (const b of el.querySelectorAll('[data-drill]')) {
      b.addEventListener('click', () => {
        close();
        el.remove();
        onPick(b.dataset.drill || null);
      });
    }
    panel.open();
    el.querySelector('.coach-drill.new, .coach-drill.basics').focus();
  }

  close() {
    this.glow(null);
    this.pointer?.remove();
    this.pointer = null;
    clearTimeout(this.timer);
    this.watch?.disconnect();
    if (this.place) window.removeEventListener('resize', this.place);
    this.card?.remove();
    this.card = null;
    delete document.body.dataset.lesson;
  }
}
