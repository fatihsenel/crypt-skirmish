// Artifact Sets & Awakened (+1) Relic Evolution (Item 3, RULES >= 22).
// Groups existing relics into 4 themed 2-piece sets and lets players spend Runeshards to
// permanently Awaken (+1) relics for empowered passives.

const STORE_KEY = 'crypt-skirmish:awakened-relics';

export const ARTIFACT_SETS = [
  {
    id: 'stormlord',
    name: "Stormlord's Regalia",
    icon: '⚡',
    color: '#60c8ff',
    relics: ['stormRod', 'horn'],
    bonus2: '+2 weapon & spell damage and +10% starting Party Momentum.',
  },
  {
    id: 'cinder',
    name: 'Cinder Sovereign',
    icon: '🔥',
    color: '#ff8a3d',
    relics: ['tinderbox', 'thread'],
    bonus2: '+2 fire/weapon damage and +1 bonus Oil Flask per hero.',
  },
  {
    id: 'frostspire',
    name: 'Frostspire Pact',
    icon: '❄',
    color: '#a8e6ff',
    relics: ['scale', 'cryoLens'],
    bonus2: '+1 AC and +8 temporary HP for every hero at fight start.',
  },
  {
    id: 'crimson',
    name: 'Crimson Oath',
    icon: '🩸',
    color: '#ff5c77',
    relics: ['phylactery', 'jar'],
    bonus2: '+10 maximum HP for all heroes and +3 HP healed on every kill.',
  },
];

export const AWAKEN_COST = 30;

/** Return active 2-piece Artifact Set IDs given a run's equipped relics. */
export function activeArtifactSets(relics = []) {
  const owned = new Set(relics ?? []);
  return ARTIFACT_SETS.filter((s) => s.relics.every((id) => owned.has(id))).map((s) => s.id);
}

export function loadAwakenedRelics() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? [...new Set(arr)] : [];
  } catch {
    return [];
  }
}

export function saveAwakenedRelics(list) {
  const clean = [...new Set(list ?? [])];
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(clean));
  } catch { /* private mode */ }
  return clean;
}

export function awakenRelic(relicId, shards) {
  const cur = loadAwakenedRelics();
  if (cur.includes(relicId)) return { ok: true, cost: 0, list: cur };
  if (shards < AWAKEN_COST) return { ok: false, reason: `Need ${AWAKEN_COST} Runeshards`, list: cur };
  const next = saveAwakenedRelics([...cur, relicId]);
  return { ok: true, cost: AWAKEN_COST, list: next };
}
