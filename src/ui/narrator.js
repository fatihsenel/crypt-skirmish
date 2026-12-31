/**
 * The narrator: in camp he reads what a choice led to, then the words under a scene's, a stop's or
 * a rest's picture as it opens, once each a run; on the won campaign's banner, the ending
 * (audio/narration.js has the words). A button by each stops him or has him read it again.
 * `camp` is called by campExtras.js after each redraw of the camp, `ending` by ui/ending.js;
 * loaded with the game.
 */
import { voices, thrifty } from '../audio/voices.js';
import { sfx } from '../audio/sfx.js';
import { NARRATED } from '../audio/narration.js';
import { readPack } from '../audio/linePack.js';

const KEY = 'crypt-skirmish:narrator';
const URL_OF = (id) => `${import.meta.env.BASE_URL}sounds/scenes/${id}.bin`;
const SETTLE = 700; // ms before he speaks, so the page has turned and a passing glance stays quiet
const FANFARE = 3500; // and after a won campaign, whose fanfare and laughing skull come first

const ICON = {
  play: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
};

class Narrator {
  constructor() {
    this.on = true;
    try { this.on = localStorage.getItem(KEY) !== '0'; } catch { /* private mode */ }
    this.packs = new Map(); // id → a promise of its lines
    this.heard = new Set(); // read by itself already, this run
    this.news = null; // what a choice led to, shown in camp now
    this.pic = null; // the picture up now
    this.lines = {}; // the lines to read of an id that shows only some (the ending's)
    this.queue = []; // what's still to be read by itself
    this.reading = null; // the id being read
    this.buttons = new Map();
    this.timer = 0;
  }

  /** Whether he reads by himself as things open (the buttons always work). */
  setOn(on) {
    this.on = Boolean(on);
    try { localStorage.setItem(KEY, this.on ? '1' : '0'); } catch { /* private mode */ }
    if (!this.on) this.stop();
  }

  load(id) {
    if (!this.packs.has(id)) {
      this.packs.set(id, fetch(URL_OF(id))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((data) => readPack(new Uint8Array(data)))
        .catch(() => { this.packs.delete(id); return new Map(); })); // tried again when it's next wanted
    }
    return this.packs.get(id);
  }

  /**
   * The camp shows `news` (what a choice led to) and the picture `pic` now; null for none, both
   * once it has closed. `fresh`: a run with no room won yet.
   */
  camp({ news = null, pic = null, fresh = false } = {}) {
    if (fresh) this.heard.clear();
    const open = [news !== this.news && news, pic !== this.pic && pic].filter(Boolean);
    this.news = news;
    this.pic = pic;
    // Another picture opened, or what he's reading is gone: he stops. The news goes on over a room without one.
    if (open.length || (this.reading && !this.shows(this.reading))) this.stop();
    this.start(open, SETTLE);
  }

  /** The won campaign's banner shows `lines` of the ending (null: it has closed). */
  ending(lines) {
    this.stop();
    this.pic = lines && 'ending';
    this.lines = lines ? { ending: lines } : {};
    this.heard.delete('ending');
    if (lines) this.start(['ending'], FANFARE);
  }

  shows(id) {
    return id === this.news || id === this.pic;
  }

  /** Read `ids` by himself, one after the other. */
  start(ids, wait) {
    if (!this.on || sfx.muted || thrifty()) return;
    const queue = ids.filter((id) => !this.heard.has(id));
    if (!queue.length) return;
    this.queue = queue;
    for (const id of queue) this.load(id);
    this.timer = setTimeout(() => this.next(), wait);
  }

  /** The next in the queue, once the browser lets sound play (a save opened before the game had loaded waits for the next tap). */
  next() {
    clearTimeout(this.timer);
    this.queue = this.queue.filter((id) => this.shows(id));
    if (!this.queue.length) return;
    if (!sfx.ready) {
      this.timer = setTimeout(() => this.next(), SETTLE);
      return;
    }
    this.read(this.queue.shift());
  }

  /** Read `id` aloud, line by line, if it's still shown once its clips are here; then what's next in the queue. */
  async read(id) {
    const turn = (this.turn = {}); // a later read or a stop takes over
    const pack = await this.load(id);
    const clips = (this.lines[id] ?? NARRATED[id]).map((line) => pack.get(line)).filter(Boolean);
    const step = () => {
      if (this.turn !== turn) return;
      const clip = this.shows(id) && clips.shift();
      if (clip && voices.narrate(clip, () => {
        if (clips.length) this.timer = setTimeout(step, 350); // a breath between lines
        else step();
      })) {
        this.reading = id;
        this.heard.add(id);
        this.mark();
        return;
      }
      this.reading = null;
      this.mark();
      this.next();
    };
    step();
  }

  stop() {
    clearTimeout(this.timer);
    this.queue = [];
    this.turn = null;
    if (!this.reading) return;
    this.reading = null;
    voices.cutOff();
    clearTimeout(this.timer); // cutting him off set the next line's
    this.mark();
  }

  /** A button: stop, or read its words (again). */
  press(id) {
    const was = this.reading;
    this.stop();
    if (was === id) return undefined;
    sfx.unlock();
    this.heard.add(id);
    return this.read(id);
  }

  /** The button for `id`, made once and moved along as the camp redraws. */
  button(id) {
    let el = this.buttons.get(id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.id = `narrate-${id}`; // the camp puts focus back on it by this
      el.className = 'narrate';
      el.addEventListener('click', () => this.press(id));
      this.buttons.set(id, el);
      this.mark();
    }
    return el;
  }

  mark() {
    for (const [id, el] of this.buttons) {
      const reading = this.reading === id;
      if (el.dataset.reading === String(reading)) continue;
      el.dataset.reading = String(reading);
      el.setAttribute('aria-label', reading ? 'Stop the narrator' : 'Read aloud');
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${reading ? ICON.stop : ICON.play}</svg>`;
    }
  }
}

export const narrator = new Narrator();
