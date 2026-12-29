// Elemental Terrain & Draft Gauntlet / Boss Rush achievements (registered by main.js so
// the title screen stays within its 80 kB initial bundle budget).

import { registerAchievements } from './achievements.js';

export const EXTRA_ACHIEVEMENTS = [
  { id: 'electrify', name: 'Live wire', desc: 'Electrify water with lightning magic.', on: 'room', test: ({ feats }) => feats?.combos?.includes('electrify') },
  { id: 'ignite', name: 'Pyromancer', desc: 'Ignite a grease or oil slick.', on: 'room', test: ({ feats }) => feats?.combos?.includes('ignite') },
  { id: 'keg-blast', name: 'Powder monkey', desc: 'Detonate an Explosive Powder Keg.', on: 'room', test: ({ feats }) => feats?.combos?.includes('kegBlast') },
  { id: 'freeze-melt', name: 'Thermal shock', desc: 'Freeze water or melt ice with magic.', on: 'room', test: ({ feats }) => feats?.combos?.some((k) => k === 'freeze' || k === 'melt') },
  { id: 'gauntlet-win', name: 'Gauntlet victor', desc: 'Clear all 5 rooms of a Draft Gauntlet.', on: 'gauntlet', test: ({ run }) => run?.phase === 'won' && run?.variant !== 'bossRush' },
  { id: 'boss-rush-win', name: 'Bane of lords', desc: 'Vanquish all 6 bosses in a Boss Rush.', on: 'gauntlet', test: ({ run }) => run?.phase === 'won' && run?.variant === 'bossRush' },
  { id: 'cursed-victory', name: 'Bound in blood', desc: 'Win a Gauntlet or Boss Rush with 3+ Cursed Pacts.', on: 'gauntlet', test: ({ run }) => run?.phase === 'won' && (run?.pacts?.length ?? 0) >= 3 },
];

registerAchievements(EXTRA_ACHIEVEMENTS);
