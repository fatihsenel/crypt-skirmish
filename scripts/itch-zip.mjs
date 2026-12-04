// Packs the itch.io build (`npm run build:itch`: dist-itch/, relative paths, no offline copy)
// into crypt-skirmish-itch.zip with index.html at the top, the way itch's HTML upload wants it.
// It checks the build first: no absolute paths left, and within itch's limits (1000 files,
// 200 MB a file).
import { readFileSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const DIR = resolve('dist-itch');
const ZIP = resolve('crypt-skirmish-itch.zip');
const fail = (why) => { console.error(`itch-zip: ${why}`); process.exit(1); };

if (!existsSync(join(DIR, 'index.html'))) fail('no dist-itch/index.html: run vite build --mode itch --outDir dist-itch');
// The offline copy is off in this build, so its worker isn't needed.
rmSync(join(DIR, 'sw.js'), { force: true });

const html = readFileSync(join(DIR, 'index.html'), 'utf8');
const absolute = html.match(/(?:src|href)="\/(?!\/)[^"]*"/g);
if (absolute) fail(`absolute paths in index.html: ${absolute.join(', ')}`);

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push({ path, size: statSync(path).size });
  }
};
walk(DIR);
if (files.length > 1000) fail(`${files.length} files: itch takes 1000 at most`);
const big = files.find((f) => f.size > 200 * 1024 * 1024);
if (big) fail(`${big.path} is over 200 MB`);

rmSync(ZIP, { force: true });
execFileSync('zip', ['-r', '-q', '-X', ZIP, '.', '-x', '.DS_Store', '-x', '*/.DS_Store'], { cwd: DIR });
const total = files.reduce((n, f) => n + f.size, 0);
console.log(`itch-zip: ${files.length} files, ${(total / 1048576).toFixed(1)} MB unpacked → crypt-skirmish-itch.zip, ${(statSync(ZIP).size / 1048576).toFixed(1)} MB`);
