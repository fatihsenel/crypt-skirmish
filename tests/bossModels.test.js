import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { SPECS, DEFAULT_CLIPS } from '../src/render/modelSpecs.js';

/** The JSON part of a .glb. */
function glbJson(path) {
  const buf = readFileSync(path);
  return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
}

const bosses = Object.entries(SPECS).filter(([, s]) => s.file.startsWith('bosses/'));
const heroes = Object.entries(SPECS).filter(([, s]) => s.file.startsWith('heroes/'));

describe('the figures of our own (scripts/boss-models.mjs)', () => {
  it('are the bosses’ and the enemies’ that used to be recoloured', () => {
    expect(bosses.map(([code]) => code).sort().join('')).toBe('EHYabdfghlpqtuvwxyz');
  });

  it('are every hero’s too', () => {
    expect(heroes.map(([code]) => code).sort().join('')).toBe('ABCDFKMPRSWZ');
  });

  it('keep the heroes’ capes, which the game dyes', () => {
    for (const [code, spec] of heroes) {
      expect(glbJson(`public/models/${spec.file}.glb`).nodes.some((n) => /_Cape$/.test(n.name)), code).toBe(true);
    }
  });

  it.each([...bosses, ...heroes])('%s has its clips, its weapon, its rig and the picture it was made from', (code, spec) => {
    const json = glbJson(`public/models/${spec.file}.glb`);
    const clips = json.animations.map((a) => a.name.split('|').pop());
    const wanted = spec.quadruped ? ['idle', 'walk', 'melee', 'die'].map((k) => spec.clips[k]) : Object.values({ ...DEFAULT_CLIPS, ...spec.clips });
    for (const clip of wanted) expect(clips).toContain(clip);
    const nodes = json.nodes.map((n) => n.name);
    const joints = spec.quadruped ? ['Head', 'Tail1'] : [...(spec.show ?? []), ...(spec.ranged ?? []), 'handslot.r', 'handslot.l', 'head'];
    for (const name of joints) expect(nodes).toContain(name);
    expect(json.skins?.length).toBeGreaterThan(0);
    expect(existsSync(`docs/boss-models/${spec.file.split('/')[1]}.jpg`)).toBe(true);
  });
});
