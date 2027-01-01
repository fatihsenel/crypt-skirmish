// Makes the soundtrack with ElevenLabs Music v2.5 on fal.ai: one piece a theme, in parts that
// share its key and tempo (explore, fight, boss; the camp is one long part), each cut here into a
// seamless loop, public/sounds/music/<theme>-<part>.mp3, its length in src/audio/score.json. A
// theme that's made is kept; one that isn't plays the synth (src/audio/music.js). Needs ffmpeg and
// FAL_KEY; behind a proxy Node also needs NODE_USE_ENV_PROXY=1.
//   FAL_KEY=… npm run music                     every theme that's missing
//   FAL_KEY=… npm run music -- crypt --redo     one again (SEED=2 for another take)
//   npm run music -- crypt --cut                cut the raw take in $KEEP into loops again, free
//   npm run music -- --list                     the words, and what's missing
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUSIC_THEMES } from '../src/audio/music.js';

const MODEL = 'elevenlabs/music/v2.5';
const PRICE = 0.6; // dollars a minute begun, January 2027
const RATE = 44100;
/** Spare sound kept either side of a loop, so a decoder's padding never reaches the seam (music.js). */
const LEAD = 0.25;
/** Each part's loudness (LUFS): a quiet dungeon, a fight, a boss over it. */
const LOUD = { explore: -23, fight: -19, boss: -17.5 };
/** Seconds the end of a loop melts into its start. */
const MELT = { explore: 1.5, fight: 0.35, boss: 0.35 };

const AVOID = ['vocals with lyrics', 'electric guitar', 'synth pop', 'modern drum kit', 'fade out', 'ending'];
/** Each theme: its key, the words every part shares, and its parts: [bars, direction, styles]. */
const WORDS = {
  camp: {
    key: 'D minor, warm and hopeful',
    all: ['medieval fantasy tavern and campfire music', 'solo lute and celtic harp', 'intimate live acoustic recording'],
    parts: {
      explore: [34, 'a gentle plucked lute melody by the fire, no drums', ['cosy, restful, nostalgic', 'soft wooden flute and low cello', 'quiet']],
    },
  },
  crypt: {
    key: 'A minor',
    all: ['dark fantasy dungeon game score', 'live recorded chamber orchestra', 'solo cello and viola'],
    parts: {
      explore: [12, 'quiet and sparse, no drums, a low drone under a lonely viola', ['brooding, mysterious', 'bowed metal, soft harp notes', 'quiet']],
      fight: [16, 'war drums enter at once under a driving string ostinato', ['medieval battle music', 'deep taiko and frame drums', 'staccato cello and double bass ostinato', 'low brass swells', 'tense, relentless']],
      boss: [8, 'full orchestra, the loudest part, pounding drums to the very end', ['epic boss battle', 'thunderous taiko, full low brass, tremolo strings', 'wordless dark choir', 'ferocious']],
    },
  },
  cistern: {
    key: 'G minor',
    all: ['dark fantasy flooded cavern game score', 'marimba and kalimba like dripping water', 'live recorded chamber orchestra'],
    parts: {
      explore: [12, 'quiet and echoing, no drums, slow marimba drops over deep strings', ['wet, eerie, patient', 'glass harmonica, bass clarinet', 'quiet']],
      fight: [13, 'tribal drums enter at once under a rolling marimba ostinato', ['tense battle music', 'deep tom and frame drums', 'pizzicato double bass, swirling strings', 'urgent']],
      boss: [8, 'full orchestra, the loudest part, pounding drums to the very end', ['epic boss battle', 'huge drums, low brass, surging strings', 'rolling marimba', 'overwhelming, like a flood']],
    },
  },
  ossuary: {
    key: 'F sharp minor',
    all: ['macabre dark fantasy catacomb game score', 'dry xylophone and wooden bone percussion', 'live recorded chamber orchestra'],
    parts: {
      explore: [13, 'quiet and creeping, hollow bone clacks and a muted solo violin', ['sinister, danse macabre', 'bass clarinet, plucked strings', 'quiet']],
      fight: [17, 'drums enter at once under a rattling xylophone ostinato', ['frantic skeletal battle music', 'deep drums, wooden rattles', 'spiccato strings, col legno', 'relentless']],
      boss: [8, 'full orchestra, the loudest part, pounding drums to the very end', ['epic boss battle', 'thunderous drums, low brass, shrieking strings', 'wordless dark choir', 'ferocious']],
    },
  },
  vault: {
    key: 'D minor',
    all: ['gothic cathedral dark fantasy game score', 'pipe organ', 'live recorded orchestra and wordless choir'],
    parts: {
      explore: [12, 'quiet and solemn, no drums, soft organ and distant wordless choir', ['sacred, ominous', 'low strings, church bell far away', 'quiet']],
      fight: [14, 'war drums enter at once under an organ and string ostinato', ['gothic battle music', 'deep taiko, staccato strings', 'pipe organ chords', 'grim, driving']],
      boss: [9, 'full orchestra, organ and choir, the loudest part, pounding drums to the very end', ['epic boss battle', 'massive pipe organ, wordless latin-style choir', 'thunderous taiko, full brass', 'terrifying, majestic']],
    },
  },
  frost: {
    key: 'C sharp minor',
    all: ['frozen nordic dark fantasy game score', 'celesta and glass bells', 'live recorded orchestra, nyckelharpa'],
    parts: {
      explore: [12, 'quiet and frozen, no drums, icy bells over a thin high string drone', ['vast, lonely, cold', 'bowed nyckelharpa', 'quiet']],
      fight: [14, 'nordic war drums enter at once under a driving string ostinato', ['viking battle music', 'deep skin drums, war horns', 'staccato strings, sharp bells', 'fierce']],
      boss: [8, 'full orchestra, the loudest part, pounding drums to the very end', ['epic dragon battle', 'thunderous drums, war horns, full brass', 'wordless nordic choir', 'ferocious']],
    },
  },
};

