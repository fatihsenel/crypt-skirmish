// Mercenary Contracts at Camp ("Tavern Board").
// Hire a 1-room specialist ally with campaign Gold; deploys alongside your 4-hero warband
// and executes a signature tactical support strike every round!

const gridDistance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

function rollSum(count, sides, bonus, rng = Math.random) {
  let total = bonus;
  for (let i = 0; i < count; i++) total += 1 + Math.floor(rng() * sides);
  return total;
}

export const MERC_KEY = 'crypt-skirmish:mercenary';

export const MERCENARIES = Object.freeze([
  {
    id: 'sapper',
    name: 'Dwarven Sapper',
    title: 'Demolitions Specialist',
    icon: '💣',
    accent: '#f97316',
    cost: 25,
    effect: '1d8+2 fire charge + -2 Poise each round',
    desc: 'Lobs black-powder satchels into enemy clusters every round, chipping Poise and cracking cover.',
  },
  {
    id: 'marksman',
    name: 'Elven Overwatch',
    title: 'Longbow Sharpshooter',
    icon: '🏹',
    accent: '#4ade80',
    cost: 30,
    effect: '1d10+3 piercing snipe (lowest-HP foe)',
    desc: 'Picks off wounded or distant enemies from the rafters every round, ignoring half cover.',
  },
  {
    id: 'golem',
    name: 'Runed Stone Golem',
    title: 'Arcane Bulwark',
    icon: '🗿',
    accent: '#38bdf8',
    cost: 35,
    effect: '+8 Temp HP ward + 1d8+2 slam each round',
    desc: 'Shields your most-injured hero with runic stone plating while slamming the nearest foe.',
  },
  {
    id: 'hexblade',
    name: 'Shadow Hexblade',
    title: 'Occult Duelist',
    icon: '🗡',
    accent: '#c084fc',
    cost: 40,
    effect: '2d6 necrotic + -2 Poise + +10% Momentum',
    desc: 'Curses the strongest enemy on the board each round and feeds +10% Party Momentum.',
  },
]);

export function mercenaryById(id) {
  return MERCENARIES.find((m) => m.id === id) ?? null;
}

export function loadActiveMercenary(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const id = storage?.getItem?.(MERC_KEY);
    return id && mercenaryById(id) ? id : null;
  } catch {
    return null;
  }
}

export function saveActiveMercenary(id, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const valid = id && mercenaryById(id) ? id : null;
  try {
    if (valid) storage?.setItem?.(MERC_KEY, valid);
    else storage?.removeItem?.(MERC_KEY);
  } catch { /* ignore */ }
  return valid;
}

/** Attempt to hire a mercenary contract using the campaign's gold. */
export function hireMercenary(id, gold, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const merc = mercenaryById(id);
  if (!merc) return { ok: false, reason: 'Unknown mercenary contract.' };
  const current = loadActiveMercenary(storage);
  if (current === merc.id) return { ok: false, reason: `${merc.name} is already under contract.` };
  const refund = current ? (mercenaryById(current)?.cost ?? 0) : 0;
  const available = (Number(gold) || 0) + refund;
  if (available < merc.cost) {
    return { ok: false, reason: `Need ${merc.cost} gold (you have ${available}g).` };
  }
  saveActiveMercenary(merc.id, storage);
  return { ok: true, merc, newGold: available - merc.cost, replaced: current };
}

/** Dismiss the active mercenary contract and refund their hiring fee. */
export function dismissMercenary(gold, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const current = loadActiveMercenary(storage);
  if (!current) return { ok: false, newGold: Number(gold) || 0 };
  const refund = mercenaryById(current)?.cost ?? 0;
  saveActiveMercenary(null, storage);
  return { ok: true, refund, newGold: (Number(gold) || 0) + refund };
}

/** Execute the hired mercenary's signature tactical action at the start of a combat round. */
export function executeMercenaryTurn(game, mercId) {
  const merc = mercenaryById(mercId);
  if (!game || game.over || !merc) return null;
  const foes = game.units.filter((u) => u.alive && u.team === 'monsters' && !u.corpse);
  const heroes = game.units.filter((u) => u.alive && u.team === 'heroes' && !u.servant);
  if (!foes.length || !heroes.length) return null;

  const lead = heroes[0];
  let target = foes[0];
  let damage = 0;
  let wardTarget = null;
  let wardAmount = 0;
  let momentumGain = 0;

  const prevCause = game.cause;
  const prevVia = game.via;
  game.cause = merc.name;

  if (merc.id === 'sapper') {
    // Target foe with most adjacent foes (cluster)
    target = [...foes].sort((a, b) => {
      const ca = foes.filter((f) => gridDistance(a, f) <= 1).length;
      const cb = foes.filter((f) => gridDistance(b, f) <= 1).length;
      return cb - ca || a.hp - b.hp;
    })[0];
    damage = rollSum(1, 8, 2, game.rng);
    game.via = 'fire';
    game.applyDamage(target, damage, lead);
    if (target.alive && typeof target.poise === 'number') target.poise = Math.max(0, target.poise - 2);
  } else if (merc.id === 'marksman') {
    target = [...foes].sort((a, b) => a.hp - b.hp)[0];
    damage = rollSum(1, 10, 3, game.rng);
    game.via = 'piercing';
    game.applyDamage(target, damage, lead);
  } else if (merc.id === 'golem') {
    wardTarget = [...heroes].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    wardAmount = 8;
    wardTarget.tempHp = Math.max(wardTarget.tempHp ?? 0, wardAmount);
    target = [...foes].sort((a, b) => gridDistance(wardTarget, a) - gridDistance(wardTarget, b))[0];
    damage = rollSum(1, 8, 2, game.rng);
    game.via = 'bludgeoning';
    game.applyDamage(target, damage, lead);
  } else if (merc.id === 'hexblade') {
    target = [...foes].sort((a, b) => b.hp - a.hp)[0];
    damage = rollSum(2, 6, 0, game.rng);
    game.via = 'necrotic';
    game.applyDamage(target, damage, lead);
    if (target.alive && typeof target.poise === 'number') target.poise = Math.max(0, target.poise - 2);
    momentumGain = 10;
    game.momentum = Math.min(100, (game.momentum ?? 0) + momentumGain);
  }

  game.cause = prevCause;
  game.via = prevVia;
  const ev = { merc, target, damage, wardTarget, wardAmount, momentumGain };
  game.emit?.('mercenary', ev);
  return ev;
}
