// The training yard's lesson (game/training.js): steps each done by doing them. Then the class
// drills: a small room a class, two steps for its own moves.

import { ROOMS } from './training.js';

/**
 * The lesson, in order. Each step is done by a command (`done(cmd)`), or by winning; a later
 * step done early counts too, and the card always shows the first one not done yet. `title`
 * and `text` take `{ fighter, cleric, touch }` (names, and whether the player is on touch).
 * `button` is what the action bar lights for it (main.js puts it on `body[data-lesson]`).
 */
export const LESSON = [
  {
    id: 'move',
    title: 'Move',
    text: (c) => `The hero ringed in gold is up. Blue tiles are where they can walk: ${c.touch ? 'tap one, then tap again to go' : 'click one to go'}. Get beside a rat, or strike one already there.`,
    done: (cmd) => cmd.type === 'move',
  },
  {
    id: 'attack',
    title: 'Attack',
    text: (c) => `${c.touch ? 'Tap' : 'Click'} a monster on a red tile to swing at it. The number shown first is the chance to hit.`,
    done: (cmd) => cmd.type === 'attack',
  },
  {
    id: 'end',
    title: 'End the turn',
    text: (c) => `A hero gets a move and an action each turn. When you’re done, press End turn${c.touch ? '' : ' (or Space)'}. Then the monsters move.`,
    done: (cmd) => cmd.type === 'end',
  },
  {
    id: 'spell',
    title: 'Cast a spell',
    text: (c) => `On ${c.cleric}’s turn (the cleric), pick a spell from the bar: Sacred Flame hurts a monster from afar, Cure Wounds heals a friend beside them.`,
    done: (cmd) => cmd.type === 'spell',
  },
  {
    id: 'potion',
    title: 'Drink a potion',
    text: () => 'Hurt? The Potion button heals a few hit points. It uses that hero’s action, so drink before a fight turns, not after.',
    done: (cmd) => cmd.type === 'action' && cmd.id === 'potion',
  },
  {
    id: 'win',
    title: 'Finish them',
    text: () => 'Bring down every monster. No one falls in the yard; in the crypt a hero at 0 HP is dying, and a friend’s healing brings them back up.',
    done: () => false, // only by winning
  },
];

/** The steps a command finishes, by id (none already done), of `steps` (the lesson's, or a drill's). */
export function lessonDone(done, cmd, steps = LESSON) {
  return steps.filter((s) => !done.has(s.id) && s.done(cmd)).map((s) => s.id);
}

/** The step to show: the first not done yet, or null once all are. */
export function lessonStep(done, steps = LESSON) {
  return steps.find((s) => !done.has(s.id)) ?? null;
}

/** The tip (ui/tipList.js) that says what each step teaches: seen while the lesson runs, given back if it's skipped. */
export const LESSON_TIPS = { move: 'move', attack: 'attack', end: 'end', spell: 'spells', potion: 'potion' };

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

/**
 * Where the lesson points on the board for its step now, on a hero's turn: `{ x, z, label }`,
 * with `unit` when it's a monster. Move: the nearest free tile beside a monster that the hero
 * can walk to, or a monster already beside them to strike. Attack: the same.
 * Spell: the cleric's nearest foe. Null when the step needs a button instead (End turn, Potion).
 * `seen(u)` says whether the heroes can see a monster.
 */
