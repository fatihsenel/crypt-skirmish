// Steam Next Fest Demo mode rules & gating (pure logic, safe in Node tests and browser).
// Activated either by building with `VITE_DEMO=1` (`npm run build:steam-demo`) or previewing with `?demo=1`.

import steamConfig from '../../steam.config.json' with { type: 'json' };

export const STEAM_APP_ID = Number(steamConfig.appId || 480);
export const STEAM_DEMO_APP_ID = Number(steamConfig.demoAppId || STEAM_APP_ID);
export const STEAM_STORE_URL = STEAM_APP_ID !== 480
  ? `https://store.steampowered.com/app/${STEAM_APP_ID}/`
  : (steamConfig.storeUrl || 'https://store.steampowered.com/');

/** Rooms playable in the Steam Next Fest Demo (full Act I through Morvath's Sanctum). */
export const DEMO_ROOMS = new Set([
  'crypt',
  'pilgrim',
  'warren',
  'ossuary',
  'chapel',
  'sanctum',
]);

/** Draft Gauntlet room cap in the Steam Next Fest Demo. */
export const DEMO_GAUNTLET_MAX_ROOMS = 3;

/** Full-game highlights displayed in the Wishlist modal. */
export const DEMO_FULL_FEATURES = [
  { icon: '🗺', title: 'All 6 Campaign Acts (22+ Rooms)', desc: 'Journey past Act I into the Catacombs, Barrow, Banshee Throne, Tomb & Dragon Hoard.' },
  { icon: '⚗', title: 'Relic Fusion & Mythic Raids', desc: 'Forge all 12 Mythic Hybrid Relics, tackle multi-phase World Boss Raids & Boss Rush.' },
  { icon: '🗼', title: 'Endless Spire & Dungeon Forge', desc: 'Climb infinite floor ladders, craft custom tactical arenas, and share replay codes.' },
  { icon: '☁', title: 'Steam Cloud, Deck Verified & 47 Achievements', desc: 'Cross-device Cloud saves, full Steam Deck controller prompts, and Rich Presence.' },
];

/**
 * Detect whether the app is running in Steam Next Fest Demo mode.
 * Checks Vite compile-time `VITE_DEMO=1` and URL `?demo=1` preview override.
 */
export function isSteamDemo(win = typeof window !== 'undefined' ? window : null, env = import.meta?.env) {
  if (env?.VITE_DEMO === '1' || env?.VITE_DEMO === 'true') return true;
  const search = win?.location?.search ?? '';
  if (/(?:^\?|&)demo=1(?:&|$)/.test(search)) return true;
  return false;
}

/**
 * Returns true if the given campaign node ID is locked behind the full Steam release in Demo mode.
 * Allows Act I rooms, scenes, and event choices on unlocked Act I nodes.
 */
export function isDemoRoomLocked(nodeId) {
  if (!nodeId) return false;
  if (nodeId === 'deep') return true;
  if (nodeId.startsWith('scene:')) return false;
  const base = nodeId.includes(':') ? nodeId.split(':')[0] : nodeId;
  return !DEMO_ROOMS.has(base);
}
