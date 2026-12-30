// Crypt Nemesis System (RULES >= 25).
// Monsters that down a hero or defeat a party get promoted into persistent named Rivals
// with trophy traits and grudge counts, ambushing future runs for a rich Vengeance Bounty.

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const STORE_KEY = 'crypt-skirmish:nemesis';

export const NEMESIS_TRAITS = {
  bloodiedFury: {
    id: 'bloodiedFury',
    name: 'Bloodied Fury',
    icon: '🩸',
    desc: '+3 damage while at or below 50% HP.',
  },
  ironHide: {
    id: 'ironHide',
    name: 'Iron Hide',
    icon: '🛡',
    desc: '+2 AC and +10 max HP.',
  },
  hexWard: {
    id: 'hexWard',
    name: 'Hex-Warded',
    icon: '🔮',
    desc: '+12 Temp HP at fight start & immune to Rattled.',
  },
  swiftStalker: {
    id: 'swiftStalker',
    name: 'Swift Stalker',
    icon: '⚡',
    desc: '+10 ft speed and +4 initiative.',
  },
};

export const NEMESIS_TRAIT_LIST = Object.values(NEMESIS_TRAITS);

const NAMES = ['Krag', 'Vexra', 'Durnak', 'Morvath', 'Skarn', 'Zelith', 'Gorgul', 'Hesk'];
export const NEMESIS_TITLES = [
  'the Hero-Bane',
  'the Unburnt',
  'the Skull-Taker',
  'the Oath-Eater',
  'the Grave-Born',
  'the Relentless',
];

function defaultState() {
  return { active: [], slain: [], huntEnabled: true };
}

export function loadNemesisState() {
  try {
    if (typeof localStorage === 'undefined') return defaultState();
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const p = JSON.parse(raw);
    return {
      active: Array.isArray(p?.active) ? p.active : [],
      slain: Array.isArray(p?.slain) ? p.slain : [],
      huntEnabled: p?.huntEnabled !== false,
    };
  } catch {
    return defaultState();
  }
}

export function saveNemesisState(state) {
  const clean = {
    active: (state?.active ?? []).slice(0, 6),
    slain: (state?.slain ?? []).slice(0, 20),
    huntEnabled: state?.huntEnabled !== false,
  };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(clean));
  } catch { /* private mode */ }
  return clean;
}

export function toggleNemesisHunt(enabled) {
  const st = loadNemesisState();
  st.huntEnabled = Boolean(enabled);
  return saveNemesisState(st);
}

export function dismissNemesis(id) {
  const st = loadNemesisState();
  st.active = st.active.filter((n) => n.id !== id);
  return saveNemesisState(st);
}

export function getActiveNemesis() {
  const st = loadNemesisState();
  if (!st.huntEnabled || !st.active.length) return null;
  return st.active[0];
}

export function spawnNemesisRival(seed = Date.now(), baseCls = 'Hobgoblin', code = 'h') {
  const h = Math.abs(hash(String(seed)));
  const first = NAMES[h % NAMES.length];
  const title = NEMESIS_TITLES[(h >>> 4) % NEMESIS_TITLES.length];
  const trait = NEMESIS_TRAIT_LIST[(h >>> 8) % NEMESIS_TRAIT_LIST.length];
  const nem = {
    id: `nem-${h.toString(36)}`,
    fullName: `${first} ${title}`,
    baseCls,
    code,
    traitId: trait.id,
    grudges: 1,
    slainHero: null,
    createdAt: Date.now(),
  };
  const st = loadNemesisState();
  const existing = st.active.find((n) => n.fullName === nem.fullName);
  if (existing) {
    existing.grudges++;
    saveNemesisState(st);
    return existing;
  }
  st.active.unshift(nem);
  saveNemesisState(st);
  return nem;
}

/** Promote a killer monster from a finished fight (or downed hero) into a persistent Rival. */
export function promoteNemesisFromFight(game) {
  if (!game || game.rules < 25) return { promoted: false, nemesis: null };
  const downBlow = [...(game.blows ?? [])].reverse().find((b) => b.down && b.by);
  if (!downBlow && game.over !== 'defeat') return { promoted: false, nemesis: null };

  const killer = downBlow
    ? game.units?.find((u) => u.id === downBlow.byId && u.team === 'monsters')
    : game.living?.('monsters')?.[0];
  if (!killer) return { promoted: false, nemesis: null };

  const st = loadNemesisState();
  if (killer.nemesis) {
    const found = st.active.find((n) => n.id === killer.nemesis.id);
    if (found) {
      found.grudges = (found.grudges ?? 1) + 1;
      saveNemesisState(st);
      return { promoted: true, nemesis: found };
    }
  }

  const nem = spawnNemesisRival(`${killer.name}-${game.round}-${killer.id}`, killer.cls ?? killer.name, killer.code ?? 'g');
  const latest = loadNemesisState();
  const entry = latest.active.find((n) => n.id === nem.id);
  if (entry && downBlow?.to) {
    entry.slainHero = downBlow.to;
    saveNemesisState(latest);
    return { promoted: true, nemesis: entry };
  }
  return { promoted: true, nemesis: nem };
}

/** Transform the strongest matching non-boss living monster into the active Crypt Nemesis. */
export function applyNemesisToFight(game, nemesis) {
  if (!game || game.rules < 25 || !nemesis) return null;
  const candidates = game.living('monsters').filter((m) => !m.boss && !m.swarm && !m.nemesis);
  if (!candidates.length) return null;
  const target = candidates.find((m) => m.code === nemesis.code)
    ?? [...candidates].sort((a, b) => b.maxHp - a.maxHp || a.id - b.id)[0];
  if (!target) return null;

  target.nemesis = { ...nemesis };
  target.name = nemesis.fullName;
  target.leader = true;
  if (nemesis.traitId === 'ironHide') {
    target.ac += 2;
    target.maxHp += 10;
    target.hp = target.maxHp;
  } else if (nemesis.traitId === 'hexWard') {
    target.tempHp = Math.max(target.tempHp ?? 0, 12);
    target.immune = [...new Set([...(target.immune ?? []), 'rattled'])];
  } else if (nemesis.traitId === 'swiftStalker') {
    target.speed = (target.speed ?? 6) + 2;
    target.initBonus = (target.initBonus ?? 0) + 4;
  }
  return target;
}

/** Claim Vengeance Bounty after slaying an active Nemesis. */
export function claimNemesisVengeance(nemesisId) {
  const st = loadNemesisState();
  const idx = st.active.findIndex((n) => n.id === nemesisId);
  if (idx === -1) return { ok: false, nemesis: null, reward: null };
  const [nem] = st.active.splice(idx, 1);
  st.slain.unshift({ ...nem, slainAt: Date.now() });
  saveNemesisState(st);
  return {
    ok: true,
    nemesis: nem,
    reward: { gold: 75, shards: 35, seasonXp: 250 },
  };
}
