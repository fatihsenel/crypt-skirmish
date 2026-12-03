import { describe, it, expect } from 'vitest';
import {
  buildEvent, tradeEvent, townEvent, scoutEvent, bountyEvent, achievementEvents, floorEvent,
  diveEndEvent, coopEvent, settingsEvent,
} from '../src/statsEvents.js';
import { DEFAULT_SETTINGS } from '../src/game/settings.js';
import { tallyRows } from '../worker/src/index.js';

const DAY = '2026-12-03';

describe('statsEvents', () => {
  const all = [
    buildEvent('path', 'F', 'warden'), buildEvent('style', 'R', null), tradeEvent('buy', 'potion'),
    townEvent('smith', 2), scoutEvent('crypt', 'ambush'), bountyEvent('crypt', { met: true, gold: 20 }),
    ...achievementEvents([{ id: 'first-room', name: 'Into the dark' }]), floorEvent(4, 3), diveEndEvent(7, 'fallen'),
    coopEvent(true, 3), settingsEvent({ ...DEFAULT_SETTINGS, music: 0, effects: 0.5, glow: 'off' }),
  ];

  it('every event and every property is counted by the Worker', () => {
    for (const [name, data] of all) {
      const rows = tallyRows(name, data, DAY);
      expect(rows, name).not.toBeNull();
      for (const prop of Object.keys(data)) expect(rows.some((r) => r[2] === prop), `${name}.${prop}`).toBe(true);
    }
  });

  it('sends ids and short words, never names', () => {
    expect(achievementEvents([{ id: 'swift', name: 'Swift work', desc: 'Win…' }])).toEqual([['achievement', { id: 'swift' }]]);
    expect(buildEvent('path', 'W', null)[1].choice).toBe('none');
  });

  it('a room without a bounty sends nothing', () => {
    expect(bountyEvent('crypt', null)).toBeNull();
    expect(bountyEvent('crypt', { met: false })).toEqual(['bounty', { room: 'crypt', met: false }]);
  });

  it('settings bands the volumes', () => {
    expect(settingsEvent(DEFAULT_SETTINGS)[1]).toMatchObject({ sound: 'full', music: true, glow: 'auto', motion: 'system' });
    expect(settingsEvent({ ...DEFAULT_SETTINGS, music: 0, effects: 0.4, voices: 0 })[1]).toMatchObject({ sound: 'low', music: false });
    expect(settingsEvent({ ...DEFAULT_SETTINGS, music: 0, effects: 0, voices: 0 })[1].sound).toBe('off');
  });
});
