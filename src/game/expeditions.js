// Guild Hall Expeditions — Dispatch bench heroes on contracts for Runeshards & supplies.

const STORE_KEY = 'crypt-skirmish:expeditions';

export const EXPEDITIONS = [
  {
    id: 'runeshard_dig',
    name: 'Runeshard Excavation',
    icon: '◆',
    durationSec: 25,
    baseOdds: 75,
    favored: ['W', 'S', 'D', 'K'],
    rewardShards: 25,
    desc: 'Delve into collapsed crystal veins to recover raw Runeshards for the Runeforge.',
  },
  {
    id: 'relic_smuggle',
    name: 'Vault Contraband Run',
    icon: '🗝',
    durationSec: 35,
    baseOdds: 70,
    favored: ['R', 'A', 'M', 'B'],
    rewardShards: 35,
    desc: 'Slip past crypt patrols to extract rare vault caches and Runeshards.',
  },
  {
    id: 'vanguard_sweep',
    name: 'Catacomb Perimeter Sweep',
    icon: '⚔',
    durationSec: 20,
    baseOdds: 80,
    favored: ['F', 'P', 'Z', 'C'],
    rewardShards: 20,
    desc: 'Clear flanking tunnels to secure bonus Runeshards and battle intel.',
  },
];

export const ROSTER_HEROES = [
  { code: 'F', name: 'Fighter',   role: 'Vanguard' },
  { code: 'P', name: 'Paladin',   role: 'Vanguard' },
  { code: 'Z', name: 'Barbarian', role: 'Vanguard' },
  { code: 'W', name: 'Wizard',    role: 'Arcanist' },
  { code: 'S', name: 'Sorcerer',  role: 'Arcanist' },
  { code: 'K', name: 'Warlock',   role: 'Arcanist' },
  { code: 'R', name: 'Rogue',     role: 'Skirmisher' },
  { code: 'A', name: 'Ranger',    role: 'Skirmisher' },
  { code: 'M', name: 'Monk',      role: 'Skirmisher' },
  { code: 'C', name: 'Cleric',    role: 'Support' },
  { code: 'D', name: 'Druid',     role: 'Support' },
  { code: 'B', name: 'Bard',      role: 'Support' },
];

export function expeditionOdds(exp, squadCodes = []) {
  const matches = squadCodes.filter((c) => exp.favored.includes(c)).length;
  return Math.min(98, exp.baseOdds + matches * 10);
}

export function loadExpeditions() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return { active: null, completed: 0 };
    const p = JSON.parse(raw);
    return { active: p?.active ?? null, completed: Math.max(0, Number(p?.completed ?? 0)) };
  } catch {
    return { active: null, completed: 0 };
  }
}

export function saveExpeditions(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

export function startExpedition(expId, squadCodes, now = Date.now()) {
  const exp = EXPEDITIONS.find((e) => e.id === expId);
  if (!exp || !squadCodes?.length) return { ok: false, state: loadExpeditions() };
  const st = loadExpeditions();
  st.active = {
    id: exp.id,
    squad: squadCodes.slice(0, 2),
    odds: expeditionOdds(exp, squadCodes),
    startedAt: now,
    endsAt: now + exp.durationSec * 1000,
  };
  return { ok: true, state: saveExpeditions(st) };
}

export function collectExpedition(now = Date.now(), rng = Math.random) {
  const st = loadExpeditions();
  if (!st.active) return { ok: false, reason: 'No active expedition', state: st };
  if (now < st.active.endsAt) return { ok: false, reason: 'Expedition still underway', state: st };
  const exp = EXPEDITIONS.find((e) => e.id === st.active.id);
  const roll = rng() * 100;
  const success = roll <= st.active.odds;
  const rewardShards = success ? (exp?.rewardShards ?? 20) : Math.floor((exp?.rewardShards ?? 20) / 2);
  st.active = null;
  if (success) st.completed += 1;
  saveExpeditions(st);
  return { ok: true, success, rewardShards, expName: exp?.name ?? 'Expedition', state: st };
}
