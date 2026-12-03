import { describe, it, expect } from 'vitest';
import {
  buildEvent, tradeEvent, townEvent, scoutEvent, bountyEvent, achievementEvents, floorEvent,
  diveEndEvent, coopEvent, settingsEvent, levelUpEvent, relicEvent, restEvent, diedEvent, diveStartEvent,
  installedEvent, usedEvent, USED,
} from '../src/statsEvents.js';
import { DEFAULT_SETTINGS } from '../src/game/settings.js';
import { tallyRows } from '../worker/src/index.js';

const DAY = '2026-12-03';

describe('statsEvents', () => {
  const all = [
    buildEvent('path', 'F', 'warden'), buildEvent('style', 'R', null), tradeEvent('buy', 'potion'),
    townEvent('smith', 2), scoutEvent('crypt', 'ambush'), bountyEvent('crypt', { met: true, gold: 20 }),
    ...achievementEvents([{ id: 'first-room', name: 'Into the dark' }]), floorEvent(4, 3), diveEndEvent(7, 'fallen'),
    coopEvent(true, 3), settingsEvent({ ...DEFAULT_SETTINGS, music: 0, effects: 0.5, glow: 'off' }, true),
    levelUpEvent('W', 4), relicEvent('veil', 'tomb'), restEvent('camp1'), diedEvent('R', 'crypt'), diveStartEvent(9),
    installedEvent(), usedEvent('photo-toggle', new Set()),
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

  it('counts each tool once a visit', () => {
    const seen = new Set();
    expect(usedEvent('title-bestiary', seen)).toEqual(['used', { what: 'bestiary' }]);
    expect(usedEvent('camp-bestiary', seen)).toBeNull(); // the same panel from camp
    expect(usedEvent('end-turn', seen)).toBeNull(); // not a tool we count
    expect(usedEvent(undefined, seen)).toBeNull();
    for (const what of Object.values(USED)) expect(what).toMatch(/^[a-z-]+$/);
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
