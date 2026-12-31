import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { SCENES } from '../src/game/story.js';
import { EVENTS, NODES, newCampaign } from '../src/game/campaign.js';
import { sceneArtId } from '../src/ui/campExtras.js';

const dir = new URL('../public/scenes/', import.meta.url);

describe('the pictures over scenes, stops and rests', () => {
  it('has one for every scene, stop, rest and the ending, and none left over', () => {
    const ids = [...Object.keys(SCENES), ...Object.keys(EVENTS), ...Object.keys(NODES).filter((id) => NODES[id].kind === 'rest'), 'ending'];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(existsSync(new URL(`${id}.webp`, dir)), id).toBe(true);
    expect(readdirSync(dir).filter((f) => f.endsWith('.webp')).sort()).toEqual(ids.map((id) => `${id}.webp`).sort());
  });

  it('shows the waiting scene first, then the chosen stop or rest, and none over a fight', () => {
    const at = { ...newCampaign(), cleared: ['crypt'], at: 'crypt' };
    expect(sceneArtId(at, 'pilgrim')).toBe('gravedigger');
    const answered = { ...at, story: { gravedigger: 'take' } };
    expect(sceneArtId(answered, 'pilgrim')).toBe('pilgrim');
    expect(sceneArtId(answered, 'warren')).toBe(null);
    expect(sceneArtId(answered, 'chapel')).toBe('chapel');
    expect(sceneArtId(answered, null)).toBe(null);
  });
});
