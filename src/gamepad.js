// Gamepads (Xbox, PlayStation, Switch Pro, Steam Deck Verified). On the board they press the
// keyboard's keys so the cursor, two-step Enter, and shortcuts work seamlessly:
//   Stick/D-Pad: move cursor/focus · A: pick/act · B: cancel/close · X: end turn/throw
//   Y: undo move · LB/RB: cycle ability (or switch modal tabs) · LT/RT: rotate camera (Q/E)
//   RS: other floor (V) · Start: Settings · Back/View: Controls panel.

import { focusables } from './ui/overlay.js';
import { announce } from './ui/announce.js';

const $ = (sel) => document.querySelector(sel);
/** Standard-mapping button indexes. */
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, rs: 11, up: 12, down: 13, left: 14, right: 15 };
const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const DEAD = 0.5;
const FIRST_REPEAT = 320;
const REPEAT = 130;

/** The topmost open popover, modal overlay, or screen layer that has the pad's focus (or null for board). */
export function activeLayer() {
  for (const id of ['#camp-warband-menu', '#gauntlet-modes-menu', '#gauntlet-warband-menu']) {
    const pop = $(id);
    if (pop && !pop.hidden && pop.getClientRects().length) return pop;
  }
  const overlays = [...document.querySelectorAll('.overlay')].filter((o) => !o.hidden && o.getClientRects().length);
  if (overlays.length) return overlays.at(-1);
  for (const id of ['#settings', '#banner', '#title', '#camp']) {
    const el = $(id);
    if (el && !el.hidden && el.getClientRects().length) return el;
  }
  return null;
}

