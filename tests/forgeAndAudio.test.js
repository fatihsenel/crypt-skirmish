// Tests for Custom Dungeon Forge (CRYPT- codes) & Adaptive Soundtrack Engine.

import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import {
  FORGE_W,
  FORGE_H,
  starterBlueprint,
  paintTile,
  validateBlueprint,
  blueprintToLevel,
  encodeCryptCode,
  decodeCryptCode,
  saveBlueprint,
  loadBlueprints,
  deleteBlueprint,
} from '../src/game/dungeonForge.js';
import { selectCombatMood } from '../src/audio/music.js';
import { sfx } from '../src/audio/sfx.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

describe('Custom Dungeon Forge & CRYPT- Share Codes', () => {
  beforeEach(() => {
    globalThis.localStorage = makeMemoryStorage();
  });

  it('validates all starter templates and builds playable Game instances', () => {
    for (const kind of ['skirmish', 'flooded', 'chasm', 'blank']) {
      const bp = starterBlueprint(kind);
      expect(bp.rows).toHaveLength(FORGE_H);
      expect(bp.rows[0]).toHaveLength(FORGE_W);
      expect(validateBlueprint(bp).ok).toBe(true);
      const lv = blueprintToLevel(bp);
      const g = new Game(lv, { rng: seeded(5) });
      expect(g.living('heroes').length).toBeGreaterThanOrEqual(1);
      expect(g.living('monsters').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('protects perimeter walls and keeps hero slots unique when painting', () => {
    const bp = starterBlueprint('blank');
    const borderPainted = paintTile(bp.rows, 0, 0, '~');
    expect(borderPainted[0][0]).toBe('#');

    const movedHero = paintTile(bp.rows, 6, 4, 'F');
    expect(movedHero[4][6]).toBe('F');
    expect(movedHero.join('').split('').filter((c) => c === 'F')).toHaveLength(1);
  });

  it('round-trips custom blueprints through compact CRYPT- codes and rejects invalid inputs', () => {
    const bp = starterBlueprint('flooded');
    bp.name = 'Storm Cistern';
    bp.partyLevel = 6;
    bp.weather = 'storm';
    bp.rows = paintTile(bp.rows, 8, 5, 'n');

    const code = encodeCryptCode(bp);
    expect(code.startsWith('CRYPT-')).toBe(true);

    const decoded = decodeCryptCode(code);
    expect(decoded).not.toBeNull();
    expect(decoded.name).toBe('Storm Cistern');
    expect(decoded.partyLevel).toBe(6);
    expect(decoded.weather).toBe('storm');
    expect(decoded.rows).toEqual(bp.rows);

    expect(decodeCryptCode('INVALID')).toBeNull();
    expect(decodeCryptCode('CRYPT-!!!')).toBeNull();
  });

  it('saves, loads, and deletes blueprints in localStorage', () => {
    const bp = starterBlueprint('chasm');
    bp.name = 'My Pit Trap';
    const saved = saveBlueprint(bp);
    expect(saved).toHaveLength(1);
    expect(loadBlueprints()[0].name).toBe('My Pit Trap');
    deleteBlueprint(saved[0].id);
    expect(loadBlueprints()).toHaveLength(0);
  });
});

describe('Adaptive Soundtrack Mood Engine & Procedural Stingers', () => {
  const mkGame = ({ over = null, momentum = 0, heroes = [], monsters = [] } = {}) => ({
    over,
    momentum,
    units: [...heroes, ...monsters],
    living: (team) => (team === 'monsters' ? monsters.filter((m) => m.alive) : heroes.filter((h) => h.alive)),
  });

  it('selects accurate music moods for calm, explore, combat, tension, boss & surge', () => {
    expect(selectCombatMood(null)).toBe('calm');
    expect(selectCombatMood(mkGame({ over: 'defeat' }))).toBe('calm');
    expect(selectCombatMood(mkGame({ over: 'victory' }))).toBe('explore');

    const hFull = { alive: true, team: 'heroes', servant: false, hp: 30, maxHp: 30 };
    const hLow = { alive: true, team: 'heroes', servant: false, hp: 6, maxHp: 30 };
    const mSleep = { alive: true, team: 'monsters', unaware: true };
    const mAwake = { alive: true, team: 'monsters', unaware: false };
    const mNem = { alive: true, team: 'monsters', unaware: false, nemesis: { id: 'n1' } };
    const mBoss = { alive: true, team: 'monsters', unaware: false, boss: true };
    const mPhase2 = { alive: true, team: 'monsters', unaware: false, boss: true, phased: true };

    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mSleep] }))).toBe('explore');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mAwake] }))).toBe('combat');
    expect(selectCombatMood(mkGame({ heroes: [hLow], monsters: [mAwake] }))).toBe('tension');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mNem] }))).toBe('tension');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mBoss] }))).toBe('boss');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mAwake] }), true)).toBe('boss');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mAwake], momentum: 100 }))).toBe('surge');
    expect(selectCombatMood(mkGame({ heroes: [hFull], monsters: [mPhase2] }))).toBe('surge');
  });

  it('exposes all five tactical stingers safely without an AudioContext', () => {
    expect(() => sfx.overkill()).not.toThrow();
    expect(() => sfx.assist()).not.toThrow();
    expect(() => sfx.formationBreak()).not.toThrow();
    expect(() => sfx.nemesisAmbush()).not.toThrow();
    expect(() => sfx.coatBlade('frost')).not.toThrow();
    expect(() => sfx.coatBlade('venom')).not.toThrow();
    expect(() => sfx.coatBlade('spark')).not.toThrow();
  });
});
