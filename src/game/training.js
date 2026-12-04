// The training yard: a small fight offered before the first room, taught by doing (the lesson
// is game/lesson.js, kept apart since levelOf, and so this file, is on the title's budget). Two
// heroes (a fighter and a cleric) against two rats and a goblin. Never saved and never settled
// (main.js keeps the real campaign aside meanwhile), so it changes no saves, replays or rules.

export const TRAINING_ID = 'training';

export const TRAINING = {
  id: TRAINING_ID,
  name: 'The Training Yard',
  gentle: true, // no hero drops here (Game#applyDamage)
  intro: 'Behind the inn, two rats and a goblin in a cage. A good place to learn the steps.',
  rows: [
    '#############',
    '#...........#',
    '#.F......r..#',
    '#...........#',
    '#.C.....g...#',
    '#........r..#',
    '#############',
  ],
};

/** Rooms outside the campaign, by id: the yard, and the class drills game/lesson.js adds. */
export const ROOMS = new Map([[TRAINING_ID, TRAINING]]);
