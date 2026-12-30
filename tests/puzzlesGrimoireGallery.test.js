import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { newCampaign, runDifficulty } from '../src/game/campaign.js';
import {
  CRYPT_PUZZLES,
  puzzleById,
  puzzleToLevel,
  applyPuzzleSetup,
  puzzleStars,
  loadPuzzleProgress,
  recordPuzzleSolve,
} from '../src/game/puzzles.js';
import {
  LORE_CHAPTERS,
  SYNERGY_CODEX,
  MASTERY_MILESTONES,
  computeCryptMastery,
  claimMasteryMilestone,
} from '../src/game/grimoire.js';
import {
  FEATURED_COMMUNITY_MAPS,
  fetchCommunityMaps,
  publishCommunityMap,
  upvoteCommunityMap,
  hasVoted,
  reportCommunityMapResult,
} from '../src/game/communityGallery.js';
import { decodeCryptCode, validateBlueprint, starterBlueprint, saveBlueprint } from '../src/game/dungeonForge.js';
import worker from '../worker/src/index.js';

function makeLocalStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

beforeEach(() => {
  globalThis.localStorage = makeLocalStorage();
});

describe('Tactical Chess Puzzles (Crypt Trial Chambers)', () => {
  it('defines 8 unique puzzles that all build valid playable Game rooms', () => {
    expect(CRYPT_PUZZLES).toHaveLength(8);
    const ids = new Set();
    for (const p of CRYPT_PUZZLES) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(puzzleById(p.id)).toBe(p);
      const lv = puzzleToLevel(p);
      const camp = newCampaign('normal');
      const g = new Game(lv, { party: camp.party, difficulty: runDifficulty('normal', 0), rng: seeded(p.seed) });
      applyPuzzleSetup(g, p);
      expect(g.living('heroes').length).toBeGreaterThanOrEqual(1);
      expect(g.living('monsters').length).toBeGreaterThanOrEqual(1);
      for (const m of g.living('monsters')) {
        expect(m.unaware).toBe(false);
        if (p.foeHp?.[m.code] != null) {
          expect(m.hp).toBeLessThanOrEqual(p.foeHp[m.code]);
        }
      }
    }
  });

  it('scores 3/2/1 stars against par and persists best solves', () => {
    expect(puzzleStars(1, 1)).toBe(3);
    expect(puzzleStars(2, 1)).toBe(2);
    expect(puzzleStars(3, 1)).toBe(1);

    const first = recordPuzzleSolve('chasmPush', 2, 1);
    expect(first.newlySolved).toBe(true);
    expect(first.stars).toBe(2);
    expect(loadPuzzleProgress().chasmPush.stars).toBe(2);

    const better = recordPuzzleSolve('chasmPush', 1, 1);
    expect(better.newlySolved).toBe(false);
    expect(better.improved).toBe(true);
    expect(better.stars).toBe(3);
    expect(loadPuzzleProgress().chasmPush.bestRounds).toBe(1);
  });
});

describe('Crypt Lore Grimoire & Mastery Compendium', () => {
  it('ships 8 lore chapters, 8 synergy cards, and unlocks chapters dynamically', () => {
    expect(LORE_CHAPTERS).toHaveLength(8);
    expect(SYNERGY_CODEX).toHaveLength(8);
    expect(MASTERY_MILESTONES).toHaveLength(4);

    const base = computeCryptMastery();
    expect(base.unlockedLore).toBe(1); // Chapter I always unlocked
    expect(base.pct).toBeGreaterThan(0);

    // Solving 3 puzzles at par + saving a custom blueprint boosts mastery past 25%
    recordPuzzleSolve('chasmPush', 1, 1);
    recordPuzzleSolve('oilInferno', 1, 1);
    recordPuzzleSolve('sparkCistern', 2, 2);
    saveBlueprint(starterBlueprint('skirmish'));

    const after = computeCryptMastery();
    expect(after.unlockedLore).toBeGreaterThanOrEqual(4);
    expect(after.pct).toBeGreaterThanOrEqual(25);

    const claim = claimMasteryMilestone(25);
    expect(claim.ok).toBe(true);
    expect(claim.milestone.shards).toBe(25);

    const dup = claimMasteryMilestone(25);
    expect(dup.ok).toBe(false);

    const locked = claimMasteryMilestone(100);
    expect(locked.ok).toBe(false);
  });
});

