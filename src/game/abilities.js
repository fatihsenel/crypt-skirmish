// Actions, bonus actions and spells (SRD 5.1). Definitions only; the rules
// for resolving them live in combat.js.

/** Standard actions anyone can take, plus class/monster features and items. */
export const ACTIONS = {
  dash: { name: 'Dash', time: 'action', desc: 'Gain extra movement equal to your speed this turn.' },
  dodge: { name: 'Dodge', time: 'action', desc: 'Attacks against you have disadvantage until your next turn.' },
  disengage: { name: 'Disengage', time: 'action', desc: 'Your movement doesn’t provoke opportunity attacks this turn.' },
  hide: {
    name: 'Hide', time: 'action',
    desc: 'Roll Stealth. Monsters only spot you if their passive Perception beats it, they are next to you, or they Search and roll high enough. Alert monsters lose track of you and hunt where they last saw you. Your first attack from hiding has advantage. Not while an alert enemy can see you.',
  },
  ready: {
    name: 'Ready', time: 'action',
    desc: 'Hold an attack until your next turn, and make it with your reaction. A melee weapon strikes the first foe to step into your reach; a bow, javelin or Fire Bolt the first to step into view. A spell cast at one foe (Magic Missile, Sacred Flame…) can be held too: its slot is spent now, and lost if no foe comes.',
  },
  potion: { name: 'Potion', time: 'action', desc: 'Drink a potion of healing: regain 2d4 + 2 HP.' },
  // Fighter
  secondWind: { name: 'Second Wind', time: 'bonus', feature: true, desc: 'Regain 1d10 + fighter level HP. Once per fight.' },
  // Rogue
  cunningDash: { name: 'Cunning Dash', time: 'bonus', feature: true, desc: 'Cunning Action: Dash as a bonus action.' },
  cunningDisengage: { name: 'Cunning Disengage', time: 'bonus', feature: true, desc: 'Cunning Action: Disengage as a bonus action.' },
  cunningHide: { name: 'Cunning Hide', time: 'bonus', feature: true, desc: 'Cunning Action: Hide as a bonus action (Stealth with expertise).' },
  // Cleric
  turnUndead: {
    name: 'Turn Undead', time: 'action', feature: true, range: 6,
    desc: 'Channel Divinity: undead within 30 ft make a WIS save or flee for 2 turns. Once per fight.',
  },
  // Paladin, Oath of the Lantern (rules 13)
  lanternBurst: {
    name: 'Lantern Burst', time: 'action', feature: true, range: 2,
    desc: 'Once per fight, 5 points of Lay on Hands: undead and shadows within 10 ft take 2d6 radiant and make a WIS save or are blinded until the end of their next turn.',
  },
  // Wizard, Gravecaller (rules 13)
  boneServant: {
    name: 'Bone Servant', time: 'action', feature: true, range: 6,
    desc: 'Once per fight: the nearest slain foe within 30 ft rises as a skeleton that fights for you, taking its turn after yours. It falls to dust if you drop.',
  },
  // Barbarian
  rage: {
    name: 'Rage', time: 'bonus', feature: true,
    desc: 'Once per fight, for the rest of it: +2 damage with Strength melee weapon attacks, half damage from weapon attacks, and advantage on Strength saves.',
  },
  reckless: {
    name: 'Reckless Attack', time: 'free', feature: true,
    desc: 'Free: this turn your Strength melee attacks have advantage, and attacks against you have advantage until your next turn.',
  },
  // Sorcerer
  quicken: {
    name: 'Quickened Spell', time: 'free', feature: true,
    desc: 'Free, 2 sorcery points: your next spell that takes an action takes a bonus action instead. After it, your action can cast only a cantrip. Press again to cancel. Sorcery points: your level, back every fight.',
  },
  // Monk
  flurry: {
    name: 'Flurry of Blows', time: 'bonus', feature: true,
    desc: '1 ki, after you take the Attack action: two unarmed strikes as a bonus action. Open Hand: each that hits knocks the foe prone unless it makes a DEX save. Ki: your level, back every fight.',
  },
  patientDefense: { name: 'Patient Defense', time: 'bonus', feature: true, desc: '1 ki: Dodge as a bonus action.' },
  stepOfTheWind: { name: 'Step of the Wind', time: 'bonus', feature: true, desc: '1 ki: Dash and Disengage as a bonus action.' },
  stunningStrike: {
    name: 'Stunning Strike', time: 'free', feature: true,
    desc: 'Free: arm it, and your next melee hit spends 1 ki: the foe makes a CON save or is stunned until the end of its next turn. Press again to cancel.',
  },
  wholeness: { name: 'Wholeness of Body', time: 'action', feature: true, desc: 'Regain three times your monk level in HP. Once per fight.' },
  // Monsters
  nimbleEscape: { name: 'Nimble Escape', time: 'bonus', feature: true, desc: 'Disengage as a bonus action.' },
  aggressive: { name: 'Aggressive', time: 'bonus', feature: true, desc: 'Move up to its speed toward an enemy.' },
  nimbleHide: { name: 'Nimble Hide', time: 'bonus', feature: true, desc: 'Nimble Escape: Hide as a bonus action, behind cover or out of sight.' },
  search: { name: 'Search', time: 'action', desc: 'Roll Perception against the Stealth of every hidden enemy you can see; a success finds them. It also feels the walls within 10 ft for a secret door.' },
};

