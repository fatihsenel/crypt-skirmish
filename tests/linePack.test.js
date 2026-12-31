import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { SPEAKERS, packOf, readPack, writePack } from '../src/audio/linePack.js';
import { voices } from '../src/audio/voices.js';
import { sfx } from '../src/audio/sfx.js';
import { SPEECH } from '../src/speech.js';
import unspoken from '../scripts/unspoken.json';

const unit = (team, code, over = {}) => ({ id: `${team}${code}`, team, code, name: 'X', x: 0, z: 0, ...over });

describe('spoken speech bubbles', () => {
  it('reads back the pack it writes', () => {
    const lines = [['Who’s next?', { seconds: 1.234, data: new Uint8Array([1, 2, 3]) }], ['Ha!', { seconds: 0.5, data: new Uint8Array([4]) }]];
    const pack = readPack(writePack(lines));
    expect([...pack.keys()]).toEqual(['Who’s next?', 'Ha!']);
    expect([...pack.get('Ha!').data]).toEqual([4]);
    expect(pack.get('Who’s next?').seconds).toBe(1.23);
    expect(() => readPack(writePack(lines).slice(0, -1))).toThrow(/short/);
  });

  it('has a pack for everyone who talks, and none for the risen dead', () => {
    for (const team of ['HEROES', 'MONSTERS']) {
      for (const code of Object.keys(SPEECH[team])) expect(packOf(unit(team.toLowerCase(), code)), `${team} ${code}`).toBeTruthy();
    }
    expect(packOf(unit('monsters', 'g', { name: 'Risen Goblin' }))).toBeNull();
    expect(packOf(unit('monsters', 'r'))).toBeNull();
  });

  // Failing here? A line in speech.js was added or reworded: `npm run battle-lines` speaks it.
  it('has a clip for every line but those turned down, and no more', () => {
    for (const [id, [team, code]] of Object.entries(SPEAKERS)) {
      const file = `public/sounds/lines/${id}.bin`;
      expect(existsSync(file), file).toBe(true);
      const pack = readPack(readFileSync(file));
      expect([...pack.keys()].sort(), id).toEqual([...new Set(Object.values(SPEECH[team][code]).flat())].filter((l) => !unspoken[id]?.includes(l)).sort());
      for (const [line, clip] of pack) {
        expect(clip.seconds, `${id}: ${line}`).toBeGreaterThan(0.2);
        expect(clip.seconds, `${id}: ${line}`).toBeLessThan(6);
        expect(clip.data.length, `${id}: ${line}`).toBeGreaterThan(500);
      }
    }
  });
});

describe('saying a line', () => {
  const was = { ctx: sfx.ctx, muted: sfx.muted, voiceLevel: sfx.voiceLevel };
  afterEach(() => {
    Object.assign(sfx, was);
    Object.assign(voices, { talk: null, busyUntil: 0, spokenCallouts: true });
    voices.packs.clear();
    vi.unstubAllGlobals();
  });

  /** A stand-in for Web Audio that counts what's started and stopped. */
  function listen() {
    const node = () => ({ connect: (to) => to, gain: { value: 1, setTargetAtTime() {} } });
    const log = { started: 0, stopped: 0 };
    sfx.ctx = {
      state: 'running', currentTime: 10, createGain: node,
      createBufferSource: () => ({ ...node(), start: () => log.started++, stop: () => log.stopped++ }),
      decodeAudioData: () => Promise.resolve({ duration: 1 }),
    };
    sfx.muted = false;
    sfx.voiceLevel = node();
    voices.packs.set('m-goblin', new Map([['Hee!', { seconds: 1, data: new Uint8Array(4) }]]));
    return log;
  }
  const settle = () => new Promise((ok) => setTimeout(ok));
  const goblin = unit('monsters', 'g');

  it('plays the clip, holds the speaker’s grunts and the heroes’ callouts, and stops if they die', async () => {
    const log = listen();
    expect(voices.say(goblin, 'Hee!')).toBe(true);
    await settle();
    expect(log.started).toBe(1);
    expect(voices.bark(goblin, 'attack')).toBe(true); // it's talking: no grunt over it
    expect(voices.bark(unit('heroes', 'F'), 'crit')).toBe(false);
    expect(log).toEqual({ started: 1, stopped: 0 });
    voices.bark(goblin, 'die');
    expect(log.stopped).toBe(1);
    expect(voices.talking).toBe(false);
  });

  it('gives way to the next line, even one still being decoded', async () => {
    const log = listen();
    voices.say(goblin, 'Hee!');
    voices.say(goblin, 'Hee!');
    await settle();
    expect(log.started).toBe(1);
  });

  it('stays quiet when muted, switched off or not loaded, and fetches a missing pack once', () => {
    listen();
    const fetch = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetch);
    voices.spokenCallouts = false;
    expect(voices.say(goblin, 'Hee!')).toBe(false);
    expect(voices.say(unit('monsters', 'o'), 'Raagh!')).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    voices.spokenCallouts = true;
    expect(voices.say(unit('monsters', 'o'), 'Raagh!')).toBe(false);
    voices.learn([unit('monsters', 'o'), unit('monsters', 'o'), unit('monsters', 'r')]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(/sounds\/lines\/m-orc\.bin$/);
  });
});
