// Hero Bonds & Duo Synergies (rules 14): heroes who heal, Help, or flank together across a
// campaign forge a Bond (at BOND_THRESHOLD points), unlocking two passive combat perks:
//   - Shield of Comrades: +1 AC while standing adjacent to a conscious bonded partner
//   - Tandem Strike: +1 to hit and +2 damage against a foe a bonded partner damaged this round

const SLOTS = new Set(['F', 'W', 'R', 'C']);

export const BOND_THRESHOLD = 3;
export const BOND_MAX = 10;

/** Canonical sorted pair key for two hero slots, e.g. 'F-W', or null if invalid/same. */
export function bondKey(a, b) {
  if (!SLOTS.has(a) || !SLOTS.has(b) || a === b) return null;
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/** Sanitize a saved bonds object, dropping unknown keys or out-of-range values. */
export function cleanBonds(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const [a, b] = k.split('-');
    const ck = bondKey(a, b);
    if (ck && Number.isInteger(v) && v > 0) out[ck] = Math.min(BOND_MAX, v);
  }
  return out;
}

/** True when hero slots `a` and `b` have forged a Bond. */
export function isBonded(bonds, a, b) {
  const k = bondKey(a, b);
  return !!k && (bonds?.[k] ?? 0) >= BOND_THRESHOLD;
}

/** Partner slots bonded with `slot`. */
export function bondedPartners(bonds, slot) {
  if (!bonds || !SLOTS.has(slot)) return [];
  const out = [];
  for (const other of SLOTS) if (other !== slot && isBonded(bonds, slot, other)) out.push(other);
  return out;
}

/**
 * Merge a fight's bond gains into the campaign's bonds.
 * Returns `{ bonds, forged }` where `forged` lists newly bonded `[slotA, slotB]` pairs.
 */
export function mergeBonds(prev, gains) {
  const bonds = cleanBonds(prev);
  const forged = [];
  if (!gains || typeof gains !== 'object') return { bonds, forged };
  for (const [k, delta] of Object.entries(gains)) {
    const [a, b] = k.split('-');
    const ck = bondKey(a, b);
    if (!ck || !Number.isInteger(delta) || delta <= 0) continue;
    const before = bonds[ck] ?? 0;
    const after = Math.min(BOND_MAX, before + delta);
    bonds[ck] = after;
    if (before < BOND_THRESHOLD && after >= BOND_THRESHOLD) forged.push(ck.split('-'));
  }
  return { bonds, forged };
}
