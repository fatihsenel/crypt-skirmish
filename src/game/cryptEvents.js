// Interactive Crypt Choice Events (RPG Dilemmas, RULES >= 25).
// Between rooms, resolve branching encounters with real party skill checks
// (Stealth, Arcana, Athletics, Wisdom, Charisma) awarding boons, gold, shards, or risky curses.

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const abilityMod = (s) => Math.floor((s - 10) / 2);

const BOON_KEY = 'crypt-skirmish:event-boon';

const DEFAULT_HEROES = {
  F: { name: 'Brannoc', stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 }, prof: 2 },
  W: { name: 'Ilsa', stats: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 }, prof: 2 },
  R: { name: 'Wren', stats: { str: 10, dex: 16, con: 12, int: 12, wis: 14, cha: 12 }, prof: 2 },
  C: { name: 'Maela', stats: { str: 14, dex: 10, con: 14, int: 10, wis: 16, cha: 12 }, prof: 2 },
};

const STAT_LABEL = {
  str: 'Athletics (STR)',
  dex: 'Stealth (DEX)',
  int: 'Arcana (INT)',
  wis: 'Insight (WIS)',
  cha: 'Persuasion (CHA)',
};

export const CRYPT_EVENTS = [
  {
    id: 'whisperingMirror',
    title: 'The Whispering Mirror',
    icon: '🪞',
    story: 'A silvered mirror hangs unclouded in the damp stone. Inside, your reflections smile half a breath too late, gesturing toward a crack in the frame.',
    choices: [
      {
        id: 'arcana',
        label: 'Decode the mirror rune',
        desc: 'Arcana check (DC 13) to siphon its warded shimmer.',
        stat: 'int',
        dc: 13,
        onSuccess: {
          text: 'The rune unspools into warm sapphire light! Your next fight begins shielded and charged.',
          shards: 15,
          seasonXp: 60,
          boon: { label: 'Mirror Ward (+10 Temp HP, +20% Momentum)', tempHp: 10, momentum: 20 },
        },
        onFail: {
          text: 'The glass snaps shut with a piercing whisper. Your lead hero feels chilled (-3 starting HP).',
          boon: { label: 'Mirror Chill (Lead −3 HP)', leadHpDelta: -3 },
        },
      },
      {
        id: 'shatter',
        label: 'Shatter the glass',
        desc: 'Take +1 Weapon Oil charge for every hero, risk waking nearby foes.',
        stat: 'str',
        dc: 12,
        onSuccess: {
          text: 'Silver dust coats your blades with sharp static energy!',
          gold: 20,
          boon: { label: 'Silvered Edge (+1 Oil, +1 to hit)', extraCoatings: 1, hitBonus: 1 },
        },
        onFail: {
          text: 'Shards scatter loudly across the hall — nearby monsters stay on edge (+1 hit).',
          gold: 10,
          boon: { label: 'Roused Guard (Foes +1 hit)', monsterHitBonus: 1 },
        },
      },
    ],
  },
  {
    id: 'woundedDeserter',
    title: 'The Wounded Deserter',
    icon: '🩸',
    story: 'A goblin trapper slumps by a extinguished brazier, clutching a brass key. “Mercy,” it rasps. “Spare me and I’ll map their weak flanks.”',
    choices: [
      {
        id: 'persuade',
        label: 'Bind wounds & question it',
        desc: 'Persuasion check (DC 12) for ambush intelligence.',
        stat: 'cha',
        dc: 12,
        onSuccess: {
          text: 'Grateful, the deserter marks every loose flagstone and grants your vanguard lethal speed.',
          seasonXp: 50,
          boon: { label: 'Flank Intel (+1 to hit, +5 ft speed)', hitBonus: 1, speedBonus: 1 },
        },
        onFail: {
          text: 'It bolts into the shadows, though it drops a pouch of bent coins.',
          gold: 15,
        },
      },
      {
        id: 'loot',
        label: 'Take the pouch silently',
        desc: 'Guaranteed gold & shards without rolling.',
        onSuccess: {
          text: 'You pry loose the brass pouch and move on before anyone hears.',
          gold: 25,
          shards: 10,
        },
      },
    ],
  },
  {
    id: 'cursedReliquary',
    title: 'The Cursed Reliquary',
    icon: '⚰️',
    story: 'Golden incense leaks from a chained iron box stamped with a cracked crown. Faint thunder vibrates inside.',
    choices: [
      {
        id: 'unlock',
        label: 'Pick the warded clasp',
        desc: 'Stealth check (DC 13) to safely claim the relic aura.',
        stat: 'dex',
        dc: 13,
        onSuccess: {
          text: 'The clasp clicks cleanly. Storm-infused oil and gilded fervor flood the warband!',
          gold: 30,
          shards: 20,
          boon: { label: 'Storm Reliquary (+25% Momentum, +1 Oil)', momentum: 25, extraCoatings: 1 },
        },
        onFail: {
          text: 'A needle bites your scout’s palm — you grab 15 gold before slamming the lid.',
          gold: 15,
          boon: { label: 'Reliquary Curse (Lead −4 HP)', leadHpDelta: -4 },
        },
      },
      {
        id: 'consecrate',
        label: 'Purify the altar',
        desc: 'Insight check (DC 12) for a protective blessing.',
        stat: 'wis',
        dc: 12,
        onSuccess: {
          text: 'Clean radiance washes over the party, fortifying every hero.',
          seasonXp: 70,
          boon: { label: 'Purified Aegis (+12 Temp HP)', tempHp: 12 },
        },
        onFail: {
          text: 'The incense resists, granting only a modest shimmer of ward.',
          boon: { label: 'Faint Ward (+5 Temp HP)', tempHp: 5 },
        },
      },
    ],
  },
  {
    id: 'smugglersGamble',
    title: 'Smuggler’s Gamble',
    icon: '🎲',
    story: 'Behind a false brick sits a skeleton dealer gripping three black bone dice and an oiled oil-flask satchel.',
    choices: [
      {
        id: 'roll',
        label: 'Match the bone dice',
        desc: 'Insight check (DC 13) for a massive momentum & oil windfall.',
        stat: 'wis',
        dc: 13,
        onSuccess: {
          text: 'Double sixes! The skeleton’s jaw rattles in approval and the flask cache is yours.',
          gold: 40,
          boon: { label: 'Loaded Dice (+30% Momentum, +1 Oil)', momentum: 30, extraCoatings: 1 },
        },
        onFail: {
          text: 'Snake eyes! A cold draft blows out your lantern, though you keep one spare vial.',
          boon: { label: 'Spare Vial (+1 Oil)', extraCoatings: 1 },
        },
      },
      {
        id: 'smash',
        label: 'Pry open the stash',
        desc: 'Athletics check (DC 12) to take the cache by force.',
        stat: 'str',
        dc: 12,
        onSuccess: {
          text: 'The rusted chest splits wide — polished steel and extra coats for everyone!',
          shards: 15,
          boon: { label: 'Smuggler Cache (+1 to hit, +1 Oil)', hitBonus: 1, extraCoatings: 1 },
        },
        onFail: {
          text: 'You bruise a shoulder wrenching the lid, freeing only a handful of coins.',
          gold: 12,
        },
      },
    ],
  },
  {
    id: 'altarOfTheHollow',
    title: 'Altar of the Hollow',
    icon: '🕯️',
    story: 'Black candles burn without melting around a shallow stone bowl pulsing with indigo ember-light.',
    choices: [
      {
        id: 'drink',
        label: 'Offer a drop of blood',
        desc: 'High stakes: Lead hero starts −5 HP for huge combat power.',
        onSuccess: {
          text: 'The bowl flares crimson-gold! Every hero burns with fierce momentum.',
          shards: 25,
          seasonXp: 80,
          boon: { label: 'Hollow Pact (+2 to hit, +35% Momentum, Lead −5 HP)', hitBonus: 2, momentum: 35, leadHpDelta: -5 },
        },
      },
      {
        id: 'snuff',
        label: 'Snuff the candles',
        desc: 'Arcana check (DC 12) to safely bank protective wards.',
        stat: 'int',
        dc: 12,
        onSuccess: {
          text: 'Violet ash settles over your armor like featherlight mail.',
          seasonXp: 50,
          boon: { label: 'Ash Mail (+10 Temp HP, +5 ft speed)', tempHp: 10, speedBonus: 1 },
        },
        onFail: {
          text: 'The wick sparks twice before dying. Nothing lost, nothing gained.',
          gold: 10,
        },
      },
    ],
  },
  {
    id: 'feyBargain',
    title: 'The Lantern Sprite',
    icon: '✨',
    story: 'A tiny ember-winged sprite dances inside a cracked lantern, offering to lace your weapons with fairy lightning for a song.',
    choices: [
      {
        id: 'charm',
        label: 'Sing the old marching tune',
        desc: 'Persuasion check (DC 12) to win the sprite’s blessing.',
        stat: 'cha',
        dc: 12,
        onSuccess: {
          text: 'The sprite giggles and dives across your blades, leaving shimmering sparks!',
          seasonXp: 65,
          boon: { label: 'Fey Tailwind (+5 ft speed, +1 Oil, +15% Momentum)', speedBonus: 1, extraCoatings: 1, momentum: 15 },
        },
        onFail: {
          text: 'Off-key! It pinches a nose and zips off, leaving +5 Temp HP from laughter.',
          boon: { label: 'Sprite Shimmer (+5 Temp HP)', tempHp: 5 },
        },
      },
      {
        id: 'catch',
        label: 'Trap the lantern',
        desc: 'Stealth check (DC 13) to harvest raw arcane shards.',
        stat: 'dex',
        dc: 13,
        onSuccess: {
          text: 'You snap the latch in time — pure luminous shards crackle in your pack!',
          shards: 30,
          gold: 20,
        },
        onFail: {
          text: 'It slips right through the brass bars, mocking you from the ceiling.',
          boon: { label: 'Mocked Guard (Foes +1 hit)', monsterHitBonus: 1 },
        },
      },
    ],
  },
];

