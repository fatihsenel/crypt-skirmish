import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { NARRATED, outcomeOf, endingLines } from '../src/audio/narration.js';
import { readPack } from '../src/audio/linePack.js';
import { voices } from '../src/audio/voices.js';
import { sfx } from '../src/audio/sfx.js';
import { narrator } from '../src/ui/narrator.js';
import { ENDINGS, SCENES, storyOutro } from '../src/game/story.js';
import { EVENTS } from '../src/game/campaign.js';
import { LEVELS } from '../src/game/maps.js';

const fileOf = (id) => `public/sounds/scenes/${id}.bin`;

// Failing here? A scene, a stop, a rest, a choice's news or the ending was added or reworded:
// `npm run narrator` speaks it.
it('has every line read with today’s words, and none left over', () => {
  expect(readdirSync('public/sounds/scenes').sort()).toEqual(Object.keys(NARRATED).map((id) => `${id}.bin`).sort());
  for (const [id, lines] of Object.entries(NARRATED)) {
    const pack = readPack(readFileSync(fileOf(id)));
    expect([...pack.keys()], id).toEqual(lines);
    for (const [line, { seconds, data }] of pack) {
      expect(seconds, line).toBeGreaterThan(line.length * 0.04);
      expect(seconds, line).toBeLessThan(3 + line.length * 0.09);
      expect(data.length, line).toBeGreaterThan(10000);
    }
  }
});

it('has the news of every choice, and the lines of any ending in the order shown', () => {
  for (const [id, s] of Object.entries(SCENES)) for (const option of Object.keys(s.options)) expect(NARRATED[outcomeOf({ scene: id, option })]).toEqual([s.options[option].news]);
  for (const [id, e] of Object.entries(EVENTS)) for (const option of Object.keys(e.options)) expect(NARRATED[outcomeOf({ event: id, option })], id).toHaveLength(1);
  expect(outcomeOf({ rest: 'chapel' })).toBe(null);
  expect(outcomeOf(null)).toBe(null);
  const base = LEVELS.find((l) => l.final).outro;
  const outro = storyOutro({ story: { gravedigger: 'take', hesk: 'home', lament: 'vow', journal: 'burn' } }, base);
  expect(endingLines(outro).join(' ')).toBe(outro.replace('\n\n', ' '));
  expect(endingLines(outro)).toHaveLength(4);
  expect(endingLines(storyOutro({}, base))).toEqual([base]);
  expect(ENDINGS).toHaveLength(7);
});

describe('the narrator', () => {
  const was = { ctx: sfx.ctx, muted: sfx.muted, voiceLevel: sfx.voiceLevel };
  let sources;
  beforeEach(() => {
    vi.useFakeTimers();
    const node = () => ({ connect: (to) => to, gain: { value: 1, setTargetAtTime() {} }, frequency: {}, Q: {}, threshold: {}, ratio: {}, attack: {}, release: {} });
    sources = [];
    sfx.ctx = {
      state: 'running', currentTime: 10, createGain: node, createBiquadFilter: node, createDynamicsCompressor: node,
      createBufferSource: () => {
        const s = { ...node(), start: vi.fn(), stop: vi.fn() };
        sources.push(s);
        return s;
      },
      decodeAudioData: () => Promise.resolve({ duration: 1 }),
    };
    sfx.muted = false;
    sfx.voiceLevel = node();
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const data = readFileSync(fileOf(/([\w-]+)\.bin$/.exec(url)[1]));
      return { ok: true, arrayBuffer: async () => new Uint8Array(data).buffer };
    }));
    narrator.camp({ fresh: true });
    narrator.on = true;
  });
  afterEach(() => {
    narrator.camp({ fresh: true });
    Object.assign(sfx, was);
    voices.talk = null;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const wait = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

  it('reads a scene once as it opens, not again as the camp redraws or it’s chosen again', async () => {
    narrator.camp({ pic: 'lament' });
    narrator.camp({ pic: 'lament' });
    await wait();
    expect(sources).toHaveLength(1);
    expect(sources[0].start).toHaveBeenCalledTimes(1);
    expect(narrator.reading).toBe('lament');
    sources[0].onended();
    expect(narrator.reading).toBe(null);
    narrator.camp({ pic: 'altar' });
    narrator.camp({ pic: 'lament' });
    await wait();
    expect(sources).toHaveLength(1);
  });

  it('reads it again in a new run', async () => {
    narrator.camp({ pic: 'lament' });
    await wait();
    narrator.camp({ fresh: true });
    narrator.camp({ pic: 'lament' });
    await wait();
    expect(sources).toHaveLength(2);
  });

  it('stops when the picture goes, and says nothing for one passed by quickly', async () => {
    narrator.camp({ pic: 'altar' });
    await wait(100);
    narrator.camp({ pic: 'lament' });
    await wait();
    expect(sources).toHaveLength(1);
    narrator.camp();
    expect(sources[0].stop).toHaveBeenCalled();
    expect(narrator.reading).toBe(null);
  });

  it('waits for the browser to let sound play', async () => {
    sfx.ctx.state = 'suspended';
    narrator.camp({ pic: 'altar' });
    await wait(3000);
    expect(sources).toHaveLength(0);
    sfx.ctx.state = 'running';
    await wait();
    expect(sources).toHaveLength(1);
  });

  it('stays quiet when switched off or muted, but the button still reads and stops', async () => {
    sfx.muted = true;
    narrator.camp({ pic: 'chapel' });
    await wait();
    sfx.muted = false;
    narrator.on = false;
    narrator.camp({ pic: 'lament' });
    await wait();
    expect(fetch).not.toHaveBeenCalled();
    sfx.unlock = vi.fn();
    await narrator.press('lament');
    await wait();
    delete sfx.unlock;
    expect(narrator.reading).toBe('lament');
    expect(sources).toHaveLength(1);
    narrator.press('lament');
    expect(narrator.reading).toBe(null);
    expect(sources[0].stop).toHaveBeenCalled();
  });

  it('reads what a choice led to, then the next picture’s words', async () => {
    narrator.camp({ news: 'lament-vow', pic: 'altar' });
    await wait();
    expect(narrator.reading).toBe('lament-vow');
    sources[0].onended();
    await wait();
    expect(narrator.reading).toBe('altar');
    expect(sources).toHaveLength(2);
  });

  it('goes on with the news over a room without a picture, and gives way to one picked', async () => {
    narrator.camp({ news: 'lament-vow' });
    await wait();
    narrator.camp({ news: 'lament-vow', pic: null });
    expect(narrator.reading).toBe('lament-vow');
    narrator.camp({ news: 'lament-vow', pic: 'altar' });
    expect(sources[0].stop).toHaveBeenCalled();
    await wait();
    expect(narrator.reading).toBe('altar');
  });

  it('reads the ending line by line after the fanfare, and stops between lines too', async () => {
    const lines = [NARRATED.ending[0], NARRATED.ending[2], NARRATED.ending[7]];
    narrator.ending(lines);
    await wait(2000);
    expect(sources).toHaveLength(0);
    await wait(2000);
    expect(sources).toHaveLength(1);
    sources[0].onended();
    await wait();
    expect(sources).toHaveLength(2);
    expect(narrator.reading).toBe('ending');
    sources[1].onended();
    narrator.ending(null);
    await wait(5000);
    expect(sources).toHaveLength(2);
    expect(narrator.reading).toBe(null);
  });
});
