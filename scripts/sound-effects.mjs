// Makes the fight's sound effects with ElevenLabs Sound Effects v3 on fal.ai: blows, spells and the
// cries of monsters with no recorded voice (src/audio/samples.js), all in public/sounds/effects.bin.
// A sound already in the pack is kept. Needs ffmpeg and FAL_KEY; behind a proxy Node also needs
// NODE_USE_ENV_PROXY=1.
//   FAL_KEY=… npm run sound-effects                     every sound that's missing
//   FAL_KEY=… npm run sound-effects -- hit-bone --redo  all its takes again (hit-bone2: only that one)
//   npm run sound-effects -- --pack                     levels and cuts the raw clips in $KEEP again, free
//   npm run sound-effects -- --list                     the words, and what's missing
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_NAMES } from '../src/audio/samples.js';
import { readPack, writePack } from '../src/audio/linePack.js';

const MODEL = 'elevenlabs/sound-effects/v3';
const PRICE = 0.002; // dollars a second, January 2027
const PACK = fileURLToPath(new URL('../public/sounds/effects.bin', import.meta.url));
const RATE = 44100;
const LEVEL = 0.2; // the loudest tenth of a second of every clip (RMS, about -14 dB)
const PEAK = 0.85;

/** The game adds the room's echo and the music, so none here. */
const DRY = 'Isolated single game sound effect, close, dry, no music, no voice, no reverb tail.';
// Asked for a voice, the model records a person: what it's made of and "inhuman" keep people out.
const CRY = 'Cinematic monster sound design for a dark fantasy game, layered and heavily processed, inhuman, no human voice, no music.';
/** Each sound: [words, seconds asked for, the most seconds kept]. Under a second or two it makes only a click. */
const WORDS = {
  swing: ['A sword slicing fast through the air, one quick sharp whoosh', 1, 0.45],
  'swing-heavy': ['A huge heavy axe swung through the air, one deep slow low-pitched powerful whoosh', 1.5, 0.6],
  bow: ['An archer looses an arrow from a wooden longbow, deep string twang then a whistling arrow', 1.5, 0.7],
  miss: ['A sword blade misses and glances off a stone floor, short light scrape', 0.6, 0.45],
  'hit-flesh': ['A heavy thud into a padded leather sack, one deep solid punch of an impact', 0.6, 0.55],
  'hit-plate': ['A heavy hammer blow on a steel breastplate, loud deep metal clang', 1.5, 0.8],
  'hit-mail': ['A heavy mace hits a chain mail shirt, one deep thud with a rattle of many metal rings', 1.5, 0.6],
  'hit-bone': ['A sword cracks into a dry skeleton, one sharp bone crack and a short clatter', 0.6, 0.55],
  'hit-stone': ['A pickaxe strikes solid rock, hard heavy impact with chips and grit falling', 1.5, 0.7],
  'hit-wood': ['Chopping a thick wooden log, one solid splintering crack', 1.2, 0.55],
  'hit-ooze': ['A blade slaps into thick slime, one wet gooey squelch', 0.6, 0.6],
  'hit-ghost': ['A blade sweeps through a spirit, one airy spectral whoosh with a glassy icy shimmer', 1.5, 0.8],
  'hit-cloth': ['A heavy punch into a rolled-up carpet, deep dull thud with a puff of dust', 1.3, 0.55],
  'hit-ice': ['A hammer smashes thick glass and ice, one brittle glassy crack with tinkling shards', 1.5, 0.7],
  crit: ['One huge cinematic impact, crunching and cracking, with a massive deep low punch under it', 1.8, 1],
  parry: ['Two steel swords clash, one bright ringing blade parry', 1.2, 0.6],
  block: ['A sword bangs on an iron-rimmed wooden shield, one heavy dull metallic clank', 1.2, 0.5],
  'fall-body': ['A heavy sack of grain and leather gear dropped on a stone floor, one deep thud', 1.2, 0.9],
  'fall-armour': ['A heap of heavy steel armour and shields crashes to the floor, deep thud, loud clattering metal', 2.2, 1.4],
  'fall-bones': ['A skeleton falls apart, dry bones clattering down onto a stone floor', 1.3, 1.3],
  'fall-stone': ['A stone statue breaks and crumbles into a pile of rubble', 1.5, 1.5],
  'fall-wood': ['A big wooden crate is smashed apart, thick planks cracking, splintering and falling on a stone floor', 2, 1.3],
  'fall-ooze': ['A huge blob of slime bursts and splatters wetly over a stone floor', 1.2, 1.2],
  'fall-ghost': ['Ethereal icy wind swirling away into silence, hollow and glassy, a spirit vanishing', 2.5, 1.7],
  'fall-ice': ['A huge block of ice smashes on a stone floor, heavy crash and many tinkling glassy shards', 2, 1.4],
  cast: ['Arcane energy gathers, a short rising magical whoosh with crackling sparks and a shimmering tone', 1.5, 0.9],
  'fire-impact': ['A firebolt hits and bursts, one short fiery blast with crackling embers', 1, 1],
  'fire-cone': ['A roaring jet of flame like a flamethrower, sustained for a second, deep and crackling', 2.2, 1.4],
  'fire-launch': ['A big flaming torch swung past the microphone, roaring, fluttering fire whoosh', 1.8, 0.8],
  explosion: ['A huge magical fireball explodes, deep booming blast with roaring fire and debris', 2.2, 2.2],
  ignite: ['A pool of oil catches fire, one big whoomph of flame', 1.1, 1.1],
  'keg-boom': ['A barrel of gunpowder explodes, one massive deep boom with flying splinters and falling debris', 3, 1.9],
  thunder: ['A lightning bolt strikes very close, one ear-splitting electric crack then a short rolling rumble', 1.9, 1.9],
  electrify: ['High voltage electric arcs zapping across water, buzzing, crackling and sizzling', 1.6, 0.9],
  freeze: ['Ice magic freezes the ground, frost crystals spreading with glassy crackles and a cold sizzling shimmer', 2.5, 1.5],
  shatter: ['A magical shockwave shatters glass and stone, one loud ringing crack and falling shards', 1.3, 1.3],
  necro: ['Dark magic pulse, deep sinister throbbing drone with a hollow rushing wind', 2, 1.1],
  radiant: ['A magical holy explosion, deep boom with a bright ringing shimmer and sparkles', 2, 1.4],
  'turn-undead': ['A wave of holy light swells outwards, glowing angelic shimmer rising and bursting', 1.8, 1.8],
  raise: ['Deep underground rumble, earth and stone cracking open, bones rattling up out of the dirt', 3, 1.8],
  teleport: ['A wizard vanishes, a magical reversed shimmer sucked inwards and a soft sparkling pop', 1.8, 0.9],
  shield: ['A magic barrier flares up, resonant glassy ringing impact with a deep warm energy hum', 1.8, 0.9],
  heal: ['A gentle healing spell, soft warm sparkling chimes rising with a glowing shimmer', 2.2, 1.3],
  missile: ['A magic energy bolt zips past, sparkling sci-fantasy zap with a falling shimmer', 1.2, 0.5],
  'missile-hit': ['A small magic energy burst, punchy arcane pop with a sparkling tail', 1.2, 0.5],
  chime: ['A glowing spectral hammer strikes, one bright bell-like magical ring with a solid thump', 1, 1],
  'lute-up': ['A medieval lute plays one quick rising strummed major chord, warm plucked strings', 1.1, 1.1],
  'lute-down': ['Plucked nylon guitar strings, a quick falling run of four sour notes', 1.5, 1.1],
  roar: ['A huge savage warrior bellows one furious war cry, deep and guttural, no words', 1.1, 1.1],
  'rat-atk': ['A giant rat squeals and snaps in attack, short vicious squeak', 0.6, 0.6],
  'rat-hurt': ['A real rat squeals, one short high squeak', 1, 0.45],
  'rat-die': ['Rat distress squeals, several loud organic animal squeals getting weaker', 1.8, 1],
  'swarm-atk': ['Dozens of rats all squeaking and chittering at once, dense frantic swarm', 2.5, 0.9],
  'swarm-hurt': ['Many rats squeal at once, a dense burst of overlapping animal squeaks', 1.6, 0.7],
  'swarm-die': ['Dozens of rats squeaking all at once and scurrying away over stone, fading out', 3, 1.4],
  'spider-atk': ['A giant insect attacks, rapid hard clicking mandibles and a harsh rattling insect hiss', 1.8, 0.8],
  'spider-hurt': ['A giant spider screeches in pain, one short insect screech', 0.5, 0.5],
  'spider-die': ['A giant insect dies, shrill screech breaking up into slowing clicks and wet crackles', 2.5, 1.3],
  'basilisk-atk': ['An alligator bellows and hisses, deep wet reptile growl', 1.8, 1],
  'basilisk-hurt': ['An alligator grunts, one short deep wet reptile growl', 1.3, 0.6],
  'basilisk-die': ['An alligator growls, deep and wet, slowly sinking into a last rattling hiss', 2.5, 1.5],
  'ghost-atk': ['Howling haunted wind rushing past, hollow and eerie, swelling fast', 2, 1.1],
  'ghost-hurt': ['Hollow icy gust of wind, short and sharp, with an eerie metallic screech in it', 1.5, 0.7],
  'ghost-die': ['An evil spirit is banished, hollow moaning wind sinking in pitch and fading away into nothing', 3, 1.9],
  'banshee-atk': ['A synthesized ghost shriek, distorted and glassy with a shimmering echo', 2, 1.3],
  'banshee-hurt': ['A banshee cries out in pain, one short piercing female shriek', 0.7, 0.7],
  'banshee-die': ['A synthesized ghost wail sinking in pitch, distorted and glassy, shimmering echo fading into wind', 3, 2.1],
  'bones-atk': ['Dry bones rattle and a jaw clacks fast, with a hollow dusty rasp of air', 1.8, 0.8],
  'bones-hurt': ['Dry bones knocked together, a short hollow clattering rattle', 1.2, 0.5],
  'bones-die': ['A pile of dry bones rattling and clattering slower and slower to a stop', 2.2, 1.2],
  'mimic-atk': ['A wooden chest lid creaks open, a beast snarls inside, and the lid slams shut like jaws', 2, 1],
  'mimic-hurt': ['Wood cracks and a beast snarls, short and wet', 1.2, 0.6],
  'mimic-die': ['Old wooden planks creak, crack and collapse while something wet gurgles inside', 2.6, 1.4],
  'ooze-atk': ['Thick slime lunges forward, heavy wet bubbling squelch and slurp', 1.6, 0.8],
  'ooze-hurt': ['A giant slime recoils, one short wet blub', 0.5, 0.5],
  'ooze-die': ['A huge blob of thick slime deflates, long wet bubbling gurgle slowing down', 2.5, 1.4],
  'gargoyle-atk': ['Huge stone blocks grinding with a deep rumbling roar, like a mountain growling', 2, 1],
  'gargoyle-hurt': ['A heavy stone slab cracks and grinds, short deep rumble', 1.4, 0.6],
  'gargoyle-die': ['Huge stone blocks grinding slower and slower to a stop, deep rumble, crumbling grit', 3, 1.6],
  'mephit-atk': ['A tiny goblin imp cackles, high, raspy and mischievous, cartoon monster', 1.8, 0.85],
  'mephit-hurt': ['A small ice imp yelps, one short high raspy squeal', 0.5, 0.5],
  'mephit-die': ['A tiny creature squeaks as ice crystals crack and crumble', 2, 1.2],
};
const isCry = (id) => /-(atk|hurt|die)$/.test(id);
const idOf = (name) => name.replace(/\d+$/, '');