export function lessonPoint(game, done, seen = () => true, drill = null) {
  const u = game.current;
  const now = lessonStep(done, drill?.steps);
  const step = now?.id;
  if (!u || u.team !== 'heroes' || game.over) return null;
  const foes = game.living('monsters').filter(seen).sort((a, b) => far(a, u) - far(b, u));
  if (drill) { // a drill points only on its own hero's turn, at the foe or friend its step names
    if (u.cls !== drill.cls || !now?.point) return null;
    const ally = game.living('heroes').filter((h) => h !== u).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    const at = now.point === 'ally' ? ally : foes[0];
    return at ? { x: at.x, z: at.z, unit: at, label: now.label } : null;
  }
  if (!foes.length) return null;
  const beside = foes.find((m) => far(m, u) === 1);
  if (step === 'spell' && u.cls === 'Cleric' && game.canAttack(u)) return { x: foes[0].x, z: foes[0].z, unit: foes[0], label: 'Sacred Flame' };
  if ((step === 'move' || step === 'attack') && beside && game.canAttack(u)) return { x: beside.x, z: beside.z, unit: beside, label: 'Strike' };
  if ((step === 'move' || step === 'attack') && !beside && u.movesLeft > 0) {
    let best = null;
    for (const t of game.reachable(u).values()) {
      if ((t.x === u.x && t.z === u.z) || game.unitAt(t.x, t.z)) continue;
      const near = Math.min(...foes.map((m) => far(m, t)));
      if (near !== 1) continue;
      if (!best || t.dist < best.dist) best = t;
    }
    if (best) return { x: best.x, z: best.z, label: 'Walk here' };
  }
  return null;
}

// --- the class drills ----------------------------------------------------------------------

const act = (id) => (cmd) => cmd.type === 'action' && cmd.id === id;
const cast = (id) => (cmd) => cmd.type === 'spell' && cmd.id === id;
const tap = (c) => (c.touch ? 'Tap' : 'Click');
const WIN = { id: 'win', title: 'Finish them', text: () => 'Now bring the rest down, with whatever you like. No one falls in the yard.', done: () => false };

/** A drill's room: the hero's slot letter where `X` is, then the rest as written. */
const room = (slot, rows) => rows.map((r) => r.replace('X', slot));
const OPEN = ['#############', '#...........#', '#...........#', '#.X.....g...#', '#........r..#', '#...........#', '#############'];

/**
 * One drill a class, by its code: `steps` (each done by a command; `button` is the action
 * bar's `[kind, id]` to light, `point` 'foe' or 'ally' with a `label` to show on the board),
 * the room's `rows`, and `hurt` hit points to start a hero on (a slot letter to HP).
 */
