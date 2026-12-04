import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/combat.js';
import { nextMonsterStep } from '../src/game/ai.js';
import { seeded } from '../src/game/dice.js';
import { LEVELS } from '../src/game/maps.js';
import { newCampaign, DIFFICULTIES } from '../src/game/campaign.js';
import { applyCommand, monsterTurn, heroFell, replayFight, fightCheck, unitRef, targetRef, aiTurn } from '../src/game/replay.js';

const campaign = newCampaign('normal');
const fresh = (level, seed, versus = true) => {
  const g = new Game(level, { party: campaign.party, difficulty: DIFFICULTIES.normal, rng: seeded(seed) });
  g.versus = versus;
  return g;
};

/** Turns the AI plays, as the game does between commands. */
function untilCommanded(game) {
  while (!game.over && aiTurn(game, game.current)) {
    for (const s of monsterTurn(game, game.current)) void s;
    game.endTurn();
  }
}

/** What a player (of either side) might do: the AI's next step as a command, else end. */
function pickCommand(game) {
  const u = game.current;
  const step = nextMonsterStep(game, u, {});
  switch (step.type) {
    case 'attack': return { type: 'attack', target: unitRef(game, step.target), attack: u.attacks.indexOf(step.attack) };
    case 'move': return { type: 'move', x: step.x, z: step.z };
    case 'spell': return { type: 'spell', id: step.id, ...targetRef(game, step.target) };
    case 'bonus':
    case 'action': return { type: 'action', id: step.id };
    default: return { type: 'end' };
  }
}

function play(game, n, log = [], auto = false) {
  for (let i = 0; i < n && !game.over; i++) {
    const u = game.current;
    let cmd = auto && u.team === 'monsters' && i % 3 === 0 ? { type: 'auto' } : pickCommand(game);
    let r = applyCommand(game, cmd);
    if (!r.ok) {
      cmd = { type: 'end' };
      r = applyCommand(game, cmd);
    }
    log.push(cmd);
    if (cmd.type === 'auto' && !game.over && game.current === u) {
      log.push({ type: 'end' });
      applyCommand(game, { type: 'end' });
    } else if (cmd.type !== 'end') heroFell(game, u);
    untilCommanded(game);
  }
  return log;
}

describe('Versus: a player commands the monsters', () => {
  it('leaves the monsters to the AI outside Versus', () => {
    const g = fresh(LEVELS[0], 3, false);
    g.start();
    for (const u of g.units) expect(aiTurn(g, u)).toBe(u.team !== 'heroes' || !!u.servant);
  });

  it('gives aware monsters to the player, and leaves unaware, routed and called ones to the AI', () => {
    const g = fresh(LEVELS[0], 3);
    g.start();
    const m = g.units.filter((u) => u.team === 'monsters');
    expect(m.length).toBeGreaterThan(1);
    const [a, b] = m;
    a.unaware = false;
    b.unaware = true;
    expect(aiTurn(g, a)).toBe(false);
    expect(aiTurn(g, b)).toBe(true);
    a.routed = true;
    expect(aiTurn(g, a)).toBe(true);
    a.routed = false;
    a.summoned = true;
    expect(aiTurn(g, a)).toBe(true);
    for (const h of g.units.filter((u) => u.team === 'heroes')) expect(aiTurn(g, h)).toBe(false);
  });

  it('decides once a turn: a monster woken mid-turn stays with the AI until its next turn', () => {
    const g = fresh(LEVELS[0], 5);
    g.start();
    untilCommanded(g);
    const u = g.current;
    const before = aiTurn(g, u);
    u.unaware = !u.unaware;
    expect(aiTurn(g, u)).toBe(before);
  });

  for (const [i, seed] of [[0, 7], [3, 11], [5, 23]]) {
    it(`replays a Versus fight in ${LEVELS[i].name} to the same state (seed ${seed})`, () => {
      const live = fresh(LEVELS[i], seed);
      live.start();
      untilCommanded(live);
      const log = play(live, 80, [], true);
      expect(log.length).toBeGreaterThan(5);
      expect(log.some((c) => c.type === 'auto')).toBe(true);

      const back = fresh(LEVELS[i], seed);
      const r = replayFight(back, log);
      expect(r.ok).toBe(true);
      expect(fightCheck(back)).toBe(fightCheck(live));
    });
  }

  it('has a monster take its commands, so a Versus log is no use outside Versus', () => {
    const live = fresh(LEVELS[0], 7);
    live.start();
    untilCommanded(live);
    const log = play(live, 60);
    expect(log.length).toBeGreaterThan(5);
    const plain = fresh(LEVELS[0], 7, false);
    const r = replayFight(plain, log);
    // Either it goes astray or lands somewhere else: never the same fight.
    expect(r.ok && fightCheck(plain) === fightCheck(live)).toBe(false);
  });

  it('auto plays the rest of a commanded monster’s turn by the AI, without ending it', () => {
    const g = fresh(LEVELS[0], 11);
    g.start();
    for (const m of g.units) if (m.team === 'monsters') m.unaware = false;
    let guard = 0;
    while (!g.over && (g.current.team !== 'monsters' || aiTurn(g, g.current)) && guard++ < 200) {
      if (aiTurn(g, g.current)) untilCommanded(g);
      else applyCommand(g, { type: 'end' });
    }
    const u = g.current;
    expect(u.team).toBe('monsters');
    const r = applyCommand(g, { type: 'auto' });
    expect(r.ok).toBe(true);
    expect(Array.isArray(r.steps)).toBe(true);
    expect(g.current === u || g.over).toBe(true);
  });

  it('refuses auto for a hero', () => {
    const g = fresh(LEVELS[0], 11);
    g.start();
    untilCommanded(g);
    while (g.current.team !== 'heroes') {
      applyCommand(g, { type: 'end' });
      untilCommanded(g);
    }
    expect(applyCommand(g, { type: 'auto' }).ok).toBe(false);
  });

  it('holds a commanded monster to its attacks: no second Attack action', () => {
    const g = fresh(LEVELS[0], 3);
    g.start();
    const m = g.units.find((u) => u.team === 'monsters' && (u.multiattack ?? 1) === 1 && u.attacks.length);
    const h = g.units.find((u) => u.team === 'heroes');
    m.unaware = false;
    Object.assign(m, { x: h.x + 1, z: h.z });
    const reach = m.attacks.findIndex((a) => a.reach >= 1 && !a.range);
    expect(reach).toBeGreaterThanOrEqual(0);
    g.turn = g.order.indexOf(m);
    m.actionUsed = false;
    m.attacksLeft = 0;
    const first = g.attack(m, h, m.attacks[reach]);
    expect(first.ok !== false).toBe(true);
    const again = g.attack(m, h, m.attacks[reach]);
    expect(again.ok).toBe(false);
  });
});

describe('Versus in the lobby', () => {
  it('names the monsters’ player in the fight it starts, and only in Versus', async () => {
    const { fightFrom } = await import('../src/ui/coop.js');
    expect(fightFrom({ mode: 'versus', node: 'warren', monsters: 'abcd1234' }, 5).versus).toBe('abcd1234');
    expect(fightFrom({ mode: 'fight', node: 'warren', monsters: 'abcd1234' }, 5).versus).toBeUndefined();
    expect(fightFrom({ mode: 'versus', node: 'warren' }, 5).versus).toBeUndefined();
  });
});
