// Prepares and validates the Steam desktop build (`dist-steam/`):
// - Removes the web offline Service Worker (desktop app loads locally via app:// protocol).
// - Verifies zero absolute `/crypt-skirmish/` paths remain in index.html.
// - Writes a small build manifest (`steam-build.json`) for the Electron wrapper.

import { readFileSync, writeFileSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DIR_NAME = process.argv[2] || 'dist-steam';
const DIR = resolve(DIR_NAME);
const IS_DEMO = process.env.VITE_DEMO === '1' || DIR_NAME.includes('demo');
const fail = (why) => { console.error(`steam-prep: ${why}`); process.exit(1); };

if (!existsSync(join(DIR, 'index.html'))) {
  fail(`no ${DIR_NAME}/index.html: run vite build --mode steam --outDir ${DIR_NAME}`);
}

// Desktop builds serve assets directly from disk via app://, never a browser Service Worker.
rmSync(join(DIR, 'sw.js'), { force: true });

const html = readFileSync(join(DIR, 'index.html'), 'utf8');
const absolute = html.match(/(?:src|href)="\/(?!\/)[^"]*"/g);
if (absolute) fail(`absolute paths left in ${DIR_NAME}/index.html: ${absolute.join(', ')}`);

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
let fileCount = 0;
let totalBytes = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else { fileCount++; totalBytes += st.size; }
  }
};
walk(DIR);

const manifest = {
  name: IS_DEMO ? 'Crypt Skirmish Demo' : 'Crypt Skirmish',
  version: pkg.version ?? '0.1.0',
  target: IS_DEMO ? 'steam-demo' : 'steam-desktop',
  demo: IS_DEMO,
  files: fileCount,
  bytes: totalBytes,
  builtAt: new Date().toISOString(),
};
writeFileSync(join(DIR, 'steam-build.json'), JSON.stringify(manifest, null, 2));
console.log(`steam-prep: ${fileCount} files, ${(totalBytes / 1048576).toFixed(2)} MB ready in ${DIR_NAME}/${IS_DEMO ? ' (Next Fest Demo)' : ''}`);
