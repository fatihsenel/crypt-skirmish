import { describe, it, expect } from 'vitest';
import { renderScores } from '../src/ui/leaderboard.js';

describe('leaderboard panel', () => {
  it('shows the damage taken from the Worker\'s dmgTaken field', () => {
    const body = { innerHTML: '' };
    // the shape GET /leaderboard returns (worker/src/index.js: dmg_taken AS dmgTaken)
    renderScores(body, [{ id: 1, room: 'warren', name: 'Wanderer', rounds: 8, downed: 0, dmgTaken: 67, code: 'abc' }], true, 'daily');
    expect(body.innerHTML).toContain('67 dmg');
    expect(body.innerHTML).not.toContain('undefined');
  });
});
