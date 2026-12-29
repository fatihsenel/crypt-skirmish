// 3D Crypt Companions ("Party Menagerie", Item 3, RULES >= 21).
// Equip 1 floating 3D companion that hovers alongside your squad, provides a passive aura,
// and performs an automatic tactical assist at the start of every round.

const STORE_KEY = 'crypt-skirmish:companions';

export const COMPANIONS = {
  emberDrake: {
    id: 'emberDrake',
    name: 'Ember Drake',
    icon: '🔥',
    color: 0xff7b29,
    hex: '#ff8a3d',
    cost: 0,
    aura: 'Party fire attacks deal +1 damage.',
    assist: 'Each round, breathes a 1d4+1 ember bolt at the nearest visible enemy.',
  },
  frostWisp: {
    id: 'frostWisp',
    name: 'Frost Wisp',
    icon: '❄',
    color: 0x7fd4ff,
    hex: '#7fd4ff',
    cost: 25,
    aura: 'Cold magic chills targets harder.',
    assist: 'Each round, chills a visible enemy (-10 ft speed) for 1d4 cold damage.',
  },
  shadowRaven: {
    id: 'shadowRaven',
    name: 'Shadow Raven',
    icon: '🪶',
    color: 0xc084fc,
    hex: '#c084fc',
    cost: 30,
    aura: 'Keen scout: accelerates Party Momentum.',
    assist: 'Each round, grants +10% Party Momentum and strikes a wounded foe for 1d4.',
  },
  clockworkBeetle: {
    id: 'clockworkBeetle',
    name: 'Clockwork Beetle',
    icon: '⚙',
    color: 0xf0cf7b,
    hex: '#f0cf7b',
    cost: 35,
    aura: 'Reinforces party ward plates.',
    assist: 'Each round, shields the most injured living hero with +4 temporary HP.',
  },
};

export const COMPANION_LIST = Object.values(COMPANIONS);

export function defaultCompanions() {
  return { unlocked: ['emberDrake'], active: 'emberDrake' };
}

export function loadCompanions() {
  const base = defaultCompanions();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return base;
    const p = JSON.parse(raw);
    const unlocked = Array.isArray(p?.unlocked)
      ? [...new Set(['emberDrake', ...p.unlocked.filter((id) => COMPANIONS[id])])]
      : base.unlocked;
    const active = p?.active === null ? null : (COMPANIONS[p?.active] && unlocked.includes(p.active) ? p.active : 'emberDrake');
    return { unlocked, active };
  } catch {
    return base;
  }
}

export function saveCompanions(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

export function unlockCompanion(id, shards) {
  const comp = COMPANIONS[id];
  const st = loadCompanions();
  if (!comp) return { ok: false, state: st };
  if (st.unlocked.includes(id)) return { ok: true, cost: 0, state: st };
  if (shards < comp.cost) return { ok: false, reason: `Need ${comp.cost} Runeshards`, state: st };
  st.unlocked.push(id);
  st.active = id;
  saveCompanions(st);
  return { ok: true, cost: comp.cost, state: st };
}

export function equipCompanion(id) {
  const st = loadCompanions();
  if (id === null) {
    st.active = null;
    return saveCompanions(st);
  }
  if (!COMPANIONS[id] || !st.unlocked.includes(id)) return st;
  st.active = id;
  return saveCompanions(st);
}