/**
 * A clip's samples at the common level: its loudest stretch of at most `most` seconds, from where
 * the sound starts in it.
 */
function master(pcm, most) {
  const step = Math.round(RATE * 0.01);
  const env = Array.from({ length: Math.ceil(pcm.length / step) }, (_, i) => Math.hypot(...pcm.subarray(i * step, (i + 1) * step)) / Math.sqrt(step));
  const top = Math.max(...env);
  if (top < 0.002) throw new Error('no sound in it');
  const wide = Math.round(most * 100);
  const energy = (at) => env.slice(at, at + wide).reduce((n, v) => n + v * v, 0);
  let best = 0;
  for (let at = 1; at + wide <= env.length; at++) if (energy(at) > energy(best) * 1.02) best = at;
  let first = env.findIndex((v, i) => i >= best && v > top * 0.1);
  // A sound that was already under way there starts a little sooner, if it's quieter before.
  while (first === best && best > 0 && env[best - 1] < env[best]) first = --best;
  let last = env.length - 1;
  while (last > first && env[last] < top * 0.012) last--;
  const from = Math.max(0, first * step - Math.round(RATE * 0.003));
  const end = (last + 1) * step;
  const cut = pcm.slice(from, Math.min(end, from + Math.round(most * RATE)));
  const fade = Math.min(Math.round(RATE * (end > from + most * RATE ? 0.18 : 0.03)), cut.length >> 1);
  for (let i = 0; i < fade; i++) cut[cut.length - 1 - i] *= i / fade;
  const open = Math.round(RATE * 0.003);
  for (let i = 0; i < open; i++) cut[i] *= i / open;
  const win = Math.round(RATE * 0.1);
  let sum = 0;
  let loud = 0;
  for (let i = 0; i < cut.length; i++) {
    sum += cut[i] ** 2 - (i >= win ? cut[i - win] ** 2 : 0);
    loud = Math.max(loud, sum / win);
  }
  const gain = LEVEL / Math.sqrt(loud);
  // Soft knee above 0.6, so a sharp crack keeps its level without clipping.
  return cut.map((v) => {
    const x = Math.abs(v * gain);
    return Math.sign(v) * (x < 0.6 ? x : 0.6 + (PEAK - 0.6) * Math.tanh((x - 0.6) / (PEAK - 0.6)));
  });
}

