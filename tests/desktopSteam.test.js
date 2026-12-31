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
import { createSteamworksHost, resolveStoreUrl, resolveDiscussionsUrl } from '../desktop/steamworks.mjs';
import { loadSteamConfig } from '../scripts/steam-sync-config.mjs';
import { ACHIEVEMENTS } from '../src/game/achievements.js';
import '../src/game/extraAchievements.js';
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
import { STEAM_GIF_SPECS } from '../scripts/steam-gifs.mjs';
import { STEAM_TRADING_CARDS, STEAM_BADGES, STEAM_BACKGROUNDS } from '../scripts/steam-community.mjs';
import { serializeCryptMapPack, parseCryptMapPack, cryptMapFilename } from '../src/game/workshopPack.js';
import { starterBlueprint } from '../src/game/dungeonForge.js';
import { STEAM_LOCALES, normalizeLocale, tSteam, LOCALE_STRINGS } from '../src/game/steamLocale.js';
import { HAPTIC_PRESETS, loadHapticsEnabled, saveHapticsEnabled, triggerRumble } from '../src/game/haptics.js';
import { GRAPHICS_PRESETS, FPS_CAPS, normalizePerfProfile, loadPerfProfile, savePerfProfile } from '../src/game/perfProfile.js';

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

  it('ships every Steamworks store and library picture at exact pixel dimensions plus SteamPipe VDF & CI workflow', () => {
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
    expect(existsSync(path.resolve('docs/steam/review-checklist.md'))).toBe(true);
    expect(existsSync(path.resolve('docs/steam/press-kit.md'))).toBe(true);
    expect(resolveDiscussionsUrl(1234560)).toBe('https://steamcommunity.com/app/1234560/discussions/');
    expect(resolveDiscussionsUrl(480)).toBe('https://steamcommunity.com/');
    expect(existsSync(path.resolve('.github/workflows/steam.yml'))).toBe(true);
    for (const vdf of ['app_build.vdf', 'depot_win.vdf', 'depot_mac.vdf', 'depot_linux.vdf']) {
      expect(existsSync(path.resolve('desktop/steam', vdf))).toBe(true);
    }
  });

  it('centralizes steam.config.json, resolves Steam store overlay URLs, and ships all 94 achievement icons, native icons & 1080p screenshots', async () => {
    const cfg = loadSteamConfig(path.resolve('.'));
    expect(cfg.appId).toBeGreaterThan(0);
    expect(cfg.depots.win).toBeGreaterThan(0);
    expect(resolveStoreUrl(1234560)).toBe('https://store.steampowered.com/app/1234560/');
    expect(resolveStoreUrl(480)).toBe('https://store.steampowered.com/');

    const tmp = mkdtempSync(path.join(os.tmpdir(), 'crypt-overlay-'));
    try {
      const host = await createSteamworksHost({ userDataDir: tmp, appId: 1234560 });
      const res = host.openStoreOverlay();
      expect(res.url).toBe('https://store.steampowered.com/app/1234560/');
      expect(res.overlay).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }

    // Native .ico, .icns & Steam Community 184x184 icon
    expect(readFileSync(path.resolve('desktop/icons/icon.ico')).readUInt16LE(2)).toBe(1);
    expect(readFileSync(path.resolve('desktop/icons/icon.icns')).toString('ascii', 0, 4)).toBe('icns');
    const icon184 = readFileSync(path.resolve('desktop/icons/icon-184.png'));
    expect(icon184.readUInt32BE(16)).toBe(184);
    expect(icon184.readUInt32BE(20)).toBe(184);

    // All 47 unlocked + 47 locked achievement PNGs at 256x256
    for (const ach of ACHIEVEMENTS) {
      const api = toSteamAchievementId(ach.id);
      for (const suffix of ['unlocked', 'locked']) {
        const p = path.resolve('docs/steam/achievements', `${api}_${suffix}.png`);
        expect(existsSync(p), `Missing ${api}_${suffix}.png`).toBe(true);
        const buf = readFileSync(p);
        expect(buf.readUInt32BE(16)).toBe(256);
        expect(buf.readUInt32BE(20)).toBe(256);
      }
    }

    // All 5 Storefront screenshots at exact 1920x1080
    for (const shot of [
      '01-combat-tactical.png',
      '02-camp-warband.png',
      '03-alchemy-relic-fusion.png',
      '04-hero-bonds.png',
      '05-draft-gauntlet.png',
    ]) {
      const p = path.resolve('docs/steam/screenshots', shot);
      expect(existsSync(p), `Missing ${shot}`).toBe(true);
      const buf = readFileSync(p);
      expect(buf.readUInt32BE(16)).toBe(1920);
      expect(buf.readUInt32BE(20)).toBe(1080);
    }
  });

  it('supports Steam Workshop .cryptmap packs, 6-language localization, Native Steam Leaderboards, storefront GIFs & Community items', async () => {
    // 1. Workshop .cryptmap pack round-trip
    const bp = starterBlueprint('skirmish');
    const pack = serializeCryptMapPack(bp, { author: 'Brannoc' });
    const parsed = parseCryptMapPack(pack);
    expect(parsed.ok).toBe(true);
    expect(parsed.meta.author).toBe('Brannoc');
    expect(cryptMapFilename('Sunken Sanctum!')).toBe('sunken-sanctum.cryptmap');
    expect(parseCryptMapPack('{"bad":true}').ok).toBe(false);

    // 2. 6-language Steam Localization Kit
    expect(STEAM_LOCALES.map((l) => l.code)).toEqual(['en', 'tr', 'de', 'es', 'zh', 'ja']);
    expect(normalizeLocale('tr-TR')).toBe('tr');
    expect(normalizeLocale('zh-CN')).toBe('zh');
    expect(tSteam('fullscreen', 'tr')).toBe('Tam Ekran');
    expect(tSteam('fullscreen', 'ja')).toBe('フルスクリーン');
    expect(existsSync(path.resolve('docs/steam/store-localized.md'))).toBe(true);

    // 3. Native Steam Leaderboards & Workshop host mirror
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'crypt-lb-'));
    try {
      const host = await createSteamworksHost({ userDataDir: tmp, appId: 480 });
      const sub = host.submitLeaderboardScore('CRYPT_GAUNTLET', 4250, { rounds: 9 });
      expect(sub.ok).toBe(true);
      expect(sub.score).toBe(4250);
      const board = host.getLeaderboard('CRYPT_GAUNTLET', 'friends');
      expect(board.entries[0].score).toBe(4250);
      const pub = host.publishWorkshopPack({ filename: 'test.cryptmap', content: pack, title: bp.name });
      expect(pub.ok).toBe(true);
      expect(existsSync(pub.filePath)).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }

    // 4. 3 Looping 600x338 GIF89a Storefront Showcases
    for (const spec of STEAM_GIF_SPECS) {
      const p = path.resolve('docs/steam/gifs', spec.file);
      expect(existsSync(p), `Missing ${spec.file}`).toBe(true);
      const buf = readFileSync(p);
      expect(buf.toString('ascii', 0, 6)).toBe('GIF89a');
      expect(buf.readUInt16LE(6)).toBe(spec.width);
      expect(buf.readUInt16LE(8)).toBe(spec.height);
    }

    // 5. Steam Trading Cards, Badges & Profile Backgrounds
    for (const card of STEAM_TRADING_CARDS) {
      const lg = readFileSync(path.resolve('docs/steam/community', `${card.id}-1920x1080.png`));
      const sm = readFileSync(path.resolve('docs/steam/community', `${card.id}-206x184.png`));
      expect(lg.readUInt32BE(16)).toBe(1920);
      expect(sm.readUInt32BE(16)).toBe(206);
    }
    for (const badge of STEAM_BADGES) {
      const b = readFileSync(path.resolve('docs/steam/community', `${badge.id}-80x80.png`));
      expect(b.readUInt32BE(16)).toBe(80);
      expect(b[25]).toBe(6); // RGBA
    }
    for (const bg of STEAM_BACKGROUNDS) {
      const b = readFileSync(path.resolve('docs/steam/community', `${bg.id}-1920x1080.png`));
      expect(b.readUInt32BE(16)).toBe(1920);
      expect(b.readUInt32BE(20)).toBe(1080);
    }
  });

  it('supports Controller Haptics, Steam Input VDF, Steam Deck Perf Presets & full 6-language UI strings', () => {
    // 1. Controller Haptics & Steam Input VDF
    expect(Object.keys(HAPTIC_PRESETS)).toEqual(expect.arrayContaining(['hit', 'crit', 'poiseBreak', 'blast', 'bridgeCollapse', 'duoUltimate']));
    expect(existsSync(path.resolve('desktop/steam/game_actions.vdf'))).toBe(true);
    const calls = [];
    const fakeNav = {
      getGamepads: () => [{ vibrationActuator: { type: 'dual-rumble', playEffect: (t, p) => calls.push({ t, p }) } }],
    };
    expect(triggerRumble('duoUltimate', { nav: fakeNav, enabled: true })).toBe(true);
    expect(calls[0].t).toBe('dual-rumble');
    expect(calls[0].p.duration).toBe(HAPTIC_PRESETS.duoUltimate.duration);
    expect(triggerRumble('crit', { nav: fakeNav, enabled: false })).toBe(false);
    const map = new Map();
    const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
    expect(loadHapticsEnabled(store)).toBe(true);
    saveHapticsEnabled(false, store);
    expect(loadHapticsEnabled(store)).toBe(false);

    // 2. Steam Deck Graphics Quality & 30/40/60 FPS Cap
    expect(Object.keys(GRAPHICS_PRESETS)).toEqual(['low', 'balanced', 'ultra']);
    expect(FPS_CAPS.map((c) => c.value)).toEqual([30, 40, 60, 0]);
    expect(normalizePerfProfile({ quality: 'low', fpsCap: 40 })).toEqual({ quality: 'low', fpsCap: 40 });
    expect(normalizePerfProfile({ quality: 'bogus', fpsCap: 999 })).toEqual({ quality: 'balanced', fpsCap: 60 });
    savePerfProfile({ quality: 'low', fpsCap: 40 }, store);
    expect(loadPerfProfile(store)).toEqual({ quality: 'low', fpsCap: 40 });

    // 3. Full 6-language UI coverage (every language defines all English keys)
    const enKeys = Object.keys(LOCALE_STRINGS.en);
    for (const loc of STEAM_LOCALES) {
      for (const k of enKeys) {
        expect(LOCALE_STRINGS[loc.code][k], `Missing ${loc.code}.${k}`).toBeTruthy();
      }
    }
  });
});
