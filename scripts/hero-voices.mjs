// Makes the heroes' spoken lines, public/sounds/voices/h*.mp3, with Eleven v4 on fal.ai, then
// trims, levels and shrinks them to match the recorded clips. Needs ffmpeg and a fal key (a few
// cents for the lot); behind a proxy Node also needs NODE_USE_ENV_PROXY=1.
//   FAL_KEY=… npm run hero-voices                    every line
//   FAL_KEY=… npm run hero-voices -- hf-turn1 hw     only that clip, or that whole voice
//   npm run hero-voices -- --list                    the lines, and what they'd cost
// A take can't be repeated exactly: give a clip another seed in TAKES for a new reading. The
// names and counts must match BANKS in src/audio/voices.js. The raw takes stay in the system's
// temp folder.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODEL = 'elevenlabs/tts/eleven-v4';
const PRICE = 0.08; // dollars per 1,000 characters, December 2026
const OUT = fileURLToPath(new URL('../public/sounds/voices/', import.meta.url));
const LEVEL = -15.5; // dB, the mean of the clips they replaced
const PEAK = 0.8; // the limiter's ceiling, about -2 dB

/**
 * Each voice: one of the model's own (`voice`), how it speaks (`tone`, an audio tag) and its
 * lines. Classes share voices, and `cast` lines are battle cries too, so none names a spell.
 */
const VOICES = {
  hf: { // the Fighter and the Barbarian
    voice: 'George', tone: '[gruff, commanding]',
    turn: ['Right. Let’s go.', 'Who’s first?'],
    cast: ['Come on, then!', 'Stand and fight!'],
    crit: ['Clean through!', 'And stay down!'],
  },
  hw: { // the Wizard
    voice: 'Alice', tone: '[dry, confident]',
    turn: ['Let’s be quick.', 'Do keep still.'],
    cast: ['Watch this.', 'Everyone, clear!'],
    crit: ['As calculated.', 'Precisely there.'],
  },
  hr: { // the Rogue
    voice: 'Jessica', tone: '[cocky, playful]',
    turn: ['Hello there.', 'My turn.'],
    cast: ['Surprise!', 'Too slow!'],
    crit: ['Bullseye!', 'Lights out!'],
  },
  hc: { // the Cleric
    voice: 'Lily', tone: '[warm, steady]',
    turn: ['Light, guide my hand.', 'Grace go with us.'],
    cast: ['Be gone!', 'By the dawn!'],
    crit: ['Blessed blow!', 'The light is with us!'],
  },
  hp: { // the Paladin, Ranger, Monk and Warlock
    voice: 'Callum', tone: '[low, resolute]',
    turn: ['Stand with me.'],
    cast: ['Face me!'],
    crit: ['It is ended.'],
  },
  hb: { // the Bard, Druid and Sorcerer
    voice: 'Charlotte', tone: '[spirited, proud]',
    turn: ['Watch closely.'],
    cast: ['Feel this!'],
    crit: ['Did you see that?'],
  },
};
/** A new reading of a clip that came out badly: its seed, 1 unless it's here. */
const TAKES = {};

const clips = Object.entries(VOICES).flatMap(([bank, v]) => ['turn', 'cast', 'crit'].flatMap((kind) => v[kind].map((line, i) => ({
  name: `${bank}-${kind}${i + 1}`, bank, line, text: `${v.tone} ${line}`, voice: v.voice,
}))));

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const unknown = only.filter((a) => !clips.some((c) => c.name === a || c.bank === a));
if (unknown.length) throw new Error(`no such clip or voice: ${unknown.join(', ')}`);
const wanted = only.length ? clips.filter((c) => only.includes(c.name) || only.includes(c.bank)) : clips;
const chars = wanted.reduce((n, c) => n + c.text.length, 0);
console.log(`${wanted.length} clips, ${chars} characters, about $${(chars / 1000 * PRICE).toFixed(2)}`);
if (args.includes('--list')) {
  for (const c of wanted) console.log(`${c.name.padEnd(10)} ${c.voice.padEnd(10)} ${c.line}`);
  process.exit();
}
const key = process.env.FAL_KEY;
if (!key) throw new Error('set FAL_KEY to a fal.ai API key');

/** One line from the model, as MP3 bytes. */
async function speak(clip) {
  const res = await fetch(`https://fal.run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clip.text, voice: clip.voice, stability: 0.4, language_code: 'en', seed: TAKES[clip.name] ?? 1 }),
  });
  if (!res.ok) throw new Error(`${clip.name}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const audio = await fetch((await res.json()).audio.url);
  if (!audio.ok) throw new Error(`${clip.name}: the download answered ${audio.status}`);
  return Buffer.from(await audio.arrayBuffer());
}

/** Cut the silence off both ends, bring it to LEVEL and write the small mono MP3; its seconds. */
function master(from, to) {
  const cut = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02';
  const trim = `${cut},areverse,${cut},areverse`;
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', from, '-af', `${trim},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(stderr)?.[1]);
  if (!Number.isFinite(mean)) throw new Error(`${from}: no sound in it`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from,
    '-af', `${trim},volume=${LEVEL - mean}dB,alimiter=limit=${PEAK}:level=false`,
    '-ac', '1', '-ar', '32000', '-b:a', '64k', '-map_metadata', '-1', to]);
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', to], { encoding: 'utf8' }));
}

const dir = mkdtempSync(join(tmpdir(), 'hero-voices-'));
for (const clip of wanted) {
  const raw = join(dir, `${clip.name}.mp3`);
  writeFileSync(raw, await speak(clip));
  const seconds = master(raw, join(OUT, `${clip.name}.mp3`));
  // A line runs about a second; much longer, and it may have read its tone tag aloud.
  console.log(`${clip.name.padEnd(10)} ${seconds.toFixed(2)} s  ${clip.line}${seconds > 2.2 ? '  <- long, listen to it' : ''}`);
}
