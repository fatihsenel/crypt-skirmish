// Community Dungeon Gallery (Cloudflare D1 + Curated Featured Maps).
// Lets players publish custom CRYPT- maps, browse community creations, upvote, and track clear rates.

import { encodeCryptCode, decodeCryptCode, validateBlueprint } from './dungeonForge.js';
import { LOSS_API, canUpload } from '../stats.js';

const LOCAL_KEY = 'crypt-skirmish:community-maps';
const VOTES_KEY = 'crypt-skirmish:community-votes';

function makeFeatured(id, name, author, partyLevel, weather, upvotes, plays, clears, rows) {
  const bp = { name, partyLevel, weather, rows };
  return {
    id,
    name,
    author,
    partyLevel,
    weather,
    upvotes,
    plays,
    clears,
    featured: true,
    code: encodeCryptCode(bp),
  };
}

export const FEATURED_COMMUNITY_MAPS = [
  makeFeatured('feat-twin-chasms', 'The Twin Chasms', 'Varek', 4, 'none', 28, 64, 46, [
    '#############',
    '#..__...__..#',
    '#.F__...__o.#',
    '#.W..*.*..h.#',
    '#.R.......g.#',
    '#.C__...__s.#',
    '#..__...__.$#',
    '#..........>#',
    '#############',
  ]),
  makeFeatured('feat-storm-vault', 'Storm-Flooded Vault', 'Ilsa', 5, 'storm', 23, 52, 34, [
    '#############',
    '#..~~~~~~~..#',
    '#.F~~|.|~~g.#',
    '#.W~~~~~~~f.#',
    '#.R~~&.&~~o.#',
    '#.C~~~~~~~g.#',
    '#..~~~~~~~.$#',
    '#..........>#',
    '#############',
  ]),
  makeFeatured('feat-ritual-ring', 'Cultist Ritual Ring', 'Maela', 5, 'bloodmoon', 19, 41, 22, [
    '#############',
    '#...|...|...#',
    '#.F..*.*..h.#',
    '#.W..&.&..n.#',
    '#.R.......h.#',
    '#.C..*.*..f.#',
    '#...|...|..$#',
    '#..........>#',
    '#############',
  ]),
  makeFeatured('feat-powder-ambush', 'Powder Keg Ambush', 'Wren', 4, 'ashfall', 16, 38, 29, [
    '#############',
    '#....&.&....#',
    '#.F..g*g..o.#',
    '#.W..&.&..g.#',
    '#.R....^..s.#',
    '#.C..=|=..g.#',
    '#..........$#',
    '#..........>#',
    '#############',
  ]),
];

export function loadLocalPublished() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveLocalPublished(list) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 20)));
  } catch { /* private mode */ }
}

function loadVotes() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(VOTES_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function hasVoted(id) {
  return Boolean(loadVotes()[String(id)]);
}

function markVoted(id) {
  const v = loadVotes();
  v[String(id)] = true;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(VOTES_KEY, JSON.stringify(v));
  } catch { /* private mode */ }
}

/** Fetch live Cloudflare D1 community maps and merge with local published + featured maps. */
export async function fetchCommunityMaps({ fetchFn = typeof fetch === 'function' ? fetch : null } = {}) {
  let remote = [];
  if (LOSS_API && fetchFn) {
    try {
      const res = await fetchFn(`${LOSS_API}/custom-maps`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.maps)) {
          remote = data.maps
            .filter((m) => typeof m?.code === 'string' && decodeCryptCode(m.code))
            .map((m) => ({
              id: `d1-${m.id}`,
              d1Id: m.id,
              name: String(m.name || 'Community Crypt'),
              author: String(m.author || 'Wanderer'),
              code: m.code,
              partyLevel: Number(m.party_level ?? m.partyLevel ?? 4),
              weather: String(m.weather || 'none'),
              upvotes: Number(m.upvotes ?? 1),
              plays: Number(m.plays ?? 0),
              clears: Number(m.clears ?? 0),
            }));
        }
      }
    } catch { /* offline fallback */ }
  }

  const byCode = new Map();
  for (const m of [...remote, ...loadLocalPublished(), ...FEATURED_COMMUNITY_MAPS]) {
    if (!byCode.has(m.code)) byCode.set(m.code, m);
  }
  return [...byCode.values()].sort((a, b) => (b.upvotes ?? 0) - (a.upvotes ?? 0));
}

/** Validate and publish a custom blueprint to local gallery & Cloudflare D1. */
export async function publishCommunityMap(bp, author = 'Wanderer', { fetchFn = typeof fetch === 'function' ? fetch : null, allowed = canUpload() } = {}) {
  const v = validateBlueprint(bp);
  if (!v.ok) return { ok: false, reason: v.errors[0] };
  const code = encodeCryptCode(bp);
  const entry = {
    id: `local-${Date.now().toString(36)}`,
    name: String(bp.name || 'Custom Crypt').slice(0, 28),
    author: String(author || 'Wanderer').slice(0, 18),
    code,
    partyLevel: Math.max(3, Math.min(8, Number(bp.partyLevel) || 4)),
    weather: bp.weather || 'none',
    upvotes: 1,
    plays: 0,
    clears: 0,
  };
  const local = loadLocalPublished().filter((m) => m.code !== code);
  local.unshift(entry);
  saveLocalPublished(local);

  let synced = false;
  if (allowed && LOSS_API && fetchFn) {
    try {
      const res = await fetchFn(`${LOSS_API}/custom-maps`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          name: entry.name,
          author: entry.author,
          code: entry.code,
          partyLevel: entry.partyLevel,
          weather: entry.weather,
        }),
      });
      synced = res.ok;
    } catch { /* stay saved locally */ }
  }
  return { ok: true, entry, synced };
}

/** Upvote a community map once per browser and sync to D1 if live. */
export async function upvoteCommunityMap(map, { fetchFn = typeof fetch === 'function' ? fetch : null, allowed = canUpload() } = {}) {
  if (!map?.id || hasVoted(map.id)) return { ok: false, already: true };
  markVoted(map.id);
  const local = loadLocalPublished();
  const hit = local.find((m) => m.id === map.id || m.code === map.code);
  if (hit) {
    hit.upvotes = (hit.upvotes ?? 1) + 1;
    saveLocalPublished(local);
  }
  if (allowed && LOSS_API && fetchFn && map.d1Id) {
    try {
      await fetchFn(`${LOSS_API}/custom-maps/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ id: map.d1Id }),
      });
    } catch { /* local vote kept */ }
  }
  return { ok: true };
}

/** Report a playtest completion/attempt on a community map to update clear-rate stats. */
export async function reportCommunityMapResult(map, won, { fetchFn = typeof fetch === 'function' ? fetch : null, allowed = canUpload() } = {}) {
  if (!map) return false;
  const local = loadLocalPublished();
  const hit = local.find((m) => m.id === map.id || m.code === map.code);
  if (hit) {
    hit.plays = (hit.plays ?? 0) + 1;
    if (won) hit.clears = (hit.clears ?? 0) + 1;
    saveLocalPublished(local);
  }
  if (allowed && LOSS_API && fetchFn && map.d1Id) {
    try {
      await fetchFn(`${LOSS_API}/custom-maps/result`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ id: map.d1Id, won: Boolean(won) }),
      });
    } catch { /* ignore offline */ }
  }
  return true;
}
