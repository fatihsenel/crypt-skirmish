import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { NARRATED, narration } from '../src/audio/narration.js';
import { readPack } from '../src/audio/linePack.js';
import { voices } from '../src/audio/voices.js';
import { sfx } from '../src/audio/sfx.js';
import { narrator } from '../src/ui/narrator.js';

const fileOf = (id) => `public/sounds/scenes/${id}.bin`;

// Failing here? A scene, a stop or a rest was added or reworded: `npm run narrator` speaks it.
it('has every scene, stop and rest read with today’s words, and none left over', () => {
  expect(readdirSync('public/sounds/scenes').sort()).toEqual(NARRATED.map((id) => `${id}.bin`).sort());
  for (const id of NARRATED) {
    const pack = readPack(readFileSync(fileOf(id)));
    expect([...pack.keys()], id).toEqual([narration(id)]);
    const { seconds, data } = pack.get(narration(id));
    expect(seconds, id).toBeGreaterThan(narration(id).length * 0.04);
    expect(seconds, id).toBeLessThan(3 + narration(id).length * 0.09);
    expect(data.length, id).toBeGreaterThan(10000);
  }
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
      const data = readFileSync(fileOf(/(\w+)\.bin$/.exec(url)[1]));
      return { ok: true, arrayBuffer: async () => new Uint8Array(data).buffer };
    }));
    narrator.watch(null, { fresh: true });
    narrator.on = true;
  });
  afterEach(() => {
    narrator.watch(null, { fresh: true });
    Object.assign(sfx, was);
    voices.talk = null;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const wait = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

  it('reads a scene once as it opens, not again as the camp redraws or it’s chosen again', async () => {
    narrator.watch('lament');
    narrator.watch('lament');
    await wait();
    expect(sources).toHaveLength(1);
    expect(sources[0].start).toHaveBeenCalledTimes(1);
    expect(narrator.reading).toBe('lament');
    sources[0].onended();
    expect(narrator.reading).toBe(null);
    narrator.watch('altar');
    narrator.watch('lament');
    await wait();
    expect(sources).toHaveLength(1);
  });

  it('reads it again in a new run', async () => {
    narrator.watch('lament');
    await wait();
    narrator.watch(null, { fresh: true });
    narrator.watch('lament');
    await wait();
    expect(sources).toHaveLength(2);
  });

  it('stops when the picture goes, and says nothing for one passed by quickly', async () => {
    narrator.watch('altar');
    await wait(100);
    narrator.watch('lament');
    await wait();
    expect(sources).toHaveLength(1);
    narrator.watch(null);
    expect(sources[0].stop).toHaveBeenCalled();
    expect(narrator.reading).toBe(null);
  });

  it('waits for the browser to let sound play', async () => {
    sfx.ctx.state = 'suspended';
    narrator.watch('altar');
    await wait(3000);
    expect(sources).toHaveLength(0);
    sfx.ctx.state = 'running';
    await wait();
    expect(sources).toHaveLength(1);
  });

  it('stays quiet when switched off or muted, but the button still reads and stops', async () => {
    sfx.muted = true;
    narrator.watch('chapel');
    await wait();
    sfx.muted = false;
    narrator.on = false;
    narrator.watch('lament');
    await wait();
    expect(fetch).not.toHaveBeenCalled();
    sfx.unlock = vi.fn();
    await narrator.press();
    await wait();
    delete sfx.unlock;
    expect(narrator.reading).toBe('lament');
    expect(sources).toHaveLength(1);
    narrator.press();
    expect(narrator.reading).toBe(null);
    expect(sources[0].stop).toHaveBeenCalled();
  });
});
