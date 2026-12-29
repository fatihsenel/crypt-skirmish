// Hall of Legends — Class Prestige Ranks (I–V) & Lifetime Hero Trophies (Item 6).
// Tracks lifetime kills, damage, and victories per hero class across all game modes.
// Each Prestige Rank (I–V) grants +2 maximum HP to that class under RULES >= 21.

const STORE_KEY = 'crypt-skirmish:legends';

export const PRESTIGE_TIERS = [
  { rank: 0, label: 'Initiate',      minKills: 0 },
  { rank: 1, label: 'I · Veteran',   minKills: 5 },
  { rank: 2, label: 'II · Champion', minKills: 15 },
  { rank: 3, label: 'III · Warlord', minKills: 30 },
  { rank: 4, label: 'IV · Mythic',   minKills: 60 },
  { rank: 5, label: 'V · Legend',    minKills: 100 },
];

export const LEGEND_CLASSES = [
  'Fighter', 'Paladin', 'Barbarian',
  'Wizard', 'Sorcerer', 'Warlock',
  'Rogue', 'Ranger', 'Monk',
  'Cleric', 'Druid', 'Bard',
];

export function prestigeFor(kills = 0) {
  let cur = PRESTIGE_TIERS[0];
  let next = PRESTIGE_TIERS[1];
  for (let i = 0; i < PRESTIGE_TIERS.length; i++) {
    if (kills >= PRESTIGE_TIERS[i].minKills) {
      cur = PRESTIGE_TIERS[i];
      next = PRESTIGE_TIERS[i + 1] ?? PRESTIGE_TIERS[i];
    }
  }
  const span = Math.max(1, next.minKills - cur.minKills);
  const pct = cur.rank === 5 ? 100 : Math.min(100, Math.round(((kills - cur.minKills) / span) * 100));
  return { ...cur, nextKills: next.minKills, pct, hpBonus: cur.rank * 2 };
}

export function loadLegends() {
  const base = {};
  for (const cls of LEGEND_CLASSES) base[cls] = { cls, kills: 0, damage: 0, fights: 0, wins: 0 };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return base;
    const p = JSON.parse(raw);
    for (const cls of LEGEND_CLASSES) {
      if (p?.[cls]) {
        base[cls] = {
          cls,
          kills: Math.max(0, Number(p[cls].kills ?? 0)),
          damage: Math.max(0, Number(p[cls].damage ?? 0)),
          fights: Math.max(0, Number(p[cls].fights ?? 0)),
          wins: Math.max(0, Number(p[cls].wins ?? 0)),
        };
      }
    }
    return base;
  } catch {
    return base;
  }
}

export function saveLegends(data) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch { /* private mode */ }
  return data;
}

/** Record a finished fight's hero damage, kills, and win/loss into Hall of Legends. */
export function recordLegendFight(game) {
  if (!game) return loadLegends();
  const data = loadLegends();
  const won = game.over === 'victory';
  const heroes = (game.units ?? []).filter((u) => u.team === 'heroes' && !u.servant);
  const byId = new Map(heroes.map((h) => [h.id, h]));
  for (const h of heroes) {
    const rec = data[h.cls];
    if (!rec) continue;
    rec.fights += 1;
    if (won) rec.wins += 1;
  }
  for (const b of game.blows ?? []) {
    const h = byId.get(b.by);
    const rec = h ? data[h.cls] : null;
    if (!rec) continue;
    rec.damage += Math.max(0, Number(b.dmg ?? 0));
    if (b.down) rec.kills += 1;
  }
  return saveLegends(data);
}

/** Return map of className -> Prestige HP bonus (+0..+10) for new Game(..., { prestige }). */
export function prestigeBonusMap(data = loadLegends()) {
  const out = {};
  for (const cls of LEGEND_CLASSES) {
    const bonus = prestigeFor(data[cls]?.kills ?? 0).hpBonus;
    if (bonus > 0) out[cls] = bonus;
  }
  return out;
}