/** The control in `root` nearest to the focused one in direction `dir` (screen space). */
export function nearest(list, from, dir) {
  const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const a = centre(from);
  let best = null;
  let bestScore = Infinity;
  for (const [el, rect] of list) {
    const c = centre(rect);
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 2) continue;
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Cycle `[role="tab"]` buttons inside an open modal via LB / RB on Steam Deck / Gamepad. */
function cycleModalTab(root, step) {
  const tabs = [...root.querySelectorAll('[role="tab"]')].filter((t) => !t.disabled && t.getClientRects().length);
  if (tabs.length < 2) return false;
  const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true' || t.classList.contains('active'));
  const next = tabs[(cur + step + tabs.length) % tabs.length] ?? tabs[0];
  next.click();
  next.focus();
  return true;
}

/** `deps`: the HUD, the cursor's tile (`hovered()`), and whether it's a fight with a board. */
export function createGamepad({ hud, hovered, onBoard }) {
  const key = (code, k = code, target = document.body) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true }));
  const usePad = (on) => {
    if (hud.pad === on) return;
    hud.pad = on;
    document.body.classList.toggle('pad', on);
    window.dispatchEvent(new CustomEvent('crypt:padchange', { detail: { pad: on } }));
  };
  // A key or the mouse takes over again from the pad (unless `?pad=1` preview is forced).
  const forcedPad = (() => {
    try { return new URLSearchParams(window.location?.search ?? '').get('pad') === '1'; } catch { return false; }
  })();
  window.addEventListener('keydown', (ev) => ev.isTrusted && !forcedPad && usePad(false), true);
  window.addEventListener('pointerdown', () => !forcedPad && usePad(false), true);
  if (forcedPad) usePad(true);

  /** Move focus in a panel; scroll newly focused items into view for Steam Deck 1280x800 ergonomics. */
  function menuMove(root, dir) {
    const at = document.activeElement;
    if (at instanceof HTMLInputElement && at.type === 'range' && root.contains(at) && (dir === 'left' || dir === 'right')) {
      const step = Number(at.step) || 1;
      at.value = String(Number(at.value) + (dir === 'right' ? step : -step));
      at.dispatchEvent(new Event('input', { bubbles: true }));
      at.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const list = focusables(root).map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
    if (!list.length) return;
    const from = root.contains(at) && at !== root ? at.getBoundingClientRect() : null;
    const next = from ? nearest(list.filter(([el]) => el !== at), from, dir) : list[0][0];
    if (next) {
      next.focus();
      next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }

  function menuPress(root) {
    const at = document.activeElement;
    if (!root.contains(at) || at === root) return menuMove(root, 'down');
    if (typeof at.click === 'function') at.click();
    else at.dispatchEvent(new MouseEvent('click', { bubbles: true })); // camp map SVG rooms
  }

  /** LB / RB: the previous or next usable button on the combat action bar. */
  function cycle(step) {
    const all = [...document.querySelectorAll('#attacks button.ability')];
    const ok = all.filter((b) => !b.disabled);
    if (!ok.length) return;
    const at = ok.findIndex((b) => b.classList.contains('selected'));
    const next = ok[(at + step + ok.length * 2) % ok.length] ?? ok[0];
    const n = all.indexOf(next) + 1;
    if (n <= 10) key(`Digit${n % 10}`, String(n % 10));
    else next.click();
  }

  function press(name) {
    usePad(true);
    const root = activeLayer();
    if (ARROW[name]) {
      if (root) menuMove(root, name);
      else if (onBoard()) key(ARROW[name]);
      return;
    }
    if (name === 'b') {
      if (root?.id === 'camp-warband-menu') {
        root.hidden = true;
        const trig = $('#camp-warband');
        trig?.setAttribute('aria-expanded', 'false');
        trig?.focus();
        return;
      }
      if (root?.id === 'gauntlet-modes-menu' || root?.id === 'gauntlet-warband-menu') {
        root.hidden = true;
        return;
      }
      if (root?.id === 'title' && !$('#title-setup')?.hidden) return $('#setup-back')?.click();
      return key('Escape', 'Escape', document.activeElement ?? document.body);
    }
    if (name === 'start') return $('#settings-toggle')?.click();
    if (root) {
      if (name === 'a') menuPress(root);
      else if (name === 'lb') cycleModalTab(root, -1);
      else if (name === 'rb') cycleModalTab(root, 1);
      return;
    }
    if (!onBoard()) return;
    if (name === 'a') {
      if (hud.keys && hovered()) key('Enter');
      else key('ArrowUp');
    } else if (name === 'x') key('Space', ' ');
    else if (name === 'y') key('KeyZ', 'z');
    else if (name === 'lb') cycle(-1);
    else if (name === 'rb') cycle(1);
    else if (name === 'back') key('KeyH', 'h');
    else if (name === 'rs') key('KeyV', 'v');
    else if (name === 'lt') key('KeyQ', 'q');
    else if (name === 'rt') key('KeyE', 'e');
  }

  const down = new Set();
  const due = new Map();
  let timer = 0;
  function poll() {
    const now = performance.now();
    const pads = navigator.getGamepads?.() ?? [];
    const pad = [...pads].find((p) => p?.connected && p.mapping === 'standard') ?? [...pads].find((p) => p?.connected);
    if (!pad) {
      clearInterval(timer);
      timer = 0;
      down.clear();
      return;
    }
    const held = new Set();
    for (const [name, i] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) held.add(name);
    const [sx = 0, sy = 0] = pad.axes;
    if (Math.max(Math.abs(sx), Math.abs(sy)) > DEAD) held.add(Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up'));
    for (const name of held) {
      if (!down.has(name)) {
        press(name);
        if (ARROW[name]) due.set(name, now + FIRST_REPEAT);
      } else if (ARROW[name] && now >= (due.get(name) ?? Infinity)) {
        press(name);
        due.set(name, now + REPEAT);
      }
    }
    down.clear();
    for (const name of held) down.add(name);
  }
  const start = () => {
    if (!timer) timer = setInterval(poll, 16);
  };
  window.addEventListener('gamepadconnected', (ev) => {
    announce(`Gamepad connected: ${ev.gamepad.id.replace(/\s*\(.*$/, '')}.`);
    usePad(true);
    start();
  });
  if ([...(navigator.getGamepads?.() ?? [])].some((p) => p?.connected)) {
    usePad(true);
    start();
  }
  return { press, setPad: usePad };
}