const secondsOf = (id, bars) => bars * 240 / MUSIC_THEMES[id].bpm;

function planOf(id) {
  const { key, all, parts } = WORDS[id];
  return {
    chunks: Object.entries(parts).map(([part, [bars, direction, styles]]) => ({
      text: `[${{ explore: 'Exploration', fight: 'Battle', boss: 'Boss' }[part]}]\n{${direction}}`,
      duration_ms: Math.round(secondsOf(id, bars) * 1000),
      positive_styles: [...all, `${key}, ${MUSIC_THEMES[id].bpm} BPM, steady tempo`, ...styles, 'instrumental'],
      negative_styles: AVOID,
    })),
  };
}

const minutesOf = (id) => Math.ceil(planOf(id).chunks.reduce((n, c) => n + c.duration_ms, 0) / 60000);

async function make(id, raw) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('set FAL_KEY to a fal.ai API key');
  // Never sent twice by itself: a call that was cut off may still have been charged.
  const res = await fetch(`https://fal.run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ composition_plan: planOf(id), seed: Number(process.env.SEED ?? 1), output_format: 'mp3_48000_192' }),
  });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const { audio } = await res.json();
  const got = await fetch(audio.url);
  if (!got.ok) throw new Error(`${id}: the download answered ${got.status}, ${audio.url}`);
  writeFileSync(raw, Buffer.from(await got.arrayBuffer()));
}

// --- cutting a loop -----------------------------------------------------------
const SIZE = 4096;
const HOP = 882; // 20 ms
const BANDS = 60;

/** The size of each frequency in `re` (SIZE samples), in place. */
function spectrum(re) {
  const im = new Float64Array(SIZE);
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= SIZE; len <<= 1) {
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(-2 * Math.PI * k / len);
      const s = Math.sin(-2 * Math.PI * k / len);
      for (let i = k; i < SIZE; i += len) {
        const o = i + len / 2;
        const x = re[o] * c - im[o] * s;
        const y = re[o] * s + im[o] * c;
        re[o] = re[i] - x;
        im[o] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
  return re.subarray(0, SIZE / 2).map((v, i) => Math.hypot(v, im[i]));
}

/** What's heard every 20 ms: 60 bands from 55 Hz to 7 kHz, in decibels. */
function heard(mono) {
  const edge = Array.from({ length: BANDS + 1 }, (_, b) => Math.round(55 * (7000 / 55) ** (b / BANDS) * SIZE / RATE));
  const out = [];
  for (let at = 0; at + SIZE <= mono.length; at += HOP) {
    const re = new Float64Array(SIZE);
    for (let i = 0; i < SIZE; i++) re[i] = mono[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE));
    const mag = spectrum(re);
    out.push(Float64Array.from({ length: BANDS }, (_, b) => {
      let sum = 0;
      for (let k = edge[b]; k < Math.max(edge[b] + 1, edge[b + 1]); k++) sum += mag[k] ** 2;
      return 10 * Math.log10(sum + 1e-4);
    }));
  }
  return out;
}

/** Where a part (`from`..`to`, in samples) loops best: it sounds the same round `a` as round `b`. */
function seam(mono, from, to, melt) {
  const f = heard(mono);
  const at = (s) => Math.round((s - SIZE / 2) / HOP);
  const [lo, hi] = [Math.max(25, at(from + (melt + 0.05) * RATE)), Math.min(f.length - 76, at(to))];
  const room = Math.round((hi - lo) * 0.3);
  let best = { score: Infinity };
  for (let a = lo; a < lo + room; a++) {
    for (let b = hi; b > hi - room; b--) {
      let apart = 0;
      // Half a second before the seam, and as much after as the part has.
      const after = Math.min(50, hi - b);
      for (let k = -25; k <= after && apart < best.score * (26 + after); k += 3) {
        for (let n = 0; n < BANDS; n++) apart += Math.abs(f[a + k][n] - f[b + k][n]) * 3 / BANDS;
      }
      // A longer loop is worth a little likeness, and a seam judged on less sound is trusted less.
      const score = apart / (26 + after) * (1 + 0.6 * (1 - (b - a) / (hi - lo))) * (1 + 0.15 * (1 - after / 50));
      if (score < best.score) best = { score, a, b };
    }
  }
  // To the sample: slide the end until the two waves line up.
  const a = best.a * HOP + SIZE / 2;
  const mid = best.b * HOP + SIZE / 2;
  const win = Math.round(RATE * 0.25);
  let b = mid;
  let most = -Infinity;
  for (let s = -HOP * 1.5; s <= HOP * 1.5; s++) {
    let sum = 0;
    let energy = 1e-9;
    for (let i = -win; i < 0; i += 2) {
      const v = mono[mid + s + i] ?? 0;
      sum += mono[a + i] * v;
      energy += v * v;
    }
    if (sum / Math.sqrt(energy) > most) [most, b] = [sum / Math.sqrt(energy), mid + s];
  }
  return { a, b, apart: best.score };
}

function loudness(file) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  return Number(/Integrated loudness:\s+I:\s+(-?[\d.]+)/.exec(stderr)[1]);
}

/** The raw take → a loop a part; returns { part: seconds }. */
function cut(id, raw, out, dir) {
  const bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', raw, '-ac', '2', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 1e9 });
  const pcm = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const mono = Float32Array.from({ length: pcm.length / 2 }, (_, i) => (pcm[2 * i] + pcm[2 * i + 1]) / 2);
  const made = {};
  let from = 0;
  for (const [part, [bars]] of Object.entries(WORDS[id].parts)) {
    const to = Math.min(mono.length, from + Math.round(secondsOf(id, bars) * RATE));
    const melt = Math.round(MELT[part] * RATE);
    const { a, b, apart } = seam(mono, from, to, MELT[part]);
    const size = b - a;
    const loop = new Float32Array(size * 2);
    for (let i = 0; i < size; i++) {
      const k = (i - (size - melt)) / melt; // the last stretch melts into what comes before `a`
      for (let c = 0; c < 2; c++) {
        const v = pcm[2 * (a + i) + c];
        loop[2 * i + c] = k <= 0 ? v : v * Math.cos(k * Math.PI / 2) + pcm[2 * (a + i - size) + c] * Math.sin(k * Math.PI / 2);
      }
    }
    const lead = Math.round(LEAD * RATE);
    const padded = new Float32Array((size + 2 * lead) * 2);
    for (let i = 0; i < size + 2 * lead; i++) {
      const at = (i - lead + size) % size;
      padded[2 * i] = loop[2 * at];
      padded[2 * i + 1] = loop[2 * at + 1];
    }
    const wav = join(dir, `${id}-${part}.wav`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', wav], { input: Buffer.from(padded.buffer), maxBuffer: 1e9 });
    const gain = LOUD[part] - loudness(wav);
    const mp3 = join(out, `${id}-${part}.mp3`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', `volume=${gain}dB,alimiter=limit=0.89:level=false`, '-b:a', '112k', '-map_metadata', '-1', '-id3v2_version', '0', mp3]);
    made[part] = Number((size / RATE).toFixed(5));
    console.log(`${id}-${part}: ${made[part].toFixed(1)} s from ${(a / RATE).toFixed(1)} s, the seam ${apart.toFixed(1)} dB apart, ${gain.toFixed(1)} dB`);
    from = to;
  }
  return made;
}

// --- the command ----------------------------------------------------------------
const OUT = process.env.OUT ?? fileURLToPath(new URL('../public/sounds/music/', import.meta.url));
const INDEX = process.env.OUT ? join(OUT, 'score.json') : fileURLToPath(new URL('../src/audio/score.json', import.meta.url));
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
for (const id of only) if (!WORDS[id]) throw new Error(`no such theme: ${id}`);
const score = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
const again = args.includes('--redo') || args.includes('--cut');
const todo = Object.keys(WORDS).filter((id) => (!only.length || only.includes(id)) && (again || !score[id]));
const dir = process.env.KEEP ?? join(tmpdir(), 'music'); // the raw takes
mkdirSync(dir, { recursive: true });
mkdirSync(OUT, { recursive: true });
if (!args.includes('--cut')) console.log(`${todo.length} to make, about $${(todo.reduce((n, id) => n + minutesOf(id), 0) * PRICE).toFixed(2)}`);
if (args.includes('--list')) {
  for (const id of todo) console.log(id, JSON.stringify(planOf(id), null, 1));
  process.exit();
}
for (const id of todo) {
  const raw = join(dir, `${id}-raw.mp3`);
  if (!args.includes('--cut')) await make(id, raw);
  score[id] = cut(id, raw, OUT, dir);
  const inOrder = Object.fromEntries(Object.keys(WORDS).filter((k) => score[k]).map((k) => [k, score[k]]));
  writeFileSync(INDEX, `${JSON.stringify(inOrder, null, 2)}\n`); // after each one, so a later failure costs nothing twice
}
