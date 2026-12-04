import { defineConfig } from 'vite';

// GitHub Pages serves the site from /crypt-skirmish/ (so does `npm run preview`);
// the dev server stays at /. The itch.io build (`--mode itch`, `npm run build:itch`) uses
// relative paths, since itch serves it from a folder of its own on its own domain.
export default defineConfig(({ command, isPreview, mode }) => ({
  base: mode === 'itch' ? './' : command === 'build' || isPreview ? '/crypt-skirmish/' : '/',
  build: {
    // three.js alone minifies to ~690 kB and can't be split further; everything else is
    // well under the default 500 kB.
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        // three.js in a chunk of its own: it only changes when the library is upgraded, so
        // browsers keep it cached across game updates. Its post-processing passes stay with
        // render/post.js, loaded only when Glow or photo mode's blur is on.
        codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/](?!examples[\\/]jsm[\\/](postprocessing|shaders)[\\/])/ }] },
      },
    },
  },
}));
