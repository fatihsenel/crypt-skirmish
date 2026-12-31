// Rules 29: Enemy Formations & Tactical Squad AI.
// Adds readable positional synergies that reward Shove, Thunderwave, Shatter, and warband spacing:
//   - Tight Phalanx (+1 extra AC when a monster has 2+ awake adjacent monster allies)
//   - Skirmisher Pack Flank (+2 to hit & +2 dmg when 2+ monsters engage an isolated hero)
//   - Warhorn Commander Rally (+2 dmg to monsters within 3 tiles of an awake Boss or Elite)

import { gridDistance } from './grid.js';

const INCAPACITATED = ['prone', 'stunned', 'paralyzed', 'petrified'];

function isActiveMonster(game, u) {
  if (!u || !u.alive || u.team !== 'monsters' || u.unaware || u.asleep) return false;
  return !INCAPACITATED.some((c) => game?.has?.(u, c));
}

/** True when a monster is braced inside a tight squad of 2+ awake adjacent monster allies. */
export function isPhalanxBraced(game, unit) {
  if (!game || (game.rules ?? 0) < 29 || !isActiveMonster(game, unit) || unit.boss || unit.swarm) return false;
  let adj = 0;
  for (const a of game.units ?? []) {
    if (a !== unit && isActiveMonster(game, a) && !a.swarm && gridDistance(a, unit) === 1) {
      adj++;
      if (adj >= 2) return true;
    }
  }
  return false;
}

/** True when an awake monster attacks an isolated hero (no living ally within 1 tile) while another monster also pressures them. */
export function isPackFlanking(game, attacker, target) {
  if (!game || (game.rules ?? 0) < 29 || !isActiveMonster(game, attacker)) return false;
  if (!target || !target.alive || target.team !== 'heroes') return false;
  const heroHasAllyNear = (game.units ?? []).some(
    (h) => h !== target && h.alive && h.team === 'heroes' && !h.servant && gridDistance(h, target) <= 1,
  );
  if (heroHasAllyNear) return false;
  return (game.units ?? []).some(
    (m) => m !== attacker && isActiveMonster(game, m) && gridDistance(m, target) <= 2,
  );
}

/** True when a non-boss monster stands within 3 tiles of an awake Boss or Elite commander. */
export function isWarhornRallied(game, unit) {
  if (!game || (game.rules ?? 0) < 29 || !isActiveMonster(game, unit) || unit.boss) return false;
  return (game.units ?? []).some(
    (c) => c !== unit && isActiveMonster(game, c) && (c.boss || c.elite) && gridDistance(c, unit) <= 3,
  );
}

/** Summarize active enemy formations in the room for HUD / Combat Log callouts. */
export function summarizeEnemyFormations(game) {
  if (!game || (game.rules ?? 0) < 29) return [];
  const tags = [];
  const units = game.units ?? [];
  if (units.some((u) => u.team === 'monsters' && u.alive && (u.boss || u.elite))) {
    tags.push('📯 Warhorn Rally (+2 dmg near Commander)');
  }
  const monsters = units.filter((u) => u.team === 'monsters' && u.alive && !u.swarm);
  if (monsters.length >= 3) {
    tags.push('🛡 Squad Phalanx (+1 AC in tight clusters · break with Shove)');
    tags.push('🐺 Pack Flank (+2 hit/dmg vs isolated heroes)');
  }
  return tags;
}
