// 12 Class Signature Limit Breaks ("Hero Ultimates").
// Each playable class unlocks a once-per-fight signature technique once Party Momentum >= 40%.

import { gridDistance } from './grid.js';

export const LIMIT_BREAK_COST = 40;

export const CLASS_LIMIT_BREAKS = Object.freeze({
  F: { id: 'earthshatter-cleave', name: 'Earthshatter Cleave', icon: '⚔', accent: '#f59e0b', kind: 'aoe', dmg: 18, range: 2, poise: 3, prone: true, shatter: true, desc: '3×3 seismic cleave: 18 dmg, knocks foes Prone, -3 Poise & shatters cover pillars.' },
  P: { id: 'aegis-of-dawn',       name: 'Aegis of Dawn',       icon: '☀', accent: '#fde047', kind: 'hybrid', dmg: 14, heal: 14, range: 3, poise: 2, desc: 'Radiant burst: 14 dmg to nearby foes & restores +14 HP to all living allies.' },
  W: { id: 'arcane-meteor',       name: 'Arcane Meteor',       icon: '☄', accent: '#c084fc', kind: 'meteor', dmg: 22, range: 6, radius: 2, poise: 3, crater: true, desc: 'Calls a starfall onto the densest foe cluster: 22 force/fire dmg & carves a crater.' },
  K: { id: 'abyssal-rift',        name: 'Abyssal Rift',        icon: '🌑', accent: '#a855f7', kind: 'drain', dmg: 20, heal: 10, targets: 3, range: 6, poise: 2, desc: 'Tears reality under up to 3 foes for 20 necrotic dmg and siphons +10 HP.' },
  R: { id: 'phantom-dance',       name: 'Phantom Dance',       icon: '🗡', accent: '#38bdf8', kind: 'exec', dmg: 24, range: 6, poise: 4, desc: 'Shadow-step execution on the most vulnerable foe: 24 piercing dmg & -4 Poise.' },
  A: { id: 'rain-of-thorns',      name: 'Rain of Thorns',      icon: '🏹', accent: '#4ade80', kind: 'volley', dmg: 16, targets: 4, range: 8, poise: 2, desc: 'Piercing arrow barrage hitting up to 4 enemies for 16 dmg & -2 Poise.' },
  C: { id: 'divine-judgment',     name: 'Divine Judgment',     icon: '✨', accent: '#fef08a', kind: 'hybrid', dmg: 16, heal: 16, range: 5, poise: 2, cleanse: true, desc: 'Sacred pillar smites foes for 16 radiant dmg, heals allies +16 HP & cleanses.' },
  B: { id: 'symphony-of-ruin',    name: 'Symphony of Ruin',    icon: '🎵', accent: '#f472b6', kind: 'buffAoe', dmg: 14, range: 5, poise: 3, speedBoost: 3, desc: 'Thunderous crescendo: 14 dmg & -3 Poise to foes, +3 movement to all allies.' },
  Z: { id: 'cataclysmic-slam',    name: 'Cataclysmic Slam',    icon: '🪓', accent: '#fb7185', kind: 'aoe', dmg: 22, range: 2, poise: 4, prone: true, shatter: true, desc: 'Furious leap slam: 22 dmg, knocks foes Prone, -4 Poise & shatters nearby pillars.' },
  S: { id: 'supernova-surge',     name: 'Supernova Surge',     icon: '🔥', accent: '#f97316', kind: 'meteor', dmg: 20, range: 6, radius: 2, poise: 2, crater: true, desc: 'Unleashes wild plasma: 20 fire dmg in 3×3 & scorches a blast crater.' },
  M: { id: 'hundred-palm-tempest', name: 'Hundred-Palm Tempest', icon: '👊', accent: '#2dd4bf', kind: 'exec', dmg: 20, range: 3, poise: 5, prone: true, desc: 'Blinding ki flurry: 20 dmg, shatters 5 Poise & knocks target Prone.' },
  D: { id: 'primal-maelstrom',    name: 'Primal Maelstrom',    icon: '🌿', accent: '#34d399', kind: 'hybrid', dmg: 16, heal: 10, range: 5, poise: 2, desc: 'Storm & root surge: 16 lightning dmg to nearby foes & heals allies +10 HP.' },
});

