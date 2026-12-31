// Speaks every speech bubble's line (src/speech.js) with Eleven v4 on fal.ai, into one pack a
// speaker, public/sounds/lines/<h|m>-<name>.bin (src/audio/linePack.js has its layout). Lines
// already in a pack are kept, so after changing words only the new ones are made, and lines
// that are gone are dropped. A line the model's content checker turns down goes in
// unspoken.json: it isn't asked for again, and its bubble stays silent. What it needs is in fal-voice.mjs.
//   FAL_KEY=… npm run battle-lines                 every line that isn't in its pack yet
//   FAL_KEY=… npm run battle-lines -- m-goblin     only that speaker
//   FAL_KEY=… npm run battle-lines -- m-goblin --redo          all its lines again
//   FAL_KEY=… npm run battle-lines -- --redo="Shiny boots!"    one line again
//   npm run battle-lines -- --list                 what's missing, and what it'd cost
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEECH } from '../src/speech.js';
import { SPEAKERS, readPack, writePack } from '../src/audio/linePack.js';
import { Refused, cost, master, speak } from './fal-voice.mjs';

const OUT = fileURLToPath(new URL('../public/sounds/lines/', import.meta.url));
const UNSPOKEN = fileURLToPath(new URL('./unspoken.json', import.meta.url));
const AT_ONCE = 2; // a new fal account runs two requests at a time

/** A bigger or smaller throat: `p` times the pitch, its timing only partly changed. */
const throat = (p) => `aresample=44100,asetrate=${Math.round(44100 * p)},aresample=44100,atempo=${(p ** -0.7).toFixed(3)}`;
const GRAVE = 'aecho=0.8:0.7:70|140:0.35|0.2'; // the dead without bodies

/**
 * Each speaker's voice (one of the model's own) and, for monsters, how it speaks (an audio tag)
 * and what's done to the sound after. Heroes take their tone from the moment (MOODS) and
 * have the same voice in hero-voices.mjs.
 */
const CAST = {
  'h-fighter': { voice: 'George' },
  'h-barbarian': { voice: 'Charlie' },
  'h-paladin': { voice: 'Callum' },
  'h-ranger': { voice: 'Eric' },
  'h-monk': { voice: 'Daniel' },
  'h-warlock': { voice: 'Roger' },
  'h-wizard': { voice: 'Alice' },
  'h-sorcerer': { voice: 'Aria' },
  'h-rogue': { voice: 'Jessica' },
  'h-cleric': { voice: 'Lily' },
  'h-bard': { voice: 'Charlotte' },
  'h-druid': { voice: 'Matilda' },
  'm-goblin': { voice: 'Chris', tone: '[squeaky]', effect: throat(1.35) },
  'm-orc': { voice: 'Adam', tone: '[roaring]', effect: throat(0.82) },
  'm-hobgoblin': { voice: 'Brian', tone: '[commanding]', effect: throat(0.94) },
  'm-kobold': { voice: 'Laura', tone: '[yapping]', effect: throat(1.4) },
  'm-grukk': { voice: 'Bill', tone: '[gruff, pompous]', effect: throat(1.12) },
  'm-morvath': { voice: 'Bill', tone: '[sinister]', effect: throat(0.9) },
  'm-ghoul': { voice: 'Callum', tone: '[rasping]', effect: throat(0.86) },
  'm-ghast': { voice: 'Will', tone: '[rasping]', effect: throat(0.8) },
  'm-varek': { voice: 'George', tone: '[cold]', effect: `${throat(0.82)},${GRAVE}` },
  'm-ysolde': { voice: 'Sarah', tone: '[mournful]', effect: GRAVE },
  'm-wraith': { voice: 'River', tone: '[whispering]', effect: `${throat(0.8)},${GRAVE}` },
  'm-knight': { voice: 'Daniel', tone: '[grim]', effect: throat(0.88) },
  'm-nekhet': { voice: 'Brian', tone: '[imperious]', effect: `${throat(0.86)},${GRAVE}` },
  'm-gargoyle': { voice: 'Adam', tone: '[slow, gravelly]', effect: throat(0.7) },
  'm-tharok': { voice: 'Brian', tone: '[bellowing]', effect: throat(0.74) },
  'm-mephit': { voice: 'Jessica', tone: '[giggling]', effect: throat(1.45) },
  'm-wolf': { voice: 'Callum', tone: '[snarling]', effect: throat(0.78) },
  'm-skarnvald': { voice: 'Rachel', tone: '[haughty]', effect: throat(0.74) },
};
const MOODS = {
  first: '[bold]', crit: '[excited]', kill: '[satisfied]', down: '[alarmed]', win: '[relieved]', hurt: '[in pain]',
  blast: '[shouting]', heal: '[gentle]', thanks: '[weary]',
};

