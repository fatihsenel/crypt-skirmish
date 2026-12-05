import { describe, it, expect } from 'vitest';
import { makeBackup, readBackup, restoreBackup, backupName, MAX_BYTES } from '../src/backup.js';

/** A localStorage stand-in. */
function store(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const NOW = new Date('2026-12-05T10:30:00Z');

describe('save backup', () => {
  it('keeps the game\'s keys, the campaign save among them, and nothing else', () => {
    const s = store({
      'crypt-skirmish.save': '{"v":1}',
      'crypt-skirmish:history': '[]',
      'crypt-skirmish:settings': '{}',
      'other-game:save': 'x',
    });
    const b = makeBackup(s, NOW);
    expect(b.game).toBe('crypt-skirmish');
    expect(b.made).toBe('2026-12-05T10:30:00.000Z');
    expect(Object.keys(b.keys).sort()).toEqual(['crypt-skirmish.save', 'crypt-skirmish:history', 'crypt-skirmish:settings']);
  });

  it('never puts the loss-replay read key in a backup', () => {
    const b = makeBackup(store({ 'crypt-skirmish:loss-key': 'secret', 'crypt-skirmish:loss-key-itch': 'secret2', 'crypt-skirmish:tips': '{}' }), NOW);
    expect(b.keys).not.toHaveProperty('crypt-skirmish:loss-key');
    expect(b.keys).not.toHaveProperty('crypt-skirmish:loss-key-itch');
    expect(JSON.stringify(b)).not.toContain('secret2');
    expect(JSON.stringify(b)).not.toContain('secret');
  });

  it('names the file by the day', () => {
    expect(backupName(NOW)).toBe('crypt-skirmish-saves-2026-12-05.json');
  });

  it('reads back what it wrote', () => {
    const b = makeBackup(store({ 'crypt-skirmish.save': '{"v":1}' }), NOW);
    const r = readBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    expect(r.backup.keys['crypt-skirmish.save']).toBe('{"v":1}');
    expect(r.count).toBe(1);
    expect(r.campaign).toBe(true);
  });

  it('refuses a file that isn\'t one of its backups', () => {
    expect(readBackup('not json').ok).toBe(false);
    expect(readBackup('{"game":"other","keys":{}}').ok).toBe(false);
    expect(readBackup(JSON.stringify({ game: 'crypt-skirmish', keys: {} })).ok).toBe(false); // empty
    expect(readBackup(JSON.stringify({ game: 'crypt-skirmish', keys: { 'evil:key': 'x' } })).ok).toBe(false);
    expect(readBackup(JSON.stringify({ game: 'crypt-skirmish', keys: { 'crypt-skirmish:tips': 5 } })).ok).toBe(false);
    expect(readBackup(JSON.stringify({ game: 'crypt-skirmish', keys: { 'crypt-skirmish:loss-key': 'x' } })).ok).toBe(false);
    expect(readBackup('x'.repeat(MAX_BYTES + 1)).ok).toBe(false);
  });

  it('restoring replaces this browser\'s saves but keeps its read key and other sites\' data', () => {
    const s = store({
      'crypt-skirmish.save': 'old',
      'crypt-skirmish:history': 'old',
      'crypt-skirmish:loss-key': 'mine',
      'other-game:save': 'x',
    });
    const b = makeBackup(store({ 'crypt-skirmish.save': 'new', 'crypt-skirmish:tips': '{}' }), NOW);
    restoreBackup(s, readBackup(JSON.stringify(b)).backup);
    expect(s.dump()).toEqual({
      'crypt-skirmish.save': 'new',
      'crypt-skirmish:tips': '{}',
      'crypt-skirmish:loss-key': 'mine',
      'other-game:save': 'x',
    });
  });
});
