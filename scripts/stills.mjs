// The still of the end banner's 3D emblem (render/titleLogo.js) and the README's title and
// victory shots, rendered in headless Chrome from the production build. Run it after changing
// the emblem or the logo:
//   npm run stills                    (builds first; all of them)
//   npm run stills -- skull           (only some: skull, title, victory)
// It serves dist/ with `vite preview` on port 4173 (stop any other server there first) and
// writes public/banner-skull.jpg and docs/screenshots/title.jpg and victory.jpg. Chrome uses the GPU: the software renderer
// draws the bone peach. The emblem is in its reduced-motion pose. Env: CHROME (the Chrome binary;
// the macOS default).

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ALL = ['skull', 'title', 'victory'];
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const unknown = wanted.filter((w) => !ALL.includes(w));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(', ')}. Pick from ${ALL.join(', ')}.`);
  process.exit(1);
}
const URL_BASE = 'http://localhost:4173/crypt-skirmish/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- the server and the browser -------------------------------------------------------------
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'crypt-stills-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--hide-scrollbars',
  ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: 'ignore' });
let ws;
async function finish(code) {
  ws?.close();
  chrome.kill();
  server.kill();
  await sleep(800);
  rmSync(profile, { recursive: true, force: true });
  process.exit(code);
}

let targets;
for (let i = 0; i < 120 && !targets; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); }
}
let served = false;
for (let i = 0; i < 60 && !served; i++) {
  try { served = (await fetch(URL_BASE)).ok; } catch { await sleep(500); }
}
if (!targets || !served) {
  console.error(!targets ? `Chrome didn't start (${CHROME})` : 'vite preview didn\'t start on 4173 (is something else using the port?)');
  await finish(1);
}
ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const waiting = new Map();
const pageErrors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'page error');
  return r.result?.result?.value;
};
async function until(expr, what, ms = 90000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(600)) {
    if (await ev(expr).catch(() => false)) return;
  }
  throw new Error(`timed out waiting for ${what}`);
}
const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
/** A PNG of the top-left `w`×`h` of the page, as base64. */
const shot = async (w, h) => (await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } })).result.data;

/**
 * Turns the PNG `b64` into files in the page itself (no image tools needed): each output is
 * { file, w, h, type: 'png' | 'jpeg', quality }.
 */
async function encode(b64, outs) {
  const res = await ev(`(async () => {
    const img = new Image();
    img.src = 'data:image/png;base64,${b64}';
    await img.decode();
    const outs = ${JSON.stringify(outs)};
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    return outs.map((o) => {
      const c = canvas(o.w, o.h), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, o.w, o.h);
      return c.toDataURL('image/' + o.type, o.quality).split(',')[1];
    });
  })()`);
  outs.forEach((o, i) => {
    writeFileSync(o.file, Buffer.from(res[i], 'base64'));
    console.log('wrote', o.file);
  });
}

/** Opens `url` and waits for `ready` (an expression) there. */
async function open(url, ready) {
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Page.navigate', { url });
  await until(ready, `the page at ${url}`);
}
const TITLE = `!!window.__debug && !document.getElementById('title').hidden && document.querySelector('#title h1 img').complete`;
const SKULL = `!!document.querySelector('canvas.banner-logo')`;

/** The banner's emblem alone on `bg`, `w`×`h`; everything else hidden. */
async function emblem({ w, h, bg }) {
  await size(w, h);
  await ev(`(() => {
    const canvas = document.querySelector('canvas.banner-logo');
    const s = document.createElement('style');
    s.textContent = ${JSON.stringify(`body > * { visibility: hidden !important; }
      body::before { content: ''; position: fixed; left: 0; top: 0; width: ${w}px; height: ${h}px; background: ${bg}; }
      canvas.banner-logo { position: fixed; left: 0; top: 0; width: ${w}px; height: ${h}px; }`)};
    document.head.append(s);
    document.documentElement.append(canvas); // out of the banner, whose card would clip it
    return 1;
  })()`);
  await sleep(2500); // the new size drawn
  return shot(w, h);
}

try {
  await send('Runtime.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  if (wanted.includes('skull')) { // on the banner's colour; banner.css feathers its edges
    await open(`${URL_BASE}?victory`, SKULL);
    const png = await emblem({ w: 460, h: 400, bg: '#17131c' });
    await encode(png, [{ file: 'public/banner-skull.jpg', w: 340, h: 296, type: 'jpeg', quality: 0.85 }]);
  }

  if (wanted.includes('title')) { // as a returning player sees it: a run to continue, two past ones, the daily and weekly won
    const winRoom = async (what) => {
      await until(`!!window.__debug?.game() && document.getElementById('title').hidden && document.getElementById('camp').hidden`, what);
      await sleep(3000);
      await ev('window.__debug.win(), 1');
      await until(`!document.getElementById('banner').hidden`, 'the end banner');
      await sleep(1500); // the records saved
    };
    // Three campaigns of one, two and three rooms: starting each one over the last puts that
    // one in Past runs, and the third stays to continue.
    await open(URL_BASE, TITLE);
    await ev(`localStorage.setItem('crypt-skirmish:tips', JSON.stringify({ on: false, seen: [] })), 1`); // no tips, nor the training yard's offer
    for (const rooms of [1, 2, 3]) {
      await open(URL_BASE, TITLE);
      await ev(`document.getElementById('title-new').click(), document.getElementById('setup-start').click(), 1`);
      for (let r = 0; r < rooms; r++) {
        await until(`!document.getElementById('camp').hidden`, 'the camp');
        await sleep(800);
        await ev(`(() => {
          if (!document.querySelector('#camp button[data-enter]')) document.querySelector('#camp [data-node].available')?.click();
          document.querySelector('#camp button[data-enter]').click();
          return 1;
        })()`);
        await winRoom(`room ${r + 1} of run ${rooms}`);
        await ev(`document.getElementById('next').click(), 1`);
      }
      await until(`!document.getElementById('camp').hidden`, 'the camp');
      await sleep(1000);
    }
    for (const button of ['title-daily-play', 'title-weekly-play']) {
      await open(URL_BASE, TITLE);
      await ev(`document.getElementById('${button}').click(), 1`);
      await winRoom(`the ${button} room`);
    }
    await open(URL_BASE, TITLE);
    await size(1200, 975);
    await sleep(5000);
    await encode(await shot(1200, 975), [{ file: 'docs/screenshots/title.jpg', w: 800, h: 650, type: 'jpeg', quality: 0.88 }]);
  }

  if (wanted.includes('victory')) { // a won New Game+ 2 run (the ?victory sample)
    await open(`${URL_BASE}?victory&tier=2`, SKULL);
    await size(1600, 900);
    await sleep(5000);
    await encode(await shot(1600, 900), [{ file: 'docs/screenshots/victory.jpg', w: 800, h: 450, type: 'jpeg', quality: 0.88 }]);
  }
  if (pageErrors.length) console.log('Page errors:\n' + pageErrors.join('\n'));
  await finish(0);
} catch (err) {
  console.error(err.message);
  if (pageErrors.length) console.error('Page errors:\n' + pageErrors.join('\n'));
  await finish(1);
}
