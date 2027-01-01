// Which .glb each unit uses and which of its clips the game plays. Kept free of three.js so
// scripts/trim-models.js can read it and drop the clips nobody uses from the model files.

import { TEMPLATES, classOf } from '../game/units.js';

/**
 * Per unit: which file, which built-in meshes to show (every other weapon/prop is hidden),
 * procedural weapons for the unarmed skeletons, figure height, and the clips used.
 */
export const QUATERNIUS = {
  idle: 'Idle', walk: 'Walk', melee: 'Attack', arrow: 'Attack', javelin: 'Attack',
  hit: 'HitRecieve', die: 'Death', dead: 'Death',
};

const DRAGON = {
  paint: { Main: 0x7d9cb8, Belly: 0xd4e2ec, Wings: 0x4a6f94, Claws: 0x1e252e, Eyes: 0x6fe0ff },
  clips: { ...QUATERNIUS, idle: 'Dragon_Flying', walk: 'Dragon_Flying', melee: 'Dragon_Attack', arrow: 'Dragon_Attack2', javelin: 'Dragon_Attack2', hit: 'Dragon_Hit', die: 'Dragon_Death', dead: 'Dragon_Death' },
};

export const SPECS = {
  // The files in heroes/ are figures of our own on the pack's rigs, like the ones in bosses/ below.
  F: {
    file: 'heroes/fighter', height: 1.46, // to the top of his plume
    clasp: [-0.24, 0.2, 0.27], // where the cape's clasp sits, beside the tower on his chest (render/regalia.js)
    show: ['1H_Sword', 'Round_Shield'],
    clips: { melee: '1H_Melee_Attack_Slice_Diagonal' },
  },
  // The Paladin: white and gold, with the crested shield.
  P: {
    file: 'heroes/paladin', height: 1.41,
    clasp: [-0.24, 0.22, 0.36],
    show: ['1H_Sword', 'Badge_Shield'],
    tint: 0xffe6a8,
    clips: { melee: '1H_Melee_Attack_Slice_Diagonal' },
  },
  W: {
    file: 'heroes/wizard', height: 1.27,
    clasp: [-0.2, 0.03, 0.27],
    show: ['2H_Staff'],
    clips: { melee: '2H_Melee_Attack_Stab' },
  },
  // `tint` and `recolor` on a hero's own figure dye only the pack's pieces (the cape, a book).
  K: {
    file: 'heroes/warlock', height: 1.3,
    clasp: [-0.2, 0.15, 0.25],
    show: ['2H_Staff'],
    recolor: { hue: 352, sat: 1.7, light: 0.9, from: [190, 320] },
    clips: { melee: '2H_Melee_Attack_Stab' },
  },
  R: {
    file: 'heroes/rogue', height: 1.23,
    clasp: [-0.22, 0.2, 0.24],
    show: ['Knife', 'Knife_Offhand'],
    ranged: ['1H_Crossbow'], // swapped in for a shot
    clips: { melee: 'Dualwield_Melee_Attack_Stab', arrow: '1H_Ranged_Shoot' },
  },
  // The Ranger: blade in hand and the big crossbow swapped in to shoot (the pack has no bow; the
  // rules call it a longbow).
  A: {
    file: 'heroes/ranger', height: 1.38, // to the tip of his feather
    clasp: [-0.24, 0.18, 0.25],
    show: ['Knife'],
    ranged: ['2H_Crossbow'],
    recolor: { hue: 30, sat: 0.55, light: 0.75 },
    clips: { melee: '1H_Melee_Attack_Stab', arrow: '1H_Ranged_Shoot' },
  },
  C: {
    file: 'heroes/cleric', height: 1.33,
    clasp: [-0.24, 0.22, 0.2],
    show: ['1H_Axe', 'Barbarian_Round_Shield'],
    clips: { melee: '1H_Melee_Attack_Chop' },
  },
  // The Bard: a wand and an open book of songs.
  B: {
    file: 'heroes/bard', height: 1.34, // to the tip of her feather
    clasp: [0.2, 0.15, 0.27],
    show: ['1H_Wand', 'Spellbook_open'],
    recolor: { hue: 205, sat: 1.3, light: 0.95, from: [190, 350] },
    clips: { melee: '1H_Melee_Attack_Stab' },
  },
  // The Barbarian: the great axe, and a handaxe swapped in to throw.
  Z: {
    file: 'heroes/barbarian', height: 1.37,
    show: ['2H_Axe'],
    ranged: ['1H_Axe_Offhand'],
    clips: { melee: '1H_Melee_Attack_Chop' },
  },
  // The Sorcerer: a wand and her closed book.
  S: {
    file: 'heroes/sorcerer', height: 1.36,
    clasp: [-0.2, 0.13, 0.2],
    show: ['1H_Wand', 'Spellbook'],
    recolor: { hue: 24, sat: 1.5, light: 0.95, from: [190, 350] },
    clips: { melee: '1H_Melee_Attack_Stab' },
  },
  // The Monk: empty-handed, darts swapped in to throw.
  M: {
    file: 'heroes/monk', height: 1.14,
    clasp: [0.26, 0.15, 0.22],
    show: [],
    ranged: ['Throwable'],
    recolor: { hue: 46, sat: 1.5, light: 1.05 },
    clips: { melee: '1H_Melee_Attack_Stab', arrow: 'Throw' },
  },
  // The Druid: the staff.
  D: {
    file: 'heroes/druid', height: 1.29,
    clasp: [0, 0.2, 0.22],
    show: ['2H_Staff'],
    recolor: { hue: 112, sat: 1.1, light: 0.85, from: [190, 350] },
    clips: { melee: '2H_Melee_Attack_Stab' },
  },
  s: {
    file: 'Skeleton_Warrior', height: 1.3, blade: true,
    clips: { melee: '1H_Melee_Attack_Chop', walk: 'Walking_D_Skeletons', rise: 'Spawn_Ground_Skeletons' },
  },
  risen: {
    file: 'Skeleton_Minion', height: 1.2, blade: true,
    clips: { melee: '1H_Melee_Attack_Chop', walk: 'Walking_D_Skeletons', rise: 'Spawn_Ground_Skeletons' },
  },
  n: {
    file: 'Skeleton_Mage', height: 1.5, staff: true,
    clips: { melee: '1H_Melee_Attack_Stab', walk: 'Walking_D_Skeletons' },
  },
  // The files in bosses/ are figures of our own on a pack figure's rig (scripts/boss-models.mjs),
  // so they play its clips and hold its weapons.
  u: {
    file: 'bosses/ghoul', height: 1.2, tint: 0xd2f0b4,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  // Rules 8: the zombie, a dead villager, empty-handed.
  d: {
    file: 'bosses/zombie', height: 1.32,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  // Rules 9: the cult fanatic, in blood-red robes with a dagger in each hand.
  f: {
    file: 'bosses/fanatic', height: 1.35,
    show: ['Knife', 'Knife_Offhand'],
    clips: { melee: 'Dualwield_Melee_Attack_Stab', javelin: 'Throw', cast: 'Spellcast_Raise' },
  },
  // Rules 11: the shadow, solid dark with no legs (`wisps`: the trail it leaves, `hover`: how
  // far off the floor it hangs); the hobgoblin with the knight's sword and shield; the kobold
  // with the rogue's knife, and a sling.
  p: {
    file: 'bosses/shadow', height: 1.25, wisps: 0x6a58a8, hover: 0.06,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Unarmed_Idle', idle: 'Unarmed_Idle' },
  },
  H: {
    file: 'bosses/hobgoblin', height: 1.42, // to the top of his crest
    show: ['1H_Sword', 'Round_Shield'],
    clips: { melee: '1H_Melee_Attack_Slice_Diagonal' },
  },
  Y: {
    file: 'bosses/kobold', height: 0.88,
    show: ['Knife'],
    clips: { melee: '1H_Melee_Attack_Stab', javelin: 'Throw' },
  },
  // The ghast: a bigger ghoul with a corpse-violet skin.
  h: {
    file: 'bosses/ghoul', height: 1.42, tint: 0xa8a0b8,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  w: {
    file: 'bosses/varek', height: 1.65, blade: true,
    clips: { melee: '1H_Melee_Attack_Slice_Diagonal', walk: 'Walking_D_Skeletons' },
  },
  // Goblins have the rogue's knife and crossbow, Grukk the barbarian's axe and shield.
  g: {
    file: 'bosses/goblin', height: 1.0,
    show: ['Knife'], ranged: ['1H_Crossbow'],
    clips: { melee: '1H_Melee_Attack_Stab', arrow: '1H_Ranged_Shoot' },
  },
  b: {
    file: 'bosses/grukk', height: 1.25,
    show: ['1H_Axe', 'Barbarian_Round_Shield'],
    clips: { melee: '1H_Melee_Attack_Chop' },
  },
  // The orc and the rats: Quaternius (CC0), one swing clip for every attack.
  o: { file: 'monsters/Orc', height: 1.45, clips: { ...QUATERNIUS, melee: 'Weapon', javelin: 'Weapon', arrow: 'Weapon', hit: 'HitReact' } },
  r: { file: 'monsters/Rat', height: 0.5, quadruped: true, clips: { ...QUATERNIUS, melee: 'Rat_Attack', idle: 'Rat_Idle', walk: 'Rat_Walk', die: 'Rat_Death', dead: 'Rat_Death' } },
  // Act three: Quaternius's spider (Animated Enemies, like the rats) for the giant spiders,
  // dyed a little darker, and his ghost (Ultimate Monsters, like the orc) for the specters,
  // pale blue and half see-through (`ghost` = opacity). Neither has a hit clip: they flinch.
  // (`height` fits the model's height, and a spider is mostly legs: this keeps it to its tile.)
  k: { file: 'monsters/Spider', height: 0.45, quadruped: true, tint: 0x8a7a9a, clips: { ...QUATERNIUS, melee: 'Spider_Attack', idle: 'Spider_Idle', walk: 'Spider_Walk', die: 'Spider_Death', dead: 'Spider_Death' } },
  e: {
    file: 'monsters/Ghost', height: 1.15, tint: 0xd4e2ff, ghost: 0.7,
    clips: { ...QUATERNIUS, idle: 'Flying_Idle', walk: 'Fast_Flying', melee: 'Punch', arrow: 'Punch', javelin: 'Punch', hit: 'HitReact', die: 'Death', dead: 'Death' },
  },
  // Ysolde, the banshee queen: pale and see-through, gliding in her gown.
  q: {
    file: 'bosses/ysolde', height: 1.65, tint: 0x8ea6c8, ghost: 0.85,
    clips: { melee: '1H_Melee_Attack_Stab', walk: 'Walking_D_Skeletons' },
  },
  // Act four: the mummies, the wraith (it hangs in the air, like the shadow), the fallen
  // knights with the knight's sword and shield, and Nekhet on the skeleton mage's rig.
  y: {
    file: 'bosses/mummy', height: 1.35,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  t: {
    file: 'bosses/wraith', height: 1.5, wisps: 0x7a5ab0, hover: 0.12,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  x: {
    file: 'bosses/fallen', height: 1.45,
    show: ['1H_Sword', 'Round_Shield'],
    clips: { melee: '1H_Melee_Attack_Slice_Diagonal' },
  },
  l: {
    file: 'bosses/nekhet', height: 1.75,
    clips: { melee: '1H_Melee_Attack_Stab', walk: 'Walking_D_Skeletons' },
  },
  // Act five: gargoyles are their own model on the clawing skeleton's rig, with wing bones
  // that beat in its clips; the basilisk on the rat's rig; Tharok his own model on the barbarian's rig, with the barbarian's great
  // axe (both scripts/boss-models.mjs).
  a: {
    file: 'bosses/gargoyle', height: 1.4, tint: 0xdad6ce,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Walking_D_Skeletons', idle: 'Unarmed_Idle' },
  },
  z: { file: 'bosses/basilisk', height: 0.6, quadruped: true, clips: { ...QUATERNIUS, melee: 'Rat_Attack', idle: 'Rat_Idle', walk: 'Rat_Walk', die: 'Rat_Death', dead: 'Rat_Death' } },
  v: {
    file: 'bosses/tharok', height: 1.9,
    show: ['2H_Axe'],
    clips: { melee: '1H_Melee_Attack_Chop' },
  },
  // Act six: the ice mephit flies on wing bones of its own (tinted down: the snow's light
  // washes it out). The winter wolf (O) and the white dragons (G, V) are Quaternius's wolf and dragon (Animated Animals),
  // painted by material name: frost-white fur, ice-blue scales.
  E: {
    file: 'bosses/mephit', height: 0.95, tint: 0x80a8cc, hover: 0.22,
    clips: { melee: 'Unarmed_Melee_Attack_Punch_A', walk: 'Unarmed_Idle', idle: 'Unarmed_Idle' },
  },
  O: {
    file: 'monsters/Wolf', height: 0.85, quadruped: true,
    paint: { Main: 0x9aa7b3, Main_Light: 0xe2e8ee, Nose: 0x1c2228, Eyes_Black: 0x58c8ff },
    clips: { ...QUATERNIUS, idle: 'Idle', walk: 'Walk', melee: 'Attack', arrow: 'Attack', javelin: 'Attack', hit: 'Idle_HitReact_Left', die: 'Death', dead: 'Death' },
  },
  G: { file: 'monsters/Dragon', height: 0.75, ...DRAGON },
  V: { file: 'monsters/Dragon', height: 1.75, ...DRAGON },
  // The ochre jelly (j) and gelatinous cube (i) have no pack model: models.js builds them.
};

export const DEFAULT_CLIPS = {
  idle: 'Idle',
  walk: 'Walking_A',
  melee: '1H_Melee_Attack_Chop',
  arrow: '1H_Ranged_Shoot',
  javelin: 'Throw',
  spell: 'Spellcast_Shoot',
  cast: 'Spellcast_Raise',
  hit: 'Hit_A',
  die: 'Death_A',
  dead: 'Death_A_Pose',
  rise: 'Lie_StandUp',
};

/** For each model file, the clip names some unit plays from it. */
export function clipsByFile() {
  const out = new Map();
  for (const spec of Object.values(SPECS)) {
    const names = out.get(spec.file) ?? new Set();
    for (const n of Object.values({ ...DEFAULT_CLIPS, ...spec.clips })) names.add(n);
    out.set(spec.file, names);
  }
  return out;
}

const specFor = (code) => SPECS[code];

/**
 * The model files a room needs: its heroes (as the party's classes) and monsters, any
 * corpses, and the risen-skeleton rig when someone there can cast Animate Dead. A fight
 * waits only for these; the rest keep loading behind it.
 * `rows` is the level's map, `party` the campaign's party records (or null).
 */
export function filesForRoom(rows, party, level = null) {
  const files = new Set();
  // Spawns a later rules version adds (`added7` … `added11`) need their figures too.
  const added = level ? Object.keys(level).filter((k) => /^added\d*$/.test(k)).flatMap((k) => level[k].map((s) => s[0])) : [];
  for (const at of rows.join('') + added.join('')) {
    const ch = at === '%' ? 'g' : at; // a corpse is a dead goblin
    if (!/[a-zA-Z]/.test(ch)) continue;
    const code = classOf(ch, party?.[ch]);
    const spec = specFor(code);
    if (spec) files.add(spec.file);
    if (TEMPLATES[code]?.spells?.includes('animateDead')) files.add(SPECS.risen.file);
  }
  return [...files];
}

/** Every model file, for loading in the background. */
export const allFiles = () => [...new Set(Object.values(SPECS).map((s) => s.file))];
