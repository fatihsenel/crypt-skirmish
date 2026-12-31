// Renderer-side Steamworks SDK Bridge (Achievements, Cloud Saves, Rich Presence).
// Safe zero-overhead no-op on web/itch.io; talks to Electron IPC (`window.cryptDesktop.steam`)
// in Steam Desktop builds, and provides a deterministic preview state under `?desktop=1`.

export const CLOUD_KEYS = [
  'crypt-skirmish:save',
  'crypt-skirmish:won',
  'crypt-skirmish:achievements',
  'crypt-skirmish:settings',
  'crypt-skirmish:talents',
  'crypt-skirmish:runeforge',
  'crypt-skirmish:duo-bonds',
  'crypt-skirmish:gambits',
  'crypt-skirmish:relic-fusion',
  'crypt-skirmish:callings',
  'crypt-skirmish:companions',
  'crypt-skirmish:legends',
  'crypt-skirmish:season-pass',
  'crypt-skirmish:grimoire',
  'crypt-skirmish:locale',
  'crypt-skirmish:haptics',
  'crypt-skirmish:perf',
];

/** Convert a local achievement id to its Steamworks API name (`ACH_*`). */
export function toSteamAchievementId(id) {
  return `ACH_${String(id ?? '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase()}`;
}

/** Build a clean Rich Presence status string from live game/camp context. */
export function buildRichPresence({ campOpen = false, roomName = '', round = 1, partyLevel = 1, isBoss = false, phase2 = false, gauntlet = null } = {}) {
  if (campOpen) {
    return {
      status: `At Camp · Lv. ${partyLevel} Warband`,
      details: 'Preparing spells, bonds & relics',
    };
  }
  if (gauntlet) {
    return {
      status: `Draft Gauntlet · Room ${gauntlet.room ?? 1}/${gauntlet.total ?? 5}`,
      details: `Round ${round}`,
    };
  }
  if (phase2) {
    return {
      status: `Boss Phase II · ${roomName || 'Boss Chamber'}`,
      details: `Round ${round} · Lv. ${partyLevel}`,
    };
  }
  if (isBoss) {
    return {
      status: `Boss Battle · ${roomName || 'Sanctum'}`,
      details: `Round ${round} · Lv. ${partyLevel}`,
    };
  }
  return {
    status: roomName ? `${roomName} · Round ${round}` : `In Combat · Round ${round}`,
    details: `Lv. ${partyLevel} Warband`,
  };
}

/** Collect all Crypt Skirmish save keys into a portable Steam Cloud snapshot. */
export function collectCloudSnapshot(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const entries = {};
  if (!storage) return { version: 1, savedAt: new Date().toISOString(), entries };
  for (const k of CLOUD_KEYS) {
    try {
      const v = storage.getItem(k);
      if (v != null) entries[k] = v;
    } catch { /* private mode */ }
  }
  return { version: 1, savedAt: new Date().toISOString(), entries };
}

/** Restore a Steam Cloud snapshot into localStorage (only filling missing or newer keys when merge=true). */
export function applyCloudSnapshot(snapshot, storage = typeof localStorage !== 'undefined' ? localStorage : null, { overwrite = false } = {}) {
  if (!snapshot?.entries || !storage) return 0;
  let restored = 0;
  for (const [k, v] of Object.entries(snapshot.entries)) {
    if (!CLOUD_KEYS.includes(k) || typeof v !== 'string') continue;
    try {
      if (!overwrite && storage.getItem(k) != null) continue;
      storage.setItem(k, v);
      restored++;
    } catch { /* ignore */ }
  }
  return restored;
}

class SteamBridge {
  constructor() {
    this.lastPresence = '';
    this.lastStatus = null;
  }

  get ipc() {
    return typeof window !== 'undefined' ? (window.cryptDesktop?.steam ?? null) : null;
  }

  get available() {
    return Boolean(this.ipc);
  }

  async status() {
    if (!this.ipc) {
      return {
        connected: false,
        appId: 480,
        personaName: 'Browser Preview',
        isSteamDeck: false,
        syncedAchievements: 0,
        cloudSavedAt: this.lastStatus?.cloudSavedAt ?? null,
      };
    }
    try {
      this.lastStatus = await this.ipc.status();
      return this.lastStatus;
    } catch {
      return { connected: false, appId: 480, personaName: 'Offline', isSteamDeck: false, syncedAchievements: 0, cloudSavedAt: null };
    }
  }