export const STANDARD_ACTIONS = ['dash', 'dodge', 'disengage', 'hide', 'search'];

/** Shove sits with the attacks: it takes one attack of the Attack action. */
export const SHOVE = {
  name: 'Shove', reach: 1,
  desc: 'Instead of one attack: Athletics (STR + proficiency) against the target’s STR or DEX. Win and it is knocked prone: melee attacks against it have advantage until it gets up on its turn.',
};

/** Push: Shove's other choice (rules 3), 5 ft straight back instead of prone. */
export const PUSH = {
  name: 'Push', reach: 1,
  desc: 'Instead of one attack: Athletics (STR + proficiency) against the target’s STR or DEX. Win and it is pushed 5 ft straight away from you. Over a chasm’s edge it falls and is gone; onto burning coals it burns. Not past a wall, a door or someone standing there.',
};

/** Help sits with the actions but needs a target: a foe next to the helper. */
export const HELP = {
  name: 'Help', reach: 1,
  desc: 'Distract a foe next to you: the next attack an ally makes against it, before your next turn, has advantage.',
};

/** Give a potion: pour one of your potions into an ally next to you. */
export const FEED = {
  name: 'Give potion', reach: 1,
  desc: 'Pour one of your potions of healing into an ally next to you: they regain 2d4 + 2 HP. Takes your action.',
  toss: 'Pour one of your potions of healing into an ally next to you, or toss it to one up to 15 ft away in clear view, who drinks it as it lands: they regain 2d4 + 2 HP, even if dying. Takes your action.',
};

/** Grapple sits with the attacks: it takes one attack of the Attack action. */
export const GRAPPLE = {
  name: 'Grapple', reach: 1,
  desc: 'Instead of one attack: Athletics (STR + proficiency) against the target’s STR or DEX. Win and its speed is 0 while you stay next to it. At the start of each of its turns it tries to break free.',
};

