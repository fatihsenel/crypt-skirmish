// The training yard's lesson (game/training.js): steps each done by doing them.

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
    text: (c) => `The hero ringed in gold is up. Blue tiles are where they can walk: ${c.touch ? 'tap one, then tap again to go' : 'click one to go'}. Get close to a rat.`,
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
    text: () => 'Bring down every monster. A hero at 0 HP is only dying: a friend’s healing brings them back up.',
    done: () => false, // only by winning
  },
];

/** The steps a command finishes, by id (none already done). */
export function lessonDone(done, cmd) {
  return LESSON.filter((s) => !done.has(s.id) && s.done(cmd)).map((s) => s.id);
}

/** The step to show: the first not done yet, or null once all are. */
export function lessonStep(done) {
  return LESSON.find((s) => !done.has(s.id)) ?? null;
}

/** The tip (ui/tipList.js) that says what each step teaches: seen while the lesson runs, given back if it's skipped. */
export const LESSON_TIPS = { move: 'move', attack: 'attack', end: 'end', spell: 'spells', potion: 'potion' };
