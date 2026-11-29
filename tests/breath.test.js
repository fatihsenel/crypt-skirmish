import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { breathes, breathGap } from '../src/render/breath.js';
import { bladePoints } from '../src/render/weaponTrail.js';
import { createUnit } from '../src/game/units.js';

describe('breath in the cold', () => {
  it('only the living breathe', () => {
    expect(breathes(createUnit('F', 0, 0))).toBe(true);
    expect(breathes(createUnit('g', 0, 0))).toBe(true);
    expect(breathes(createUnit('s', 0, 0))).toBe(false); // a skeleton
    expect(breathes(createUnit('a', 0, 0))).toBe(false); // the gargoyle
    expect(breathes(createUnit('j', 0, 0))).toBe(false); // an ooze
  });

  it('breathes quicker walking and hurt', () => {
    expect(breathGap(false, 0)).toBeGreaterThan(breathGap(true, 0));
    expect(breathGap(false, 0)).toBeGreaterThan(breathGap(false, 1));
    expect(breathGap(false, 1)).toBeGreaterThan(breathGap(false, 2));
  });
});

describe('a weapon trail', () => {
  it('runs from part way up the weapon to the end farthest from the hand', () => {
    const hand = new THREE.Group();
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.05));
    sword.position.y = 0.6; // grip at the hand, blade up
    hand.add(sword);
    const { base, tip } = bladePoints(sword);
    expect(tip.y).toBeCloseTo(1.1);
    expect(base.y).toBeGreaterThan(0.1);
    expect(base.y).toBeLessThan(tip.y);
    expect(Math.abs(tip.x)).toBeLessThan(1e-6);
  });

  it('finds a blade pointing down the hand too', () => {
    const hand = new THREE.Group();
    const knife = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.05));
    knife.position.x = -0.25;
    hand.add(knife);
    expect(bladePoints(knife).tip.x).toBeCloseTo(-0.45);
  });
});
