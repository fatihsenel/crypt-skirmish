// Films the trailer's takes: real play in headless Chrome, a frame at a time (page.js holds the
// clock), each to <OUT>/<take>.mp4 and <take>.wav. The takes are in takes.mjs.
//   npm run dev                              (in another terminal, port 5173)
//   node scripts/trailer/film.mjs [take …]   (all of them without a name)
// Env: OUT (trailer-out), URL, CHROME, STILLS=30 (every 30th frame as a JPEG, no video: a quick look)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TAKES } from './takes.mjs';

const OUT = process.env.OUT ?? 'trailer-out';
const URL_BASE = process.env.URL ?? 'http://localhost:5173/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const STILLS = Number(process.env.STILLS) || 0;
/** Nothing but the board, its labels and a named foe's card. */
const CLEAN = `#app > *:not(#stage), body > *:not(#app):not(.boss-card) { opacity: 0 !important; }
  .unit-label > :is(.tags, .name) { opacity: 0 !important; } .boss-card { top: 40px !important; }`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

async function film(name, take) {
  const began = Date.now();
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = mkdtempSync(join(tmpdir(), 'crypt-trailer-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run',
    '--use-angle=metal', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  process.setMaxListeners(40);
  process.once('SIGTERM', () => { chrome.kill(); process.exit(1); });
  const closed = new Promise((r) => chrome.on('exit', r));
  let ws;
  try {
    let page;
    for (let i = 0; i < 80 && !page; i++) {
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
      if (!page) await sleep(250);
    }
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    let id = 0;
    const waiting = new Map();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') console.log(name, 'ERR', m.params.exceptionDetails.exception?.description?.slice(0, 300));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log(name, 'err', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.args[0]?.value === '[film]') console.log(name, ...m.params.args.slice(1).map((a) => a.value));
    });
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expression) => {
      const r = await Promise.race([send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
        sleep(take.score ? 240000 : 20000).then(() => { throw new Error(`the page hung on ${expression.slice(0, 80)}`); })]);
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'page error');
      return r.result?.result?.value;
    };
    await send('Page.enable'); await send('Runtime.enable');
    const [w, h, dpr] = take.view ?? [1280, 720, 1.5];
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
    const settings = { music: 0, effects: 1, voices: 1, speed: 'normal', rolls: false, throwDice: false, motion: 'full', stats: false, bubbles: true, glow: 'on', ...take.settings };
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `${readFileSync(new URL('./page.js', import.meta.url), 'utf8')}
      window.__seconds = ${take.seconds + 1};
      localStorage.setItem('crypt-skirmish:settings', ${JSON.stringify(JSON.stringify(settings))});
      localStorage.setItem('crypt-skirmish:tips', '{"on":false,"seen":[]}');
      localStorage.setItem('crypt-skirmish:action-cam', '0');
      ${take.before ?? ''}` });
    await send('Page.navigate', { url: URL_BASE + (take.url ?? '') });
    for (let i = 0; i < 240; i++) { await sleep(250); if (await ev(take.ready ?? '!!window.__debug?.game()')) break; }
    await sleep(take.settle ?? 3500); // figures and pictures load behind the first frame
    await ev(readFileSync(new URL('./kit.js', import.meta.url), 'utf8') + '; 0');
    await ev('new Promise((r) => { const t = () => (F.bubble ? r(1) : setTimeout(t, 50)); t(); })');
    // A foe that won the initiative plays its turn out first: the take gives out the turns.
    if (take.url) for (let i = 0; i < 60 && !(await ev('__debug.isHeroTurn() && !__debug.busy()')); i++) await sleep(250);
    if (take.url) await ev('F.fresh()');
    if (take.css !== '') take.css ??= CLEAN;
    if (take.css === CLEAN) await ev(`F.bare = true; __debug.board()?.showOverlays(false); __debug.stage?.setEffects({ torch: ${take.torch ?? true} })`);
    if (take.css) await ev(`{ const s = document.createElement('style'); s.textContent = ${JSON.stringify(take.css)}; document.head.append(s); }`);
    if (take.setup) await ev(`(async () => { const D = window.__debug; ${body(take.setup)} })()`);
    await sleep(take.after ?? 500);
    await ev('__film.hold()');
    if (!take.silent) await ev('window.__debug?.sfx.unlock()');
    if (take.play) await ev(`{ const D = window.__debug; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); (async () => { ${body(take.play)} })().catch((e) => console.error(e)); 0; }`);
    const frames = take.score ? 0 : Math.round(take.seconds * 60);
    let ff;
    if (frames && !STILLS) {
      ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-vf', (take.crop ? `crop=${take.crop},` : '') + 'scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', join(OUT, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    }
    const t0 = Date.now();
    for (let f = 0; f < frames; f++) {
      await ev('__film.step()');
      if (STILLS && f % STILLS) continue;
      await ev('__film.paint()');
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: STILLS ? 80 : 98, optimizeForSpeed: true });
      const data = Buffer.from(shot.result.data, 'base64');
      if (STILLS) writeFileSync(join(OUT, `${name}-${String(f).padStart(4, '0')}.jpg`), data);
      else if (!ff.stdin.write(data)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); }
    const pcm = await ev(`__film.sound(${take.score ? take.seconds : 0})`);
    if (pcm) {
      const raw = join(OUT, `${name}.f32`);
      writeFileSync(raw, Buffer.from(pcm, 'base64'));
      await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', raw, '-c:a', 'pcm_s24le', join(OUT, `${name}.wav`)], { stdio: 'inherit' }).on('close', r));
      rmSync(raw);
    }
    console.log(`${name}: ${frames} frames in ${Math.round((Date.now() - t0) / 1000)} s, ready in ${Math.round((t0 - began) / 1000)} s`);
  } finally {
    ws?.close(); chrome.kill(); await closed;
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* left in tmp */ }
  }
}
const body = (fn) => (typeof fn === 'function' ? `await (${fn.toString()})(D, ${'typeof wait === "undefined" ? null : wait'});` : fn);

const names = process.argv.slice(2);
const todo = Object.entries(TAKES).filter(([name]) => !names.length || names.some((n) => name.startsWith(n)));
// A few at once: each is its own Chrome.
await Promise.all([1, 2, 3].map(async () => {
  while (todo.length) { const [name, take] = todo.shift(); await film(name, take).catch((e) => { console.log(`${name}: ${e.message}`); process.exitCode = 1; }); }
}));
