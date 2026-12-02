// Redistribute healing potions evenly across living heroes at camp.

import { livingCodes } from './grave.js';

export function canSplitPotions(s) {
  const n = livingCodes(s).map((c) => s.party[c].potions ?? 0);
  return n.length > 1 && Math.max(...n) - Math.min(...n) > 1;
}

export function splitPotions(prev) {
  const s = structuredClone(prev);
  const alive = livingCodes(s);
  if (alive.length < 2) return s;
  const total = alive.reduce((n, c) => n + (s.party[c].potions ?? 0), 0);
  let rem = total % alive.length;
  for (const c of alive) s.party[c].potions = Math.floor(total / alive.length) + (rem-- > 0 ? 1 : 0);
  return s;
}
