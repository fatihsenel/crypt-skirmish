// Makes the heroes' spoken lines, public/sounds/voices/h*.mp3, with Eleven v4 on fal.ai,
// trimmed and levelled to match the recorded clips (fal-voice.mjs says what it needs; a few
// cents for the lot). The lines in the speech bubbles are battle-lines.mjs's.
//   FAL_KEY=… npm run hero-voices                    every line
//   FAL_KEY=… npm run hero-voices -- hf-turn1 hw     only that clip, or that whole voice
//   npm run hero-voices -- --list                    the lines, and what they'd cost
// A take can't be repeated exactly: give a clip another seed in TAKES for a new reading. The
// names and counts must match BANKS in src/audio/voices.js. The raw takes stay in the system's
// temp folder.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cost, master, speak } from './fal-voice.mjs';

const OUT = fileURLToPath(new URL('../public/sounds/voices/', import.meta.url));

/**
 * Each voice: one of the model's own (`voice`), how it speaks (`tone`, an audio tag) and its
 * lines, the same voice as the class's speech bubbles have in battle-lines.mjs. `cast` lines are
 * battle cries too, so none names a spell.
 */
const VOICES = {
  hf: { // the Fighter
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
  hp: { // the Paladin
    voice: 'Callum', tone: '[low, resolute]',
    turn: ['Stand with me.'],
    cast: ['Face me!'],
    crit: ['It is ended.'],
  },
  hb: { // the Bard
    voice: 'Charlotte', tone: '[spirited, proud]',
    turn: ['Watch closely.'],
    cast: ['Feel this!'],
    crit: ['Did you see that?'],
  },
  hz: { // the Barbarian
    voice: 'Charlie', tone: '[loud, gleeful]',
    turn: ['Who wants it?'], cast: ['Fight me!'], crit: ['Ha! In half!'],
  },
  ha: { // the Ranger
    voice: 'Eric', tone: '[calm, focused]',
    turn: ['Steady.'], cast: ['Got you marked.'], crit: ['Dead centre.'],
  },
  hm: { // the Monk
    voice: 'Daniel', tone: '[calm, quiet]',
    turn: ['Breathe.'], cast: ['Be still.'], crit: ['The centre.'],
  },
  hk: { // the Warlock
    voice: 'Roger', tone: '[wry, dark]',
    turn: ['Shall we?'], cast: ['This will sting.'], crit: ['Delicious.'],
  },
  hs: { // the Sorcerer
    voice: 'Aria', tone: '[proud]',
    turn: ['Watch closely.'], cast: ['Let me show you.'], crit: ['Effortless.'],
  },
  hd: { // the Druid
    voice: 'Matilda', tone: '[earthy, patient]',
    turn: ['The roots are restless.'], cast: ['Back to the soil.'], crit: ['The oak bites!'],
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
console.log(`${wanted.length} clips, ${cost(wanted.map((c) => c.text))}`);
if (args.includes('--list')) {
  for (const c of wanted) console.log(`${c.name.padEnd(10)} ${c.voice.padEnd(10)} ${c.line}`);
  process.exit();
}

const dir = mkdtempSync(join(tmpdir(), 'hero-voices-'));
for (const clip of wanted) {
  const raw = join(dir, `${clip.name}.mp3`);
  writeFileSync(raw, await speak({ ...clip, seed: TAKES[clip.name] }));
  const seconds = master(raw, join(OUT, `${clip.name}.mp3`));
  // A line runs about a second; much longer, and it may have read its tone tag aloud.
  console.log(`${clip.name.padEnd(10)} ${seconds.toFixed(2)} s  ${clip.line}${seconds > 2.2 ? '  <- long, listen to it' : ''}`);
}