export function statLabel(stat) {
  return STAT_LABEL[stat] ?? String(stat || '').toUpperCase();
}

/** Find the best hero in `party` for rolling a given ability check. */
export function bestHeroForStat(party, stat) {
  let best = null;
  for (const slot of ['F', 'W', 'R', 'C']) {
    const rec = party?.[slot];
    if (rec && rec.alive === false) continue;
    const base = DEFAULT_HEROES[slot];
    const stats = rec?.stats ?? base.stats;
    const prof = rec?.prof ?? base.prof ?? 2;
    const mod = abilityMod(stats[stat] ?? 10);
    const bonus = mod + prof;
    const candidate = { slot, name: rec?.name ?? base.name, mod, prof, bonus };
    if (!best || candidate.bonus > best.bonus) best = candidate;
  }
  return best ?? { slot: 'F', name: 'Brannoc', mod: 0, prof: 2, bonus: 2 };
}

export function pickNextEvent(seed = Date.now()) {
  const idx = Math.abs(hash(String(seed))) % CRYPT_EVENTS.length;
  return CRYPT_EVENTS[idx];
}

/** Resolve a player's dilemma choice with deterministic or live RNG. */
export function resolveEventChoice(eventId, choiceId, party = null, rng = Math.random) {
  const event = CRYPT_EVENTS.find((e) => e.id === eventId);
  if (!event) return { ok: false, reason: 'Unknown event' };
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: 'Unknown choice' };

  let check = null;
  let success = true;
  if (choice.stat && choice.dc) {
    const hero = bestHeroForStat(party, choice.stat);
    const d20 = Math.floor(rng() * 20) + 1;
    const total = d20 + hero.bonus;
    success = total >= choice.dc;
    check = { hero, stat: choice.stat, dc: choice.dc, d20, bonus: hero.bonus, total, success };
  }

  const outcome = success ? choice.onSuccess : (choice.onFail ?? choice.onSuccess);
  if (outcome?.boon) savePendingEventBoon(outcome.boon);
  return { ok: true, event, choice, check, outcome };
}

export function loadPendingEventBoon() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(BOON_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function savePendingEventBoon(boon) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!boon) localStorage.removeItem(BOON_KEY);
    else localStorage.setItem(BOON_KEY, JSON.stringify(boon));
  } catch { /* private mode */ }
}

export function consumePendingEventBoon() {
  const boon = loadPendingEventBoon();
  if (boon) savePendingEventBoon(null);
  return boon;
}
