// Slayer Bounties & Bestiary Mastery Ranks.
// Daily rotating contracts reward Runeshards & Callsign Titles; monster family kills advance
// Bronze (3) -> Silver (10) -> Gold (25) Slayer Mastery.

const STORE_KEY = 'crypt-skirmish:bounties';

export const BOUNTY_POOL = [
  { id: 'win_room',    title: 'Crypt Sweeper',      desc: 'Win any battle in Campaign, Gauntlet, Spire, or Trials.', target: 1, reward: 20, titleUnlock: 'Cryptbane' },
  { id: 'combo_2',     title: 'Elemental Alchemist', desc: 'Trigger 2 elemental terrain combos in combat.',          target: 2, reward: 25, titleUnlock: 'Stormbreaker' },
  { id: 'shrine_use',  title: 'Relic Channeler',    desc: 'Activate a Floodgate, Arcane Obelisk, or Blood Shrine.', target: 1, reward: 20, titleUnlock: 'Shrinekeeper' },
  { id: 'clean_win',   title: 'Flawless Vanguard',  desc: 'Win a fight with zero downed heroes.',                   target: 1, reward: 30, titleUnlock: 'Unbroken' },
  { id: 'synchro_1',   title: 'Synchro Tactician',  desc: 'Unleash a 100% Momentum Synchro Burst.',                 target: 1, reward: 25, titleUnlock: 'Ascendant' },
  { id: 'fast_win',    title: 'Blitz Skirmisher',   desc: 'Clear a room in 4 rounds or fewer.',                     target: 1, reward: 30, titleUnlock: 'Swiftblade' },
];

export const MASTERY_FAMILIES = [
  { id: 'undead',     name: 'Undead Legion',   icon: '💀', perk: '+1 dmg vs Undead lore mastery',     codes: ['s', 'z', 'h', 'w', 'm', 'n', 'x', 'S'] },
  { id: 'goblinoid',  name: 'Goblinoids & Orcs', icon: '🪓', perk: '+1 init vs Ambushers lore mastery', codes: ['g', 'b', 'o', 'k', 'O', 'G', 'B'] },
  { id: 'monstrous',  name: 'Crypt Horrors',   icon: '🐉', perk: '+1 save vs Hazards lore mastery',   codes: ['d', 'p', 'c', 'j', 'r', 'a', 'D', 'M', 'I', 'T'] },
];

export function dailyBountiesFor(dayStr = '2026-12-29') {
  let h = 0;
  for (let i = 0; i < dayStr.length; i++) h = (h * 33 + dayStr.charCodeAt(i)) | 0;
  const start = Math.abs(h) % BOUNTY_POOL.length;
  return [0, 2, 4].map((off) => BOUNTY_POOL[(start + off) % BOUNTY_POOL.length]);
}

export function loadBounties(dayStr = '2026-12-29') {
  const base = { day: dayStr, progress: {}, claimed: {}, titles: [], kills: { undead: 0, goblinoid: 0, monstrous: 0 } };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (!raw) return base;
    const p = JSON.parse(raw);
    const sameDay = p?.day === dayStr;
    return {
      day: dayStr,
      progress: sameDay && p?.progress ? { ...p.progress } : {},
      claimed: sameDay && p?.claimed ? { ...p.claimed } : {},
      titles: Array.isArray(p?.titles) ? [...new Set(p.titles)] : [],
      kills: { undead: 0, goblinoid: 0, monstrous: 0, ...(p?.kills ?? {}) },
    };
  } catch {
    return base;
  }
}

export function saveBounties(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

/** Update daily bounty progress & monster family kills after a completed fight. */
export function recordBountyFight({ dayStr = '2026-12-29', won = false, rounds = 99, downed = 0, combos = 0, shrines = 0, synchros = 0, slainCodes = [] }) {
  const st = loadBounties(dayStr);
  const bump = (id, n = 1) => { st.progress[id] = (st.progress[id] ?? 0) + n; };
  if (won) bump('win_room', 1);
  if (combos > 0) bump('combo_2', combos);
  if (shrines > 0) bump('shrine_use', shrines);
  if (won && downed === 0) bump('clean_win', 1);
  if (synchros > 0) bump('synchro_1', synchros);
  if (won && rounds <= 4) bump('fast_win', 1);
  for (const code of slainCodes) {
    const fam = MASTERY_FAMILIES.find((f) => f.codes.includes(code)) ?? MASTERY_FAMILIES[2];
    st.kills[fam.id] = (st.kills[fam.id] ?? 0) + 1;
  }
  return saveBounties(st);
}

/** Claim a completed daily bounty, returning { ok, reward, titleUnlock, state }. */
export function claimBounty(dayStr, bountyId) {
  const st = loadBounties(dayStr);
  const b = dailyBountiesFor(dayStr).find((x) => x.id === bountyId);
  if (!b) return { ok: false, state: st };
  if (st.claimed[bountyId] || (st.progress[bountyId] ?? 0) < b.target) return { ok: false, state: st };
  st.claimed[bountyId] = true;
  if (b.titleUnlock && !st.titles.includes(b.titleUnlock)) st.titles.push(b.titleUnlock);
  saveBounties(st);
  return { ok: true, reward: b.reward, titleUnlock: b.titleUnlock, state: st };
}

export function masteryRank(kills = 0) {
  if (kills >= 25) return { tier: 'Gold', next: 25, pct: 100 };
  if (kills >= 10) return { tier: 'Silver', next: 25, pct: Math.round((kills / 25) * 100) };
  if (kills >= 3)  return { tier: 'Bronze', next: 10, pct: Math.round((kills / 10) * 100) };
  return { tier: 'Novice', next: 3, pct: Math.round((kills / 3) * 100) };
}
