// Crypt Lore Grimoire & Mastery Compendium.
// Tracks discoverable Lore Chapters, Elemental & Tactical Synergies, % Crypt Mastery,
// and claimable Runeshard/Season XP milestones.

import { CRYPT_PUZZLES, loadPuzzleProgress } from './puzzles.js';
import { loadCallings } from './callings.js';
import { loadNemesisState } from './nemesis.js';
import { loadBlueprints } from './dungeonForge.js';
import { loadDailyDungeonHistory } from './dailyDungeon.js';
import { loadSeasonPass, currentSeasonTier } from './seasonPass.js';
import { loadRuneforge } from './runeforge.js';

const STORE_KEY = 'crypt-skirmish:grimoire';

export const LORE_CHAPTERS = [
  {
    id: 'threshold',
    roman: 'I',
    title: 'The Sealed Threshold',
    unlockHint: 'Always unlocked',
    isUnlocked: () => true,
    body: 'Before the first lantern descended, four stone seals bound the Sunken Crypt beneath the ruined chapel. Each time the village bells toll dry, something ancient shifts behind the iron door and wakes the dead anew.',
  },
  {
    id: 'alchemy',
    roman: 'II',
    title: 'Alchemy of the Deep',
    unlockHint: 'Forge a new Runeforge rune or reach Season Tier 2',
    isUnlocked: (c) => c.unlockedRunes > 1 || c.seasonTier >= 2,
    body: 'Old crypt-delvers never trusted steel alone. Flasks of pitch oil, frost-rime salves, and voltaic coils turn shallow cistern water and dark grease slicks into lethal chain reactions.',
  },
  {
    id: 'phalanx',
    roman: 'III',
    title: 'The Broken Phalanx',
    unlockHint: 'Solve at least 1 Tactical Puzzle',
    isUnlocked: (c) => c.solvedPuzzles >= 1,
    body: 'Hobgoblin drill-masters taught the warren to lock shields shoulder-to-shoulder. A disciplined warband never hammers straight into iron — shove one shield aside, open the flank, and let an ally strike through the breach.',
  },
  {
    id: 'nemesis',
    roman: 'IV',
    title: 'Blood & Nemesis',
    unlockHint: 'Encounter, summon, or avenge a Crypt Nemesis',
    isUnlocked: (c) => c.nemesisTotal >= 1,
    body: 'The crypt remembers every hero who falls on its stones. A goblin or orc who draws blood claims a title, binds stolen wards to its hide, and hunts your banner down the stairs until avenged.',
  },
  {
    id: 'callings',
    roman: 'V',
    title: 'Callings of the Old Order',
    unlockHint: 'Adopt any Hero Secondary Calling',
    isUnlocked: (c) => c.activeCallings >= 1,
    body: 'Pure schools break under pressure. Spellblades lace runes into sword-guards, Battle Chanters rally lines through sheer steel cadence, and Oathbreakers barter mercy for devastating executions.',
  },
  {
    id: 'campfire',
    roman: 'VI',
    title: 'Whispers at the Campfire',
    unlockHint: 'Complete a Daily 3-Room Crypt or trigger a Crypt Event',
    isUnlocked: (c) => c.dailyRuns >= 1 || c.seasonTier >= 2,
    body: 'Between rooms, the dark bargains back. Mirrors whisper warnings, deserters trade ambush routes for mercy, and bone-dice smugglers wager cursed momentum against your nerve.',
  },
  {
    id: 'architects',
    roman: 'VII',
    title: 'Architects of Stone',
    unlockHint: 'Save or publish a custom map in Dungeon Forge',
    isUnlocked: (c) => c.forgedMaps >= 1,
    body: 'The deepest halls were never carved once — they are rebuilt by every strategist who lays stone, floods corridors, and shares sealed CRYPT- blueprints across the realm.',
  },
  {
    id: 'sovereign',
    roman: 'VIII',
    title: 'Sovereign of the Crypt',
    unlockHint: 'Earn 3 stars on any Puzzle or unlock 4 Lore Chapters',
    isUnlocked: (c) => c.threeStarPuzzles >= 1 || c.baseUnlocked >= 4,
    body: 'When all formations shatter, rituals sever, and momentum crests into a Synchro Burst, even the Grave Lord’s throne yields to a warband fighting as one.',
  },
];