export function limitBreakFor(unit) {
  if (!unit) return null;
  const code = unit.clsCode || unit.code || 'F';
  return CLASS_LIMIT_BREAKS[code] ?? CLASS_LIMIT_BREAKS.F;
}

export function canUseLimitBreak(game, unit) {
  if (!game || !unit || game.over || unit.team !== 'heroes' || !unit.alive || unit.servant) return false;
  if ((game.momentum ?? 0) < LIMIT_BREAK_COST) return false;
  const used = (game.limitBreaksUsed ??= new Set());
  if (used.has(unit.id)) return false;
  return game.units.some((u) => u.alive && u.team === 'monsters' && !u.corpse);
}

/** Execute the hero's Class Signature Limit Break cleanly on `game`. */
export function executeLimitBreak(game, unit) {
  const lb = limitBreakFor(unit);
  if (!lb || !canUseLimitBreak(game, unit)) {
    return { ok: false, reason: 'Requires 40% Party Momentum (once per hero per fight).' };
  }
  game.momentum = Math.max(0, (game.momentum ?? 0) - LIMIT_BREAK_COST);
  (game.limitBreaksUsed ??= new Set()).add(unit.id);

  const foes = game.units.filter((u) => u.alive && u.team === 'monsters' && !u.corpse);
  const allies = game.units.filter((u) => u.alive && u.team === 'heroes' && !u.servant);
  let targets = [];
  let focal = foes[0] ?? unit;

  if (lb.kind === 'exec') {
    targets = [...foes].sort((a, b) => (gridDistance(unit, a) - gridDistance(unit, b)) || (a.hp - b.hp)).slice(0, 1);
    if (targets[0]) focal = targets[0];
  } else if (lb.kind === 'meteor') {
    focal = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b))[0] ?? unit;
    targets = foes.filter((f) => gridDistance(focal, f) <= (lb.radius ?? 2));
    if (!targets.length && focal !== unit) targets = [focal];
  } else if (lb.kind === 'volley' || lb.kind === 'drain') {
    targets = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b)).slice(0, lb.targets ?? 3);
    if (targets[0]) focal = targets[0];
  } else {
    targets = foes.filter((f) => gridDistance(unit, f) <= (lb.range ?? 3));
    if (!targets.length) {
      targets = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b)).slice(0, 2);
    }
    if (targets[0]) focal = targets[0];
  }

  const hits = [];
  const prevCause = game.cause;
  const prevVia = game.via;
  game.cause = lb.name;
  game.via = 'limitBreak';
  for (const t of targets) {
    const before = t.hp;
    game.applyDamage(t, lb.dmg, unit);
    if (lb.poise && t.alive && typeof t.poise === 'number') {
      t.poise = Math.max(0, t.poise - lb.poise);
    }
    if (lb.prone && t.alive && !(t.immune ?? []).includes('prone')) {
      t.prone = true;
    }
    hits.push({ unit: t, damage: Math.max(0, before - Math.max(0, t.hp)), slain: !t.alive });
  }
  game.cause = prevCause;
  game.via = prevVia;

  if (lb.shatter && typeof game.shatterColumn === 'function') {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) + Math.abs(dz) <= 2) {
          game.shatterColumn(unit.x + dx, unit.z + dz, unit);
        }
      }
    }
  }
  if (lb.crater && focal && typeof game.carveCrater === 'function') {
    game.carveCrater(focal.x, focal.z, unit);
  }

  const healed = [];
  if (lb.heal) {
    const recipients = lb.kind === 'drain' ? [unit] : allies;
    for (const a of recipients) {
      const before = a.hp;
      a.hp = Math.min(a.maxHp, a.hp + lb.heal);
      if (lb.cleanse) {
        a.poisoned = 0;
        a.frightened = 0;
      }
      healed.push({ unit: a, amount: a.hp - before });
    }
  }
  if (lb.speedBoost) {
    for (const a of allies) a.speed = (a.speed ?? 6) + lb.speedBoost;
  }

  game.emit?.('limitBreak', { unit, lb, hits, healed, focal });
  return { ok: true, lb, unit, hits, healed, focal };
}
