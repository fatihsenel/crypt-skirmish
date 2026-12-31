// Speaks the camp's narrator with Eleven v4 on fal.ai: the words under each scene's, stop's and
// rest's picture (src/audio/narration.js), a pack of one line each, public/sounds/scenes/<id>.bin.
// One already spoken with today's words is kept. What it needs is in fal-voice.mjs.
//   FAL_KEY=… npm run narrator                     every one that's missing or reworded
//   FAL_KEY=… npm run narrator -- lament --redo    only that one, again
//   npm run narrator -- --list                     what's missing, and what it'd cost
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NARRATED, narration } from '../src/audio/narration.js';
import { readPack, writePack } from '../src/audio/linePack.js';
import { cost, master, speak } from './fal-voice.mjs';

const OUT = fileURLToPath(new URL('../public/sounds/scenes/', import.meta.url));
const VOICE = 'Brian'; // deep and unhurried; only monsters use him too, much altered
/** How each is told: an audio tag. The stops and rests not here are told calmly. */
const TONE = {
  gravedigger: '[hushed]', journal: '[ominous]', hesk: '[somber]', lament: '[mournful]', bargain: '[ominous]',
  altar: '[ominous]', study: '[hushed]', reliquary: '[hushed]', pilgrim: '[somber]',
};

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
for (const a of only) if (!NARRATED.includes(a)) throw new Error(`no such scene: ${a} (${NARRATED.join(', ')})`);
const redo = args.includes('--redo');
const seed = redo ? 1 + Math.floor(Math.random() * 1e6) : 1;

const fileOf = (id) => join(OUT, `${id}.bin`);
const spoken = (id) => existsSync(fileOf(id)) && readPack(readFileSync(fileOf(id))).has(narration(id));
const todo = (only.length ? only : NARRATED).filter((id) => redo || !spoken(id))
  .map((id) => ({ id, text: `${TONE[id] ?? '[calm]'} ${narration(id)}` }));
console.log(`${todo.length} to make, ${cost(todo.map((t) => t.text))}`);
if (args.includes('--list')) {
  for (const { id, text } of todo) console.log(`${id}: ${text}`);
  process.exit();
}

mkdirSync(OUT, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'narrator-'));
for (const { id, text } of todo) {
  const raw = join(dir, `${id}.mp3`);
  const out = join(dir, `${id}-out.mp3`);
  writeFileSync(raw, await speak({ text, voice: VOICE, seed }));
  const seconds = master(raw, out, { bitrate: '48k' });
  const data = readFileSync(out);
  writeFileSync(fileOf(id), writePack([[narration(id), { seconds, data }]]));
  console.log(`${id}: ${seconds.toFixed(1)} s, ${Math.round(data.length / 1024)} kB (${out})`);
}
