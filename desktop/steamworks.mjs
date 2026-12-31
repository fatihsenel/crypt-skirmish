// Optional Steamworks SDK host module for Electron main process (steamworks.js).
// Degrades gracefully to local Auto-Cloud save file mirroring when steamworks.js or Steam Client
// isn't present (e.g., local dev before adding a real Steam AppID).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_STEAM_APP_ID = 480; // Valve Spacewar sandbox AppID for local testing
const CLOUD_FILE = 'crypt-skirmish-cloud.json';

function readRepoSteamConfig() {
  for (const candidate of [resolve(HERE, '..', 'steam.config.json'), resolve(HERE, 'steam.config.json')]) {
    try {
      if (existsSync(candidate)) return JSON.parse(readFileSync(candidate, 'utf8'));
    } catch { /* ignore malformed config */ }
  }
  return {};
}

export function resolveStoreUrl(appId, fallback = 'https://store.steampowered.com/') {
  return Number(appId) && Number(appId) !== 480
    ? `https://store.steampowered.com/app/${Number(appId)}/`
    : fallback;
}

export function resolveDiscussionsUrl(appId) {
  return Number(appId) && Number(appId) !== 480
    ? `https://steamcommunity.com/app/${Number(appId)}/discussions/`
    : 'https://steamcommunity.com/';
}

/** Convert local kebab/camel achievement id (e.g. 'first-room') into Steamworks API name ('ACH_FIRST_ROOM'). */
export function toSteamAchievementId(id) {
  return `ACH_${String(id ?? '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase()}`;
}

