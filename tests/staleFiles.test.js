import { describe, it, expect } from 'vitest';
import { reloadOnStaleFiles, RELOADED } from '../src/staleFiles.js';

/** A window: events, a reload that's counted, and timers run by hand. */
function fakeWindow() {
  const win = new EventTarget();
  win.reloads = 0;
  win.location = { reload: () => { win.reloads++; } };
  win.timers = [];
  win.setTimeout = (fn, ms) => win.timers.push({ fn, ms });
  return win;
}
const fakeStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const preloadError = () => new Event('vite:preloadError', { cancelable: true });

describe('a deploy replacing the files an open page still asks for', () => {
  it('reloads once instead of letting the failed load crash', () => {
    const win = fakeWindow(); const store = fakeStore();
    reloadOnStaleFiles(win, store);
    const ev = preloadError();
    win.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true); // Vite doesn't throw: no crash report
    expect(win.reloads).toBe(1);
    expect(store.getItem(RELOADED)).toBe('1');
  });

  it('does not reload again straight after a reload, so a real outage can’t loop', () => {
    const win = fakeWindow(); const store = fakeStore();
    store.setItem(RELOADED, '1'); // the page came back from that reload
    reloadOnStaleFiles(win, store);
    const ev = preloadError();
    win.dispatchEvent(ev);
    expect(win.reloads).toBe(0);
    expect(ev.defaultPrevented).toBe(false); // the error goes on to be reported
  });

  it('forgets the reload once the page has run a while, so a later deploy reloads it too', () => {
    const win = fakeWindow(); const store = fakeStore();
    store.setItem(RELOADED, '1');
    reloadOnStaleFiles(win, store);
    expect(win.timers.length).toBe(1);
    win.timers[0].fn();
    expect(store.getItem(RELOADED)).toBe(null);
    win.dispatchEvent(preloadError());
    expect(win.reloads).toBe(1);
  });

  it('still reloads where session storage is refused', () => {
    const win = fakeWindow();
    const refused = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); } };
    expect(() => reloadOnStaleFiles(win, refused)).not.toThrow();
    win.dispatchEvent(preloadError());
    expect(win.reloads).toBe(1);
  });
});
