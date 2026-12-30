import { describe, it, expect } from 'vitest';
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import {
  DISPLAY_MODES,
  DESKTOP_RESOLUTIONS,
  DEFAULT_WINDOW_STATE,
  mimeFor,
  normalizeWindowState,
  resolveAppAsset,
} from '../desktop/windowState.mjs';
import { createSteamworksHost } from '../desktop/steamworks.mjs';
import { isDesktopRuntime } from '../src/ui/desktopShell.js';
import {
  toSteamAchievementId,
  buildRichPresence,
  collectCloudSnapshot,
  applyCloudSnapshot,
} from '../src/steam/bridge.js';
import { promptContext } from '../src/ui/controllerPrompts.js';
import {
  isSteamDemo,
  isDemoRoomLocked,
  DEMO_ROOMS,
  DEMO_GAUNTLET_MAX_ROOMS,
  DEMO_FULL_FEATURES,
} from '../src/game/steamDemo.js';
import { STEAM_CAPSULE_SPECS } from '../scripts/steam-capsules.mjs';

describe('Steam Desktop Wrapper (Electron helpers & security)', () => {
  it('defines display modes and Steam Deck native 1280x800 default window state', () => {
    expect(DISPLAY_MODES).toEqual(['windowed', 'borderless', 'fullscreen']);
    expect(DEFAULT_WINDOW_STATE).toEqual({ width: 1280, height: 800, mode: 'windowed' });
    expect(DESKTOP_RESOLUTIONS.some((r) => r.width === 1280 && r.height === 800)).toBe(true);
  });

  it('normalizes and clamps persisted window bounds and rejects invalid modes', () => {
    expect(normalizeWindowState({ width: 400, height: 300, mode: 'bogus' })).toEqual({
      width: 960,
      height: 600,
      mode: 'windowed',
    });
    expect(normalizeWindowState({ width: 1920, height: 1080, mode: 'borderless' })).toEqual({
      width: 1920,
      height: 1080,
      mode: 'borderless',
    });
  });

  it('resolves app:// assets cleanly and blocks path-traversal escapes', () => {
    const root = '/opt/game/dist-steam';
    expect(resolveAppAsset('app://crypt-skirmish/', root, path)).toBe(path.resolve(root, 'index.html'));
    expect(resolveAppAsset('app://crypt-skirmish/sounds/voices/hf-cast1.mp3', root, path))
      .toBe(path.resolve(root, 'sounds/voices/hf-cast1.mp3'));
    expect(resolveAppAsset('app://crypt-skirmish/../../etc/passwd', root, path)).toBeNull();
    expect(resolveAppAsset('not a valid url', root, path)).toBeNull();
  });

  it('returns accurate MIME types for web, audio, and 3D GLB assets', () => {
    expect(mimeFor('index.html')).toContain('text/html');
    expect(mimeFor('assets/main.js')).toContain('text/javascript');
    expect(mimeFor('sounds/voices/hf-cast1.mp3')).toBe('audio/mpeg');
    expect(mimeFor('models/hero.glb')).toBe('model/gltf-binary');
    expect(mimeFor('unknown.xyz')).toBe('application/octet-stream');
  });

  it('detects desktop runtime from cryptDesktop preload bridge or ?desktop=1 preview flag', () => {
    expect(isDesktopRuntime({ location: { search: '' } })).toBe(false);
    expect(isDesktopRuntime({ location: { search: '?desktop=1' } })).toBe(true);
    expect(isDesktopRuntime({ cryptDesktop: { isDesktop: true }, location: { search: '' } })).toBe(true);
  });

  it('maps achievements to Steamworks API names, formats Rich Presence, and syncs Steam Cloud snapshots', async () => {
    expect(toSteamAchievementId('first-room')).toBe('ACH_FIRST_ROOM');
    expect(toSteamAchievementId('boss-rush-win')).toBe('ACH_BOSS_RUSH_WIN');

    expect(buildRichPresence({ campOpen: true, partyLevel: 5 }).status).toBe('At Camp · Lv. 5 Warband');
    expect(buildRichPresence({ roomName: 'The Sanctum', round: 4, phase2: true }).status).toBe('Boss Phase II · The Sanctum');
    expect(buildRichPresence({ gauntlet: { room: 3, total: 5 }, round: 2 }).status).toBe('Draft Gauntlet · Room 3/5');

    const map = new Map([['crypt-skirmish:save', '{"hp":24}'], ['crypt-skirmish:relic-fusion', '{"crafted":["steamBurstBand"]}']]);
    const store = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
    };
    const snap = collectCloudSnapshot(store);
    expect(Object.keys(snap.entries)).toHaveLength(2);

    const freshMap = new Map();
    const freshStore = {
      getItem: (k) => (freshMap.has(k) ? freshMap.get(k) : null),
      setItem: (k, v) => freshMap.set(k, String(v)),
    };
    expect(applyCloudSnapshot(snap, freshStore)).toBe(2);
    expect(freshMap.get('crypt-skirmish:save')).toBe('{"hp":24}');

    const tmp = mkdtempSync(path.join(os.tmpdir(), 'crypt-steam-'));
    try {
      const host = await createSteamworksHost({ userDataDir: tmp, appId: 480 });
      expect(host.status().appId).toBe(480);
      expect(host.unlockAchievement('first-room').apiName).toBe('ACH_FIRST_ROOM');
      const saved = host.cloudSave(snap);
      expect(saved.ok).toBe(true);
      const loaded = host.cloudLoad();
      expect(loaded.ok).toBe(true);
      expect(loaded.data.entries['crypt-skirmish:save']).toBe('{"hp":24}');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('builds Steam Deck context-aware controller prompt glyphs for modals, camp, and combat', () => {
    const modal = promptContext({ modalOpen: true });
    expect(modal.some((p) => p.glyph === 'LB/RB' && p.label === 'Tabs')).toBe(true);
    const camp = promptContext({ campOpen: true });
    expect(camp.some((p) => p.glyph === 'A' && p.label === 'Select')).toBe(true);
    const combat = promptContext({});
    expect(combat.some((p) => p.glyph === 'X' && p.label === 'End Turn')).toBe(true);
    expect(combat.some((p) => p.glyph === 'Y' && p.label === 'Undo')).toBe(true);
  });

  it('gates Act II+ rooms and detects Steam Next Fest Demo mode from VITE_DEMO or ?demo=1', () => {
    expect(isSteamDemo({ location: { search: '' } }, {})).toBe(false);
    expect(isSteamDemo({ location: { search: '?demo=1' } }, {})).toBe(true);
    expect(isSteamDemo({ location: { search: '' } }, { VITE_DEMO: '1' })).toBe(true);

    for (const room of ['crypt', 'pilgrim', 'warren', 'ossuary', 'chapel', 'sanctum']) {
      expect(DEMO_ROOMS.has(room)).toBe(true);
      expect(isDemoRoomLocked(room)).toBe(false);
    }
    expect(isDemoRoomLocked('pilgrim:tend')).toBe(false);
    expect(isDemoRoomLocked('scene:gravedigger:take')).toBe(false);

    for (const locked of ['catacombs', 'vault', 'barrow', 'throne', 'hoard', 'deep']) {
      expect(isDemoRoomLocked(locked)).toBe(true);
    }
    expect(DEMO_GAUNTLET_MAX_ROOMS).toBe(3);
    expect(DEMO_FULL_FEATURES.length).toBeGreaterThanOrEqual(4);
  });

  it('ships all 6 Valve Steamworks capsules at exact pixel dimensions plus SteamPipe VDF & CI workflow', () => {
    for (const spec of STEAM_CAPSULE_SPECS) {
      const p = path.resolve('docs/steam', spec.file);
      expect(existsSync(p), `Missing ${spec.file}`).toBe(true);
      const buf = readFileSync(p);
      // PNG signature + IHDR width (bytes 16..19), height (20..23), colorType (byte 25: 6=RGBA, 2=RGB).
      expect(buf.readUInt32BE(0)).toBe(0x89504e47);
      expect(buf.readUInt32BE(16)).toBe(spec.width);
      expect(buf.readUInt32BE(20)).toBe(spec.height);
      expect(buf[25]).toBe(spec.alpha ? 6 : 2);
    }
    expect(existsSync(path.resolve('docs/steam/store-page.md'))).toBe(true);
    expect(existsSync(path.resolve('.github/workflows/steam.yml'))).toBe(true);
    for (const vdf of ['app_build.vdf', 'depot_win.vdf', 'depot_mac.vdf', 'depot_linux.vdf']) {
      expect(existsSync(path.resolve('desktop/steam', vdf))).toBe(true);
    }
  });
});
