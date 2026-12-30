// Item 4: Into-the-Breach Tactical Preview Badges (Lethal, Stagger Break, Chasm Drop, Wall Break).
// Pure read-only helpers — zero dice.js / DOM dependencies.

/** Compute crisp Into-the-Breach hover badges for a hero attack on `target`. */
export function attackPreviewBadges(game, attacker, target, odds) {
  if (!game || !attacker || !target || !odds) return { badges: [], lethal: false, staggerBreak: false };
  const badges = [];
  const effHp = (target.hp ?? 0) + (target.tempHp ?? 0);
  const mult = game.rules >= 26 && target.staggered > 0 ? 1.5 : 1;
  const minDmg = Math.round((odds.min ?? 0) * mult);
  const maxDmg = Math.round((odds.max ?? 0) * mult);

  let lethal = false;
  if (minDmg > 0 && minDmg >= effHp) {
    lethal = true;
    badges.push('💀 LETHAL');
  } else if (maxDmg > 0 && maxDmg >= effHp) {
    badges.push('💀 KILL POSSIBLE');
  }

  if (game.rules >= 26 && target.staggered > 0) {
    badges.push('🔥 +50% STAGGERED');
  }

  let staggerBreak = false;
  if (game.rules >= 26 && target.maxPoise > 0 && !target.staggered && target.poise <= 1) {
    staggerBreak = true;
    badges.push('⚡ STAGGER BREAK!');
  }

  return { badges, lethal, staggerBreak };
}

/** Compute crisp Into-the-Breach hover badges for a Shove / Push on `target`. */
export function shovePreviewBadges(game, attacker, target, push, to) {
  if (!game || !attacker || !target) return { badges: [], lethal: false, staggerBreak: false };
  const badges = [];
  let lethal = false;

  if (push && to?.fall) {
    lethal = true;
    badges.push('💀 CHASM DROP!');
  } else if (push && to?.drop) {
    badges.push(`📉 LEDGE DROP (${to.steps ?? 1}d6)`);
  } else if (push && to?.tumble) {
    badges.push('📉 STAIR TUMBLE');
  }

  if (game.rules >= 24 && game.shieldWalled?.(target)) {
    badges.push('💥 SHIELD WALL BREAK (+10% Mom.)');
  }

  let staggerBreak = false;
  if (game.rules >= 26 && target.maxPoise > 0 && !target.staggered && target.poise <= 2) {
    staggerBreak = true;
    badges.push('⚡ STAGGER BREAK!');
  }

  return { badges, lethal, staggerBreak };
}