export const SYNERGY_CODEX = [
  { icon: '🔥', name: 'Oil + Fire Inferno', trigger: 'Fire on Grease / Oil Flask', effect: 'Detonates a blazing 3×3 fire zone & explodes powder kegs.' },
  { icon: '⚡', name: 'Conductive Waters', trigger: 'Lightning or Spark Oil on Water', effect: 'Arcs shock damage across every connected shallow water tile.' },
  { icon: '❄️', name: 'Flash Freeze & Chill', trigger: 'Cold or Frost Oil on Water', effect: 'Freezes water into walkable black ice & slows foes by −10 ft.' },
  { icon: '🤝', name: 'Coordinated Assist Strike', trigger: 'Prone / Stun / Restrain next to Ally', effect: 'Adjacent hero triggers a free melee reaction +5% Momentum (1/round).' },
  { icon: '🛡', name: 'Shield Wall Shatter', trigger: 'Shove / Push armored adjacent foes', effect: 'Strips +2 AC Shield Wall and awards +10% Party Momentum.' },
  { icon: '🔮', name: 'Ritual Tether Sever', trigger: 'Slay or stun a tethering caster', effect: 'Removes enemy champion’s +1 AC & +2 dmg link +10% Momentum.' },
  { icon: '💥', name: 'Overkill Cleave', trigger: 'Slay monster by 6+ excess dmg', effect: 'Spills 1d6 shockwave to adjacent foe, +10 ft stride & +10% Momentum.' },
  { icon: '⛰', name: 'High-Ground Mastery', trigger: 'Attack from higher elevation', effect: '+2 to hit downhill, +10 ft ranged reach & extra ledge-drop damage.' },
];

export const MASTERY_MILESTONES = [
  { pct: 25, shards: 25, seasonXp: 80, title: 'Crypt Initiate' },
  { pct: 50, shards: 40, seasonXp: 140, title: 'Tactical Adept' },
  { pct: 75, shards: 60, seasonXp: 220, title: 'Master Archivist' },
  { pct: 100, shards: 100, seasonXp: 350, title: 'Crypt Sovereign' },
];

function loadClaimed() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveClaimed(list) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify([...new Set(list)]));
  } catch { /* private mode */ }
}

/** Gather current mastery telemetry across all game subsystems. */
export function computeCryptMastery() {
  const puzzles = loadPuzzleProgress();
  const solvedPuzzles = Object.keys(puzzles).length;
  const totalStars = Object.values(puzzles).reduce((s, r) => s + (r?.stars ?? 0), 0);
  const threeStarPuzzles = Object.values(puzzles).filter((r) => (r?.stars ?? 0) >= 3).length;
  const callings = loadCallings();
  const activeCallings = Object.values(callings).filter(Boolean).length;
  const nem = loadNemesisState();
  const nemesisTotal = (nem.active?.length ?? 0) + (nem.slain?.length ?? 0);
  const forgedMaps = loadBlueprints().length;
  const dailyHist = loadDailyDungeonHistory();
  const dailyRuns = Object.keys(dailyHist.bestByDate ?? {}).length;
  const seasonTier = currentSeasonTier(loadSeasonPass().xp ?? 0);
  const unlockedRunes = (loadRuneforge().unlocked ?? []).length;

  const ctx = {
    solvedPuzzles,
    totalStars,
    threeStarPuzzles,
    activeCallings,
    nemesisTotal,
    forgedMaps,
    dailyRuns,
    seasonTier,
    unlockedRunes,
    baseUnlocked: 0,
  };
  let baseUnlocked = 0;
  for (const ch of LORE_CHAPTERS.slice(0, 7)) {
    if (ch.isUnlocked(ctx)) baseUnlocked++;
  }
  ctx.baseUnlocked = baseUnlocked;

  const chapters = LORE_CHAPTERS.map((ch) => ({ ...ch, unlocked: ch.isUnlocked(ctx) }));
  const unlockedLore = chapters.filter((c) => c.unlocked).length;

  // Weighted % Crypt Mastery (0..100): Lore (40%), Puzzles (35%), Callings/Nemesis/Forge (25%).
  const loreScore = (unlockedLore / LORE_CHAPTERS.length) * 40;
  const puzzleScore = (solvedPuzzles / CRYPT_PUZZLES.length) * 35;
  const metaScore = Math.min(25, activeCallings * 4 + nemesisTotal * 5 + forgedMaps * 5 + dailyRuns * 5);
  const pct = Math.min(100, Math.round(loreScore + puzzleScore + metaScore));

  return {
    pct,
    chapters,
    unlockedLore,
    totalLore: LORE_CHAPTERS.length,
    solvedPuzzles,
    totalPuzzles: CRYPT_PUZZLES.length,
    totalStars,
    maxStars: CRYPT_PUZZLES.length * 3,
    claimedMilestones: loadClaimed(),
  };
}

/** Claim a mastery milestone reward once reached. */
export function claimMasteryMilestone(pct) {
  const milestone = MASTERY_MILESTONES.find((m) => m.pct === pct);
  if (!milestone) return { ok: false, reason: 'Unknown milestone' };
  const mastery = computeCryptMastery();
  if (mastery.pct < pct) return { ok: false, reason: `Reach ${pct}% mastery first` };
  if (mastery.claimedMilestones.includes(pct)) return { ok: false, reason: 'Already claimed' };
  saveClaimed([...mastery.claimedMilestones, pct]);
  return { ok: true, milestone };
}
