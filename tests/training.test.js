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

  it('never lets a hero drop: they stay on their feet with 1 HP', () => {
    const game = new Game(TRAINING, { party: newCampaign('normal').party, rng: () => 0.5 });
    game.start();
    const hero = game.units.find((u) => u.team === 'heroes');
    const wards = [];
    game.on('ward', (r) => wards.push(r));
    game.applyDamage(hero, 999, null);
    expect(hero.hp).toBe(1);
    expect(hero.alive).toBe(true);
    expect(wards[0]).toMatchObject({ unit: hero, gentle: true });
    expect(game.over).toBeFalsy();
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

describe('the lesson points', () => {
  const yard = () => {
    const game = new Game(TRAINING, { party: newCampaign('normal').party, rng: () => 0.5 });
    game.start();
    const f = game.units.find((u) => u.cls === 'Fighter');
    game.order = [f, ...game.order.filter((u) => u !== f)];
    game.turn = 0;
    game.beginTurn();
    return { game, f };
  };

  it('at a free tile beside a monster to move to', async () => {
    const { lessonPoint } = await import('../src/game/lesson.js');
    const { game, f } = yard();
    const at = lessonPoint(game, new Set());
    expect(at.label).toBe('Walk here');
    expect(game.unitAt(at.x, at.z)).toBeFalsy();
    expect([...game.reachable(f).values()].some((t) => t.x === at.x && t.z === at.z)).toBe(true);
    expect(game.living('monsters').some((m) => Math.max(Math.abs(m.x - at.x), Math.abs(m.z - at.z)) === 1)).toBe(true);
  });

  it('at the monster beside the hero to attack', async () => {
    const { lessonPoint } = await import('../src/game/lesson.js');
    const { game, f } = yard();
    const at = lessonPoint(game, new Set());
    game.move(f, at.x, at.z);
    const point = lessonPoint(game, new Set(['move']));
    expect(point.label).toBe('Strike');
    expect(point.unit.team).toBe('monsters');
    game.attack(f, point.unit, 0);
    expect(lessonPoint(game, new Set(['move', 'attack']))).toBeNull(); // then the End turn button
  });

  it('at a monster already beside the hero, even before they move', async () => {
    const { lessonPoint } = await import('../src/game/lesson.js');
    const { game, f } = yard();
    const rat = game.living('monsters')[0];
    rat.x = f.x + 1;
    rat.z = f.z;
    expect(lessonPoint(game, new Set())).toMatchObject({ label: 'Strike', unit: rat });
  });
});

describe('the class drills', async () => {
  const { DRILLS, DRILL_SLOT, drillId, lessonDone: ticks, lessonPoint } = await import('../src/game/lesson.js');
  const { CLASS_CHOICES } = await import('../src/game/units.js');
  const { applyCommand } = await import('../src/game/replay.js');
  const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

  /** A drill's fight, its hero up first. */
  const drill = (code) => {
    const slot = DRILL_SLOT[code];
    const state = newCampaign('normal', {}, { [slot]: code });
    for (const [s, hp] of Object.entries(DRILLS[code].hurt ?? {})) state.party[s].hp = hp;
    const game = new Game(levelOf(drillId(code)), { party: state.party, rng: () => 0.5 });
    game.start();
    const hero = game.units.find((u) => u.cls === DRILLS[code].cls);
    game.order = [hero, ...game.order.filter((u) => u !== hero)];
    game.turn = 0;
    game.beginTurn();
    return { game, hero, ref: (u) => game.units.indexOf(u) };
  };
  /** Walk the hero beside the nearest monster. */
  const closeIn = (game, hero) => {
    const foe = game.living('monsters').sort((a, b) => far(a, hero) - far(b, hero))[0];
    const t = [...game.reachable(hero).values()].filter((t) => !game.unitAt(t.x, t.z) && far(t, foe) === 1).sort((a, b) => a.dist - b.dist)[0];
    if (t) game.move(hero, t.x, t.z);
    return foe;
  };
  const near = (game, hero) => game.living('monsters').sort((a, b) => far(a, hero) - far(b, hero))[0];
  const friend = (game, hero) => game.living('heroes').find((h) => h !== hero);

  /** How a player does each step, on a fresh fight: what to do first, then the command. */
  const PLAY = {
    F: { shove: (g, h, r) => ({ type: 'shove', target: r(closeIn(g, h)) }), secondWind: () => ({ type: 'action', id: 'secondWind' }) },
    P: { smite: () => ({ type: 'smite' }), layOnHands: (g, h, r) => ({ type: 'spell', id: 'layOnHands', unit: r(h) }) },
    Z: { rage: () => ({ type: 'action', id: 'rage' }), reckless: (g, h) => (closeIn(g, h), { type: 'action', id: 'reckless' }) },
    W: { burningHands: (g, h) => { const f = closeIn(g, h); return { type: 'spell', id: 'burningHands', x: f.x, z: f.z }; }, mistyStep: (g, h) => ({ type: 'spell', id: 'mistyStep', x: h.x, z: h.z + 2 }) },
    K: { hex: (g, h, r) => ({ type: 'spell', id: 'hex', unit: r(near(g, h)) }), blast: (g, h, r) => ({ type: 'attack', target: r(near(g, h)), attack: 0 }) },
    S: { quicken: () => ({ type: 'action', id: 'quicken' }), scorchingRay: (g, h, r) => ({ type: 'spell', id: 'scorchingRay', unit: r(near(g, h)) }) },
    R: { sneak: (g, h, r) => { const gob = g.living('monsters').find((m) => far(m, friend(g, h)) === 1); const t = [...g.reachable(h).values()].find((t) => !g.unitAt(t.x, t.z) && far(t, gob) === 1); g.move(h, t.x, t.z); return { type: 'attack', target: r(gob), attack: 0 }; }, cunning: () => ({ type: 'action', id: 'cunningDisengage' }) },
    A: { mark: (g, h, r) => ({ type: 'spell', id: 'huntersMark', unit: r(near(g, h)) }), bow: (g, h, r) => ({ type: 'attack', target: r(near(g, h)), attack: 1 }) },
    M: { flurry: (g, h, r) => { applyCommand(g, { type: 'attack', target: r(closeIn(g, h)), attack: 0 }); return { type: 'action', id: 'flurry' }; }, wind: () => ({ type: 'action', id: 'stepOfTheWind' }) },
    C: { heal: (g, h, r) => ({ type: 'spell', id: 'healingWord', unit: r(friend(g, h)) }), turn: () => ({ type: 'action', id: 'turnUndead' }) },
    B: { inspire: (g, h, r) => ({ type: 'spell', id: 'bardicInspiration', unit: r(friend(g, h)) }), mock: (g, h, r) => ({ type: 'spell', id: 'viciousMockery', unit: r(near(g, h)) }) },
    D: { entangle: (g, h) => { const f = near(g, h); return { type: 'spell', id: 'entangle', x: f.x, z: f.z }; }, thunderwave: (g, h) => { const f = near(g, h); f.x = h.x + 1; f.z = h.z; return { type: 'spell', id: 'thunderwave' }; } },
  };

  it('cover every class once', () => {
    expect(Object.keys(DRILLS).sort()).toEqual(Object.values(CLASS_CHOICES).flat().sort());
    for (const [slot, codes] of Object.entries(CLASS_CHOICES)) for (const c of codes) expect(DRILL_SLOT[c]).toBe(slot);
  });

  for (const code of Object.keys(DRILLS)) {
    describe(`${DRILLS[code].cls}`, () => {
      it('puts that class in a room of its own, with monsters, that can be won', () => {
        const { game, hero } = drill(code);
        expect(hero.team).toBe('heroes');
        expect(levelOf(drillId(code)).gentle).toBe(true);
        expect(game.living('monsters').length).toBeGreaterThan(1);
        for (const m of game.living('monsters')) game.applyDamage(m, m.hp, null);
        expect(game.over).toBe('victory');
      });

      for (const step of DRILLS[code].steps.filter((s) => s.id !== 'win')) {
        it(`does ${step.id} by its command, which ticks it`, () => {
          const { game, hero, ref } = drill(code);
          const cmd = PLAY[code][step.id](game, hero, ref);
          const r = applyCommand(game, cmd);
          expect(r.reason, `${code} ${step.id}`).toBeUndefined();
          expect(r.ok).toBe(true);
          expect(ticks(new Set(), cmd, DRILLS[code].steps)).toContain(step.id);
          for (const s of DRILLS[code].steps) expect(s.text({ touch: true })).not.toMatch(/undefined/);
        });
      }

      it('lights a button the hero has for every step', () => {
        const { game, hero } = drill(code);
        for (const s of DRILLS[code].steps.filter((s) => s.button)) {
          const [kind, id] = s.button;
          const has = kind === 'action' ? game.actionsFor(hero).includes(id) : kind === 'spell' ? hero.spells.includes(id) : kind === 'attack' ? !!hero.attacks[id] : true;
          expect(has, `${code} ${s.id}`).toBe(true);
        }
      });
    });
  }

  it('points at the foe or friend a step names, on the drill hero’s turn only', () => {
    const { game, hero } = drill('C');
    expect(lessonPoint(game, new Set(), () => true, DRILLS.C)).toMatchObject({ label: 'Heal', unit: friend(game, hero) });
    const k = drill('K');
    expect(lessonPoint(k.game, new Set(), () => true, DRILLS.K)).toMatchObject({ label: 'Hex', unit: near(k.game, k.hero) });
    expect(lessonPoint(k.game, new Set(['hex', 'blast']), () => true, DRILLS.K)).toBeNull(); // the win step: anything goes
  });
});