/** What each condition does, for tooltips and the log. */
export const CONDITION_INFO = {
  prone: 'Prone: melee attacks against it have advantage, ranged ones disadvantage; its own attacks have disadvantage. Standing up costs half its movement.',
  poisoned: 'Poisoned: disadvantage on attack rolls and Stealth.',
  frightened: 'Frightened: disadvantage on attacks while it can see the source of its fear, and it can’t move closer to it. A WIS save at the end of each turn ends it.',
  restrained: 'Restrained: can’t move; attacks against it have advantage, its own attacks and DEX saves disadvantage. Wears off at the end of its next turn.',
  mocked: 'Mocked: disadvantage on its next attack roll. Wears off after it attacks or at the end of its next turn.',
  rotting: 'Rotting (mummy rot): can’t regain hit points. Wears off after two of its own turns.',
  stunned: 'Stunned (a monk’s Stunning Strike): can’t move, act or react, and fails STR and DEX saves. Attacks against it have advantage. Wears off at the end of its next turn.',
  petrified: 'Petrified (a basilisk’s gaze): turned to stone for a turn. Can’t move, act or react, and fails STR and DEX saves; attacks against it have advantage. Wears off at the end of its next turn.',
  burning: 'Burning (alchemist’s fire): 1d4 fire at the end of each of its turns, until a DC 10 DEX save then puts it out.',
  engulfed: 'Engulfed: inside a gelatinous cube, restrained. 2d6 acid at the start of each of its turns, then a DC 12 STR save gets it out. Out too when the cube dies or moves away.',
  pit: 'In a pit: at the bottom of a pit trap. Attacks from beyond 5 ft against it have disadvantage, and its own have disadvantage. As its turn starts, a DC 10 STR check climbs out (half its movement left).',
  blinded: 'Blinded (a Lantern Burst): its attacks have disadvantage, and attacks against it have advantage. Wears off at the end of its next turn.',
  rattled: 'Rattled: -2 to attack rolls from a morale shock. Wears off after 2 turns.',
  paralyzed: 'Paralysed (a ghoul’s claws): can’t move, act or react, and fails STR and DEX saves. Attacks against it have advantage, and a hit from within 5 ft is a critical hit. A CON save as each of its turns starts ends it, in time to act.',
};

