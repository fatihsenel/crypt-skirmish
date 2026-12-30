import { describe, it, expect, beforeEach } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { LEVELS } from '../src/game/maps.js';
import { seeded } from '../src/game/dice.js';
import {
  PAIR_ORDER,
  DUO_TECHNIQUES,
  SUPPORT_SKITS,
  bondRankFor,
  loadDuoBonds,
  gainDuoBond,
  markSkitWatched,
  availableDuoUltimates,
  executeDuoUltimate,
} from '../src/game/duoBonds.js';
import { attackPreviewBadges, shovePreviewBadges } from '../src/game/tacticalPreview.js';
import {
  GAMBIT_RULES,
  GAMBIT_PRESETS,
  defaultGambits,
  loadGambits,
  saveGambits,
  chooseGambitStep,
} from '../src/game/gambits.js';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Item 1: Fire Emblem Hero Bonds, Support Skits & Duo Ultimates', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
  });

  it('defines all 6 hero pairs, Duo Ultimates, and 12 Campfire Support Skits', () => {
    expect(PAIR_ORDER).toHaveLength(6);
    let skits = 0;
    for (const pair of PAIR_ORDER) {
      expect(DUO_TECHNIQUES[pair]).toBeTruthy();
      expect(SUPPORT_SKITS[pair]?.length).toBeGreaterThanOrEqual(2);
      skits += SUPPORT_SKITS[pair].length;
    }
    expect(skits).toBe(12);
  });

  it('computes bond ranks C -> B -> A -> S and awards skit rewards once only', () => {
    expect(bondRankFor(0).rank).toBe('—');
    expect(bondRankFor(1).rank).toBe('C');
    expect(bondRankFor(3).rank).toBe('B');
    expect(bondRankFor(6).rank).toBe('A');
    expect(bondRankFor(10).rank).toBe('S');

    const first = markSkitWatched('F-W', 'C');
    expect(first.newlyWatched).toBe(true);
    expect(first.shards).toBe(10);
    expect(first.seasonXp).toBe(30);

    const repeat = markSkitWatched('F-W', 'C');
    expect(repeat.newlyWatched).toBe(false);
    expect(repeat.shards).toBe(0);

    const after = gainDuoBond('F', 'W', 4);
    expect(after.points['F-W']).toBe(7); // 3 starter + 4
    expect(bondRankFor(loadDuoBonds().points['F-W']).rank).toBe('A');
  });

  it('unlocks Runic Cataclysm in combat when Rank B+ allies stand within 2 tiles and spends once per fight', () => {
    const g = new Game(LEVELS[0], { rng: seeded(11), rules: RULES });
    g.start();
    const f = g.units.find((u) => u.slot === 'F');
    const w = g.units.find((u) => u.slot === 'W');
    w.x = f.x + 1;
    w.z = f.z;
    const avail = availableDuoUltimates(g, f);
    expect(avail.some((d) => d.pair === 'F-W' && d.tech.id === 'runicCataclysm')).toBe(true);

    // Too far away -> unavailable
    w.x = f.x + 4;
    expect(availableDuoUltimates(g, f)).toHaveLength(0);

    // Move back & execute
    w.x = f.x + 1;
    const foe = g.living('monsters')[0];
    foe.x = f.x + 2;
    foe.z = f.z;
    const hpBefore = foe.hp;
    const res = executeDuoUltimate(g, f, w, 'F-W');
    expect(res.ok).toBe(true);
    expect(res.hits.length).toBeGreaterThan(0);
    expect(foe.hp).toBeLessThan(hpBefore);
    expect(g.duoUsed).toBe(true);
    // Cannot fire twice in the same fight
    expect(availableDuoUltimates(g, f)).toHaveLength(0);
    expect(executeDuoUltimate(g, f, w, 'F-W').ok).toBe(false);
  });
});

describe('Item 4: Into-the-Breach Tactical Preview Badges', () => {
  it('detects LETHAL, KILL POSSIBLE, STAGGERED +50%, and STAGGER BREAK on attack hover', () => {
    const fakeGame = { rules: 26 };
    const attacker = { name: 'Brannoc' };
    const foe = { name: 'Goblin', hp: 5, tempHp: 0, maxPoise: 3, poise: 1, staggered: 0 };

    const lethal = attackPreviewBadges(fakeGame, attacker, foe, { min: 6, max: 12 });
    expect(lethal.lethal).toBe(true);
    expect(lethal.staggerBreak).toBe(true);
    expect(lethal.badges).toContain('💀 LETHAL');
    expect(lethal.badges).toContain('⚡ STAGGER BREAK!');

    const possible = attackPreviewBadges(fakeGame, attacker, { ...foe, hp: 10, poise: 3, staggered: 1 }, { min: 5, max: 8 });
    expect(possible.lethal).toBe(false);
    expect(possible.badges).toContain('💀 KILL POSSIBLE');
    expect(possible.badges).toContain('🔥 +50% STAGGERED');
  });

  it('detects CHASM DROP, SHIELD WALL BREAK, and STAGGER BREAK on shove hover', () => {
    const fakeGame = { rules: 26, shieldWalled: () => true };
    const foe = { name: 'Skeleton', maxPoise: 3, poise: 2, staggered: 0 };
    const sb = shovePreviewBadges(fakeGame, {}, foe, true, { fall: true });
    expect(sb.lethal).toBe(true);
    expect(sb.staggerBreak).toBe(true);
    expect(sb.badges).toContain('💀 CHASM DROP!');
    expect(sb.badges).toContain('💥 SHIELD WALL BREAK (+10% Mom.)');
    expect(sb.badges).toContain('⚡ STAGGER BREAK!');
  });
});

describe('Item 6: FFXII Tactical Gambits & Smart Auto-Turn', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
  });

  it('provides 10 rules, 3 presets, and persists custom gambit order & toggles', () => {
    expect(Object.keys(GAMBIT_RULES)).toHaveLength(10);
    expect(Object.keys(GAMBIT_PRESETS)).toHaveLength(3);

    const g = defaultGambits('slayer');
    g.F[0].on = false;
    saveGambits(g);
    const reloaded = loadGambits();
    expect(reloaded.F[0].on).toBe(false);
    expect(reloaded.F).toHaveLength(10);
  });

  it('evaluates priority rules: heals critically wounded allies and executes advance/attack', () => {
    const g = new Game(LEVELS[0], { rng: seeded(42), rules: RULES });
    g.start();
    const cleric = g.units.find((u) => u.slot === 'C');
    const fighter = g.units.find((u) => u.slot === 'F');
    g.turn = g.order.indexOf(cleric);
    cleric.actionUsed = false;
    cleric.bonusUsed = false;
    cleric.movesLeft = cleric.speed;

    // Critically wound fighter -> Cleric's #1 gambit (healWounded) should cast a heal spell
    fighter.hp = 3;
    const healStep = chooseGambitStep(g, cleric, defaultGambits('tactician'));
    expect(healStep?.rule?.id).toBe('healWounded');
    expect(healStep?.cmd?.type).toBe('spell');

    // Full HP -> falls through to advanceAttack
    fighter.hp = fighter.maxHp;
    const atkStep = chooseGambitStep(g, cleric, defaultGambits('tactician'));
    expect(atkStep?.cmd?.type).toMatch(/^(move|attack|end)$/);
  });
});
