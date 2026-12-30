// Item 6: FFXII-Style Tactical Gambits & Smart Auto-Turn Decision Engine.
// Zero dice.js / DOM dependencies so title bundle stays at 80 kB.

import { gridDistance, key } from './grid.js';
import { unitRef } from './replay.js';

const STORE_KEY = 'crypt-skirmish:gambits';

export const GAMBIT_RULES = {
  healWounded:    { id: 'healWounded',    icon: '💚', condition: 'Ally < 45% HP',         action: 'Heal / Potion' },
  shatterCrystal: { id: 'shatterCrystal', icon: '💎', condition: 'Adjacent Phylactery',   action: 'Shatter Crystal' },
  pushChasm:      { id: 'pushChasm',      icon: '💀', condition: 'Foe by Chasm Edge',     action: 'Push into Abyss' },
  breakWall:      { id: 'breakWall',      icon: '🛡', condition: 'Adjacent Shield Wall',  action: 'Shove / Push' },
  sparkWet:       { id: 'sparkWet',       icon: '⚡', condition: 'Wet Foe in Sight',      action: 'Spark / Lightning' },
  igniteOil:      { id: 'igniteOil',      icon: '🔥', condition: 'Foe on Grease / Oil',   action: 'Fire Spell' },
  focusStaggered: { id: 'focusStaggered', icon: '💥', condition: 'Foe is STAGGERED',      action: 'Heavy Burst Strike' },
  finishLow:      { id: 'finishLow',      icon: '🎯', condition: 'Foe ≤ 8 HP',            action: 'Execute Target' },
  coatWeapon:     { id: 'coatWeapon',     icon: '🧪', condition: 'Weapon Uncoated',       action: 'Coat Blade (Bonus)' },
  advanceAttack:  { id: 'advanceAttack',  icon: '⚔', condition: 'Nearest Visible Foe',   action: 'Advance & Attack' },
};

export const GAMBIT_PRESETS = {
  tactician: {
    name: 'Elemental Tactician',
    F: ['shatterCrystal', 'pushChasm', 'breakWall', 'coatWeapon', 'focusStaggered', 'finishLow', 'advanceAttack'],
    W: ['igniteOil', 'sparkWet', 'focusStaggered', 'finishLow', 'advanceAttack'],
    R: ['shatterCrystal', 'coatWeapon', 'focusStaggered', 'finishLow', 'advanceAttack'],
    C: ['healWounded', 'shatterCrystal', 'focusStaggered', 'finishLow', 'advanceAttack'],
  },
  slayer: {
    name: 'Aggressive Slayer',
    F: ['coatWeapon', 'focusStaggered', 'finishLow', 'breakWall', 'advanceAttack'],
    W: ['focusStaggered', 'igniteOil', 'finishLow', 'advanceAttack'],
    R: ['coatWeapon', 'focusStaggered', 'finishLow', 'advanceAttack'],
    C: ['focusStaggered', 'finishLow', 'healWounded', 'advanceAttack'],
  },
  guardian: {
    name: 'Guardian Support',
    F: ['shatterCrystal', 'breakWall', 'pushChasm', 'healWounded', 'advanceAttack'],
    W: ['sparkWet', 'igniteOil', 'focusStaggered', 'advanceAttack'],
    R: ['shatterCrystal', 'pushChasm', 'finishLow', 'advanceAttack'],
    C: ['healWounded', 'shatterCrystal', 'finishLow', 'advanceAttack'],
  },
};

function buildSlotList(ids) {
  const all = Object.keys(GAMBIT_RULES);
  const enabled = new Set(ids);
  return [
    ...ids.filter((id) => GAMBIT_RULES[id]).map((id) => ({ id, on: true })),
    ...all.filter((id) => !enabled.has(id)).map((id) => ({ id, on: false })),
  ];
}

export function defaultGambits(preset = 'tactician') {
  const p = GAMBIT_PRESETS[preset] ?? GAMBIT_PRESETS.tactician;
  return {
    F: buildSlotList(p.F),
    W: buildSlotList(p.W),
    R: buildSlotList(p.R),
    C: buildSlotList(p.C),
  };
}

export function loadGambits() {
  const base = defaultGambits('tactician');
  try {
    if (typeof localStorage === 'undefined') return base;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const out = {};
    for (const slot of ['F', 'W', 'R', 'C']) {
      if (Array.isArray(parsed?.[slot])) {
        const seen = new Set();
        const cleaned = parsed[slot]
          .filter((r) => r && GAMBIT_RULES[r.id] && !seen.has(r.id) && seen.add(r.id))
          .map((r) => ({ id: r.id, on: Boolean(r.on) }));
        for (const id of Object.keys(GAMBIT_RULES)) {
          if (!seen.has(id)) cleaned.push({ id, on: false });
        }
        out[slot] = cleaned;
      } else {
        out[slot] = base[slot];
      }
    }
    return out;
  } catch {
    return base;
  }
}

export function saveGambits(g) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(g));
  } catch { /* private mode */ }
  return g;
}