/** Passive features (no button): documented here for the HUD tooltips. */
export const PASSIVES = {
  cuttingWords: 'Cutting Words: when a foe within 60 ft that you can see hits you or an ally, you can spend your reaction and a Bardic Inspiration use to roll the die and take it off the attack roll. Used automatically when the die could turn the hit into a miss.',
  sneakAttack: 'Sneak Attack: extra d6s (2d6; 3d6 from level 5, 4d6 from 6) once per turn when you have advantage, or an ally is next to the target.',
  extraAttack: 'Extra Attack: the Attack action lets you attack twice.',
  uncannyDodge: 'Uncanny Dodge: reaction to halve the damage of a hit (used automatically on hits of 6+).',
  destroyUndead: 'Destroy Undead: weak undead (CR ½ or lower; CR 1 from level 8) that fail against Turn Undead are destroyed.',
  improvedCritical: 'Improved Critical: your weapon attacks score a critical hit on a 19 or 20.',
  evasion: 'Evasion: on a DEX save for half damage you take none if you make it, and half if you fail.',
  divineStrike: 'Divine Strike: once per turn, a weapon hit deals an extra 1d8 radiant.',
  sculptSpells: 'Sculpt Spells: your Fireball, Lightning Bolt, Ice Storm and Burning Hands leave the party unharmed.',
  blessedHealer: 'Blessed Healer: healing someone else with a spell slot heals you too (2 + the slot level).',
  divineSmite: 'Divine Smite: arm it, and your next melee weapon hit spends a spell slot for 2d8 radiant (+1d8 per slot level above 1st, +1d8 against undead).',
  dueling: 'Dueling (fighting style): +2 damage with melee weapon attacks.',
  auraOfProtection: 'Aura of Protection: you and allies within 10 ft add your CHA modifier to saving throws.',
  archery: 'Archery: +1 to hit with ranged weapon attacks.',
  colossusSlayer: 'Colossus Slayer: once per turn, a weapon hit on a foe that is already hurt deals an extra 1d8.',
  hellishRebuke: 'Hellish Rebuke: arm it, and the next enemy that damages you with an attack takes 2d10 fire (+1d10 per slot level above 1st), DEX save for half. Spends your reaction and a pact slot.',
  darkOnesBlessing: 'Dark One’s Blessing: when you drop a foe to 0 HP, gain temporary HP equal to your CHA modifier + your level.',
  ownLuck: 'Dark One’s Own Luck: once per room, when you fail a saving throw, add 1d10 to it (used automatically when it could turn the failure into a success).',
  escapeTheHorde: 'Escape the Horde: opportunity attacks against you have disadvantage.',
  dangerSense: 'Danger Sense: advantage on DEX saves.',
  frenzy: 'Frenzy: while raging, after you take the Attack action you can make one more melee weapon attack as a bonus action.',
  fastMovement: 'Fast Movement: +10 ft of speed.',
  mindlessRage: 'Mindless Rage: you can’t be frightened while raging, and raging ends fear.',
  feralInstinct: 'Feral Instinct: advantage on initiative.',
  elementalAffinity: 'Elemental Affinity: add your CHA modifier to the damage of Fire Bolt, Burning Hands and Fireball.',
  martialArts: 'Martial Arts: after you take the Attack action, an unarmed strike as a bonus action.',
  deflectMissiles: 'Deflect Missiles: your reaction takes 1d10 + DEX + monk level off a ranged weapon hit (used automatically).',
  openHand: 'Open Hand Technique: a Flurry of Blows hit knocks the foe prone unless it makes a DEX save.',
  packTactics:'Pack Tactics: advantage when an ally is next to the target.',
  undeadFortitude: 'Undead Fortitude: dropped to 0 HP by anything but a critical hit or radiant damage, it makes a CON save (DC 5 + the damage) and stays on 1 HP if it succeeds.',
  swarm: 'Swarm: weapons deal it half damage; it moves through foes; it can’t be grappled, knocked prone, held, frightened or stunned; its bites weaken at half HP.',
  darkCalling: 'Dark Calling: as its turn starts, it spends its action calling up a skeleton beside it, while it has fewer than two. They fall to dust when it dies, and are worth no XP.',
  trapSense: 'Keen Eyes: spots traps and secret doors within 10 ft.',
  skulker: 'Skulker: monsters that have not noticed the party only spot you within 15 ft.',
  defense: 'Defense (fighting style): +1 AC.',
  greatWeapon: 'Great Weapon Fighting (fighting style): the longsword in both hands, 1d10; damage dice that roll a 1 or 2 are rolled again once.',
  protection: 'Protection (fighting style): when a foe you can see attacks an ally next to you, your reaction gives the attack disadvantage (used automatically).',
  shadowStealth: 'Shadow Stealth: hidden while it stands in the dark, out of the torchlight, and it slips back into hiding as its turn ends there. Plain weapons deal it half damage; radiant deals double.',
  strengthDrain: 'Strength Drain: its touch takes 1d4 from the target’s STR until the fight ends (never below 1).',
  // Rules 13: the second paths (house rules, this game's own).
  holdLine: 'Hold the Line (Warden): an opportunity attack of yours that hits stops the foe where it stands.',
  bulwark: 'Bulwark (Warden): allies next to you have +1 AC.',
  lanternAura: 'Lantern Aura: allies within 10 ft can’t be frightened, and undead attack them at disadvantage.',
  shoulder: 'Shoulder Charge (Breaker): while raging, your Push takes your bonus action instead of an attack.',
  crush: 'Crush (Breaker): a foe you push into a wall, a prop or a creature takes 1d6 bludgeoning, and your blows break barrels and crates at once.',
  grimHarvest: 'Grim Harvest (Gravecaller): a spell of 1st level or higher that kills a foe (not undead) heals you twice the spell’s level.',
  deepGrasp: 'Grasp of the Deep: once a turn, an Eldritch Blast hit pulls a Large or smaller foe 5 ft toward you.',
  shadowStep: 'Shadow Step (Pact of the Deep): once a room, when a blow takes you below half HP you step away through the shadows, up to 30 ft.',
  tailwind: 'Tailwind (Thunderborn): after a spell of 1st level or higher, +10 ft of movement, and moving draws no opportunity attacks that turn.',
  stormHeart: 'Heart of the Storm: a spell of 1st level or higher also jolts each foe next to you for half your level in lightning.',
  loneKnife: 'Lone Knife (Nightblade): Sneak Attack needs no advantage and no ally while no other hero is within 5 ft of you.',
  nightCloak: 'Cloak of Night (Nightblade): you can Hide even while seen, when no foe is within 10 ft.',
  snare: 'Snare (Trapper): twice a fight, as a bonus action, rig a hidden snare on a free tile next to you. The first foe to step in is restrained until it breaks free (a STR save at the end of each of its turns).',
  netter: 'Net (Trapper): throw a net up to 15 ft once a turn; a hit restrains a Large or smaller foe until it breaks free. Your snares grip harder (DC +2).',
  ringingBlow: 'Ringing Blow (Iron Bell): a Flurry of Blows hit drives the foe back 10 ft unless it makes a STR save.',
  stillMountain: 'Still Mountain (Iron Bell): you can’t be pushed, thrown or knocked prone, and the first weapon hit on you each fight does half damage.',
  keepWatch: 'Keep Watch (Vigil): once a fight, an ally within 30 ft who would drop to 0 HP drops to 1 instead.',
  cleanse: 'Cleansing Light (Vigil): your healing spells also end frightened and poisoned.',
  mockingDirge: 'Mocking Dirge: a foe that fails its save against Vicious Mockery is also frightened of you until the end of its next turn.',
  dirge: 'Dirge of Ruin: when a foe dies within 30 ft of you, its allies who see it may break and run (a morale check).',
  bitingRoots: 'Biting Roots: creatures held by your Entangle take 1d6 piercing at the start of their turns and are held a turn longer.',
  barkskin: 'Barkskin: your AC is never below 16.',
  martialAdvantage: 'Martial Advantage: once a turn, +2d6 damage when an ally of its stands next to the target.',
};

