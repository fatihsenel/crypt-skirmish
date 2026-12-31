// What the narrator reads: the words under the picture of a scene (game/story.js), a stop or a rest
// (game/campaign.js), what each choice led to, and the ending. Each is a pack (linePack.js) keyed
// by its words, so a reworded line stays silent rather than say the old ones. Made by scripts/narrator.mjs.
import { SCENES, ENDINGS } from '../game/story.js';
import { EVENTS, EVENT_NEWS, NODES } from '../game/campaign.js';
import { LEVELS } from '../game/maps.js';

const outcomes = [
  ...Object.entries(SCENES).flatMap(([id, s]) => Object.entries(s.options).map(([opt, o]) => [`${id}-${opt}`, [o.news]])),
  ...Object.entries(EVENT_NEWS).map(([key, news]) => [key.replace(':', '-'), [news]]),
];

/**
 * Every pack's lines, by its name: a picture's id, "scene-option" for what a choice led to, and
 * "ending", the last room's own ending and then one line for each thread of the story.
 */
export const NARRATED = Object.fromEntries([
  ...Object.entries(SCENES).map(([id, s]) => [id, [s.text]]),
  ...Object.entries(EVENTS).map(([id, e]) => [id, [e.intro]]),
  ...Object.entries(NODES).filter(([, n]) => n.kind === 'rest').map(([id, n]) => [id, [n.intro]]),
  ...outcomes,
  ['ending', [LEVELS.find((l) => l.final).outro, ...ENDINGS.map(([, text]) => text)]],
]);

/** The pack for a camp report of a choice ({ scene or event, option }), or null. */
export const outcomeOf = (report) => {
  const at = report?.scene ?? report?.event;
  return at ? `${at}-${report.option}` : null;
};

/** The ending's lines that `outro` (storyOutro) shows, in its order. */
export const endingLines = (outro) => NARRATED.ending.filter((line) => outro.includes(line));
