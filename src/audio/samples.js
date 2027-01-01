// The fight's made sounds: blows, spells and the monsters that had no recorded voice. All in one
// pack, public/sounds/effects.bin (linePack.js's layout: "hit-bone2" → an MP3), made by
// scripts/sound-effects.mjs, which has the words for each. sfx.js plays them and falls back to
// its synth until they're in (or for good on a thrifty connection).

/**
 * Each sound: how many takes it has (one is picked at random), and its level. The clips are all
 * made equally loud, so these are the mix: a fireball over a blow, a blow over a swing, and blows
 * a little under the monsters' recorded cries.
 */
export const EFFECTS = {
  swing: [3, 0.31], 'swing-heavy': [1, 0.38], bow: [2, 1.12], miss: [2, 0.27],
  'hit-flesh': [3, 1.48], 'hit-plate': [2, 0.78], 'hit-mail': [2, 0.9], 'hit-bone': [3, 0.52], 'hit-stone': [2, 0.83],
  'hit-wood': [2, 1.15], 'hit-ooze': [2, 0.48], 'hit-ghost': [2, 0.39], 'hit-cloth': [2, 1.29], 'hit-ice': [1, 1.06], crit: [2, 1.26],
  parry: [2, 0.84], block: [2, 0.78],
  'fall-body': [2, 0.95], 'fall-armour': [2, 0.57], 'fall-bones': [2, 0.71], 'fall-stone': [1, 0.85], 'fall-wood': [1, 0.6],
  'fall-ooze': [1, 0.57], 'fall-ghost': [2, 0.42], 'fall-ice': [1, 0.99],
  cast: [3, 0.4], 'fire-impact': [2, 1.14], 'fire-cone': [1, 0.72], 'fire-launch': [1, 0.41], explosion: [2, 1.29], ignite: [1, 1.4],
  'keg-boom': [1, 1], thunder: [2, 0.99], electrify: [1, 0.54], freeze: [1, 0.44], shatter: [1, 1.05], necro: [2, 0.66],
  radiant: [2, 0.64], 'turn-undead': [1, 0.45], raise: [1, 0.68], teleport: [1, 0.34], shield: [1, 0.42], heal: [2, 0.31],
  missile: [2, 0.21], 'missile-hit': [2, 1], chime: [1, 1], 'lute-up': [1, 0.41], 'lute-down': [1, 0.45], roar: [2, 0.73],
};

/** The monsters' cries: takes of each kind (attack, hurt, die), played by voices.js. */
export const CRIES = {
  rat: [2, 1, 1], swarm: [2, 1, 1], spider: [2, 1, 1], basilisk: [2, 1, 1], ghost: [3, 2, 1], banshee: [2, 1, 1],
  bones: [3, 2, 1], mimic: [2, 1, 1], ooze: [2, 1, 1], gargoyle: [2, 1, 1], mephit: [2, 1, 1],
};
const CRY_KINDS = ['atk', 'hurt', 'die'];

/** Which cry each monster has: its bank, by code (voices.js sets the pitch). */
export const CRY_OF = {
  r: 'rat', c: 'swarm', k: 'spider', z: 'basilisk', e: 'ghost', t: 'ghost', p: 'ghost', q: 'banshee',
  s: 'bones', m: 'mimic', j: 'ooze', i: 'ooze', a: 'gargoyle', E: 'mephit',
};

/** What a blow lands on, by the target's code (flesh if it isn't here): `hit-…`. */
export const HIT = {
  F: 'plate', P: 'plate', x: 'plate', v: 'plate', C: 'mail', H: 'mail', w: 'mail', s: 'bone', a: 'stone', m: 'wood',
  j: 'ooze', i: 'ooze', e: 'ghost', t: 'ghost', p: 'ghost', q: 'ghost', y: 'cloth', l: 'cloth', E: 'ice',
};
/** And how it falls: `fall-…`. */
export const FALL = {
  flesh: 'body', cloth: 'body', plate: 'armour', mail: 'armour', bone: 'bones', stone: 'stone', wood: 'wood',
  ooze: 'ooze', ghost: 'ghost', ice: 'ice',
};

/** A connection the made and spoken sounds would be a burden on. */
export const thrifty = () => {
  const c = globalThis.navigator?.connection;
  return !!c && (c.saveData || /2g/.test(c.effectiveType ?? ''));
};

const takes = (id, n) => Array.from({ length: n }, (_, i) => `${id}${i + 1}`);
const KINDS = { attack: 'atk', hurt: 'hurt', die: 'die' };
/** The clips of a cry, by voices.js's kind (attack, hurt, die); none for another kind. */
export const cryNames = (bank, kind) => (KINDS[kind] ? takes(`${bank}-${KINDS[kind]}`, CRIES[bank][CRY_KINDS.indexOf(KINDS[kind])]) : []);

/** Every clip in the pack. */
export const SAMPLE_NAMES = [
  ...Object.entries(EFFECTS).flatMap(([id, [n]]) => takes(id, n)),
  ...Object.entries(CRIES).flatMap(([bank, ns]) => ns.flatMap((n, i) => takes(`${bank}-${CRY_KINDS[i]}`, n))),
];