describe('Community Dungeon Gallery & Worker /custom-maps API', () => {
  it('ships 4 valid featured community maps and supports local publish, upvote, and clear stats', async () => {
    expect(FEATURED_COMMUNITY_MAPS).toHaveLength(4);
    for (const m of FEATURED_COMMUNITY_MAPS) {
      const bp = decodeCryptCode(m.code);
      expect(bp).not.toBeNull();
      expect(validateBlueprint(bp).ok).toBe(true);
    }

    const bp = { ...starterBlueprint('vault'), name: 'Test Gallery Vault' };
    const pub = await publishCommunityMap(bp, 'Alden', { fetchFn: null, allowed: false });
    expect(pub.ok).toBe(true);
    expect(pub.entry.name).toBe('Test Gallery Vault');

    const maps = await fetchCommunityMaps({ fetchFn: null });
    expect(maps.some((m) => m.name === 'Test Gallery Vault')).toBe(true);
    expect(maps.length).toBeGreaterThanOrEqual(5);

    const target = maps.find((m) => m.name === 'Test Gallery Vault');
    expect(hasVoted(target.id)).toBe(false);
    const v1 = await upvoteCommunityMap(target, { fetchFn: null, allowed: false });
    expect(v1.ok).toBe(true);
    expect(hasVoted(target.id)).toBe(true);
    const v2 = await upvoteCommunityMap(target, { fetchFn: null, allowed: false });
    expect(v2.ok).toBe(false);

    await reportCommunityMapResult(target, true, { fetchFn: null, allowed: false });
    const after = await fetchCommunityMaps({ fetchFn: null });
    const updated = after.find((m) => m.name === 'Test Gallery Vault');
    expect(updated.plays).toBe(1);
    expect(updated.clears).toBe(1);
  });

  it('handles Worker POST/GET /custom-maps, /custom-maps/vote, and /custom-maps/result', async () => {
    const rows = [];
    const env = {
      PLAYERS: 'https://game.example',
      DB: {
        prepare(sql) {
          return {
            _args: [],
            bind(...args) { this._args = args; return this; },
            async run() {
              if (sql.startsWith('INSERT OR IGNORE INTO custom_maps')) {
                const [at, name, author, code, party_level, weather] = this._args;
                if (!rows.some((r) => r.code === code)) {
                  rows.push({ id: rows.length + 1, at, name, author, code, party_level, weather, upvotes: 1, plays: 0, clears: 0 });
                }
              } else if (sql.includes('upvotes = upvotes + 1')) {
                const hit = rows.find((r) => r.id === this._args[0]);
                if (hit) hit.upvotes++;
              } else if (sql.includes('plays = plays + 1')) {
                const [clearInc, id] = this._args;
                const hit = rows.find((r) => r.id === id);
                if (hit) { hit.plays++; hit.clears += clearInc; }
              }
              return { success: true };
            },
            async all() {
              return { results: [...rows].sort((a, b) => b.upvotes - a.upvotes) };
            },
          };
        },
      },
    };

    const code = FEATURED_COMMUNITY_MAPS[0].code;
    // Reject unauthorized origin
    const badOrigin = await worker.fetch(new Request('https://api.example/custom-maps', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
      body: JSON.stringify({ name: 'Bad', author: 'X', code }),
    }), env);
    expect(badOrigin.status).toBe(403);

    // Reject malformed code
    const badCode = await worker.fetch(new Request('https://api.example/custom-maps', {
      method: 'POST',
      headers: { Origin: 'https://game.example' },
      body: JSON.stringify({ name: 'Bad', author: 'X', code: 'NOT-VALID' }),
    }), env);
    expect(badCode.status).toBe(400);

    // Valid publish
    const okPost = await worker.fetch(new Request('https://api.example/custom-maps', {
      method: 'POST',
      headers: { Origin: 'https://game.example' },
      body: JSON.stringify({ name: 'Iron Crypt', author: 'Varek', code, partyLevel: 5, weather: 'storm' }),
    }), env);
    expect(okPost.status).toBe(201);

    // Vote + clear result
    const voteRes = await worker.fetch(new Request('https://api.example/custom-maps/vote', {
      method: 'POST',
      headers: { Origin: 'https://game.example' },
      body: JSON.stringify({ id: 1 }),
    }), env);
    expect(voteRes.status).toBe(204);

    const clearRes = await worker.fetch(new Request('https://api.example/custom-maps/result', {
      method: 'POST',
      headers: { Origin: 'https://game.example' },
      body: JSON.stringify({ id: 1, won: true }),
    }), env);
    expect(clearRes.status).toBe(204);

    // Fetch list
    const listRes = await worker.fetch(new Request('https://api.example/custom-maps', { method: 'GET' }), env);
    expect(listRes.status).toBe(200);
    const data = await listRes.json();
    expect(data.maps).toHaveLength(1);
    expect(data.maps[0].upvotes).toBe(2);
    expect(data.maps[0].plays).toBe(1);
    expect(data.maps[0].clears).toBe(1);
  });
});
