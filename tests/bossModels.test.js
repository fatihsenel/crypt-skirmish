import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { SPECS, DEFAULT_CLIPS } from '../src/render/modelSpecs.js';

/** The JSON part of a .glb. */
function glbJson(path) {
  const buf = readFileSync(path);
  return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
}

const bosses = Object.entries(SPECS).filter(([, s]) => s.file.startsWith('bosses/'));

describe('the bosses’ own models (scripts/boss-models.mjs)', () => {
  it('are Tharok, Nekhet and the gargoyle', () => {
    expect(bosses.map(([code]) => code).sort()).toEqual(['a', 'l', 'v']);
  });

  it.each(bosses)('%s has its clips, its weapon, its rig and the picture it was made from', (code, spec) => {
    const json = glbJson(`public/models/${spec.file}.glb`);
    const clips = json.animations.map((a) => a.name);
    for (const clip of Object.values({ ...DEFAULT_CLIPS, ...spec.clips })) expect(clips).toContain(clip);
    const nodes = json.nodes.map((n) => n.name);
    for (const name of [...(spec.show ?? []), 'handslot.r', 'handslot.l', 'head']) expect(nodes).toContain(name);
    expect(json.skins?.length).toBeGreaterThan(0);
    expect(existsSync(`docs/boss-models/${spec.file.split('/')[1]}.jpg`)).toBe(true);
  });
});