/** The words for a line with a friend's name in it: players rename heroes, so none is spoken. */
const NAMELESS = {
  'Not {name}! Not today!': 'No! Not today!',
  'Someone help {name}!': 'Someone, help!',
  'Somebody grab {name}!': 'Somebody, help!',
  'Cover {name}!': 'Give them cover!',
  'Nobody touches {name}!': 'Nobody touches my friend!',
  'Applause for {name}!': 'Applause!',
};
function words(line) {
  const said = NAMELESS[line] ?? line.replace(/^\{name\}[!,]? /, '').replace(/, \{name\}/, '');
  if (said.includes('{name}')) throw new Error(`"${line}" needs its words in NAMELESS`);
  return said[0].toUpperCase() + said.slice(1);
}

/** Every line of a speaker, once each, as { line, text }. */
function linesOf(id) {
  const [team, code] = SPEAKERS[id];
  const said = new Map();
  for (const [moment, lines] of Object.entries(SPEECH[team][code])) {
    for (const line of lines) if (!said.has(line)) said.set(line, `${CAST[id].tone ?? MOODS[moment]} ${words(line)}`);
  }
  return [...said].map(([line, text]) => ({ line, text }));
}

/** The lines turned down, by speaker. */
const unspoken = JSON.parse(readFileSync(UNSPOKEN, 'utf8'));

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
for (const a of only) if (!SPEAKERS[a]) throw new Error(`no such speaker: ${a} (${Object.keys(SPEAKERS).join(', ')})`);
const redoAll = args.includes('--redo');
const redo = new Set(args.filter((a) => a.startsWith('--redo=')).map((a) => a.slice(7)));
const seed = redoAll || redo.size ? 1 + Math.floor(Math.random() * 1e6) : 1;

mkdirSync(OUT, { recursive: true });
const jobs = (only.length ? only : Object.keys(SPEAKERS)).map((id) => {
  const file = join(OUT, `${id}.bin`);
  const old = existsSync(file) ? readPack(readFileSync(file)) : new Map();
  const lines = linesOf(id).filter((l) => !unspoken[id]?.includes(l.line));
  return { id, file, old, lines, wanted: lines.filter((l) => !old.has(l.line) || redoAll || redo.has(l.line)) };
});
const wanted = jobs.flatMap((j) => j.wanted);
console.log(`${wanted.length} lines to make, ${cost(wanted.map((l) => l.text))}`);
if (args.includes('--list')) {
  for (const j of jobs) for (const l of j.wanted) console.log(`${j.id.padEnd(13)} ${CAST[j.id].voice.padEnd(10)} ${l.text}`);
  process.exit();
}

const dir = mkdtempSync(join(tmpdir(), 'battle-lines-'));
let n = 0;
for (const { id, file, old, lines, wanted: todo } of jobs) {
  const made = new Map();
  const queue = [...todo];
  /** The pack as it stands, in speech.js's order: written even when a line fails, so none is paid for twice. */
  const save = () => writeFileSync(file, writePack(lines.map(({ line }) => [line, made.get(line) ?? old.get(line)]).filter(([, clip]) => clip)));
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        const raw = join(dir, `${id}-${n++}.mp3`);
        try {
          writeFileSync(raw, await speak({ text: l.text, voice: CAST[id].voice, seed }));
        } catch (e) {
          if (!(e instanceof Refused)) throw e;
          console.log(`  ${id}: turned down: ${l.line}`);
          (unspoken[id] ??= []).push(l.line);
          writeFileSync(UNSPOKEN, `${JSON.stringify(unspoken, null, 2)}\n`);
          continue;
        }
        const out = raw.replace('.mp3', '-out.mp3');
        const seconds = master(raw, out, { effect: CAST[id].effect, bitrate: '48k' });
        made.set(l.line, { seconds, data: readFileSync(out) });
        // Long for its words: it may have read its tag aloud, or added a noise of its own.
        if (seconds > 1.6 + l.text.length * 0.07) console.log(`  ${id}: ${seconds.toFixed(1)} s, listen to it: ${l.line}`);
      }
    }));
  } finally {
    save();
  }
  console.log(`${id}: ${made.size} made, ${lines.length} in all, ${Math.round(readFileSync(file).length / 1024)} kB`);
}
