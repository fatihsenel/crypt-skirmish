import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import score from '../src/audio/score.json' with { type: 'json' };
import { music, MUSIC_THEMES, recordingFor } from '../src/audio/music.js';
import { sfx } from '../src/audio/sfx.js';

const MADE = { camp: { explore: 100 }, crypt: { explore: 30, fight: 50, boss: 20 }, vault: { explore: 30, fight: 50, boss: 20 } };

describe('the recorded music', () => {
  // Failing here? `npm run music` makes a theme's loops and writes their lengths.
  it('has a file for every loop it lists, and lists every file', () => {
    const listed = Object.entries(score).flatMap(([theme, parts]) => Object.keys(parts).map((part) => `${theme}-${part}.mp3`));
    const files = existsSync('public/sounds/music') ? readdirSync('public/sounds/music') : [];
    expect(files.sort()).toEqual(listed.sort());
    for (const f of files) expect(statSync(`public/sounds/music/${f}`).size, f).toBeGreaterThan(50000);
    for (const [theme, parts] of Object.entries(score)) {
      expect(MUSIC_THEMES[theme], theme).toBeTruthy();
      expect(parts.explore, theme).toBeGreaterThan(20);
      if (theme !== 'camp') expect(Math.min(parts.fight, parts.boss), theme).toBeGreaterThan(10);
    }
  });

  it('picks the part for the mood', () => {
    const id = (theme, mood) => recordingFor(theme, mood, MADE)?.id ?? null;
    expect(['calm', 'explore', 'combat', 'tension', 'boss', 'surge', 'off'].map((m) => id('crypt', m)))
      .toEqual(['crypt-explore', 'crypt-explore', 'crypt-fight', 'crypt-fight', 'crypt-boss', 'crypt-boss', null]);
    expect(id('camp', 'boss')).toBe('camp-explore');
    expect(id('frost', 'explore')).toBe(null);
  });
});

describe('playing it', () => {
  const was = { ctx: sfx.ctx, muted: sfx.muted, scoreLevel: sfx.scoreLevel, musicLevel: sfx.musicLevel };
  let started;
  beforeEach(() => {
    const param = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
    const node = () => ({ connect: (to) => to, gain: param() });
    started = [];
    sfx.ctx = {
      state: 'running', currentTime: 0, createGain: node,
      createBufferSource: () => { const n = node(); n.start = (t, from) => started.push([n.buffer, from]); n.stop = () => {}; return n; },
    };
    Object.assign(sfx, { muted: false, scoreLevel: node(), musicLevel: node() });
    Object.assign(music, { layers: null, deck: null, waiting: null, synthOn: undefined, enabled: true, themeOverride: 'auto', theme: 'crypt', mood: 'explore' });
    music.files.clear();
    music.decoded.clear();
    music.left.clear();
    music.start();
    clearInterval(music.timer);
    vi.spyOn(music, 'load').mockImplementation(() => {});
    for (const [theme, parts] of Object.entries(MADE)) score[theme] = { ...parts };
  });
  const real = structuredClone(score);
  afterEach(() => {
    for (const k of Object.keys(score)) delete score[k];
    Object.assign(score, real);
    Object.assign(sfx, was);
    Object.assign(music, { layers: null, deck: null, theme: 'camp', mood: 'calm' });
    music.decoded.clear();
    vi.restoreAllMocks();
  });
  const at = (t) => { sfx.ctx.currentTime = t; music.tend(); };

  it('waits a little for the recording, then lets the synth play until it comes', () => {
    at(0);
    expect(music.load).toHaveBeenCalledWith('crypt-explore');
    expect(music.synthOn).toBeFalsy();
    at(6);
    expect(music.synthOn).toBe(true);
    music.decoded.set('crypt-explore', 'quiet');
    at(7);
    expect(music.synthOn).toBe(false);
    expect(started).toEqual([['quiet', 0.25]]);
  });

  it('starts a fight from the top and picks the quiet part up where it was', () => {
    for (const p of ['explore', 'fight']) music.decoded.set(`crypt-${p}`, p);
    at(0);
    music.setMood('combat');
    at(40); // 40 s into a 30 s loop
    music.setMood('tension'); // the same part
    at(50);
    music.setMood('explore');
    at(60);
    expect(started).toEqual([['explore', 0.25], ['fight', 0.25], ['explore', 10.25]]);
  });

  it('keeps one theme decoded, and falls silent when the music is off', () => {
    music.decoded.set('crypt-explore', 'a');
    at(0);
    music.decoded.set('vault-explore', 'b');
    music.setTheme('vault');
    at(1);
    expect([...music.decoded.keys()]).toEqual(['vault-explore']);
    music.enabled = false;
    at(2);
    expect(music.deck).toBe(null);
    expect(music.synthOn).toBe(false);
  });

  it('plays the synth for a theme with no recording', () => {
    delete score.crypt;
    at(0);
    expect(music.synthOn).toBe(true);
    expect(music.load).not.toHaveBeenCalled();
  });
});
