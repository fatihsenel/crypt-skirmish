// The Abyssal Spire — Endless Vertical Ascension + Weekly Mutators (RULES >= 18).
// Saved highest-floor progress, rotating weekly mutators, milestone Boss Floors every 5th floor,
// and Cloudflare Worker leaderboard integration (/spire & /spire-leaderboard).

import { LEVELS } from './maps.js';
import { weatherForFloor } from './weather.js';
import { LOSS_API, canUpload } from '../stats.js';

const STORE_KEY = 'crypt-skirmish:spire';

export const SPIRE_MUTATORS = [
  {
    id: 'volatile',
    name: 'Volatile Blood',
    icon: '💥',
    desc: 'Slain monsters detonate for 1d6 fire damage in 5 ft.',
    pacts: ['volatileCorpses'],
    weather: 'ashfall',
  },
  {
    id: 'stormfront',
    name: 'Raging Storm',
    icon: '⛈',
    desc: 'Permanent Thunderstorm weather with arcing water lightning.',
    pacts: ['staticAura'],
    weather: 'storm',
  },
  {
    id: 'glass',
    name: 'Glass Cannon',
    icon: '⚔',
    desc: 'Lethal tempo: heroes and monsters deal devastating burst damage.',
    pacts: ['glassCannon'],
    weather: 'none',
  },
  {
    id: 'shrines',
    name: 'Arcane Surge',
    icon: '✦',
    desc: 'Every Spire floor surges with an Arcane Obelisk, Floodgate, and Blood Shrine.',
    pacts: ['arcaneOverload'],
    weather: 'blizzard',
  },
  {
    id: 'bloodmoon',
    name: 'Crimson Eclipse',
    icon: '🩸',
    desc: 'Blood Moon eclipse: melee attacks deal +2 damage & kills restore 3 HP.',
    pacts: ['bloodlust'],
    weather: 'bloodmoon',
  },
];

const BOSS_IDS = ['crypt', 'sanctum', 'hoard'];
const NORMAL_IDS = LEVELS.map((l) => l.id).filter((id) => !BOSS_IDS.includes(id));

/** Return the active weekly Spire Mutator (deterministic by ISO week key). */
export function weeklyMutator(weekKeyStr = '2026-W52') {
  let h = 0;
  for (let i = 0; i < weekKeyStr.length; i++) h = (h * 31 + weekKeyStr.charCodeAt(i)) | 0;
  return SPIRE_MUTATORS[Math.abs(h) % SPIRE_MUTATORS.length];
}

/** Build the room/level/weather/difficulty plan for a given Spire floor (1-based). */
export function spireFloorPlan(floor = 1, weekKeyStr = '2026-W52') {
  const f = Math.max(1, Math.floor(floor));
  const mutator = weeklyMutator(weekKeyStr);
  const isBoss = f % 5 === 0;
  const pool = isBoss ? BOSS_IDS : NORMAL_IDS;
  const nodeId = pool[(f - 1) % pool.length];
  const partyLevel = Math.min(8, 3 + Math.floor((f - 1) / 2));
  const tier = Math.floor((f - 1) / 3);
  const weather = mutator.weather !== 'none' ? mutator.weather : weatherForFloor(f * 13, f);
  return {
    floor: f,
    isBoss,
    nodeId,
    partyLevel,
    tier,
    mutator,
    weather,
    pacts: [...mutator.pacts],
  };
}

export function loadSpire() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return { highestFloor: 0, currentFloor: 1, totalClears: 0 };
    const p = JSON.parse(raw);
    return {
      highestFloor: Math.max(0, Math.floor(Number(p?.highestFloor ?? 0))),
      currentFloor: Math.max(1, Math.floor(Number(p?.currentFloor ?? 1))),
      totalClears: Math.max(0, Math.floor(Number(p?.totalClears ?? 0))),
    };
  } catch {
    return { highestFloor: 0, currentFloor: 1, totalClears: 0 };
  }
}

export function saveSpire(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

export function recordSpireClear(floor) {
  const st = loadSpire();
  const next = {
    highestFloor: Math.max(st.highestFloor, floor),
    currentFloor: floor + 1,
    totalClears: st.totalClears + 1,
  };
  return saveSpire(next);
}

/** Fetch live Abyssal Spire leaderboard from the Cloudflare Worker. */
export async function fetchSpireBoard(period, { fetchFn = fetch } = {}) {
  if (!LOSS_API) return [];
  try {
    const res = await fetchFn(`${LOSS_API}/spire-leaderboard?period=${encodeURIComponent(period)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.entries) ? data.entries : [];
  } catch {
    return [];
  }
}

/** Submit a Spire floor milestone to the Cloudflare Worker. */
export async function submitSpireFloor(payload, { fetchFn = fetch, allowed = canUpload() } = {}) {
  if (!allowed || !LOSS_API) return false;
  try {
    const res = await fetchFn(`${LOSS_API}/spire`, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'text/plain' },
    });
    return res.ok;
  } catch {
    return false;
  }
}