async function make(name, dir) {
  const id = idOf(name);
  const [words, seconds, most] = WORDS[id];
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('set FAL_KEY to a fal.ai API key');
  for (let go = 1; ; go++) {
    const res = await fetch(`https://fal.run/${MODEL}`, {
      method: 'POST',
      headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `${words}. ${isCry(id) ? CRY : DRY}`, duration_seconds: seconds, prompt_influence: 0.5 }),
    });
    if (res.ok) {
      const { audio } = await res.json();
      const got = await fetch(audio.url);
      if (!got.ok) throw new Error(`${name}: the download answered ${got.status}`);
      const raw = join(dir, `${name}-raw.mp3`);
      writeFileSync(raw, Buffer.from(await got.arrayBuffer()));
      return finish(name, most, dir);
    }
    const why = (await res.text()).slice(0, 300);
    if (go === 4 || (res.status !== 429 && res.status < 500)) throw new Error(`${name}: ${res.status} ${why}`);
    await new Promise((ok) => setTimeout(ok, 2000 * go));
  }
}

/** The raw clip in `dir` → { seconds, data } for the pack, and a copy beside it to listen to. */
function finish(name, most, dir) {
  const bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', join(dir, `${name}-raw.mp3`), '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 1e8 });
  const out = master(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), most);
  const mp3 = join(dir, `${name}.mp3`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', '-', '-b:a', '64k', '-map_metadata', '-1', '-id3v2_version', '0', mp3], { input: Buffer.from(out.buffer) });
  return { seconds: out.length / RATE, data: readFileSync(mp3) };
}

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
for (const a of only) if (!SAMPLE_NAMES.some((n) => n === a || idOf(n) === a)) throw new Error(`no such sound: ${a}`);
for (const n of SAMPLE_NAMES) if (!WORDS[idOf(n)]) throw new Error(`${n} has no words`);
const pack = existsSync(PACK) ? readPack(readFileSync(PACK)) : new Map();
const redo = args.includes('--redo');
const todo = SAMPLE_NAMES.filter((n) => (!only.length || only.includes(n) || only.includes(idOf(n))) && (redo || !pack.has(n)));
const dir = process.env.KEEP ?? join(tmpdir(), 'sound-effects'); // the raw clips and the finished ones
mkdirSync(dir, { recursive: true });
if (args.includes('--pack')) {
  const made = SAMPLE_NAMES.filter((n) => existsSync(join(dir, `${n}-raw.mp3`)) || pack.has(n));
  writeFileSync(PACK, writePack(made.map((n) => [n, existsSync(join(dir, `${n}-raw.mp3`)) ? finish(n, WORDS[idOf(n)][2], dir) : pack.get(n)])));
  console.log(`packed ${made.length}`);
  process.exit();
}
console.log(`${todo.length} to make, about $${(todo.reduce((s, n) => s + WORDS[idOf(n)][1], 0) * PRICE).toFixed(2)}`);
if (args.includes('--list')) {
  for (const n of todo) console.log(`${n}: ${WORDS[idOf(n)][0]}`);
  process.exit();
}
const failed = [];
await Promise.all([0, 1].map(async () => { // a new fal account runs two requests at a time
  for (let name = todo.shift(); name; name = todo.shift()) {
    try {
      pack.set(name, await make(name, dir));
      // Written after each one, so a later failure costs nothing twice.
      writeFileSync(PACK, writePack(SAMPLE_NAMES.filter((n) => pack.has(n)).map((n) => [n, pack.get(n)])));
      console.log(`${name}: ${pack.get(name).seconds.toFixed(2)} s`);
    } catch (e) {
      failed.push(name);
      console.error(String(e.message ?? e));
    }
  }
}));
if (failed.length) {
  console.error(`not made: ${failed.join(', ')}`);
  process.exitCode = 1;
}
