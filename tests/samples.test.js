import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readPack } from '../src/audio/linePack.js';
import { CRIES, CRY_OF, EFFECTS, FALL, HIT, SAMPLE_NAMES, cryNames } from '../src/audio/samples.js';
import { sfx } from '../src/audio/sfx.js';
import { voices } from '../src/audio/voices.js';
import { TEMPLATES } from '../src/game/units.js';

describe('the made sounds', () => {
  // Failing here? A sound was added to samples.js: `npm run sound-effects` makes it.
  it('has a clip for every take, and no more', () => {
    const pack = readPack(readFileSync('public/sounds/effects.bin'));
    expect([...pack.keys()].sort()).toEqual([...SAMPLE_NAMES].sort());
    for (const [name, clip] of pack) {
      expect(clip.seconds, name).toBeGreaterThan(0.1);
      expect(clip.seconds, name).toBeLessThan(2.5);
      expect(clip.data.length, name).toBeGreaterThan(500);
    }
  });

  it('has a blow and a fall for every material, and a cry for every bank, of real creatures', () => {
    for (const stuff of ['flesh', ...Object.values(HIT)]) {
      expect(EFFECTS[`hit-${stuff}`], stuff).toBeTruthy();
      expect(EFFECTS[`fall-${FALL[stuff]}`], stuff).toBeTruthy();
    }
    for (const bank of Object.values(CRY_OF)) expect(CRIES[bank], bank).toBeTruthy();
    for (const code of [...Object.keys(HIT), ...Object.keys(CRY_OF)]) expect(TEMPLATES[code], code).toBeTruthy();
    expect(cryNames('rat', 'attack')).toEqual(['rat-atk1', 'rat-atk2']);
    expect(cryNames('rat', 'turn')).toEqual([]);
  });
});

describe('playing them', () => {
  const was = { ctx: sfx.ctx, muted: sfx.muted, fx: sfx.fx, voiceLevel: sfx.voiceLevel, samples: sfx.samples, play: sfx.play };
  afterEach(() => {
    Object.assign(sfx, was);
    vi.restoreAllMocks();
  });

  function listen(names) {
    const node = () => ({ connect: (to) => to, gain: { value: 1 }, playbackRate: { value: 1 } });
    const played = [];
    sfx.ctx = {
      state: 'running', currentTime: 5, createGain: node,
      createBufferSource: () => { const n = node(); n.start = () => played.push(n.buffer.name); return n; },
    };
    Object.assign(sfx, { muted: false, fx: node(), voiceLevel: node(), play: vi.fn(), samples: new Map(names.map((name) => [name, { buffer: { name, duration: 1 }, from: 0 }])) });
    return played;
  }

  it('plays what was struck, and the synth until the clips are in', () => {
    const played = listen(['hit-bone1', 'hit-flesh1', 'crit1']);
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // no cry with it
    sfx.hit('s');
    sfx.hit('g', { crit: true });
    expect(played).toEqual(['hit-bone1', 'hit-flesh1', 'crit1']);
    expect(sfx.play).not.toHaveBeenCalled();
    sfx.explosion();
    expect(sfx.play).toHaveBeenCalledTimes(1);
  });

  it('never plays the same take twice running', () => {
    const played = listen(['swing1', 'swing2', 'swing3']);
    for (let i = 0; i < 20; i++) sfx.whoosh();
    for (let i = 1; i < played.length; i++) expect(played[i]).not.toBe(played[i - 1]);
  });

  it('gives a skeleton its made cry, and stays quiet when muted', () => {
    const played = listen(['bones-atk1']);
    vi.spyOn(voices, 'warm').mockReturnValue(null);
    expect(voices.speak('s', false, 'attack', 5)).toBeGreaterThan(0.9);
    expect(played).toEqual(['bones-atk1']);
    sfx.muted = true;
    expect(sfx.sample('swing')).toBe(false);
  });
});
