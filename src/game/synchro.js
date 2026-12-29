// Party Momentum & 2-Hero Combo Ultimates ("Synchro Bursts", RULES >= 19).
// Momentum charges from 0 to 100 via crits (+15), kills (+20), elemental combos (+25),
// and shrine activations (+20). At 100, any living hero can unleash a Synchro Burst.

export const SYNCHRO_BURSTS = {
  tempestShatter: {
    id: 'tempestShatter',
    name: 'Tempest Shatter',
    icon: '⚡',
    color: '#60c8ff',
    subtitle: 'Storm + Frost Dual Ultimate',
    desc: 'Strikes all visible foes for 3d6 lightning (DC 15 DEX half), floods their tiles, and electrifies connected water.',
  },
  cataclysmicNova: {
    id: 'cataclysmicNova',
    name: 'Cataclysmic Nova',
    icon: '🔥',
    color: '#ff8a3d',
    subtitle: 'Inferno + Siege Dual Ultimate',
    desc: 'Unleashes a 3d8 fire shockwave (DC 15 DEX half) across visible foes, ignites grease/kegs, and shatters nearby stone columns.',
  },
  aegisPhalanx: {
    id: 'aegisPhalanx',
    name: 'Aegis Phalanx',
    icon: '🛡',
    color: '#f0cf7b',
    subtitle: 'Vanguard + Sanctuary Dual Ultimate',
    desc: 'Restores 12 HP to all living heroes, grants +10 temporary HP, and cleanses prone/poisoned/frightened conditions.',
  },
  shadowEclipse: {
    id: 'shadowEclipse',
    name: 'Shadow Eclipse',
    icon: '🌑',
    color: '#c084fc',
    subtitle: 'Skirmisher + Hex Dual Ultimate',
    desc: 'Deals 4d6 necrotic damage to the 2 highest-HP visible foes and grants every hero +15 ft movement this round.',
  },
};

export const SYNCHRO_LIST = Object.values(SYNCHRO_BURSTS);