export const DRILLS = {
  F: {
    cls: 'Fighter', name: 'Shove and Second Wind', rows: room('F', OPEN), hurt: { F: 14 },
    steps: [
      { id: 'shove', title: 'Shove', text: (c) => `Walk up to a monster, pick Shove, and ${tap(c).toLowerCase()} it: knocked prone, it’s easier to hit for everyone. Or push it back a tile.`, done: (cmd) => cmd.type === 'shove', button: ['shove', 'shove'], point: 'foe', label: 'Shove' },
      { id: 'secondWind', title: 'Second Wind', text: () => 'Hurt? Second Wind heals you as a bonus action, on top of your attack. Once a fight.', done: act('secondWind'), button: ['action', 'secondWind'] },
      WIN,
    ],
  },
  P: {
    cls: 'Paladin', name: 'Smite and Lay on Hands', rows: room('F', OPEN), hurt: { F: 16 },
    steps: [
      { id: 'smite', title: 'Divine Smite', text: () => 'Arm Divine Smite, then hit a monster in melee: the hit spends a spell slot for extra radiant damage, more against undead.', done: (cmd) => cmd.type === 'smite', button: ['smite', 'smite'], point: 'foe', label: 'Smite' },
      { id: 'layOnHands', title: 'Lay on Hands', text: () => 'Your hands hold a pool of healing. Lay on Hands on yourself (or a friend beside you) to spend some of it.', done: cast('layOnHands'), button: ['spell', 'layOnHands'] },
      WIN,
    ],
  },
  Z: {
    cls: 'Barbarian', name: 'Rage and Reckless Attack', rows: room('F', OPEN),
    steps: [
      { id: 'rage', title: 'Rage', text: () => 'Rage as a bonus action: more damage with your axe and half damage from weapons, for the rest of the fight.', done: act('rage'), button: ['action', 'rage'] },
      { id: 'reckless', title: 'Reckless Attack', text: () => 'Beside a monster, press Reckless Attack, then swing: your attacks have advantage, and so do theirs on you until your next turn.', done: act('reckless'), button: ['action', 'reckless'], point: 'foe', label: 'Reckless' },
      WIN,
    ],
  },
  W: {
    cls: 'Wizard', name: 'Burning Hands and Misty Step',
    rows: ['#############', '#...........#', '#.....g.....#', '#.W..F.g....#', '#......r....#', '#...........#', '#############'],
    steps: [
      { id: 'burningHands', title: 'Burning Hands', text: (c) => `A cone of fire 15 ft long. Get close, pick Burning Hands and ${tap(c).toLowerCase()} the way it should go: every monster in it burns. Mind your friends.`, done: cast('burningHands'), button: ['spell', 'burningHands'], point: 'foe', label: 'Burn' },
      { id: 'mistyStep', title: 'Misty Step', text: () => 'Too close for comfort? Misty Step teleports you 30 ft as a bonus action, with no attacks of opportunity.', done: cast('mistyStep'), button: ['spell', 'mistyStep'] },
      WIN,
    ],
  },
  K: {
    cls: 'Warlock', name: 'Hex and Eldritch Blast', rows: room('W', OPEN),
    steps: [
      { id: 'hex', title: 'Hex', text: () => 'Hex a monster as a bonus action: every hit you land on it deals an extra 1d6. It lasts while you keep concentrating.', done: cast('hex'), button: ['spell', 'hex'], point: 'foe', label: 'Hex' },
      { id: 'blast', title: 'Eldritch Blast', text: () => 'Then Eldritch Blast it from afar: two beams at your level, and the hex adds to each that hits.', done: (cmd) => cmd.type === 'attack' && cmd.attack === 0, button: ['attack', 0], point: 'foe', label: 'Blast' },
      WIN,
    ],
  },
  S: {
    cls: 'Sorcerer', name: 'Quickened Spell and Scorching Ray', rows: room('W', OPEN),
    steps: [
      { id: 'quicken', title: 'Quickened Spell', text: () => 'Press Quickened Spell (2 sorcery points): your next spell takes only a bonus action, so your action is still free for a cantrip.', done: act('quicken'), button: ['action', 'quicken'] },
      { id: 'scorchingRay', title: 'Scorching Ray', text: () => 'Now Scorching Ray: three rays of fire, each its own attack. If the monster drops, the rest fly at the next one.', done: cast('scorchingRay'), button: ['spell', 'scorchingRay'], point: 'foe', label: 'Ray' },
      WIN,
    ],
  },
  R: {
    cls: 'Rogue', name: 'Sneak Attack and Cunning Action',
    rows: ['#############', '#...........#', '#...........#', '#.R.....Fg..#', '#.........r.#', '#...........#', '#############'],
    steps: [
      { id: 'sneak', title: 'Sneak Attack', text: () => 'Strike a monster that a friend stands beside (or with advantage): your Sneak Attack adds 2d6. The goblin beside your friend is the one.', done: (cmd) => cmd.type === 'attack', button: ['attack', 0], point: 'foe', label: 'Sneak attack' },
      { id: 'cunning', title: 'Cunning Action', text: () => 'Then a Cunning Action, a bonus action: Dash, Disengage or Hide. Strike and slip away in one turn.', done: (cmd) => cmd.type === 'action' && /^cunning/.test(cmd.id), button: ['action', 'cunningDisengage'] },
      WIN,
    ],
  },
  A: {
    cls: 'Ranger', name: 'Hunter’s Mark and the longbow', rows: room('R', OPEN),
    steps: [
      { id: 'mark', title: 'Hunter’s Mark', text: () => 'Mark a monster as a bonus action: your weapon hits on it deal an extra 1d6 while you concentrate.', done: cast('huntersMark'), button: ['spell', 'huntersMark'], point: 'foe', label: 'Mark' },
      { id: 'bow', title: 'Longbow', text: () => 'Then shoot it with the longbow from where you stand: no need to close in.', done: (cmd) => cmd.type === 'attack' && cmd.attack === 1, button: ['attack', 1], point: 'foe', label: 'Shoot' },
      WIN,
    ],
  },
  M: {
    cls: 'Monk', name: 'Flurry of Blows and Step of the Wind', rows: room('R', OPEN),
    steps: [
      { id: 'flurry', title: 'Flurry of Blows', text: () => 'Hit a monster, then Flurry of Blows (1 ki): two more strikes as a bonus action, and each hit may knock it down.', done: act('flurry'), button: ['action', 'flurry'], point: 'foe', label: 'Strike' },
      { id: 'wind', title: 'Step of the Wind', text: () => 'Step of the Wind (1 ki) is a Dash and a Disengage at once, as a bonus action: in and out again.', done: act('stepOfTheWind'), button: ['action', 'stepOfTheWind'] },
      WIN,
    ],
  },
  C: {
    cls: 'Cleric', name: 'Healing Word and Turn Undead',
    rows: ['#############', '#...........#', '#.......s...#', '#.C..F......#', '#........s..#', '#...........#', '#############'],
    hurt: { F: 6 },
    steps: [
      { id: 'heal', title: 'Healing Word', text: () => 'Your friend is badly hurt. Healing Word heals them from 60 ft as a bonus action, and in the crypt it gets a dying hero back up.', done: cast('healingWord'), button: ['spell', 'healingWord'], point: 'ally', label: 'Heal' },
      { id: 'turn', title: 'Turn Undead', text: () => 'Skeletons are undead. Turn Undead makes every one within 30 ft save or flee for two turns. Once a fight.', done: act('turnUndead'), button: ['action', 'turnUndead'] },
      WIN,
    ],
  },
  B: {
    cls: 'Bard', name: 'Inspiration and Vicious Mockery',
    rows: ['#############', '#...........#', '#...........#', '#.C..F...g..#', '#........r..#', '#...........#', '#############'],
    steps: [
      { id: 'inspire', title: 'Bardic Inspiration', text: () => 'Inspire your friend as a bonus action: the first time an attack of theirs just misses, or a save just fails, the die makes it good.', done: cast('bardicInspiration'), button: ['spell', 'bardicInspiration'], point: 'ally', label: 'Inspire' },
      { id: 'mock', title: 'Vicious Mockery', text: () => 'Mock a monster from afar: it takes psychic damage and its next attack has disadvantage.', done: cast('viciousMockery'), button: ['spell', 'viciousMockery'], point: 'foe', label: 'Mock' },
      WIN,
    ],
  },
  D: {
    cls: 'Druid', name: 'Entangle and Thunderwave', rows: room('C', OPEN),
    steps: [
      { id: 'entangle', title: 'Entangle', text: (c) => `Pick Entangle and ${tap(c).toLowerCase()} near the monsters: roots grab every one in the area, holding them in place.`, done: cast('entangle'), button: ['spell', 'entangle'], point: 'foe', label: 'Entangle' },
      { id: 'thunderwave', title: 'Thunderwave', text: () => 'When they’re beside you, Thunderwave: thunder hits everything around you and throws it back.', done: cast('thunderwave'), button: ['spell', 'thunderwave'] },
      WIN,
    ],
  },
};

/** The slot a class's hero stands in (`CLASS_CHOICES` in units.js): the fighter's, wizard's, rogue's or cleric's. */
export const DRILL_SLOT = { F: 'F', P: 'F', Z: 'F', W: 'W', K: 'W', S: 'W', R: 'R', A: 'R', M: 'R', C: 'C', B: 'C', D: 'C' };

/** The room id of a class's drill. */
export const drillId = (code) => `drill:${code}`;

for (const [code, d] of Object.entries(DRILLS)) {
  ROOMS.set(drillId(code), { id: drillId(code), name: `${d.cls} drill`, gentle: true, intro: d.name, rows: d.rows });
}
