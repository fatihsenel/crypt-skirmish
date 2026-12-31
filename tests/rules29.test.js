import { describe, it, expect } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { levelById } from '../src/game/maps.js';
import { isPhalanxBraced, isPackFlanking, isWarhornRallied, summarizeEnemyFormations } from '../src/game/formations.js';
import {
  MERCENARIES,
  hireMercenary,
  dismissMercenary,
  loadActiveMercenary,
  executeMercenaryTurn,
} from '../src/game/mercenaries.js';

describe('Rules 29: Mercenary Contracts (Tavern Board) & Enemy Squad Formations', () => {
  it('hires, refunds, and executes 1-room Mercenary contracts in combat', () => {
    expect(RULES).toBe(29);
    expect(MERCENARIES).toHaveLength(4);

    const map = new Map();
    const store = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    };

    expect(hireMercenary('sapper', 10, store).ok).toBe(false);
    const hired = hireMercenary('sapper', 40, store);
    expect(hired.ok).toBe(true);
    expect(hired.newGold).toBe(15);
    expect(loadActiveMercenary(store)).toBe('sapper');

    // Switching contracts refunds previous fee cleanly
    const swapped = hireMercenary('marksman', 15, store);
    expect(swapped.ok).toBe(true);
    expect(swapped.newGold).toBe(10);

    const dismissed = dismissMercenary(10, store);
    expect(dismissed.ok).toBe(true);
    expect(dismissed.newGold).toBe(40);
    expect(loadActiveMercenary(store)).toBeNull();

    // Execute mercenary support strike in combat
    const g = new Game(levelById('crypt'), { seed: 9, rules: 29, mercenary: 'hexblade' });
    const mBefore = g.momentum;
    const ev = executeMercenaryTurn(g, 'hexblade');
    expect(ev).toBeTruthy();
    expect(ev.damage).toBeGreaterThan(0);
    expect(g.momentum).toBeGreaterThan(mBefore);
  });

  it('activates Squad Phalanx (+1 AC), Pack Flank (+2 hit) & Warhorn Rally (+2 dmg) only at rules >= 29', () => {
    const g = new Game(levelById('crypt'), { seed: 5, rules: 29, senses: false });
    const monsters = g.units.filter((u) => u.team === 'monsters' && u.alive && !u.swarm);
    const heroes = g.units.filter((u) => u.team === 'heroes' && u.alive);

    // Cluster 3 monsters orthogonally -> center monster gains Phalanx (+1 AC)
    const [m0, m1, m2] = monsters;
    m0.x = 6; m0.z = 5;
    m1.x = 7; m1.z = 5;
    m2.x = 6; m2.z = 6;
    expect(isPhalanxBraced(g, m0)).toBe(true);
    const acPhalanx = g.acOf(m0);
    m2.x = 12; m2.z = 12; // Shove breaks the 3-unit cluster
    expect(isPhalanxBraced(g, m0)).toBe(false);
    expect(g.acOf(m0)).toBe(acPhalanx - 1);

    // Isolated hero surrounded by 2 monsters -> Pack Flank (+2 to hit)
    const h0 = heroes[0];
    h0.x = 8; h0.z = 5;
    for (const other of heroes.slice(1)) { other.x = 1; other.z = 1; }
    m0.x = 7; m0.z = 5;
    m1.x = 9; m1.z = 5;
    expect(isPackFlanking(g, m0, h0)).toBe(true);

    // Warhorn Commander Rally (+2 dmg near Elite/Boss)
    m1.elite = 'warlord';
    expect(isWarhornRallied(g, m0)).toBe(true);
    expect(summarizeEnemyFormations(g).length).toBeGreaterThanOrEqual(2);
  });
});
