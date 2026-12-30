import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { newCampaign, runDifficulty } from '../src/game/campaign.js';
import { applyCommand, aiTurn, monsterTurn, unitRef } from '../src/game/replay.js';
import { extractHighlights, pickSupportedMimeType } from '../src/game/highlightReel.js';
import { createClipRecorder } from '../src/render/clipRecorder.js';

describe('Item 6: Auto-Director Highlight Reel & WebM Clip Exporter', () => {
  it('picks preferred WebM codec via pickSupportedMimeType', () => {
    expect(pickSupportedMimeType(null)).toBe('');
    expect(pickSupportedMimeType({ isTypeSupported: (t) => t === 'video/webm;codecs=vp8' })).toBe('video/webm;codecs=vp8');
    expect(pickSupportedMimeType({ isTypeSupported: () => true })).toBe('video/webm;codecs=vp9');
    expect(pickSupportedMimeType({ isTypeSupported: () => false })).toBe('');
  });

  it('extracts chronological top highlights (including Final Blow / Overkill / Crits) from a recorded fight', () => {
    const camp = newCampaign('normal');
    camp.party.F.level = 6;
    const arena = {
      id: 'reel-test',
      name: 'Reel Test Chamber',
      rows: [
        '#########',
        '#.......#',
        '#.F.g.g.#',
        '#.......#',
        '#########',
      ],
    };
    const seed = 42;
    const g = new Game(arena, { party: camp.party, difficulty: runDifficulty('normal', 0), rng: seeded(seed), rules: RULES });
    g.start();
    const log = [];
    let guard = 0;
    while (!g.over && guard++ < 60) {
      const u = g.current;
      if (aiTurn(g, u)) {
        for (const s of monsterTurn(g, u)) void s;
        g.endTurn();
        continue;
      }
      const foe = g.living('monsters')[0];
      if (!foe) break;
      const dist = Math.max(Math.abs(u.x - foe.x), Math.abs(u.z - foe.z));
      const atkIdx = u.attacks.findIndex((a) => (a.reach ?? 1) >= dist);
      let cmd;
      if (atkIdx >= 0 && !u.actionUsed) {
        cmd = { type: 'attack', target: unitRef(g, foe), attack: atkIdx };
      } else if (dist > 1 && u.movesLeft > 0) {
        cmd = { type: 'move', x: u.x + Math.sign(foe.x - u.x), z: u.z };
      } else {
        cmd = { type: 'end' };
      }
      const res = applyCommand(g, cmd);
      if (res?.ok) log.push(cmd);
      else {
        applyCommand(g, { type: 'end' });
        log.push({ type: 'end' });
      }
    }

    expect(log.length).toBeGreaterThan(0);
    const rec = {
      node: arena.id,
      seed,
      rules: RULES,
      party: structuredClone(camp.party),
      difficulty: 'normal',
      log,
    };

    const highlights = extractHighlights(rec, arena, { maxItems: 3 });
    expect(highlights.length).toBeGreaterThanOrEqual(1);
    expect(highlights.length).toBeLessThanOrEqual(3);
    // Strict chronological order
    for (let i = 1; i < highlights.length; i++) {
      expect(highlights[i].index).toBeGreaterThan(highlights[i - 1].index);
    }
    for (const h of highlights) {
      expect(typeof h.title).toBe('string');
      expect(typeof h.x).toBe('number');
      expect(typeof h.z).toBe('number');
      expect(h.round).toBeGreaterThanOrEqual(1);
    }
    if (g.over === 'victory') {
      expect(highlights.some((h) => h.kind === 'finalBlow' || h.kind === 'overkill' || h.kind === 'kill')).toBe(true);
    }
  });

  it('handles missing MediaRecorder gracefully in createClipRecorder', () => {
    const prev = globalThis.MediaRecorder;
    globalThis.MediaRecorder = undefined;
    try {
      const rec = createClipRecorder({ stage: { dom: {} } });
      expect(rec.isRecording()).toBe(false);
      const res = rec.start();
      expect(res.ok).toBe(false);
      expect(res.reason).toMatch(/MediaRecorder/i);
    } finally {
      globalThis.MediaRecorder = prev;
    }
  });
});
