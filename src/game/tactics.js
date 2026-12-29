// Bestiary & Unit Card tactical counter tips + elemental weakness/resistance badges (Item 2).

export const TACTICS = {
  g: { badges: ['🔥 Low HP'], tip: 'Focus down wounded goblins before they disengage and hide.' },
  s: { badges: ['☀ Turn Undead'], tip: 'Clustered skeletons fall fast to Fireball, Shatter, or Turn Undead.' },
  o: { badges: ['⚡ High Threat'], tip: 'Kite or slow charging orcs with Grease, Entangle, or Oil Flasks.' },
  r: { badges: ['🔥 AoE Weak'], tip: 'Clear packs quickly with Burning Hands or Thunderwave.' },
  b: { badges: ['💥 Cover'], tip: 'Blast its goblin bodyguards or shove it into coals and hazards.' },
  n: { badges: ['☀ Boss · Undead'], tip: 'Break Morvath’s concentration early and Counterspell or burst him before Phase II darkness.' },
  u: { badges: ['☠ Paralyze'], tip: 'Keep ranged attackers back; Cure/cleanse paralysis and kite through coals.' },
  h: { badges: ['☠ Stench Aura'], tip: 'Fight from range or equip Periapt of Proof against Poison to negate its stench.' },
  w: { badges: ['☀ Boss · Undead'], tip: 'Burn Varek down quickly before his Phase II rally raises fresh skeletons.' },
  m: { badges: ['🔥 Adhesive'], tip: 'Check suspicious chests with range or Oil + Fire before standing adjacent.' },
  k: { badges: ['🔥 Burn Webs'], tip: 'Hit webbed allies or spiders with fire to burn webs away for bonus 1d6 damage.' },
  e: { badges: ['☀ Radiant'], tip: 'Specters fly over ground hazards — use ranged magic and radiant damage.' },
  q: { badges: ['☀ Boss · Undead'], tip: 'Spread out before Phase II’s Banshee Wail and keep Aura of Protection close.' },
  y: { badges: ['🔥 Fire Weak', '☠ Rot'], tip: 'Prevent melee hits — Mummy Rot blocks healing until it expires.' },
  t: { badges: ['☀ Radiant'], tip: 'Keep high-HP heroes away from its life drain and burst it with radiant spells.' },
  x: { badges: ['⚡ Heavy Armor'], tip: 'Target its lower DEX saves with Lightning Bolt, Fireball, or Sacred Flame.' },
  l: { badges: ['☀ Boss · Sandstorm'], tip: 'Close into melee during Nekhet’s sandstorm (which penalizes ranged shots).' },
  a: { badges: ['💥 Shove Risk'], tip: 'Watch chasm edges — gargoyles throw heroes back on melee hits.' },
  z: { badges: ['☠ Petrify'], tip: 'Keep high-CON tanks in front and burst basilisks before petrifying gaze stacks.' },
  j: { badges: ['⚡ Don’t Split'], tip: 'Use spells, fire, or ranged attacks — melee weapon hits split Ochre Jellies in two!' },
  i: { badges: ['🔥 Kiteable'], tip: 'Stay out of its path and bombard it from afar with fire or lightning.' },
  d: { badges: ['☀ Radiant / Crit'], tip: 'Finish zombies with radiant damage or crits to bypass Undead Fortitude.' },
  c: { badges: ['🔥 AoE Weak'], tip: 'Swarms resist plain weapons; burn them with Fireball, Burning Hands, or Oil + Fire.' },
  f: { badges: ['🎯 Priority'], tip: 'Cut down the Cult Fanatic first — its summoned skeletons collapse when it falls.' },
  p: { badges: ['☀ 2× Radiant'], tip: 'Shadows take DOUBLE radiant damage (Sacred Flame, Divine Smite) and weaken STR.' },
  H: { badges: ['💥 Break Formation'], tip: 'Separate hobgoblins with Shove or Thunderwave to deny their Martial Advantage.' },
  Y: { badges: ['🔥 AoE Weak'], tip: 'Break up kobold packs early before Pack Tactics gives them free advantage.' },
  v: { badges: ['💥 Boss · Charge'], tip: 'Stand behind pillars or walls to deny Tharok’s 10-ft charge lane.' },
  E: { badges: ['❄ Icewalk', '🔥 Melt'], tip: 'Fire melts its black-ice advantage and bursts low-HP mephits fast.' },
  O: { badges: ['❄ Cold Breath'], tip: 'Spread out against its frost breath and ignite oil slicks beneath it.' },
  G: { badges: ['❄ Cold Breath'], tip: 'Avoid lining up in cones and focus-fire before its breath recharges.' },
  V: { badges: ['❄ Boss · Dragon'], tip: 'Spread out against Skarnvald’s breath and falling ice; melt black ice with fire.' },
};

/** Return tactical badges & tip for a monster code (or null for heroes/unknown). */
export function tacticsFor(unit) {
  if (!unit || unit.team === 'heroes') return null;
  return TACTICS[unit.code] ?? null;
}
