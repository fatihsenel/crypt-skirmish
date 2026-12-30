// Optional Steamworks SDK host module for Electron main process (steamworks.js).
// Degrades gracefully to local Auto-Cloud save file mirroring when steamworks.js or Steam Client
// isn't present (e.g., local dev before adding a real Steam AppID).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_STEAM_APP_ID = 480; // Valve Spacewar sandbox AppID for local testing
const CLOUD_FILE = 'crypt-skirmish-cloud.json';

/** Convert local kebab/camel achievement id (e.g. 'first-room') into Steamworks API name ('ACH_FIRST_ROOM'). */
export function toSteamAchievementId(id) {
  return `ACH_${String(id ?? '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase()}`;
}

export async function createSteamworksHost({ userDataDir, appId = Number(process.env.STEAM_APP_ID) || DEFAULT_STEAM_APP_ID } = {}) {
  const savesDir = join(userDataDir, 'saves');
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
      client = sw.init(appId);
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

  function status() {
    return {
      connected,
      appId,
      personaName,
      steamId,
      isSteamDeck,
      syncedAchievements: unlockedSet.size,
      cloudSavedAt,
    };
  }

  return { status, unlockAchievement, syncAllAchievements, setRichPresence, cloudSave, cloudLoad };
}
