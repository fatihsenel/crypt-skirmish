// Speaks the camp's narrator with Eleven v4 on fal.ai: the words under each scene's, stop's and
// rest's picture, what each choice led to, and the ending (src/audio/narration.js), a pack each,
// public/sounds/scenes/<id>.bin. A line already spoken with today's words is kept. What it needs is in fal-voice.mjs.
//   FAL_KEY=… npm run narrator                     every line that's missing or reworded
//   FAL_KEY=… npm run narrator -- lament --redo    only that one, again
//   npm run narrator -- --list                     what's missing, and what it'd cost
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NARRATED } from '../src/audio/narration.js';
import { readPack, writePack } from '../src/audio/linePack.js';
import { cost, master, speak } from './fal-voice.mjs';

const OUT = fileURLToPath(new URL('../public/sounds/scenes/', import.meta.url));
const VOICE = 'Brian'; // deep and unhurried; only monsters use him too, much altered
/** How each is told: an audio tag. The rest are told calmly. */
const TONE = {
  gravedigger: '[hushed]', journal: '[ominous]', hesk: '[somber]', lament: '[mournful]', bargain: '[ominous]',
  altar: '[ominous]', study: '[hushed]', reliquary: '[hushed]', pilgrim: '[somber]',
  'journal-burn': '[somber]', 'hesk-home': '[somber]', 'hesk-stay': '[somber]', 'lament-vow': '[mournful]',
  'bargain-bargain': '[ominous]', 'altar-offer': '[ominous]', ending: '[warm]',
};
/** Rules shorthand on the page, said in full, and a name he'd garble, as it sounds. */
const aloud = (line) => line.replace('+1 to hit and +1 AC', 'plus one to hit, and plus one armour class').replace(/\bHP\b/g, 'hit points').replace('Ysolde', 'Isolda');

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
for (const a of only) if (!NARRATED[a]) throw new Error(`no such narration: ${a} (${Object.keys(NARRATED).join(', ')})`);
const redo = args.includes('--redo');
const seed = redo ? 1 + Math.floor(Math.random() * 1e6) : 1;

const fileOf = (id) => join(OUT, `${id}.bin`);
const jobs = (only.length ? only : Object.keys(NARRATED)).map((id) => {
  const old = existsSync(fileOf(id)) ? readPack(readFileSync(fileOf(id))) : new Map();
  const todo = NARRATED[id].filter((line) => redo || !old.has(line)).map((line) => ({ line, text: `${TONE[id] ?? '[calm]'} ${aloud(line)}` }));
  return { id, old, todo };
}).filter((j) => j.todo.length);
const texts = jobs.flatMap((j) => j.todo.map((t) => t.text));
console.log(`${texts.length} to make, ${cost(texts)}`);
if (args.includes('--list')) {
  for (const { id, todo } of jobs) for (const { text } of todo) console.log(`${id}: ${text}`);
  process.exit();
}

mkdirSync(OUT, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'narrator-'));
await Promise.all([0, 1].map(async () => { // a new fal account runs two requests at a time
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { id, old, todo } = job;
    for (const [i, { line, text }] of todo.entries()) {
      const raw = join(dir, `${id}-${i}.mp3`);
      const out = join(dir, `${id}-${i}-out.mp3`);
      writeFileSync(raw, await speak({ text, voice: VOICE, seed }));
      const seconds = master(raw, out, { bitrate: '48k' });
      old.set(line, { seconds, data: readFileSync(out) });
      // Written after each line, so one that fails later costs nothing twice.
      writeFileSync(fileOf(id), writePack(NARRATED[id].filter((l) => old.has(l)).map((l) => [l, old.get(l)])));
      console.log(`${id}: ${seconds.toFixed(1)} s (${out})`);
    }
  }
}));
