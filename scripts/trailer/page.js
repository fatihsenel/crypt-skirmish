// Runs in the page before the game does (scripts/trailer/film.mjs). It takes over the page's
// clock, so a slow Mac still films a smooth 60 frames a second: performance.now, Date, timers,
// requestAnimationFrame, CSS animations and the audio all move only when film.mjs says
// `await __film.step()`. Until `hold()` a real timer steps it, so the game loads as usual.
(() => {
  const real = {
    raf: window.requestAnimationFrame.bind(window), setTimeout: window.setTimeout.bind(window),
    setInterval: window.setInterval.bind(window), clearInterval: window.clearInterval.bind(window), Date,
  };
  const FRAME = 1000 / 60;
  let now = 1000, ids = 1, held = false;
  const epoch = 1767225600000;
  let rafs = new Map();
  const timers = new Map();
  performance.now = () => now;
  window.Date = class extends real.Date {
    constructor(...a) { if (a.length) super(...a); else super(epoch + now); }
    static now() { return epoch + now; }
  };
  window.requestAnimationFrame = (fn) => { const id = ids++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => rafs.delete(id);
  window.setTimeout = (fn, ms = 0, ...args) => { const id = ids++; timers.set(id, { at: now + Math.max(1, ms || 0), fn, args }); return id; };
  window.setInterval = (fn, ms = 0, ...args) => { const id = ids++; timers.set(id, { at: now + Math.max(4, ms || 0), every: Math.max(4, ms || 0), fn, args }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };

  // The same take every time: what the pictures and sounds roll for themselves.
  let s = 7;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // The game's sound, rendered a frame at a time beside the picture.
  let audio = null;
  const Offline = window.OfflineAudioContext;
  window.AudioContext = function () {
    const c = new Offline(2, Math.ceil(48000 * (window.__seconds ?? 60)), 48000);
    const go = c.resume.bind(c);
    const pause = c.suspend.bind(c);
    Object.defineProperty(c, 'state', { get: () => 'running' });
    c.resume = c.suspend = c.close = async () => {};
    const first = pause(0);
    audio = { c, go, pause, t: 0, first, done: c.startRendering() };
    return c;
  };

  const seen = new WeakMap();
  function css() {
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished') continue;
      if (!seen.has(a)) { seen.set(a, now - FRAME); a.pause(); }
      const t = now - seen.get(a);
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (t >= end) { try { a.finish(); } catch { /* endless */ } } else a.currentTime = t;
    }
  }
  const micro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  async function step() {
    now += FRAME;
    for (let guard = 0; guard < 50; guard++) {
      const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at);
      if (!due.length) break;
      for (const [id, t] of due) {
        if (!timers.has(id)) continue;
        if (t.every) t.at = Math.max(t.at + t.every, now + 0.01); else timers.delete(id);
        try { typeof t.fn === 'function' ? t.fn(...t.args) : 0; } catch (e) { console.error(e); }
      }
      await micro();
    }
    const run = rafs; rafs = new Map();
    for (const fn of run.values()) { try { fn(now); } catch (e) { console.error(e); } }
    await micro();
    if (held) css();
    if (held && audio) {
      await audio.first;
      audio.t += 1 / 60;
      if (audio.t < audio.c.length / 48000 - 0.02) { const p = audio.pause(audio.t); audio.go(); await p; }
    }
  }
  let busy = false;
  const free = real.setInterval(async () => { if (held || busy) return; busy = true; await step(); busy = false; }, 16);
  window.__film = {
    step,
    now: () => now,
    async hold() { held = true; while (busy) await new Promise((r) => real.setTimeout(r, 5)); real.clearInterval(free); css(); },
    paint: () => new Promise((r) => real.raf(() => real.raf(r))),
    /** The take's sound as 16-bit stereo, base64. */
    async sound(seconds) {
      if (!audio) return null;
      if (seconds) audio.t = seconds;
      await audio.first; audio.go();
      const b = await audio.done;
      const n = Math.min(b.length, Math.round(audio.t * 48000));
      const [l, r] = [b.getChannelData(0), b.getChannelData(1)];
      const out = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { out[i * 2] = l[i]; out[i * 2 + 1] = r[i]; }
      const u = new Uint8Array(out.buffer);
      let str = ''; for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(str);
    },
  };
})();
