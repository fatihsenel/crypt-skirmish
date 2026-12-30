// Tests for RULES = 22: Artifact Sets & Awakened Relics, Contextual Combat Banter,
// Warband Build Profiles, and Season of Embers Mastery Track.

import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { ARTIFACT_SETS, activeArtifactSets } from '../src/game/artifactSets.js';
import { pickBanter } from '../src/game/banter.js';
import { encodeBuildCode, decodeBuildCode } from '../src/game/profiles.js';
import { SEASON_TIERS, currentSeasonTier } from '../src/game/seasonPass.js';

const LAB = {
  id: 'sets-lab',
  name: 'Sets Lab',
  rows: [
    '#########',
    '#..F.W..#',
    '#.......#',
    '#..g.g..#',
    '#########',
  ],
};

describe('RULES = 22: Artifact Sets, Banter, Warband Profiles & Season Pass', () => {
  it('bumps RULES to 22 and activates 2-piece Artifact Sets + Awakened bonuses', () => {
    expect(RULES).toBeGreaterThanOrEqual(22);
    expect(ARTIFACT_SETS).toHaveLength(4);
    expect(activeArtifactSets(['scale', 'cryoLens'])).toEqual(['frostspire']);

    const gPlain = new Game(LAB, { rng: seeded(4), rules: 22 });
    const gSet = new Game(LAB, {
      rng: seeded(4),
      rules: 22,
      relics: ['scale', 'cryoLens'],
      awakened: ['scale'],
    });
    const fPlain = gPlain.units.find((u) => u.slot === 'F');
    const fSet = gSet.units.find((u) => u.slot === 'F');
    expect(gSet.acOf(fSet)).toBe(gPlain.acOf(fPlain) + 2); // +1 from Skarnvald's Scale, +1 from Frostspire 2-piece set
    expect(fSet.tempHp).toBeGreaterThanOrEqual(8);
  });

  it('picks contextual combat banter, round-trips Build Codes, and tracks 20 Season Tiers', () => {
    expect(pickBanter('crit', 'Wizard')).toBeTruthy();
    expect(pickBanter('synchro')).toBeTruthy();

    const snap = { talents: { F: ['shieldBash'] }, runes: { F: 'frostbite' }, companion: 'emberDrake' };
    const code = encodeBuildCode(snap);
    expect(code.startsWith('BUILD-')).toBe(true);
    expect(decodeBuildCode(code)).toEqual(snap);
    expect(decodeBuildCode('NOPE')).toBeNull();

    expect(SEASON_TIERS).toHaveLength(20);
    expect(currentSeasonTier(0)).toBe(0);
    expect(currentSeasonTier(550)).toBe(5);
    expect(currentSeasonTier(9999)).toBe(20);
  });
});
