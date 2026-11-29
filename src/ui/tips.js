// Tips for new players: short hints that pop up during the first fights, each at the
// moment it's useful, and each only once. They're optional: a switch on the title screen
// turns them on or off (on unless the player turned them off), "Turn tips off" on any tip
// does the same, and turning them back on from the title screen shows them all again.
//
// main.js reports what happens (tips.notice(event, ctx)); the first unseen tip that fits
// is shown, replacing any tip still open, since the player has moved on.

const STORAGE_KEY = 'crypt-skirmish:tips';

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return { on: s?.on ?? true, seen: new Set(s?.seen ?? []) };
  } catch {
    return { on: true, seen: new Set() };
  }
}

export class Tips {
  constructor() {
    const s = load();
    this.on = s.on;
    this.seen = s.seen;
    this.el = null;
    this.current = null;
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ on: this.on, seen: [...this.seen] }));
    } catch {
      /* storage unavailable: tips just come back next visit */
    }
  }

  /** Turning tips on from the title screen shows them all again, from the start. */
  setOn(on) {
    if (on && !this.on) this.seen.clear();
    this.on = on;
    if (!on) this.hide();
    this.save();
  }

  /** `pick` is ui/tipList.js's pickTip, set by main.js (the tips' words stay off the title). */
  notice(event, ctx) {
    if (!this.on || !this.pick) return;
    const tip = this.pick(event, ctx, this.seen);
    if (!tip) return;
    this.seen.add(tip.id);
    this.save();
    this.show(tip.text(ctx));
  }

  mount() {
    if (this.el) return this.el;
    const el = (this.el = document.createElement('div'));
    el.id = 'tip';
    el.setAttribute('role', 'status');
    el.innerHTML = `<p class="tip-text"></p>
      <div class="tip-buttons">
        <button type="button" class="tip-off">Turn tips off</button>
        <button type="button" class="tip-ok">Got it</button>
      </div>`;
    el.addEventListener('click', (ev) => {
      if (ev.target.closest('.tip-ok')) this.hide();
      if (ev.target.closest('.tip-off')) this.setOn(false);
    });
    document.getElementById('app').append(el);
    // Sit 12px above the action bar, wherever it is: its height changes with each hero, and on
    // a phone it's lifted clear of the home bar (safe-area-inset-bottom).
    const bar = document.getElementById('actionbar');
    const app = document.getElementById('app');
    this.place = () => {
      el.style.setProperty('--above', bar.offsetParent // no bar (the camp): near the bottom
        ? `${Math.round(app.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + 12)}px`
        : 'calc(26px + env(safe-area-inset-bottom))');
    };
    new ResizeObserver(this.place).observe(bar);
    window.addEventListener('resize', this.place);
    this.place();
    return el;
  }

  show(html) {
    const el = this.mount();
    el.querySelector('.tip-text').innerHTML = html;
    this.place();
    el.classList.add('show');
    this.current = html;
  }

  hide() {
    this.el?.classList.remove('show');
    this.current = null;
  }
}

export const tips = new Tips();
