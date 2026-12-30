// Daily Shared 3-Room Dungeon + Wordle-Style Emoji Result Card (RULES >= 25).
// Deterministic fixed-seed daily challenge with a rotating 2-mutator combo,
// tactical scoring, streak tracking, and 1-click shareable summary cards.

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const STORE_KEY = 'crypt-skirmish:daily-dungeon';

export const DAILY_MUTATORS = [
  { id: 'glassCannon', name: 'Glass Cannon', icon: '🗡', desc: 'All crits land on 19–20 and deal +25% dmg, foes hit +1 harder.', pact: 'glassCannon' },
  { id: 'floodedHalls', name: 'Flooded Halls', icon: '🌧', desc: 'Monsoon rain fills crypt lanes for lightning & frost combos.', weather: 'rain' },
  { id: 'bloodmoonFrenzy', name: 'Bloodmoon', icon: '🌕', desc: 'Bloodmoon grants +2 melee damage & vampiric sustain on kills.', weather: 'bloodmoon' },
  { id: 'volatileCorpses', name: 'Volatile Dead', icon: '💥', desc: 'Slain monsters detonate for 1d8 fire around them.', pact: 'volatileCorpses' },
  { id: 'arcaneOverload', name: 'Arcane Surge', icon: '🔮', desc: '+1 1st-level spell slot per hero, -15% max HP.', pact: 'arcaneOverload' },
  { id: 'ashfallEmbers', name: 'Ashfall', icon: '🌋', desc: 'Volcanic ash empowers fire attacks (+2 dmg) across all rooms.', weather: 'ashfall' },
];

const ROOM_TIERS = [
  ['crypt', 'warren', 'ossuary'],
  ['catacombs', 'vault', 'barrow'],
  ['sanctum', 'throne', 'gallery'],
];

const ROOM_LABELS = {
  crypt: 'The Crypt Door',
  warren: 'Goblin Warren',
  ossuary: 'Flooded Ossuary',
  catacombs: 'The Catacombs',
  vault: 'Sunken Vault',
  barrow: 'The Barrow',
  sanctum: 'Necromancer’s Sanctum',
  throne: 'Throne of Bones',
  gallery: 'Whispering Gallery',
};

export function todayDateKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dailyDungeonPlan(dateKey = todayDateKey()) {
  const seed = Math.abs(hash(`daily-3room:${dateKey}`)) || 1;
  const rooms = ROOM_TIERS.map((tier, idx) => {
    const id = tier[Math.abs(hash(`${dateKey}:r${idx}`)) % tier.length];
    return { id, name: ROOM_LABELS[id] ?? id, tier: idx + 1 };
  });
  const m1Idx = Math.abs(hash(`${dateKey}:m1`)) % DAILY_MUTATORS.length;
  let m2Idx = Math.abs(hash(`${dateKey}:m2`)) % DAILY_MUTATORS.length;
  if (m2Idx === m1Idx) m2Idx = (m1Idx + 1) % DAILY_MUTATORS.length;
  const mutators = [DAILY_MUTATORS[m1Idx], DAILY_MUTATORS[m2Idx]];
  const pacts = mutators.map((m) => m.pact).filter(Boolean);
  const weather = mutators.find((m) => m.weather)?.weather ?? 'none';
  return { dateKey, seed, partyLevel: 4, rooms, mutators, pacts, weather };
}

export function scoreDailyDungeon({
  roomsCleared = 0,
  totalRooms = 3,
  totalRounds = 1,
  hpPct = 0,
  assists = 0,
  wallBreaks = 0,
  overkills = 0,
  combos = 0,
} = {}) {
  const base = roomsCleared * 400 + (roomsCleared >= totalRooms ? 300 : 0);
  const speedBonus = Math.max(0, 360 - totalRounds * 15);
  const hpBonus = Math.round(Math.max(0, Math.min(100, hpPct)) * 3);
  const tactical = assists * 40 + wallBreaks * 50 + overkills * 45 + combos * 60;
  return base + speedBonus + hpBonus + tactical;
}

export function formatDailyShareCard(run) {
  const total = run.totalRooms ?? 3;
  const cleared = Math.max(0, Math.min(total, run.roomsCleared ?? 0));
  const roomBoxes = Array.from({ length: total }, (_, i) => {
    if (i < cleared) return '🟩';
    if (i === cleared && run.failed) return '🟥';
    return '⬛';
  }).join('');
  const hpPct = Math.round(Math.max(0, Math.min(100, run.hpPct ?? 0)));
  const hpBlocks = Math.round(hpPct / 20);
  const hpBar = '🟦'.repeat(hpBlocks) + '⬜'.repeat(5 - hpBlocks);
  const mutLine = (run.mutators ?? []).map((m) => `${m.icon} ${m.name}`).join(' · ');
  return [
    `⚔️ Crypt Skirmish Daily #${run.dateKey}`,
    mutLine || 'Standard Crypt Rules',
    `Rooms: ${roomBoxes} (${cleared}/${total})`,
    `Party HP: ${hpBar} ${hpPct}% · ${run.totalRounds ?? 0} turns`,
    `Score: ${run.score ?? 0} pts`,
    `💥 Overkills: ${run.overkills ?? 0} | 🤝 Assists: ${run.assists ?? 0} | 🛡 Breaks: ${run.wallBreaks ?? 0}`,
  ].join('\n');
}

export function loadDailyDungeonHistory() {
  try {
    if (typeof localStorage === 'undefined') return { streak: 0, lastDate: null, bestByDate: {}, lastRun: null };
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { streak: 0, lastDate: null, bestByDate: {}, lastRun: null };
    const p = JSON.parse(raw);
    return {
      streak: Number(p?.streak ?? 0),
      lastDate: p?.lastDate ?? null,
      bestByDate: p?.bestByDate && typeof p.bestByDate === 'object' ? p.bestByDate : {},
      lastRun: p?.lastRun ?? null,
    };
  } catch {
    return { streak: 0, lastDate: null, bestByDate: {}, lastRun: null };
  }
}

export function recordDailyDungeonRun(run) {
  const hist = loadDailyDungeonHistory();
  const prevBest = hist.bestByDate[run.dateKey]?.score ?? -1;
  if ((run.score ?? 0) >= prevBest) hist.bestByDate[run.dateKey] = run;
  hist.lastRun = run;
  if (run.roomsCleared >= (run.totalRooms ?? 3)) {
    if (hist.lastDate !== run.dateKey) {
      const yesterday = new Date(run.dateKey + 'T12:00:00');
      yesterday.setDate(yesterday.getDate() - 1);
      const yKey = todayDateKey(yesterday);
      hist.streak = hist.lastDate === yKey ? hist.streak + 1 : 1;
      hist.lastDate = run.dateKey;
    }
  }
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(hist));
  } catch { /* private mode */ }
  return hist;
}
