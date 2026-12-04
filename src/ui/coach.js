// The training yard's coach (game/training.js): the offer before the first room, then a card
// under the turn order that shows the lesson's step, ticks it off when it's done and moves
// on, and the last word when the fight ends. Loaded with the game; styles in styles/coach.css.

import { Overlay } from './overlay.js';
import { announce } from './announce.js';
import { LESSON, lessonDone, lessonStep } from '../game/lesson.js';
import '../styles/coach.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A practice dummy on a post: the training yard's sign. */
const SIGN = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <path d="M24 16v26M12 22h24M18 42h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M17 28l14 6M31 28l-14 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></svg>`;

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

  /** The lesson begins: `names` is `{ fighter, cleric }`, `onSkip()` leaves it. */
  start(names, { onSkip, touch = false }) {
    this.close();
    this.done = new Set();
    this.names = names;
    this.touch = touch;
    const el = (this.card = document.createElement('aside'));
    el.id = 'coach';
    el.setAttribute('aria-label', 'Training');
    el.innerHTML = `<header><span class="coach-sign small">${SIGN}</span><span class="coach-kicker">Training</span>
      <span class="coach-count"></span><button type="button" class="coach-skip">Skip training</button></header>
      <ol class="coach-pips" aria-hidden="true">${LESSON.map((s) => `<li data-step="${s.id}"></li>`).join('')}</ol>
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
    const ids = lessonDone(this.done, cmd);
    if (!ids.length) return [];
    for (const id of ids) this.done.add(id);
    this.draw(false, ids);
    return ids;
  }

  draw(first, ticked = []) {
    const el = this.card;
    const step = lessonStep(this.done);
    for (const li of el.querySelectorAll('.coach-pips li')) {
      li.className = this.done.has(li.dataset.step) ? 'done' : li.dataset.step === step?.id ? 'now' : '';
    }
    if (!step) return;
    const n = LESSON.indexOf(step) + 1;
    el.querySelector('.coach-count').textContent = `Step ${n} of ${LESSON.length}`;
    const words = { ...this.names, touch: this.touch };
    const swap = () => {
      el.querySelector('.coach-title').innerHTML = `<span class="coach-num">${n}</span>${esc(step.title)}`;
      el.querySelector('.coach-text').textContent = step.text(words);
      el.classList.remove('ticked');
      document.body.dataset.lesson = step.id;
      this.place?.();
    };
    if (first || !ticked.length) {
      swap();
    } else { // a moment on the tick before the next step comes in
      el.classList.add('ticked');
      el.querySelector('.coach-title').innerHTML = `<span class="coach-num check">✓</span>${esc(LESSON.find((s) => s.id === ticked.at(-1)).title)}`;
      el.querySelector('.coach-text').textContent = 'Done.';
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.card === el && swap(), document.documentElement.dataset.motion === 'reduce' ? 400 : 1100);
    }
    announce(`Training, step ${n}: ${step.title}. ${step.text(words)}`);
  }

  /** The fight is over: `won`, and what to do next (`onGo` the crypt, `onAgain` another try). */
  finish(won, { onGo, onAgain }) {
    const el = this.card;
    if (!el) return;
    clearTimeout(this.timer);
    if (won) for (const s of LESSON) this.done.add(s.id);
    for (const li of el.querySelectorAll('.coach-pips li')) li.className = this.done.has(li.dataset.step) ? 'done' : '';
    delete document.body.dataset.lesson;
    el.classList.remove('ticked');
    el.classList.add('finished', won ? 'won' : 'lost');
    el.querySelector('.coach-count').textContent = won ? 'All done' : `${this.done.size} of ${LESSON.length} done`;
    el.querySelector('.coach-skip').hidden = true;
    el.querySelector('.coach-body').innerHTML = won
      ? `<h3 class="coach-title"><span class="coach-num check">✓</span>Training done</h3>
        <p class="coach-text">That’s the heart of every fight. The rest (doors, traps, the dark) you’ll meet as you go, with a tip the first time.</p>`
      : `<h3 class="coach-title"><span class="coach-num">!</span>The yard won this time</h3>
        <p class="coach-text">No harm done: nothing here counts. Try again, or go on to the crypt anyway.</p>`;
    el.querySelector('.coach-body').insertAdjacentHTML('beforeend', `<div class="coach-buttons">
      <button type="button" class="primary" data-go>Into the Crypt Door</button>${won ? '' : '<button type="button" data-again>Try again</button>'}</div>`);
    el.querySelector('[data-go]').addEventListener('click', () => onGo());
    el.querySelector('[data-again]')?.addEventListener('click', () => onAgain());
    this.place?.();
    el.querySelector('[data-go]').focus();
    announce(won ? 'Training done.' : 'The training fight was lost. Try again, or go on to the crypt.');
  }

  close() {
    clearTimeout(this.timer);
    this.watch?.disconnect();
    if (this.place) window.removeEventListener('resize', this.place);
    this.card?.remove();
    this.card = null;
    delete document.body.dataset.lesson;
  }
}
