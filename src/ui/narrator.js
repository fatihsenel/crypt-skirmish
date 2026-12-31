/**
 * The camp's narrator: reads the words under a scene's, a stop's or a rest's picture as it opens
 * (audio/narration.js has which), once each a run. A button on the picture stops it or reads it
 * again. `watch` is called by campExtras.js after each redraw of the camp; loaded with the game.
 */
import { voices, thrifty } from '../audio/voices.js';
import { sfx } from '../audio/sfx.js';
import { narration } from '../audio/narration.js';
import { readPack } from '../audio/linePack.js';

const KEY = 'crypt-skirmish:narrator';
const URL_OF = (id) => `${import.meta.env.BASE_URL}sounds/scenes/${id}.bin`;
const SETTLE = 700; // ms before it speaks, so the page has turned and a passing glance stays quiet

const ICON = {
  play: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
};

class Narrator {
  constructor() {
    this.on = true;
    try { this.on = localStorage.getItem(KEY) !== '0'; } catch { /* private mode */ }
    this.clips = new Map(); // id → a promise of its clip
    this.heard = new Set(); // read by itself already, this run
    this.id = null; // the picture up now
    this.reading = null; // the id being read
    this.timer = 0;
  }

  /** Whether it reads a scene by itself as it opens (the button always works). */
  setOn(on) {
    this.on = Boolean(on);
    try { localStorage.setItem(KEY, this.on ? '1' : '0'); } catch { /* private mode */ }
    if (!this.on) this.stop();
  }

  load(id) {
    if (!this.clips.has(id)) {
      this.clips.set(id, fetch(URL_OF(id))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((data) => readPack(new Uint8Array(data)).get(narration(id)) ?? null)
        .catch(() => { this.clips.delete(id); return null; })); // tried again when it's next wanted
    }
    return this.clips.get(id);
  }

  /** The camp shows picture `id` now (null: none, or the camp has closed). `fresh`: a run with no room won yet. */
  watch(id, { fresh = false } = {}) {
    if (fresh) this.heard.clear();
    if (id === this.id) return;
    this.stop();
    this.id = id;
    if (!id || !this.on || this.heard.has(id) || sfx.muted || thrifty()) return;
    this.load(id);
    this.timer = setTimeout(() => this.begin(id), SETTLE);
  }

  /** Read `id` by itself, once the browser lets sound play (a save opened before the game had loaded waits for the next tap). */
  async begin(id) {
    if (!sfx.ready) {
      this.timer = setTimeout(() => this.begin(id), SETTLE);
      return;
    }
    if (await this.read(id)) this.heard.add(id);
  }

  /** Read `id` aloud, if its picture is still up once its clip is here. Resolves to whether it began. */
  async read(id) {
    clearTimeout(this.timer);
    const clip = await this.load(id);
    if (!clip || this.id !== id || this.reading === id) return false;
    const began = voices.narrate(clip, () => {
      if (this.reading === id) this.reading = null;
      this.mark();
    });
    if (began) this.reading = id;
    this.mark();
    return began;
  }

  stop() {
    clearTimeout(this.timer);
    if (this.reading) voices.cutOff();
  }

  /** The picture's button: stop, or read it (again). */
  press() {
    if (this.reading) return this.stop();
    if (!this.id) return undefined;
    sfx.unlock();
    this.heard.add(this.id);
    return this.read(this.id);
  }

  /** The button for the picture, made once and moved along with it. */
  button() {
    if (!this.el) {
      this.el = document.createElement('button');
      this.el.type = 'button';
      this.el.id = 'narrate';
      this.el.addEventListener('click', () => this.press());
      this.mark();
    }
    return this.el;
  }

  mark() {
    if (!this.el) return;
    const label = this.reading ? 'Stop the narrator' : 'Read aloud';
    this.el.setAttribute('aria-label', label);
    this.el.classList.toggle('reading', !!this.reading);
    this.el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${this.reading ? ICON.stop : ICON.play}</svg>`;
  }
}

export const narrator = new Narrator();
