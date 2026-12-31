/**
 * The won campaign's ending on its banner: a picture over the words, public/scenes/ending.webp,
 * and the narrator reading them (ui/narrator.js). Called by ui/banner.js.
 */
import { narrator } from './narrator.js';
import { endingLines } from '../audio/narration.js';

let pic = null;

/** Show the ending for `outro` (storyOutro's words), or take it away (null: any other result). */
export function showEnding(outro) {
  const banner = document.querySelector('#banner');
  const lines = outro ? endingLines(outro) : [];
  pic?.remove();
  pic = null;
  if (!lines.length) return;
  pic = document.createElement('div');
  pic.className = 'scene-pic';
  const img = new Image(960, 400);
  img.className = 'scene-art';
  img.alt = ''; // the words under it say what it shows
  img.onerror = () => img.remove(); // no signal: the words alone, and the narrator's button
  img.src = `${import.meta.env.BASE_URL}scenes/ending.webp`;
  pic.append(img, narrator.button('ending'));
  document.querySelector('#banner-text').before(pic);
  narrator.ending(lines);
  // The banner closes: the narrator stops.
  const watch = new MutationObserver(() => {
    if (!banner.hidden) return;
    watch.disconnect();
    narrator.ending(null);
  });
  watch.observe(banner, { attributes: true, attributeFilter: ['hidden'] });
}
