// The bestiary's drawings: every monster's figure in pen and wash (bestiary-plates.page.js),
// as public/bestiary/<id>.webp and its head for the index, <id>-s.webp. Run it after adding a
// monster or changing one's model or colours:
//   npm run bestiary-plates                 (all of them)
//   npm run bestiary-plates -- goblin grukk (only some, by id)
// It starts a dev server of its own on port 5199. Env: CHROME (the Chrome binary; the macOS
// default).

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { MONSTERS } from '../src/game/bestiary.js';
import { plateId } from '../src/ui/plateId.js';

const all = new Map(MONSTERS.map((code) => [plateId(code), code]));
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : [...all.keys()];
const unknown = wanted.filter((id) => !all.has(id));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(', ')}. Pick from ${[...all.keys()].join(', ')}.`);
  process.exit(1);
}
const OUT = new URL('../public/bestiary/', import.meta.url);
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const profile = mkdtempSync(join(tmpdir(), 'crypt-plates-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run',
  ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: 'ignore' });
chrome.on('error', () => {}); // said below, when it doesn't answer
let ws;
let code = 0;
try {
  let targets;
  for (let i = 0; i < 80 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); }
  }
  if (!targets) throw new Error(`Chrome didn't start (${CHROME})`);
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const waiting = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  });
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const err = r.result?.exceptionDetails;
    if (err) throw new Error(err.exception?.description ?? err.text);
    return r.result?.result?.value;
  };
  // A page of the server's with none of the game in it.
  await send('Page.navigate', { url: 'http://localhost:5199/scripts/bestiary-plates.page.js' });
  await sleep(1500);
  await ev('import("/scripts/bestiary-plates.page.js").then(() => true)');
  mkdirSync(OUT, { recursive: true });
  for (const name of wanted) {
    const { plate, small } = await ev(`plates(${JSON.stringify(all.get(name))})`);
    writeFileSync(new URL(`${name}.webp`, OUT), Buffer.from(plate, 'base64'));
    writeFileSync(new URL(`${name}-s.webp`, OUT), Buffer.from(small, 'base64'));
    console.log(`${name}: ${Math.round(plate.length * 0.75 / 1024)} + ${Math.round(small.length * 0.75 / 1024)} kB`);
  }
} catch (err) {
  console.error(err.message);
  code = 1;
}
ws?.close();
chrome.kill();
await server.close();
await sleep(500);
rmSync(profile, { recursive: true, force: true });
process.exit(code);
