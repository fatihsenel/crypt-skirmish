import { describe, it, expect } from 'vitest';
import { readTallies, toTune, comebackText } from '../src/tallies.js';

describe('reading the Worker’s tallies', () => {
  it('adds up totals and property values, and ranks rooms by loss rate', () => {
    const t = readTallies([
      { event: 'fight-won', prop: '', value: '', n: 3 },
      { event: 'fight-won', prop: '', value: '', n: 2 }, // two days
      { event: 'fight-won', prop: 'room', value: 'crypt', n: 5 },
      { event: 'fight-lost', prop: 'room', value: 'crypt', n: 1 },
      { event: 'fight-lost', prop: 'room', value: 'throne', n: 4 },
      { event: 'fight-won', prop: 'room', value: 'throne', n: 1 },
      { event: 'fight-left', prop: 'input', value: 'keys', n: 2 },
      { event: 'fight-won', prop: 'input', value: 'keys', n: 1 },
    ]);
    expect(t.count('fight-won')).toBe(5);
    expect(t.count('nothing')).toBe(0);
    expect(t.values('fight-won', 'room')).toEqual({ crypt: 5, throne: 1 });
    expect(t.rooms.map((r) => r.id)).toEqual(['throne', 'crypt']);
    expect(t.rooms[0]).toMatchObject({ won: 1, lost: 4, left: 0, rate: 0.8 });
    expect(t.worst.id).toBe('throne'); // 5 fights
    expect(t.inputs).toEqual({ keys: 3 });
    expect(t.falls).toEqual({ heroes: 0, foes: 0 });
  });

  it('adds up falls into chasms: each value is how many fell in a fight', () => {
    const t = readTallies([
      { event: 'fight-won', prop: 'foesFell', value: '2', n: 3 },
      { event: 'fight-lost', prop: 'heroesFell', value: '1', n: 2 },
      { event: 'fight-left', prop: 'foesFell', value: '1', n: 1 },
    ]);
    expect(t.falls).toEqual({ heroes: 2, foes: 7 });
    expect(t.tumbles).toEqual({ heroes: 0, foes: 0 });
    expect(readTallies([{ event: 'fight-won', prop: 'foesTumbled', value: '2', n: 2 }]).tumbles).toEqual({ heroes: 0, foes: 4 });
  });

  it('names no worst room under 5 fights, and skips junk rows', () => {
    const t = readTallies([null, { event: 'fight-lost', prop: 'room', value: 'crypt', n: 4 }, { event: 'x', prop: '', value: '', n: 'many' }]);
    expect(t.worst).toBeNull();
    expect(t.count('x')).toBe(0);
    expect(readTallies('nope').rooms).toEqual([]);
  });
});

describe('rooms to tune', () => {
  const room = (id, won, lost, left = 0) => ({ id, won, lost, left, rate: won + lost ? lost / (won + lost) : 0 });

  it('flags a room lost clearly more often than the rest', () => {
    const flags = toTune([room('cistern', 20, 30), room('crypt', 80, 20), room('catacombs', 70, 10)]);
    expect(flags).toEqual([expect.objectContaining({ id: 'cistern', why: 'hard', fights: 50, rate: 0.6 })]);
    expect(flags[0].rest).toBeCloseTo(30 / 180);
  });

  it('leaves a room alone with too few fights or a small gap', () => {
    expect(toTune([room('cistern', 6, 9), room('crypt', 80, 20)])).toEqual([]); // 15 fights
    expect(toTune([room('cistern', 70, 30), room('crypt', 80, 20)])).toEqual([]); // 30% against 20%
    expect(toTune([room('cistern', 20, 30)])).toEqual([]); // nothing to compare with
  });

  it('flags a room players often leave half-way', () => {
    const flags = toTune([room('cistern', 30, 10, 25), room('crypt', 80, 20, 5), room('catacombs', 70, 10, 4)]);
    expect(flags).toEqual([expect.objectContaining({ id: 'cistern', why: 'left', fights: 65 })]);
    expect(flags[0].rate).toBeCloseTo(25 / 65);
  });

  it('comes with the tallies, the hardest first', () => {
    const rows = [
      ['fight-won', 'cistern', 20], ['fight-lost', 'cistern', 30], ['fight-won', 'crypt', 80], ['fight-lost', 'crypt', 20],
      ['fight-won', 'throne', 10], ['fight-lost', 'throne', 40], ['fight-left', 'catacombs', 30], ['fight-won', 'catacombs', 30],
    ].map(([event, value, n]) => ({ event, prop: 'room', value, n }));
    expect(readTallies(rows).tune.map((f) => [f.id, f.why])).toEqual([['throne', 'hard'], ['cistern', 'hard'], ['catacombs', 'left']]);
  });
});

describe('comebacks', () => {
  const row = (event, attempt, n) => ({ event, prop: 'attempt', value: attempt, n });

  it('say how often a lost room is tried again and how the tries go', () => {
    const t = readTallies([
      row('fight-lost', '1', 40), row('fight-won', '1', 160),
      row('fight-lost', '2', 10), row('fight-won', '2', 20),
      row('fight-lost', '3', 4), row('fight-won', '3', 4),
      row('fight-won', '4+', 2),
    ]);
    expect(t.comebacks).toEqual({ lostFirst: 40, retried: 30, again: 40, againWon: 26, first: 200, firstWon: 160 });
  });

  it('are null without attempts, and a retry count never passes the losses', () => {
    expect(readTallies([{ event: 'fight-won', prop: '', value: '', n: 3 }]).comebacks).toBeNull();
    expect(readTallies([row('fight-won', '2', 5)]).comebacks).toMatchObject({ lostFirst: 0, retried: 5, again: 5, againWon: 5 });
  });
});

describe('comebacks in words', () => {
  it('give the retry rate and the later goes against the first', () => {
    expect(comebackText({ lostFirst: 40, retried: 30, again: 40, againWon: 26, first: 200, firstWon: 160 }))
      .toBe('75% of rooms lost at the first go were tried again; later goes won 65% (40 fights), first goes 80%.');
    expect(comebackText({ lostFirst: 2, retried: 5, again: 5, againWon: 5, first: 2, firstWon: 0 }))
      .toBe('100% of rooms lost at the first go were tried again; later goes won 100% (5 fights), first goes 0%.');
    expect(comebackText({ lostFirst: 0, retried: 0, again: 0, againWon: 0, first: 9, firstWon: 9 })).toBe('No room lost at the first go yet.');
    expect(comebackText(null)).toBe('');
  });
});
