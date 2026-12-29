// Post-Fight Tactical Breakdown & Turning Point Analyzer.
// Inspects a finished Game + Replay record to identify the exact turning-point round,
// biggest damage swing, tactical recommendations, and command index to fork from.

export function analyzeFight(game, record = null, feats = {}) {
  const heroes = (game?.units ?? []).filter((u) => u.team === 'heroes' && !u.servant);
  const heroIds = new Set(heroes.map((h) => h.id));
  const blows = game?.blows ?? [];

  // Tally hero damage taken per round to find the turning-point round
  const dmgByRound = new Map();
  let firstDownRound = null;
  let biggestHit = { dmg: 0, by: null, to: null, round: 1 };
  for (const b of blows) {
    const r = b.round ?? 1;
    if (heroIds.has(b.to)) {
      dmgByRound.set(r, (dmgByRound.get(r) ?? 0) + (b.dmg ?? 0));
      if (b.down && firstDownRound === null) firstDownRound = r;
    }
    if ((b.dmg ?? 0) > biggestHit.dmg) {
      biggestHit = { dmg: b.dmg, by: b.by, to: b.to, round: r };
    }
  }

  let turningRound = firstDownRound ?? 1;
  let worstSwing = 0;
  for (const [r, dmg] of dmgByRound.entries()) {
    if (dmg > worstSwing) {
      worstSwing = dmg;
      if (firstDownRound === null) turningRound = r;
    }
  }

  // Estimate the command index in record.log right at the start of the turning-point round
  const log = record?.log ?? [];
  let endTurnsSeen = 0;
  let turningPointIndex = 0;
  const heroCount = Math.max(1, heroes.length);
  const targetEnds = Math.max(0, (turningRound - 1) * heroCount);
  for (let i = 0; i < log.length; i++) {
    if (endTurnsSeen >= targetEnds) { turningPointIndex = i; break; }
    if (log[i]?.type === 'end') endTurnsSeen++;
  }

  const combos = feats?.combos?.length ?? 0;
  const downed = blows.filter((b) => b.down && heroIds.has(b.to)).length;
  const totalHeroDmg = [...dmgByRound.values()].reduce((a, b) => a + b, 0);

  const tips = [];
  if (combos === 0) tips.push('No elemental combos triggered — pair Water/Oil with Lightning or Fire for bonus chain damage.');
  else tips.push(`Great elemental play: triggered ${combos} terrain chain${combos === 1 ? '' : 's'}.`);
  if (downed > 0) tips.push(`Round ${turningRound} was the turning point (${worstSwing} hero dmg taken). Try repositioning or using Dodge/Cover before that volley.`);
  else tips.push(`Clean survival: zero heroes downed across ${game?.round ?? 1} rounds (${totalHeroDmg} total dmg taken).`);
  if ((game?.momentum ?? 0) >= 100) tips.push('Party Momentum hit 100% — unleash a Synchro Burst before the fight ends!');

  return {
    won: game?.over === 'victory',
    rounds: game?.round ?? 1,
    turningRound,
    turningPointIndex,
    worstSwing,
    downed,
    combos,
    totalHeroDmg,
    biggestHit,
    tips,
  };
}