  async unlockAchievement(id) {
    if (!this.ipc || !id) return { ok: false, apiName: toSteamAchievementId(id) };
    try {
      return await this.ipc.unlockAchievement(id);
    } catch {
      return { ok: false, apiName: toSteamAchievementId(id) };
    }
  }

  async syncAchievements(unlockedMap = {}) {
    const ids = Object.keys(unlockedMap ?? {});
    if (!this.ipc || !ids.length) return { count: 0, connected: false };
    try {
      return await this.ipc.syncAchievements(ids);
    } catch {
      return { count: 0, connected: false };
    }
  }

  async setRichPresence(ctx) {
    const rp = buildRichPresence(ctx);
    const sig = `${rp.status}|${rp.details}`;
    if (sig === this.lastPresence) return rp;
    this.lastPresence = sig;
    if (this.ipc) {
      try {
        await this.ipc.setRichPresence(rp.status, rp.details);
      } catch { /* ignore */ }
    }
    return rp;
  }

  async syncCloudSave() {
    const snapshot = collectCloudSnapshot();
    const now = snapshot.savedAt;
    if (!this.ipc) {
      this.lastStatus = { ...(this.lastStatus ?? {}), cloudSavedAt: now };
      return { ok: true, preview: true, keys: Object.keys(snapshot.entries).length, savedAt: now };
    }
    try {
      const res = await this.ipc.cloudSave(snapshot);
      this.lastStatus = { ...(this.lastStatus ?? {}), cloudSavedAt: res.savedAt ?? now };
      return { ...res, keys: Object.keys(snapshot.entries).length };
    } catch {
      return { ok: false, keys: 0 };
    }
  }

  async hydrateFromCloud() {
    if (!this.ipc) return { ok: false, restored: 0 };
    try {
      const res = await this.ipc.cloudLoad();
      if (!res?.ok || !res.data) return { ok: false, restored: 0 };
      const restored = applyCloudSnapshot(res.data, localStorage, { overwrite: false });
      return { ok: true, source: res.source, restored };
    } catch {
      return { ok: false, restored: 0 };
    }
  }

  async openStorePage(fallbackUrl = 'https://store.steampowered.com/') {
    if (this.ipc?.openStoreOverlay) {
      try {
        return await this.ipc.openStoreOverlay();
      } catch { /* fall back to window.open */ }
    }
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(fallbackUrl)) {
      window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
      return { ok: true, overlay: false, url: fallbackUrl };
    }
    return { ok: false, overlay: false, url: fallbackUrl };
  }

  async openCommunityHub(fallbackUrl = 'https://steamcommunity.com/') {
    if (this.ipc?.openCommunityHub) {
      try {
        return await this.ipc.openCommunityHub();
      } catch { /* fall back to window.open */ }
    }
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(fallbackUrl)) {
      window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
      return { ok: true, overlay: false, url: fallbackUrl };
    }
    return { ok: false, overlay: false, url: fallbackUrl };
  }

  async submitLeaderboardScore(mode, score, details = {}) {
    const board = `CRYPT_${String(mode || 'gauntlet').replace(/[^a-z0-9]+/gi, '_').toUpperCase()}`;
    if (!this.ipc?.submitLeaderboard) return { ok: false, board, score };
    try {
      return await this.ipc.submitLeaderboard(board, score, details);
    } catch {
      return { ok: false, board, score };
    }
  }

  async getSteamLeaderboard(mode, scope = 'friends') {
    const board = `CRYPT_${String(mode || 'gauntlet').replace(/[^a-z0-9]+/gi, '_').toUpperCase()}`;
    if (!this.ipc?.getLeaderboard) return { ok: false, board, entries: [] };
    try {
      return await this.ipc.getLeaderboard(board, scope);
    } catch {
      return { ok: false, board, entries: [] };
    }
  }

  async publishWorkshopPack(payload) {
    if (!this.ipc?.publishWorkshop) return { ok: false, steamWorkshop: false };
    try {
      return await this.ipc.publishWorkshop(payload);
    } catch {
      return { ok: false, steamWorkshop: false };
    }
  }
}

export const steamBridge = new SteamBridge();
