import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { newCampaign } from '../src/game/campaign.js';
import { levelOf } from '../src/game/endless.js';
import { TRAINING, TRAINING_ID } from '../src/game/training.js';
import { LESSON, LESSON_TIPS, lessonDone, lessonStep } from '../src/game/lesson.js';
import { TIPS } from '../src/ui/tipList.js';

describe('the training yard', () => {
  it('is found by its id like any room', () => {
    expect(levelOf(TRAINING_ID)).toBe(TRAINING);
  });

  it('puts a fighter and a cleric against two rats and a goblin', () => {
    const game = new Game(TRAINING, { party: newCampaign('normal').party, rng: () => 0.5 });
    game.start();
    expect(game.units.filter((u) => u.team === 'heroes').map((u) => u.cls).sort()).toEqual(['Cleric', 'Fighter']);
    expect(game.units.filter((u) => u.team === 'monsters').map((u) => u.cls).sort()).toEqual(['Giant Rat', 'Giant Rat', 'Goblin']);
  });

  it('can be won by the heroes', () => {
    const game = new Game(TRAINING, { party: newCampaign('normal').party, rng: () => 0.5 });
    game.start();
    for (const m of game.living('monsters')) game.applyDamage(m, m.hp, null);
    expect(game.over).toBe('victory');
  });
});

describe('the lesson', () => {
  it('ticks each step off by doing it, in any order', () => {
    const done = new Set();
    expect(lessonStep(done).id).toBe('move');
    for (const id of lessonDone(done, { type: 'attack', target: 3 })) done.add(id);
    expect([...done]).toEqual(['attack']);
    expect(lessonStep(done).id).toBe('move'); // the first not done
    for (const cmd of [{ type: 'move', x: 1, z: 1 }, { type: 'end' }, { type: 'spell', id: 'sacredFlame' }, { type: 'action', id: 'potion' }]) {
      for (const id of lessonDone(done, cmd)) done.add(id);
    }
    expect(lessonStep(done).id).toBe('win'); // only winning finishes it
    expect(lessonDone(done, { type: 'action', id: 'dash' })).toEqual([]);
  });

  it('words every step for mouse and touch', () => {
    for (const s of LESSON) {
      for (const touch of [false, true]) {
        const text = s.text({ fighter: 'Brannoc', cleric: 'Maela', touch });
        expect(text, s.id).toMatch(/\w/);
        expect(text).not.toMatch(/undefined/);
      }
    }
  });
});

describe('the lesson tips', () => {
  it('name a tip for every step but winning', () => {
    expect(Object.keys(LESSON_TIPS)).toEqual(LESSON.filter((s) => s.id !== 'win').map((s) => s.id));
    for (const id of Object.values(LESSON_TIPS)) expect(TIPS.some((t) => t.id === id), id).toBe(true);
  });
});
