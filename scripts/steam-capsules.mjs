// Lays the title over the key art (docs/steam/key-art/) at every size the stores ask for:
// Steam's store and library pictures into docs/steam/, itch.io's cover and banner into
// docs/itch/. Run it after changing the art or a layout here:
//   npm run steam:capsules                    every picture
//   npm run steam:capsules -- small banner    only those whose name has the word
// Needs Chrome (CHROME: its binary; the macOS default) and ffmpeg. Steam allows the game's name
// on its pictures and no other words, so no tagline; the library hero and the page background
// carry none at all. How the art was made is in docs/steam/key-art/README.md.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ART = resolve('docs/steam/key-art');
const EDGE = 200; // the window is this much bigger than the picture: Chrome won't open a tiny one

// Each picture: `art` (wide 2752×1536, poster 1792×2400, hall 3840×1629), `zoom` its width over
// the picture's, `at` the point of the art (0-1) put in the picture's middle; the title's `size`
// in px, its middle `y` (0-1) and whether it's on one line; `shade` how dark the art is under it.
export const STEAM_CAPSULE_SPECS = [
  { file: 'capsule-main-1232x706.png', width: 1232, height: 706, alpha: false, art: 'wide', zoom: 1.02, at: [0.5, 0.5], size: 111, y: 0.83, line: true },
  { file: 'capsule-header-920x430.png', width: 920, height: 430, alpha: false, art: 'wide', zoom: 1, at: [0.5, 0.46], size: 84, y: 0.82, line: true },
  { file: 'capsule-small-462x174.png', width: 462, height: 174, alpha: false, art: 'wide', zoom: 1.02, at: [0.5, 0.33], size: 75, y: 0.51, shade: 'all' },
  { file: 'capsule-vertical-748x896.png', width: 748, height: 896, alpha: false, art: 'poster', zoom: 1, at: [0.5, 0.45], size: 116, y: 0.845 },
  { file: 'library-capsule-600x900.png', width: 600, height: 900, alpha: false, art: 'poster', zoom: 1.13, at: [0.5, 0.5], size: 92, y: 0.84 },
  { file: 'library-header-920x430.png', width: 920, height: 430, alpha: false, art: 'wide', zoom: 1, at: [0.5, 0.46], size: 84, y: 0.82, line: true },
  { file: 'library-hero-3840x1240.png', width: 3840, height: 1240, alpha: false, art: 'hall', zoom: 1, at: [0.5, 0.45] },
  { file: 'library-logo-1280x720.png', width: 1280, height: 720, alpha: true, size: 200, y: 0.5 },
  { file: 'page-background-1438x810.png', width: 1438, height: 810, alpha: false, art: 'hall', zoom: 1.33, at: [0.5, 0.5], shade: 'page' },
];
export const ITCH_SPECS = [
  { file: 'cover-1260x1000.png', width: 1260, height: 1000, alpha: false, art: 'wide', zoom: 1.43, at: [0.49, 0.5], size: 186, y: 0.815 },
  { file: 'cover-630x500.png', width: 630, height: 500, alpha: false, art: 'wide', zoom: 1.43, at: [0.49, 0.5], size: 93, y: 0.815 },
  { file: 'banner-960x300.png', width: 960, height: 300, alpha: false, art: 'hall', zoom: 1.1, at: [0.5, 0.5], size: 86, y: 0.5, line: true, shade: 'all' },
];

const RATIO = { wide: 1536 / 2752, poster: 2400 / 1792, hall: 1629 / 3840 }; // height over width

const SHADES = {
  all: () => 'radial-gradient(ellipse at 50% 50%, rgba(10,6,16,.72) 30%, rgba(10,6,16,.35) 100%)',
  page: () => 'linear-gradient(rgba(13,11,16,.62), rgba(13,11,16,.8))',
  foot: (y) => `linear-gradient(transparent ${(y - 0.36) * 100}%, rgba(10,6,16,.8) ${(y - 0.08) * 100}%, rgba(10,6,16,.94) 100%)`,
};

/** The page Chrome draws picture `s` from. */
function page(s) {
  const url = (name) => pathToFileURL(join(ART, name)).href;
  let art = '';
  if (s.art) {
    const w = s.width * s.zoom;
    const h = w * RATIO[s.art];
    const left = Math.min(0, Math.max(s.width - w, s.width / 2 - s.at[0] * w));
    const top = Math.min(0, Math.max(s.height - h, s.height / 2 - s.at[1] * h));
    const shade = SHADES[s.shade ?? 'foot'];
    art = `<img src="${url(`${s.art}.jpg`)}" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px">`
      + (s.size || s.shade ? `<div class="fill" style="background:${shade(s.y)}"></div>` : '');
  }
  const word = (t) => `<span data-t="${t}">${t}</span>`;
  const title = s.size
    ? `<h1 style="font-size:${s.size}px;top:${s.y * s.height}px">${s.line ? word('CRYPT SKIRMISH') : `${word('CRYPT')}<br>${word('SKIRMISH')}`}</h1>` : '';
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: CinzelBlack; src: url("${url('Cinzel-Black.woff2')}"); }
body { margin: 0; } img, .fill, h1 { position: absolute; }
main { position: relative; overflow: hidden; width: ${s.width}px; height: ${s.height}px; }
.fill { inset: 0; }
h1 { left: 50%; transform: translate(-50%, -50%); margin: 0; font: 400 1px/.9 CinzelBlack; text-align: center; white-space: nowrap; letter-spacing: .035em; }
span { position: relative; display: inline-block; color: transparent; background: linear-gradient(#fff3c4 18%, #f0c860 48%, #b57a22 82%); background-clip: text; }
span::before { content: attr(data-t); position: absolute; inset: 0; z-index: -1; color: #140a1c; -webkit-text-stroke: .1em #140a1c; stroke-linejoin: round; text-shadow: 0 .05em .1em #000, 0 0 .25em rgba(0,0,0,.8); }
</style><main>${art}${title}</main>`;
}

/** Draws picture `s` into `dir`. */
async function draw(s, dir, tmp) {
  const html = join(tmp, `${s.file}.html`);
  const shot = join(tmp, s.file);
  writeFileSync(html, page(s));
  await promisify(execFile)(CHROME, ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--default-background-color=00000000', '--allow-file-access-from-files', '--virtual-time-budget=4000', `--user-data-dir=${join(tmp, `p-${s.file}`)}`,
    `--window-size=${s.width + EDGE},${s.height + EDGE}`, `--screenshot=${shot}`, pathToFileURL(html).href], { timeout: 60000 });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', shot, '-vf', `crop=${s.width}:${s.height}:0:0`,
    '-pix_fmt', s.alpha ? 'rgba' : 'rgb24', '-compression_level', '9', '-pred', 'mixed', '-map_metadata', '-1', resolve(dir, s.file)]);
  console.log(`${dir}/${s.file}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const words = process.argv.slice(2);
  const wanted = (s) => !words.length || words.some((w) => s.file.includes(w));
  const tmp = mkdtempSync(join(tmpdir(), 'capsules-'));
  try {
    await Promise.all([
      ...STEAM_CAPSULE_SPECS.filter(wanted).map((s) => draw(s, 'docs/steam', tmp)),
      ...ITCH_SPECS.filter(wanted).map((s) => draw(s, 'docs/itch', tmp)),
    ]);
  } finally {
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  }
}
