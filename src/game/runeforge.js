// The Runeforge — Persistent Elemental Weapon & Armor Rune Socketing (RULES >= 18).
// Players earn Runeshards from clearing rooms, Gauntlet runs, Champion Trials, and Spire floors,
// then forge & socket runes onto any of the 4 hero slots (F, W, R, C).

const STORE_KEY = 'crypt-skirmish:runeforge';

export const RUNES = {
  frostbite: {
    id: 'frostbite',
    name: 'Frostbite Edge',
    icon: '❄',
    element: 'cold',
    cost: 20,
    desc: '+2 cold damage on weapon hits and chills wet targets.',
  },
  voltaic: {
    id: 'voltaic',
    name: 'Voltaic Sigil',
    icon: '⚡',
    element: 'lightning',
    cost: 25,
    desc: '+2 spell damage; spells hitting wet foes spark +3 bonus lightning.',
  },
  embercore: {
    id: 'embercore',
    name: 'Embercore',
    icon: '🔥',
    element: 'fire',
    cost: 25,
    desc: '+2 fire damage on attacks & spells.',
  },
  vampiric: {
    id: 'vampiric',
    name: 'Vampiric Ward',
    icon: '🩸',
    element: 'blood',
    cost: 30,
    desc: 'Restore 4 HP whenever this hero lands a killing blow.',
  },
  galestep: {
    id: 'galestep',
    name: 'Gale Step',
    icon: '🌪',
    element: 'wind',
    cost: 20,
    desc: '+10 ft movement speed and +2 initiative.',
  },
  bastion: {
    id: 'bastion',
    name: 'Bastion Glyph',
    icon: '🛡',
    element: 'ward',
    cost: 35,
    desc: '+1 AC and begin every fight with +6 temporary HP.',
  },
};

export const RUNE_LIST = Object.values(RUNES);

export function defaultRuneforge() {
  return {
    shards: 50, // starter shards so players can immediately forge & socket their first rune
    unlocked: ['frostbite'],
    sockets: { F: 'frostbite', W: null, R: null, C: null },
  };
}

export function loadRuneforge() {
  const base = defaultRuneforge();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const unlocked = Array.isArray(parsed?.unlocked)
      ? [...new Set(parsed.unlocked.filter((id) => RUNES[id]))]
      : base.unlocked;
    const sockets = { ...base.sockets };
    for (const slot of ['F', 'W', 'R', 'C']) {
      const id = parsed?.sockets?.[slot];
      sockets[slot] = id && RUNES[id] && unlocked.includes(id) ? id : null;
    }
    return {
      shards: Math.max(0, Math.floor(Number(parsed?.shards ?? base.shards))),
      unlocked,
      sockets,
    };
  } catch {
    return base;
  }
}

export function saveRuneforge(state) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch { /* private mode */ }
  return state;
}

/** Award Runeshards after a cleared room, Spire floor, or Champion Trial. */
export function grantRuneshards(amount = 15) {
  const st = loadRuneforge();
  st.shards += Math.max(0, Math.floor(amount));
  return saveRuneforge(st);
}

/** Forge (unlock) a rune by spending Runeshards. */
export function forgeRune(state, runeId) {
  const r = RUNES[runeId];
  if (!r) return { ok: false, reason: 'Unknown rune', state };
  if (state.unlocked.includes(runeId)) return { ok: true, state };
  if (state.shards < r.cost) return { ok: false, reason: `Need ${r.cost} Runeshards`, state };
  const next = {
    ...state,
    shards: state.shards - r.cost,
    unlocked: [...state.unlocked, runeId],
  };
  saveRuneforge(next);
  return { ok: true, state: next };
}

/** Socket (or clear with null) an unlocked rune into hero slot F/W/R/C. */
export function socketRune(state, slot, runeId) {
  if (!['F', 'W', 'R', 'C'].includes(slot)) return state;
  if (runeId && (!RUNES[runeId] || !state.unlocked.includes(runeId))) return state;
  const next = {
    ...state,
    sockets: { ...state.sockets, [slot]: runeId || null },
  };
  return saveRuneforge(next);
}

/** Compact slot -> runeId map for passing into new Game(..., { runes }). */
export function activeRunesMap(state = loadRuneforge()) {
  return { ...(state?.sockets ?? {}) };
}
