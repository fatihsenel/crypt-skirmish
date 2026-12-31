// Cuts the trailer from the takes film.mjs made: shots on the music's beats (0.75 s, score.js),
// words over a few of them, the living key art and the title at the end, and the sound.
//   node scripts/trailer/cut.mjs          → <OUT>/crypt-skirmish-trailer.mp4 and its poster frame
//   PROOF=1 node scripts/trailer/cut.mjs  → a quick 640×360 <OUT>/proof.mp4
// Env: OUT (trailer-out, where the takes are), KEY_ART (the key art's clip, not in the repository), CHROME. Needs ffmpeg.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SHOTS, TITLE, WORDS, EXTRA, QUIET, LENGTH } from './edit.mjs';

const OUT = resolve(process.env.OUT ?? 'trailer-out');
const KEY_ART = resolve(process.env.KEY_ART ?? join(OUT, 'key-art.mp4'));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROOF = Boolean(process.env.PROOF);
const ff = (args) => execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const cards = join(OUT, 'cards');
mkdirSync(cards, { recursive: true });

/** The words as see-through pictures, in the title's gold (scripts/steam-capsules.mjs). */
function card(file, html, tmp) {
  const font = pathToFileURL(resolve('docs/steam/key-art/Cinzel-Black.woff2')).href;
  const page = join(tmp, `${file}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: CinzelBlack; src: url("${font}"); }
body { margin: 0; } main { position: relative; width: 1920px; height: 1080px; overflow: hidden; }
h1, h2 { position: absolute; left: 50%; transform: translate(-50%, -50%); margin: 0; white-space: nowrap; text-align: center; font: 400 1px/.95 CinzelBlack; letter-spacing: .035em; }
h1 { top: 83%; font-size: 178px; } i { position: absolute; inset: 0; background: linear-gradient(transparent 50%, rgba(10,6,16,.8) 76%, rgba(10,6,16,.94)); } h2 { font-size: 84px; }
span { position: relative; display: inline-block; color: transparent; background: linear-gradient(#fff3c4 18%, #f0c860 48%, #b57a22 82%); background-clip: text; }
span::before { content: attr(data-t); position: absolute; inset: 0; z-index: -1; color: #140a1c; -webkit-text-stroke: .1em #140a1c; stroke-linejoin: round; text-shadow: 0 .05em .1em #000, 0 0 .3em rgba(0,0,0,.85); }
</style><main>${html}</main>`);
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', '--allow-file-access-from-files',
    '--virtual-time-budget=3000', `--user-data-dir=${join(tmp, 'profile')}`, '--window-size=2120,1280', `--screenshot=${join(tmp, file)}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
  ff(['-i', join(tmp, file), '-vf', 'crop=1920:1080:0:0', join(cards, file)]);
}
const word = (t) => `<span data-t="${t}">${t}</span>`;
const tmp = mkdtempSync(join(tmpdir(), 'trailer-cards-'));
try {
  WORDS.forEach((w, i) => card(`word-${i}.png`, `<h2 style="top:${(w.y ?? 0.86) * 1080}px">${word(w.text)}</h2>`, tmp));
  card('title.png', `<i></i><h1>${word('CRYPT SKIRMISH')}</h1>`, tmp);
} finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }

// The picture: every shot cut on a frame, one after another.
const inputs = [];
const add = (...args) => { inputs.push(...args); return inputs.filter((a) => a === '-i').length - 1; };
const f = [];
let at = 0;
const size = PROOF ? 'scale=640:360,' : '';
const frames = (t) => Math.round(t * 60);
const parts = [];
for (const [i, s] of SHOTS.entries()) {
  const n = frames(at + s.dur) - frames(at);
  if (!s.take) f.push(`color=c=black:s=${PROOF ? '640x360' : '1920x1080'}:r=60,trim=end_frame=${n},setsar=1,format=yuv420p[v${i}]`);
  else {
    const k = add('-ss', String(s.in), '-t', String(s.dur + 0.2), '-i', join(OUT, `${s.take}.mp4`));
    f.push(`[${k}:v]${size}setsar=1,fps=60,trim=end_frame=${n},setpts=PTS-STARTPTS,format=yuv420p[v${i}]`);
  }
  s.at = at;
  at += s.dur;
  parts.push(`[v${i}]`);
}
{
  // The key art: slowed a little, eased to rest over its last `ease` seconds, its in-between
  // frames made, then held under the title. A file of its own first: inside the big graph it hangs.
  const n = frames(LENGTH) - frames(at);
  const { slow, ease, clip } = TITLE;
  const from = clip - ease;
  const brake = 1 / (slow * slow * 2 * ease);
  const t = '(PTS-STARTPTS)*TB';
  const pts = `if(lt(${t},${from}),${t}*${slow},${from * slow}+(1/${slow}-sqrt(max(0,1/${slow * slow}-2*${brake}*(${t}-${from}))))/${brake})/TB`;
  const end = join(OUT, PROOF ? 'ending-proof.mp4' : 'ending.mp4');
  ff(['-ss', String(TITLE.in), '-i', KEY_ART, '-an', '-vf', `${size}setsar=1,setpts='${pts}',minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1,fps=60,tpad=stop_mode=clone:stop_duration=8,fps=60,trim=end_frame=${n}`,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', end]);
  const k = add('-i', end);
  f.push(`[${k}:v]setsar=1,fps=60,trim=end_frame=${n},setpts=PTS-STARTPTS,fade=t=in:d=0.12:color=white,format=yuv420p[vend]`);
  parts.push('[vend]');
}
f.push(`${parts.join('')}concat=n=${parts.length}:v=1:a=0[cut0]`);
const overlay = (file, from, to, i, rise = 14) => {
  const k = add('-loop', '1', '-framerate', '60', '-t', String(LENGTH), '-i', join(cards, file));
  f.push(`[${k}:v]${size}format=rgba,fade=t=in:st=${from}:d=0.22:alpha=1${to < LENGTH ? `,fade=t=out:st=${to - 0.2}:d=0.2:alpha=1` : ''}[c${i}]`);
  f.push(`[cut${i}][c${i}]overlay=0:'${PROOF ? rise / 3 : rise}*pow(1-min(1,max(0,(t-${from})/0.35)),3)':enable='between(t,${from},${to})':shortest=0:eof_action=pass[cut${i + 1}]`);
};
WORDS.forEach((w, i) => overlay(`word-${i}.png`, w.at, w.at + w.dur, i));
overlay('title.png', TITLE.word, LENGTH, WORDS.length, 26);
f.push(`[cut${WORDS.length + 1}]trim=end_frame=${frames(LENGTH)},setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[video]`);

// The sound: each shot's own, a little of it running on under the next, and the music dipping under it.
const sounds = [];
for (const s of [...SHOTS.filter((x) => x.take), ...EXTRA]) {
  const k = add('-i', join(OUT, `${s.take}.wav`));
  const tail = s.tail ?? 0.35;
  const full = s.dur + (s.over ?? 0);
  const len = full + tail;
  const ms = Math.round(s.at * 1000);
  sounds.push(`[a${k}]`);
  f.push(`[${k}:a]atrim=${s.in}:${s.in + len},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${full}:d=${tail},volume=${s.vol ?? 1},adelay=${ms}|${ms}[a${k}]`);
}
f.push(`${sounds.join('')}amix=inputs=${sounds.length}:normalize=0:dropout_transition=0,apad,atrim=0:${LENGTH},asplit[game][key]`);
const m = add('-i', join(OUT, 'score.wav'));
// Half as loud in each quiet stretch, a tenth of a second down and a third back up.
const dip = QUIET.map(([a, b]) => `(1-0.55*min(1,max(0,(t-${a})/0.1))*min(1,max(0,(${b + 0.3}-t)/0.3)))`).join('*');
f.push(`[${m}:a]atrim=0:${LENGTH},apad=whole_dur=${LENGTH},volume=${process.env.MUSIC ?? 1.5},volume='${dip}':eval=frame[m0]`);
f.push('[m0][key]sidechaincompress=threshold=0.06:ratio=2.5:attack=15:release=260[music]');
f.push(`[game][music]amix=inputs=2:normalize=0,afade=t=out:st=${LENGTH - 0.6}:d=0.6[mix]`);

const graph = join(OUT, 'cut.txt');
writeFileSync(graph, f.join(';\n'));
const raw = join(OUT, PROOF ? 'proof-raw.mkv' : 'trailer-raw.mkv');
ff([...inputs, '-/filter_complex', graph, '-map', '[video]', '-map', '[mix]', '-t', String(LENGTH), '-c:v', 'libx264', '-preset', PROOF ? 'veryfast' : 'medium', '-crf', PROOF ? '24' : '15',
  ...(PROOF ? [] : ['-maxrate', '30M', '-bufsize', '60M']), '-g', '120', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s24le', '-ar', '48000', raw]);

// Loudness for the web: measured, then a straight gain into a limiter.
const said = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', raw, '-vn', '-af', 'loudnorm=I=-14.5:TP=-1.5:LRA=14:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const gain = -14.5 - Number(JSON.parse(said.slice(said.lastIndexOf('{'), said.lastIndexOf('}') + 1)).input_i);
const file = join(OUT, PROOF ? 'proof.mp4' : 'crypt-skirmish-trailer.mp4');
ff(['-i', raw, '-c:v', 'copy', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.78:attack=3:release=80:level=0,aresample=48000`, '-c:a', 'aac', '-b:a', '320k', '-ac', '2',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', file]);
console.log(`${file}: ${LENGTH} s, gain ${gain.toFixed(1)} dB`);
// The poster is the clip's own frame, just before the title: no words, and none of the made frames.
if (!PROOF) ff(['-ss', '3.375', '-i', KEY_ART, '-frames:v', '1', '-update', '1', '-q:v', '2', join(OUT, 'crypt-skirmish-trailer-poster.jpg')]);
