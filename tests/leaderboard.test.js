import { describe, it, expect, vi } from 'vitest';
import { cleanCallsign, DEFAULT_CALLSIGN, fetchLeaderboard, sendScore, fetchEchoes, sendEcho } from '../src/leaderboard.js';

describe('leaderboard client helpers', () => {
  it('cleans callsigns and falls back to Wanderer', () => {
    expect(cleanCallsign('  Sir   Brannoc  ')).toBe('Sir Brannoc');
    expect(cleanCallsign('<script>alert(1)</script>')).toBe('scriptalert1script');
    expect(cleanCallsign('')).toBe(DEFAULT_CALLSIGN);
    expect(cleanCallsign('   !!!   ')).toBe(DEFAULT_CALLSIGN);
    expect(cleanCallsign('A'.repeat(30))).toHaveLength(18);
  });

  it('fetches leaderboard scores and handles offline failures cleanly', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ scores: [{ name: 'Wren', rounds: 3, downed: 0, dmg_taken: 4, code: 'abc' }] }),
    });
    const res = await fetchLeaderboard('daily', '2026-12-02', { fetchFn: okFetch });
    expect(res.ok).toBe(true);
    expect(res.scores).toHaveLength(1);
    expect(okFetch.mock.calls[0][0]).toContain('/leaderboard?mode=daily&period=2026-12-02');

    const failFetch = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await fetchLeaderboard('daily', '2026-12-02', { fetchFn: failFetch })).toEqual({ ok: false, scores: [] });
  });

  it('respects allowed flag on sendScore and sendEcho', () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true });
    expect(sendScore({ mode: 'daily' }, { fetchFn, allowed: false })).toBe(false);
    expect(sendEcho({ mode: 'daily' }, { fetchFn, allowed: false })).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();

    expect(sendScore({ mode: 'daily' }, { fetchFn, allowed: true })).toBe(true);
    expect(sendEcho({ mode: 'daily' }, { fetchFn, allowed: true })).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[0][0]).toMatch(/\/score$/);
    expect(fetchFn.mock.calls[1][0]).toMatch(/\/echo$/);
  });

  it('fetches echoes and returns empty array on error', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ echoes: [{ x: 2, z: 4, hero: 'Maela', round: 2, count: 1 }] }),
    });
    expect(await fetchEchoes('weekly', '2026-11-30', { fetchFn: okFetch })).toHaveLength(1);
    const badFetch = vi.fn().mockResolvedValue({ ok: false });
    expect(await fetchEchoes('weekly', '2026-11-30', { fetchFn: badFetch })).toEqual([]);
  });
});
