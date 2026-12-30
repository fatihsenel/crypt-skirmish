import { describe, it, expect, beforeEach } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { sfx, ACOUSTICS, acousticsForRoom } from '../src/audio/sfx.js';
import { music, MUSIC_THEMES, STINGERS, themeForRoom, selectCombatMood } from '../src/audio/music.js';
import { voices, ALL_CLIPS, HERO_VOICE } from '../src/audio/voices.js';

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
}

describe('Sound Item 1: Spatial 3D Stereo Audio & Dynamic Room Acoustics', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
    sfx.setSpatial(true);
    sfx.setAcousticsOverride('auto');
    sfx.setSpatializer(null);
  });

  it('defines 6 biome acoustic profiles and maps rooms accurately', () => {
    expect(Object.keys(ACOUSTICS)).toEqual(['camp', 'crypt', 'cistern', 'ossuary', 'vault', 'frost']);
    expect(acousticsForRoom({ campOpen: true })).toBe('camp');
    expect(acousticsForRoom({ nodeId: 'cistern' })).toBe('cistern');
    expect(acousticsForRoom({ nodeId: 'ossuary' })).toBe('ossuary');
    expect(acousticsForRoom({ nodeId: 'throne', isBoss: true })).toBe('vault');
    expect(acousticsForRoom({ nodeId: 'rimegate', act: 5 })).toBe('frost');
    expect(acousticsForRoom({ nodeId: 'crypt', act: 0 })).toBe('crypt');
  });

  it('respects manual acoustics overrides and falls back cleanly to room acoustics', () => {
    sfx.setAcoustics('cistern');
    expect(sfx.activeAcoustics()).toBe('cistern');
    sfx.setAcousticsOverride('vault');
    expect(sfx.activeAcoustics()).toBe('vault');
    sfx.setAcousticsOverride('auto');
    expect(sfx.activeAcoustics()).toBe('cistern');
  });

  it('computes clamped stereo pan via spatializer and restores pan after sfx.at()', () => {
    sfx.setSpatializer((pos) => (pos.x - 5) * 0.4);
    expect(sfx.panFor({ x: 0, z: 3 })).toBeCloseTo(-0.85, 5);
    expect(sfx.panFor({ x: 5, z: 3 })).toBe(0);
    expect(sfx.panFor({ x: 10, z: 3 })).toBeCloseTo(0.85, 5);

    let captured = null;
    sfx.at({ x: 10, z: 2 }, () => { captured = sfx._pan; });
    expect(captured).toBeCloseTo(0.85, 5);
    expect(sfx._pan).toBe(0);

    sfx.setSpatial(false);
    expect(sfx.panFor({ x: 10, z: 3 })).toBe(0);
  });
});

describe('Sound Item 2: Per-Act Musical Themes, Campfire Lute & Cinematic Stingers', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
    music.setThemeOverride('auto');
  });

  it('defines 6 musical themes (including Campfire Hearthside Lute) and 6 beat-synced stingers', () => {
    expect(Object.keys(MUSIC_THEMES)).toEqual(['camp', 'crypt', 'cistern', 'ossuary', 'vault', 'frost']);
    expect(MUSIC_THEMES.camp.instrument).toBe('lute');
    expect(STINGERS.map((s) => s.id)).toEqual(['victory', 'defeat', 'phase2', 'duo', 'crit', 'stagger']);
  });

  it('selects distinct themes for camp, cistern, ossuary, vault, frost, and crypt', () => {
    expect(themeForRoom({ campOpen: true })).toBe('camp');
    expect(themeForRoom({ nodeId: 'cistern' })).toBe('cistern');
    expect(themeForRoom({ nodeId: 'ossuary' })).toBe('ossuary');
    expect(themeForRoom({ nodeId: 'throne', isBoss: true })).toBe('vault');
    expect(themeForRoom({ nodeId: 'icefall', act: 5 })).toBe('frost');
    expect(themeForRoom({ nodeId: 'crypt', act: 0 })).toBe('crypt');

    music.setTheme('cistern');
    expect(music.activeTheme().id).toBe('cistern');
    music.setThemeOverride('camp');
    expect(music.activeTheme().id).toBe('camp');
    expect(music.stepSeconds()).toBeCloseTo(60 / 68 / 4, 6);
  });

  it('preserves combat mood escalation for boss, surge, tension, and explore', () => {
    expect(selectCombatMood({ over: null, momentum: 100, living: () => [{ unaware: false }] })).toBe('surge');
    expect(selectCombatMood({ over: null, momentum: 20, living: () => [{ unaware: false, boss: true }] })).toBe('boss');
    expect(selectCombatMood({ over: null, momentum: 0, living: () => [{ unaware: true }] })).toBe('explore');
  });
});

describe('Human Hero Voice Callouts & Monster Vocals', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage();
    voices.setSpokenCallouts(true);
  });

  it('ships all recorded hero spoken callouts and creature clips on disk', () => {
    expect(ALL_CLIPS.length).toBeGreaterThanOrEqual(80);
    for (const clip of ALL_CLIPS) {
      const p = resolve('public/sounds/voices', `${clip}.mp3`);
      expect(existsSync(p), `Missing voice clip: ${clip}.mp3`).toBe(true);
    }
  });

  it('keeps hero effort pitch rates in a natural human range and assigns spoken banks', () => {
    for (const [, [effortBank, rate, speechBank]] of Object.entries(HERO_VOICE)) {
      expect(['m', 'f']).toContain(effortBank);
      expect(rate).toBeGreaterThanOrEqual(0.93);
      expect(rate).toBeLessThanOrEqual(1.06);
      expect(speechBank).toMatch(/^h[fwrcpb]$/);
    }
    voices.setSpokenCallouts(false);
    expect(voices.spokenCallouts).toBe(false);
    voices.setSpokenCallouts(true);
    expect(voices.spokenCallouts).toBe(true);
  });
});