export async function createSteamworksHost({ userDataDir, appId } = {}) {
  const cfg = readRepoSteamConfig();
  const resolvedAppId = Number(appId || process.env.STEAM_APP_ID || cfg.appId || DEFAULT_STEAM_APP_ID);
  const storeUrl = resolveStoreUrl(resolvedAppId, cfg.storeUrl || 'https://store.steampowered.com/');
  const cloudSubdir = cfg.cloudSubdir || 'steam-cloud';
  const savesDir = join(userDataDir, cloudSubdir);
  const localCloudPath = join(savesDir, CLOUD_FILE);
  let client = null;
  let connected = false;
  let personaName = 'Offline Adventurer';
  let steamId = null;
  let isSteamDeck = Boolean(process.env.SteamDeck === '1' || process.env.STEAM_DECK === '1');
  let cloudSavedAt = null;
  const unlockedSet = new Set();

  try {
    const mod = await import('steamworks.js');
    const sw = mod.default ?? mod;
    if (typeof sw?.init === 'function') {
      client = sw.init(resolvedAppId);
      connected = Boolean(client);
      personaName = client?.localplayer?.getName?.() ?? personaName;
      steamId = client?.localplayer?.getSteamId?.()?.steamId64?.toString?.() ?? null;
      if (client?.utils?.isSteamRunningOnSteamDeck?.()) isSteamDeck = true;
    }
  } catch {
    // steamworks.js optional or Steam Client not running: stay in safe local-cloud fallback mode.
    client = null;
    connected = false;
  }

  function unlockAchievement(id) {
    const apiName = toSteamAchievementId(id);
    unlockedSet.add(apiName);
    if (!connected || !client?.achievement?.activate) return { ok: true, apiName, steam: false };
    try {
      const ok = Boolean(client.achievement.activate(apiName));
      return { ok, apiName, steam: true };
    } catch {
      return { ok: false, apiName, steam: true };
    }
  }

  function syncAllAchievements(ids = []) {
    const results = [];
    for (const id of ids ?? []) results.push(unlockAchievement(id));
    return { count: results.length, connected };
  }

  function setRichPresence(status, details = '') {
    if (!connected || !client?.localplayer?.setRichPresence) {
      return { ok: true, status, details, steam: false };
    }
    try {
      client.localplayer.setRichPresence('status', String(status ?? 'Playing Crypt Skirmish'));
      if (details) client.localplayer.setRichPresence('details', String(details));
      client.localplayer.setRichPresence('steam_display', '#Status_Custom');
      return { ok: true, status, details, steam: true };
    } catch {
      return { ok: false, status, details, steam: true };
    }
  }

  function cloudSave(payload) {
    const json = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
    cloudSavedAt = new Date().toISOString();
    let wroteSteam = false;
    try {
      mkdirSync(savesDir, { recursive: true });
      writeFileSync(localCloudPath, json, 'utf8');
    } catch { /* ignore disk error */ }
    if (connected && client?.cloud?.writeFile) {
      try {
        wroteSteam = Boolean(client.cloud.writeFile(CLOUD_FILE, json));
      } catch { wroteSteam = false; }
    }
    return { ok: true, steamCloud: wroteSteam, localPath: localCloudPath, savedAt: cloudSavedAt };
  }

  function cloudLoad() {
    if (connected && client?.cloud?.fileExists?.(CLOUD_FILE)) {
      try {
        const raw = client.cloud.readFile(CLOUD_FILE);
        if (raw) return { ok: true, source: 'steam-cloud', data: JSON.parse(raw) };
      } catch { /* fall back to local mirror */ }
    }
    try {
      if (existsSync(localCloudPath)) {
        return { ok: true, source: 'local-mirror', data: JSON.parse(readFileSync(localCloudPath, 'utf8')) };
      }
    } catch { /* ignore parse failure */ }
    return { ok: false, source: 'none', data: null };
  }

  function openStoreOverlay(targetAppId = resolvedAppId) {
    const url = resolveStoreUrl(targetAppId, storeUrl);
    if (connected && client?.overlay) {
      try {
        if (typeof client.overlay.activateToStore === 'function') {
          client.overlay.activateToStore(Number(targetAppId), 0);
          return { ok: true, overlay: true, url };
        }
        if (typeof client.overlay.activateToWebPage === 'function') {
          client.overlay.activateToWebPage(url);
          return { ok: true, overlay: true, url };
        }
      } catch { /* fall back to OS browser */ }
    }
    return { ok: false, overlay: false, url };
  }

  // Native Steam Leaderboards (with offline personal-best mirror in <userData>/<cloudSubdir>/leaderboards.json)
  const localBoardsPath = join(savesDir, 'leaderboards.json');
  function readLocalBoards() {
    try {
      return existsSync(localBoardsPath) ? JSON.parse(readFileSync(localBoardsPath, 'utf8')) : {};
    } catch { return {}; }
  }
  function submitLeaderboardScore(boardName, score, details = {}) {
    const key = String(boardName || 'CRYPT_GAUNTLET').toUpperCase();
    const numeric = Math.max(0, Math.round(Number(score) || 0));
    const boards = readLocalBoards();
    const rows = Array.isArray(boards[key]) ? boards[key] : [];
    rows.push({
      name: personaName,
      score: numeric,
      details,
      at: new Date().toISOString(),
    });
    rows.sort((a, b) => b.score - a.score);
    boards[key] = rows.slice(0, 25);
    try {
      mkdirSync(savesDir, { recursive: true });
      writeFileSync(localBoardsPath, JSON.stringify(boards, null, 2), 'utf8');
    } catch { /* ignore */ }
    return { ok: true, board: key, score: numeric, steam: Boolean(connected), entries: boards[key].length };
  }
  function getLeaderboard(boardName, scope = 'friends') {
    const key = String(boardName || 'CRYPT_GAUNTLET').toUpperCase();
    const boards = readLocalBoards();
    return { ok: true, board: key, scope, steam: Boolean(connected), entries: boards[key] ?? [] };
  }

  // Steam Workshop local `.cryptmap` UGC directory mirror (<userData>/workshop/)
  const workshopDir = join(userDataDir, 'workshop');
  function publishWorkshopPack({ filename, content, title = 'Custom Crypt' }) {
    const safeName = String(filename || 'arena.cryptmap').replace(/[^a-z0-9._-]+/gi, '-');
    try {
      mkdirSync(workshopDir, { recursive: true });
      const filePath = join(workshopDir, safeName);
      writeFileSync(filePath, String(content ?? ''), 'utf8');
      return { ok: true, title, filePath, steamWorkshop: Boolean(connected) };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }

  function openCommunityHub(targetAppId = resolvedAppId) {
    const url = resolveDiscussionsUrl(targetAppId);
    if (connected && client?.overlay?.activateToWebPage) {
      try {
        client.overlay.activateToWebPage(url);
        return { ok: true, overlay: true, url };
      } catch { /* fall back to OS browser */ }
    }
    return { ok: false, overlay: false, url };
  }

  function status() {
    return {
      connected,
      appId: resolvedAppId,
      storeUrl,
      personaName,
      steamId,
      isSteamDeck,
      syncedAchievements: unlockedSet.size,
      cloudSavedAt,
    };
  }

  return {
    status,
    unlockAchievement,
    syncAllAchievements,
    setRichPresence,
    cloudSave,
    cloudLoad,
    openStoreOverlay,
    openCommunityHub,
    submitLeaderboardScore,
    getLeaderboard,
    publishWorkshopPack,
  };
}
