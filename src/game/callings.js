// Hero Multiclassing — Secondary Callings (RULES >= 25).
// Each hero can adopt a hybrid Calling unlocked for Level 4+ theorycrafting and Warband Build Codes.

const STORE_KEY = 'crypt-skirmish:callings';

export const CALLINGS = {
  spellblade: {
    id: 'spellblade',
    name: 'Spellblade',
    icon: '⚔️',
    color: '#60c8ff',
    title: 'Arcane Duelist',
    perks: ['+1 weapon to-hit', '+2 melee damage', '+6 Temp HP at start'],
    desc: 'Weave shimmering wards into every blade strike for frontline magic pressure.',
  },
  shadowPriest: {
    id: 'shadowPriest',
    name: 'Shadow Priest',
    icon: '🌑',
    color: '#c084fc',
    title: 'Dusk Channeler',
    perks: ['+2 damage (all attacks)', 'Heal 3 HP on every kill'],
    desc: 'Harvest falling foes into grim vitality to outlast grueling crypt delves.',
  },
  battleChanter: {
    id: 'battleChanter',
    name: 'Battle Chanter',
    icon: '🎺',
    color: '#f0cf7b',
    title: 'War Skald',
    perks: ['Adjacent allies: +1 AC', 'Adjacent allies: +1 damage'],
    desc: 'Hold a tight formation and inspire nearby teammates with rhythmic war-hymns.',
  },
  arcaneTrickster: {
    id: 'arcaneTrickster',
    name: 'Arcane Trickster',
    icon: '🗡️',
    color: '#34d399',
    title: 'Hexblade Rogue',
    perks: ['+1 Weapon Oil charge', '+2 initiative', 'Crit on 19–20'],
    desc: 'Open every skirmish fast with coated blades and lethal critical precision.',
  },
  oathbreaker: {
    id: 'oathbreaker',
    name: 'Oathbreaker',
    icon: '💀',
    color: '#fb7185',
    title: 'Ashen Reaver',
    perks: ['+2 melee damage', '+4 crit necrotic dmg', '+10% Momentum on kill'],
    desc: 'Trade mercy for brutal executions that rapidly fuel your Party Synchro Burst.',
  },
  runesmith: {
    id: 'runesmith',
    name: 'Runesmith',
    icon: '🔨',
    color: '#f59e0b',
    title: 'Iron Warden',
    perks: ['+1 AC', '+8 Temp HP at start', '+2 Athletics on Shove/Push'],
    desc: 'Carve unyielding wards into heavy plate and shatter enemy Shield Walls with ease.',
  },
};

export const CALLING_LIST = Object.values(CALLINGS);

const EMPTY = () => ({ F: null, W: null, R: null, C: null });

export function loadCallings() {
  try {
    if (typeof localStorage === 'undefined') return EMPTY();
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return EMPTY();
    const parsed = JSON.parse(raw);
    const out = EMPTY();
    for (const slot of ['F', 'W', 'R', 'C']) {
      if (parsed?.[slot] && Object.hasOwn(CALLINGS, parsed[slot])) out[slot] = parsed[slot];
    }
    return out;
  } catch {
    return EMPTY();
  }
}

export function saveCallings(map) {
  const clean = EMPTY();
  for (const slot of ['F', 'W', 'R', 'C']) {
    if (map?.[slot] && Object.hasOwn(CALLINGS, map[slot])) clean[slot] = map[slot];
  }
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(clean));
  } catch { /* private mode */ }
  return clean;
}

export function setHeroCalling(slot, callingId) {
  const cur = loadCallings();
  if (!['F', 'W', 'R', 'C'].includes(slot)) return cur;
  cur[slot] = callingId && Object.hasOwn(CALLINGS, callingId) ? callingId : null;
  return saveCallings(cur);
}
