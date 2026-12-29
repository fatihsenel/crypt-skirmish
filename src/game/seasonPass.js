// Seasonal Mastery Track — "Season of Embers" (20 Free Tiers, Item 6).
// Earn Season XP from every cleared room (+40), Spire floor (+60), Champion Trial (+75),
// Mythic Raid (+100), or Bounty claim (+50) to unlock Runeshards & exclusive Callsign Titles.

const STORE_KEY = 'crypt-skirmish:season-embers';

export const SEASON_NAME = 'Season of Embers';
export const XP_PER_TIER = 100;

export const SEASON_TIERS = Array.from({ length: 20 }, (_, i) => {
  const tier = i + 1;
  const titles = {
    5:  'Emberborne',
    10: 'Ashen Vanguard',
    15: 'Pyrebreaker',
    20: 'Crypt Immortal',
  };
  const title = titles[tier] ?? null;
  const shards = tier % 5 === 0 ? 40 : 15 + (tier % 3) * 5;
  return {
    tier,
    xpRequired: tier * XP_PER_TIER,
    shards,
    title,
    label: title ? `+${shards} ◆ & "${title}"` : `+${shards} ◆ Runeshards`,
  };
});

export function loadSeasonPass() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return { xp: 100, claimed: [] }; // start at Tier 1 unlocked so players can claim immediately!
    const p = JSON.parse(raw);
    return {
      xp: Math.max(0, Math.floor(Number(p?.xp ?? 100))),
      claimed: Array.isArray(p?.claimed) ? [...new Set(p.claimed.map(Number))] : [],
    };
  } catch {
    return { xp: 100, claimed: [] };
  }
}

export function saveSeasonPass(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

export function currentSeasonTier(xp = 0) {
  return Math.min(20, Math.floor(Math.max(0, xp) / XP_PER_TIER));
}

export function grantSeasonXp(amount = 40) {
  const st = loadSeasonPass();
  st.xp += Math.max(0, Math.floor(amount));
  return saveSeasonPass(st);
}

export function claimSeasonTier(tierNum) {
  const st = loadSeasonPass();
  const def = SEASON_TIERS.find((t) => t.tier === tierNum);
  if (!def || st.xp < def.xpRequired || st.claimed.includes(tierNum)) return { ok: false, state: st };
  st.claimed.push(tierNum);
  saveSeasonPass(st);
  return { ok: true, shards: def.shards, title: def.title, state: st };
}
