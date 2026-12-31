// Makes the game's copies of the logo from docs/logo/: the title's and loading screen's
// public/logo.webp, and the app and tab icons. Run it after changing the logo (needs ffmpeg):
//   npm run logo
// Then npm run steam:capsules (the store pictures and the link preview) and npm run
// steam:assets (the desktop app's icons, from public/icon-512.png).
import { execFileSync } from 'node:child_process';

const make = (from, to, width, args = []) => {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `docs/logo/${from}`, '-vf', `scale=${width}:-1:flags=lanczos`,
    ...args, '-map_metadata', '-1', `public/${to}`]);
  console.log(`public/${to}`);
};
make('logo.webp', 'logo.webp', 640, ['-c:v', 'libwebp', '-quality', '86', '-compression_level', '6']);
for (const [name, size] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) {
  make('icon.png', `${name}.png`, size, ['-pix_fmt', 'rgb24', '-compression_level', '9', '-pred', 'mixed']);
}