function attackCmd(game, u, target) {
  const atk = game.bestAttack(u, target);
  if (!atk || game.attackProblem(u, target, atk)) return null;
  const idx = u.attacks.indexOf(atk);
  if (idx < 0) return null;
  return { type: 'attack', target: unitRef(game, target), attack: idx };
}

function stepToward(game, u, target) {
  if ((u.movesLeft ?? 0) <= 0) return null;
  const dests = game.destinations(u);
  if (!dests.length) return null;
  const curD = gridDistance(u, target);
  const best = [...dests]
    .map((t) => ({ t, d: gridDistance(t, target) }))
    .filter((x) => x.d < curD)
    .sort((a, b) => a.d - b.d)[0];
  return best ? { type: 'move', x: best.t.x, z: best.t.z } : null;
}

/**
 * Evaluate the active hero's configured FFXII Gambit priority list and return the next
 * legal command `{ cmd, rule }` (or `{ cmd: { type: 'end' }, rule: null }` when finished).
 */
export function chooseGambitStep(game, unit, gambits = loadGambits(), { unseen = () => false } = {}) {
  if (!game || game.over || !unit?.alive || game.current !== unit) return null;
  const slotList = (gambits?.[unit.slot] ?? defaultGambits()[unit.slot] ?? []).filter((r) => r.on);
  const foes = game.enemiesOf(unit).filter((f) => f.alive && !unseen(f));

  for (const item of slotList) {
    const rule = GAMBIT_RULES[item.id];
    if (!rule) continue;

    if (item.id === 'healWounded') {
      const hurt = game.living('heroes')
        .filter((h) => !h.servant && h.hp / h.maxHp < 0.45)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) {
        if (unit.spells?.includes('healingWord') && !game.spellProblem(unit, 'healingWord', hurt)) {
          return { cmd: { type: 'spell', id: 'healingWord', unit: unitRef(game, hurt) }, rule };
        }
        if (unit.spells?.includes('cureWounds') && !game.spellProblem(unit, 'cureWounds', hurt)) {
          return { cmd: { type: 'spell', id: 'cureWounds', unit: unitRef(game, hurt) }, rule };
        }
        if (hurt === unit && !game.actionProblem(unit, 'potion')) {
          return { cmd: { type: 'action', id: 'potion' }, rule };
        }
      }
    }

    if (item.id === 'shatterCrystal') {
      for (const p of game.grid.props.values()) {
        if (p.kind === 'phylactery' && !p.used && !game.shrineProblem(unit, p.x, p.z)) {
          return { cmd: { type: 'shrine', x: p.x, z: p.z }, rule };
        }
      }
    }

    if (item.id === 'pushChasm') {
      for (const f of foes) {
        if (!game.shoveProblem(unit, f, true)) {
          const to = game.pushTo(unit, f);
          if (to?.fall) return { cmd: { type: 'shove', target: unitRef(game, f), push: true }, rule };
        }
      }
    }

    if (item.id === 'breakWall') {
      for (const f of foes) {
        if (game.shieldWalled?.(f) && !game.shoveProblem(unit, f, true)) {
          return { cmd: { type: 'shove', target: unitRef(game, f), push: true }, rule };
        }
      }
    }

    if (item.id === 'coatWeapon') {
      if (!unit.coating && (unit.coatings ?? 0) > 0 && !game.coatProblem?.(unit, 'spark')) {
        const wetFoe = foes.some((f) => game.grid.water.has(key(f.x, f.z)));
        const id = wetFoe ? 'spark' : 'frost';
        return { cmd: { type: 'coat', id }, rule };
      }
    }

    if (item.id === 'sparkWet') {
      const wet = foes.find((f) => game.grid.water.has(key(f.x, f.z)));
      if (wet) {
        const cmd = attackCmd(game, unit, wet);
        if (cmd) return { cmd, rule };
      }
    }

    if (item.id === 'igniteOil') {
      const oily = foes.find((f) => game.grease?.has(key(f.x, f.z)));
      if (oily) {
        for (const sp of ['burningHands', 'fireball', 'scorchingRay']) {
          if (unit.spells?.includes(sp) && !game.spellProblem(unit, sp, { x: oily.x, z: oily.z })) {
            return { cmd: { type: 'spell', id: sp, x: oily.x, z: oily.z }, rule };
          }
        }
      }
    }

    if (item.id === 'focusStaggered') {
      const stag = foes.find((f) => f.staggered > 0);
      if (stag) {
        const cmd = attackCmd(game, unit, stag);
        if (cmd) return { cmd, rule };
        const mv = stepToward(game, unit, stag);
        if (mv) return { cmd: mv, rule };
      }
    }

    if (item.id === 'finishLow') {
      const low = [...foes].filter((f) => f.hp <= 8).sort((a, b) => a.hp - b.hp)[0];
      if (low) {
        const cmd = attackCmd(game, unit, low);
        if (cmd) return { cmd, rule };
      }
    }

    if (item.id === 'advanceAttack') {
      const nearest = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b))[0];
      if (nearest) {
        const cmd = attackCmd(game, unit, nearest);
        if (cmd) return { cmd, rule };
        const mv = stepToward(game, unit, nearest);
        if (mv) return { cmd: mv, rule };
      }
    }
  }

  return { cmd: { type: 'end' }, rule: null };
}
