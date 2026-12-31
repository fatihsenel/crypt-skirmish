// Daily & weekly leaderboard scores and fallen-hero echoes, backed by the same Cloudflare Worker
// as lost fights (worker/). Uploads follow the same privacy rules as play stats (canUpload).

import { LOSS_API, canUpload } from './stats.js';
import { steamBridge } from './steam/bridge.js';

export const CALLSIGN_KEY = 'crypt-skirmish:callsign';
export const DEFAULT_CALLSIGN = 'Wanderer';

/** Keep only letters, digits, spaces and _.'-, up to 18 characters (matches the Worker's check). */
export function cleanCallsign(raw) {
  const s = String(raw ?? '')
    .replace(/[^\p{L}\p{N} _.'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18)
    .trim();
  return s || DEFAULT_CALLSIGN;
}

/** The player's leaderboard name, or 'Wanderer' if none was set. */
export function loadCallsign() {
  try { return cleanCallsign(localStorage.getItem(CALLSIGN_KEY)); } catch { return DEFAULT_CALLSIGN; }
}

/** Save the player's leaderboard name and return the cleaned copy. */
export function saveCallsign(raw) {
  const name = cleanCallsign(raw);
  try {
    if (name === DEFAULT_CALLSIGN) localStorage.removeItem(CALLSIGN_KEY);
    else localStorage.setItem(CALLSIGN_KEY, name);
  } catch { /* storage blocked */ }
  return name;
}

/** Fetch the top runs for a daily or weekly crypt. Never throws. */
export async function fetchLeaderboard(mode, period, { fetchFn = fetch } = {}) {
  if (!LOSS_API) return { ok: false, scores: [] };
  try {
    const q = new URLSearchParams({ mode, period });
    const res = await fetchFn(`${LOSS_API}/leaderboard?${q}`);
    if (!res.ok) return { ok: false, scores: [] };
    const data = await res.json();
    return { ok: true, scores: Array.isArray(data?.scores) ? data.scores : [] };
  } catch {
    return { ok: false, scores: [] };
  }
}

/** Submit a won daily or weekly run to the leaderboard (and mirror to Steam Leaderboards on desktop). */
export function sendScore(payload, { fetchFn = fetch, allowed = canUpload() } = {}) {
  if (steamBridge.available && payload) {
    const computedScore = Number(payload.score ?? Math.max(100, 2000 - (Number(payload.rounds) || 0) * 50 - (Number(payload.downed) || 0) * 200 - (Number(payload.dmgTaken) || 0) * 5));
    steamBridge.submitLeaderboardScore(payload.mode || 'daily', computedScore, {
      period: payload.period,
      rounds: payload.rounds,
      downed: payload.downed,
    }).catch(() => {});
  }
  if (!allowed || !LOSS_API) return false;
  try {
    fetchFn(`${LOSS_API}/score`, {
      method: 'POST',
      body: JSON.stringify(payload),
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' }, // simple request: no preflight
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Fetch fallen-hero echoes for a daily or weekly crypt. Never throws. */
export async function fetchEchoes(mode, period, { fetchFn = fetch } = {}) {
  if (!LOSS_API) return [];
  try {
    const q = new URLSearchParams({ mode, period });
    const res = await fetchFn(`${LOSS_API}/echoes?${q}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.echoes) ? data.echoes : [];
  } catch {
    return [];
  }
}

/** Record where a hero fell in a lost daily or weekly crypt. */
export function sendEcho(payload, { fetchFn = fetch, allowed = canUpload() } = {}) {
  if (!allowed || !LOSS_API) return false;
  try {
    fetchFn(`${LOSS_API}/echo`, {
      method: 'POST',
      body: JSON.stringify(payload),
      keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
