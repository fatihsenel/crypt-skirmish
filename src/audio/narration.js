// What the narrator reads in camp: the words under the picture of a scene (game/story.js), a stop
// or a rest (game/campaign.js). Each is a pack of one line (linePack.js), keyed by its words, so a
// reworded scene stays silent rather than say the old ones. Made by scripts/narrator.mjs.
import { SCENES } from '../game/story.js';
import { EVENTS, NODES } from '../game/campaign.js';

/** Every id with a picture, and so a narration. */
export const NARRATED = [...Object.keys(SCENES), ...Object.keys(EVENTS), ...Object.keys(NODES).filter((id) => NODES[id].kind === 'rest')];

/** The words read for scene, stop or rest `id`. */
export const narration = (id) => SCENES[id]?.text ?? EVENTS[id]?.intro ?? NODES[id].intro;