/**
 * targeting: 'enemy' | 'ally' (incl. self) | 'cone' | 'line' (toward a point) | 'area' (a point; radius in tiles) | 'tile'
 *            | 'corpse' | 'self' (no target, cast at once) | 'none' (reaction)
 * level 0 = cantrip, no slot needed.
 */
export const SPELLS = {
  magicMissile: {
    name: 'Magic Missile', level: 1, time: 'action', range: 24, targeting: 'enemy',
    darts: 3, damage: '1d4+1',
    desc: 'Three glowing darts that never miss, 1d4+1 force each. +1 dart per slot level above 1st.',
  },
  burningHands: {
    name: 'Burning Hands', level: 1, time: 'action', range: 3, targeting: 'cone',
    damage: '3d6', save: 'dex',
    desc: '15-ft cone of fire, 3d6 damage, DEX save for half. Hits allies too!',
  },
  mistyStep: {
    name: 'Misty Step', level: 2, time: 'bonus', range: 6, targeting: 'tile',
    desc: 'Bonus action: teleport up to 30 ft to a spot you can see.',
  },
  shield: {
    name: 'Shield', level: 1, time: 'reaction', targeting: 'none',
    desc: 'Reaction when hit: +5 AC until your next turn (cast automatically).',
  },
  sacredFlame: {
    name: 'Sacred Flame', level: 0, time: 'action', range: 12, targeting: 'enemy',
    damage: '1d8', save: 'dex', radiant: true, // rules 8: a zombie's Undead Fortitude can't stand it
    desc: 'Cantrip: radiant flame descends on a foe, 1d8 radiant, DEX save negates.',
  },
  cureWounds: {
    name: 'Cure Wounds', level: 1, time: 'action', range: 1, targeting: 'ally',
    heal: [1, 8],
    desc: 'Touch an ally (or yourself): heal 1d8 + WIS. +1d8 per slot level above 1st.',
  },
  healingWord: {
    name: 'Healing Word', level: 1, time: 'bonus', range: 12, targeting: 'ally',
    heal: [1, 4],
    desc: 'Bonus action, 60 ft: heal 1d4 + WIS. +1d4 per slot level above 1st.',
  },
  layOnHands: {
    name: 'Lay on Hands', level: 0, time: 'action', range: 1, targeting: 'ally', pool: true,
    desc: 'Touch an ally (or yourself) and heal from a pool of 5 HP per paladin level, as much as they are missing. The pool refills after a long rest.',
  },
  shieldOfFaith: {
    name: 'Shield of Faith', level: 1, time: 'bonus', range: 12, targeting: 'ally', concentration: true,
    desc: 'Bonus action, 60 ft: a shimmering field gives an ally (or yourself) +2 AC for the rest of the fight. One at a time. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  huntersMark: {
    name: 'Hunter’s Mark', level: 1, time: 'bonus', range: 18, targeting: 'enemy', concentration: true,
    damage: '1d6',
    desc: 'Bonus action, 90 ft: mark a foe. Your weapon hits on it deal an extra 1d6 for the rest of the fight. One mark at a time; marking another foe, even after this one drops, takes a new slot. The foe feels it: marking wakes a sleeping or unaware one. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  hex: {
    name: 'Hex', level: 1, time: 'bonus', range: 18, targeting: 'enemy', concentration: true,
    damage: '1d6',
    desc: 'Bonus action, 90 ft: curse a foe. Every hit you land on it deals an extra 1d6 necrotic for the rest of the fight. One curse at a time; cursing another foe, even after this one drops, takes a new slot. Cursing wakes a sleeping or unaware foe. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  hellishRebuke: {
    name: 'Hellish Rebuke', level: 1, time: 'reaction', range: 12, targeting: 'none',
    damage: '2d10', save: 'dex',
    desc: 'Reaction when an enemy damages you: it takes 2d10 fire (+1d10 per slot level above 1st), DEX save for half. Arm it first.',
  },
  scorchingRay: {
    name: 'Scorching Ray', level: 2, time: 'action', range: 24, targeting: 'enemy',
    rays: 3, damage: '2d6',
    desc: 'Three rays of fire at one foe, a ranged spell attack each: 2d6 fire per hit. +1 ray per slot level above 2nd. If the foe falls, the rest fly at the nearest other foe in range.',
  },
  fireball: {
    name: 'Fireball', level: 3, time: 'action', range: 30, radius: 4, targeting: 'area',
    damage: '8d6', save: 'dex',
    desc: 'A bead of fire bursts in a 20-ft radius: 8d6 fire, DEX save for half. Hits allies too!',
  },
  iceStorm: {
    name: 'Ice Storm', level: 4, time: 'action', range: 30, radius: 4, targeting: 'area',
    damage: '2d8 + 4d6', save: 'dex',
    desc: 'Hail pounds a 20-ft radius: 2d8 bludgeoning plus 4d6 cold, DEX save for half. +1d8 per slot level above 4th. The ground stays icy (difficult terrain: 10 ft of movement per tile) until the end of your next turn. Hits allies too!',
  },
  deathWard: {
    name: 'Death Ward', level: 4, time: 'action', range: 1, targeting: 'ally',
    desc: 'Touch an ally (or yourself): the next time they would drop to 0 HP this fight, they drop to 1 instead.',
  },
  lightningBolt: {
    name: 'Lightning Bolt', level: 3, time: 'action', range: 20, targeting: 'line',
    damage: '8d6', save: 'dex',
    desc: 'A 100-ft line of lightning, 5 ft wide: 8d6 lightning to everything in it, DEX save for half. Walls stop it. Hits allies too!',
  },
  spiritualWeapon: {
    name: 'Spiritual Weapon', level: 2, time: 'bonus', range: 12, targeting: 'enemy',
    damage: '1d8', reach: 5,
    desc: 'Bonus action: a floating spectral mace appears next to a foe within 60 ft and strikes (spell attack, 1d8 + WIS force). For the rest of the fight it can strike again as a bonus action, at no slot, at any foe within 25 ft of it.',
  },
  massHealingWord: {
    name: 'Mass Healing Word', level: 3, time: 'bonus', range: 12, targeting: 'self',
    desc: 'Bonus action: up to six hurt allies within 60 ft you can see regain 1d4 + WIS HP.',
  },
  dread: {
    name: 'Dread', level: 1, time: 'action', range: 12, targeting: 'enemy',
    save: 'wis', condition: 'frightened', turns: 2,
    desc: 'A whisper from the grave: one foe within 60 ft makes a WIS save or is frightened for 2 turns.',
  },
  viciousMockery: {
    name: 'Vicious Mockery', level: 0, time: 'action', range: 12, targeting: 'enemy',
    damage: '1d4', save: 'wis',
    desc: 'Cantrip: a string of insults laced with magic. A foe within 60 ft makes a WIS save or takes 1d4 psychic and has disadvantage on its next attack before the end of its next turn.',
  },
  bardicInspiration: {
    name: 'Bardic Inspiration', level: 0, time: 'bonus', range: 12, targeting: 'ally', uses: true,
    desc: 'Bonus action: inspire an ally (not yourself) within 60 ft with a d6 (d8 from level 5). The first time this fight one of their attacks misses, or a save fails, by no more than the die, they roll it and add it. One die per ally; your uses (your CHA modifier) come back each fight.',
  },
  shatter: {
    name: 'Shatter', level: 2, time: 'action', range: 12, radius: 2, targeting: 'area',
    damage: '3d8', save: 'con',
    desc: 'A painful ringing bursts in a 10-ft radius: 3d8 thunder, CON save for half. +1d8 per slot level above 2nd. Hits allies too!',
  },
  fear: {
    name: 'Fear', level: 3, time: 'action', range: 6, targeting: 'cone',
    save: 'wis', condition: 'frightened', turns: 2, concentration: true,
    desc: 'A 30-ft cone of dread: each foe in it makes a WIS save or is frightened of you for 2 turns. Allies are spared. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  greaterInvisibility: {
    name: 'Greater Invisibility', level: 4, time: 'action', range: 1, targeting: 'ally', concentration: true,
    desc: 'Touch an ally (or yourself): they turn invisible for the rest of the fight. Their attacks have advantage, and attacks against them disadvantage. One at a time. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  thunderwave: {
    name: 'Thunderwave', level: 1, time: 'action', targeting: 'self', radius: 1,
    damage: '2d8', save: 'con',
    desc: 'A wave of thunder bursts from you: everyone within 5 ft makes a CON save or takes 2d8 thunder and is knocked prone (SRD: pushed); half and still standing on a success. +1d8 per slot level above 1st. Hits allies too!',
  },
  entangle: {
    name: 'Entangle', level: 1, time: 'action', range: 18, radius: 1, targeting: 'area',
    save: 'str', condition: 'restrained', turns: 1,
    desc: 'Grasping weeds burst from a 15-ft square within 90 ft: everyone in it makes a STR save or is restrained until the end of its next turn (no concentration here). Hits allies too!',
  },
  callLightning: {
    name: 'Call Lightning', level: 3, time: 'action', range: 24, radius: 1, targeting: 'area', concentration: true,
    damage: '3d10', save: 'dex',
    desc: 'A storm cloud gathers: a bolt strikes a point within 120 ft, 3d10 lightning to everyone within 5 ft of it, DEX save for half. +1d10 per slot level above 3rd. While you keep concentrating, your action can call another bolt at no slot. Hits allies too! Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  // Rules 10 (a spell's `rules`: a fight begun under older rules can't cast it).
  counterspell: {
    name: 'Counterspell', level: 3, time: 'reaction', range: 12, targeting: 'none', rules: 10,
    desc: 'Reaction when a foe within 60 ft you can see casts a spell: it fails, its slot spent (cast automatically, with a 3rd-level slot). A spell of 4th level or higher takes a check with your spellcasting ability, DC 10 + its level.',
  },
  fogCloud: {
    name: 'Fog Cloud', level: 1, time: 'action', range: 24, radius: 2, targeting: 'area', concentration: true, rules: 10,
    desc: 'A sphere of thick fog, 10 ft in radius, within 120 ft: no one sees into, out of or through it, so no one shoots or casts at a creature in it, or from it, unless it stands right next to them. It stays while you concentrate. Concentration: taking damage calls for a CON save (DC 10, or half the damage) to keep it, and it ends if you drop or cast another such spell.',
  },
  grease: {
    name: 'Grease', level: 1, time: 'action', range: 12, radius: 1, targeting: 'area', save: 'dex', rules: 10,
    desc: 'Slick grease covers a 15-ft square within 60 ft for the rest of the fight: everyone in it makes a DEX save or falls prone. It is difficult terrain, and whoever walks onto it saves or falls, the move over. Fliers glide past. Hits allies too!',
  },
  animateDead: {
    name: 'Animate Dead', level: 3, time: 'action', range: 6, targeting: 'corpse',
    desc: 'Raise a corpse within 30 ft as a skeleton under your control.',
  },
};

const DIRS8 = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

/** Snap the direction from `from` toward `to` onto one of 8 grid directions. */
export function directionTo(from, to) {
  const angle = Math.atan2(to.z - from.z, to.x - from.x);
  const k = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  const [x, z] = DIRS8[k];
  return { x, z };
}

/**
 * Tiles covered by a cone of `length` tiles from `origin` in grid direction `dir`.
 * Width equals length (5e cone); walls and closed doors block it.
 */
export function coneTiles(grid, origin, dir, length = 3) {
  const dirLen = Math.hypot(dir.x, dir.z);
  const out = [];
  for (let dz = -length; dz <= length; dz++) {
    for (let dx = -length; dx <= length; dx++) {
      if (!dx && !dz) continue;
      const cos = (dx * dir.x + dz * dir.z) / (Math.hypot(dx, dz) * dirLen);
      if (cos < 0.89) continue; // half-angle ≈ 26.6°: width = length
      const x = origin.x + dx;
      const z = origin.z + dz;
      if (grid.blocksSight(x, z) || !grid.lineOfSight(origin.x, origin.z, x, z)) continue;
      out.push({ x, z });
    }
  }
  return out;
}

/**
 * Tiles a `length`-tile line from `origin` toward `toward` passes through, one tile wide.
 * The first wall, column or closed door stops it.
 */
export function lineTiles(grid, origin, toward, length = 20) {
  const dx = toward.x - origin.x;
  const dz = toward.z - origin.z;
  const n = Math.hypot(dx, dz);
  if (!n) return [];
  const out = [];
  const seen = new Set();
  for (let d = 0.5; d <= length + 0.25; d += 0.25) {
    const x = Math.round(origin.x + (dx / n) * d);
    const z = Math.round(origin.z + (dz / n) * d);
    if (x === origin.x && z === origin.z) continue;
    if (grid.blocksSight(x, z)) break;
    if (Math.max(Math.abs(x - origin.x), Math.abs(z - origin.z)) > length) break;
    const k = `${x},${z}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ x, z });
  }
  return out;
}

/** Tiles within `radius` of `center` (a sphere on the grid) that the blast can reach. */
export function areaTiles(grid, center, radius) {
  const out = [];
  for (let z = center.z - radius; z <= center.z + radius; z++) {
    for (let x = center.x - radius; x <= center.x + radius; x++) {
      if (grid.blocksSight(x, z)) continue;
      if (!grid.lineOfSight(center.x, center.z, x, z)) continue;
      out.push({ x, z });
    }
  }
  return out;
}
