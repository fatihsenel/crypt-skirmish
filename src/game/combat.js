// Rules engine: initiative, turns, movement, attacks, actions and map
// features (doors, traps, chests); spells are in spells.js. Knows nothing about three.js; the controller
// animates the results it returns.

import { rollDice, rollExpr, parseDice, abilityMod } from './dice.js';
import { Grid, key, gridDistance, pathFrom } from './grid.js';
import { createUnit, applyLevel, applyStyle, applyPath, classOf, TEMPLATES } from './units.js';
import { applyItems, ITEMS, readsScroll } from './items.js';
import { ACTIONS, STANDARD_ACTIONS, SPELLS, coneTiles, areaTiles, directionTo } from './abilities.js';
import { Spellcasting, NOISE, dexSaveDamage } from './spells.js';
import { RULES, ELITE_TRAITS, ELITE_REGEN, ELITE_BARBS, eliteTrait } from './elites.js';
import { bondKey, cleanBonds, isBonded } from './bonds.js';
import { connectedTiles, breakableOn, ELECTRIFY_DAMAGE, IGNITE_DAMAGE, WEB_BURN_DAMAGE, KEG_DAMAGE, KEG_DC, OIL_RANGE, OIL_DC } from './elements.js';
import { activeTalentsFor } from './talents.js';
import { rollChaosEvent } from './chaosRace.js';
import { activeArtifactSets } from './artifactSets.js';
import { initStaggerUnits, pickCrystalSpots } from './stagger.js';
import { BRIDGE_COLLAPSE_DC, pickFragileBridges, safeEscapeTile } from './destructible.js';
import { buildLairHazard } from './lairActions.js';
import { pickSpikePlates, pickDungeonLever, pickCrackedSecretWall } from './dungeonMachinery.js';
import { isPhalanxBraced, isPackFlanking, isWarhornRallied } from './formations.js';
import { executeMercenaryTurn } from './mercenaries.js';

// Kept apart (elites.js) so the title's code doesn't carry the rules engine.
export { RULES, ELITE_TRAITS, ELITE_REGEN, ELITE_BARBS, eliteTrait };

export const TRAP_DC = 13;
export const TRAP_DAMAGE = '2d6';
/** A tipped brazier: coals land on three tiles past it (DEX save for half), and burn there. */
export const SPILL_DC = 12;
export const SPILL_DAMAGE = '2d6';
export const BURN_DAMAGE = '1d6'; // walking onto burning coals, once a turn
export const TUMBLE_DAMAGE = '1d6'; // rules 5: pushed down a flight of stairs
export const TOSS_RANGE = 3;
/** Rules 6: heroes carry torches; a dark tile farther than this from every hero is unlit. */
export const TORCH = 2;
/** Rules 7: a torch thrown (bonus action, once a fight) lights TORCH around where it lands. */
export const TORCH_THROW = 4;
/** Rules 7: the Light cantrip (an action) lights LIGHT_RADIUS around a tile within LIGHT_RANGE. */
export const LIGHT_RANGE = 6; export const LIGHT_RADIUS = 4;
export const LIGHT_CLASSES = ['Wizard', 'Cleric', 'Sorcerer', 'Bard'];
/** Rules 7: a `morale` monster's WIS save; on a failure it runs for MORALE_ROUNDS of its turns. */
export const MORALE_DC = 10; export const MORALE_ROUNDS = 2;
/** Rules 7: barrels and crates break: their hit points (a smash always hits). */
export const PROP_HP = { barrel: 5, crate: 8, keg: 4 };
/** Rules 8: the STR check a monster makes to break a barred door; each failure splinters it, 2 easier. */
export const BAR_DC = 15; export const BAR_SPLINTER = 2;
// Rules 9: the Wizard's or Warlock's owl familiar flies this far (60 ft) once a turn, and a monster
// next to it as its turn starts swats at it (AC OWL_AC); a secret door is found against SECRET_DC.
export const OWL_RANGE = 12; export const OWL_AC = 11;
export const FAMILIAR_CLASSES = ['Wizard', 'Warlock'];
export const SECRET_DC = 15;
// Rules 10: a pit trap drops a hero 10 ft (DEX save to catch the edge; PIT_DAMAGE and prone on a
// failure), and a STR check as each of its turns starts climbs out. A cracked ceiling brought down
// (a charge, Shatter or Thunderwave next to it) drops CAVE_DAMAGE on everyone within 5 ft of it
// (DEX save for half, prone on a failure) and leaves rubble, difficult terrain. The bosses' lair
// actions save against LAIR_DC; Counterspell reaches COUNTER_RANGE.
export const PIT_DC = 12; export const PIT_DAMAGE = '1d6'; export const CLIMB_DC = 10;
export const CAVE_DC = 13; export const CAVE_DAMAGE = '2d6';
export const LAIR_DC = { hands: 13, quake: 12, icefall: 13 };
export const ICEFALL_DAMAGE = '3d6'; // Skarnvald's falling ice, on up to ICEFALL_TARGETS heroes
export const ICEFALL_TARGETS = 3;
export const ICE_DC = 10; // black ice (a room's `ice`): DEX save or fall prone
export const COUNTER_RANGE = 12;
/** Rules 7: a gelatinous cube's acid at the start of an engulfed creature's turn, and the STR save out. */
export const ENGULF_DAMAGE = '2d6'; export const ENGULF_DC = 12;
/** Rules 7: the passive Perception that spots a transparent monster more than 5 ft away. */
// Rules 11: a shadow hidden in the dark is found against SHADOW_DC.
export const SHADOW_DC = 14;
export const TRANSPARENT_DC = 15; // rules 6: a potion tossed to an ally, in tiles (15 ft)
export const FLASK_RANGE = 4; // rules 6: alchemist's fire thrown at a foe, in tiles (20 ft)
export const FLASK_DAMAGE = '1d4'; // and the fire it lights, at the end of each of its turns
export const FLASK_DC = 10; // the DEX save that puts it out
export const CALTROP_RANGE = 2; // rules 6: caltrops scattered on a tile within 10 ft
export const CALTROP_DC = 15; // the DEX save of whoever steps on them
export const SNARES = 2; // rules 13: a Trapper's snares a fight
export const BURN_TURNS = 3;      // the coals burn until the end of the tipper's third turn
const BOSS_PHASE = { Morvath: 'darkness', Varek: 'rally', Ysolde: 'wail', Tharok: 'tremor', Skarnvald: 'blizzard' };

// Monster senses, in tiles (5 ft). In the dim crypt, unaware monsters spot heroes within
// 40 ft (a Skulker only within 15 ft; a hidden hero only if their passive Perception beats
// the Stealth roll, or from right next to them). They hear fighting 25 ft away by walking
// distance (a closed door muffles it), sleepers only much closer. A monster that spots you
// or is hurt shouts to friends it can see within 20 ft; they don't pass the alarm on.
export const SIGHT = 8;
export const SKULK_SIGHT = 3;
export { NOISE }; // defined in spells.js, which casting needs too
/** Extra tiles a closed door adds to how far a sound has to travel. */
export const DOOR_MUFFLE = 2;
export const SHOUT = 4;
/** A sleeping monster only wakes to noise this many tiles closer than the noise's range. */
export const SLEEP_DEPTH = 3;
/** Unaware patrols walk their beat at this many tiles per turn. */
export const PATROL_PACE = 3;

// Conditions (SRD 5.1), kept in unit.conditions as { name: { turns, by } }:
//   prone       melee attacks against it have advantage, ranged ones disadvantage; its own
//               attacks have disadvantage. It stands up at the start of its turn for half
//               its movement.
//   poisoned    disadvantage on attack rolls and ability checks (Stealth).
//   frightened  disadvantage on attack rolls while it can see the source of its fear, and it
//               can't willingly move closer to it. A WIS save at the end of each turn ends it.
//   restrained  speed 0; attacks against it have advantage, its own attacks and DEX saves
//               disadvantage (a spider's web).
// `turns` counts the victim's own turns: it ticks down at the end of each of them.
//   paralyzed   (rules 2, a ghoul's claws) can't move, act or react; fails STR and DEX saves;
//               attacks against it have advantage, and a hit from within 5 ft is a crit. A CON
//               save at the start of each of its turns ends it (in time to act).
//   pit         (rules 10) at the bottom of a pit: speed 0 until a STR check as a turn starts
//               climbs out; its attacks at foes outside have disadvantage, ranged ones at it too.
//   petrified   (a basilisk's gaze, cut down to a turn) can't move, act or react; fails STR and
//               DEX saves; attacks against it have advantage. Wears off as its next turn ends.
//   blinded     (rules 13, a Lantern Burst) its attacks have disadvantage, attacks against it
//               advantage. Wears off as its next turn ends.
export const CONDITIONS = ['prone', 'poisoned', 'frightened', 'restrained', 'rotting', 'mocked', 'paralyzed', 'stunned', 'petrified', 'burning', 'engulfed', 'pit', 'blinded'];
/** Conditions that simply run out after their `turns`. */

const TIMED = ['poisoned', 'frightened', 'restrained', 'rotting', 'mocked', 'paralyzed', 'stunned', 'petrified', 'blinded'];

/** Hero fields carried from one level to the next. Level and items rebuild the rest. */
const CARRY = ['level', 'items', 'hp', 'alive', 'slots', 'potions', 'layOnHands', 'flasks', 'caltrops', 'oils', 'scrolls'];
/** Rules 6: what a hero may carry from the pedlar besides potions (none: absent). */
export const SUPPLIES = ['flasks', 'caltrops', 'oils'];

/** Weapon attacks (not spell attacks like Fire Bolt) benefit from +1 weapons. */
export const isWeapon = (attack) => attack.stat === 'str' || attack.stat === 'dex' || !!attack.weapon; // a druid's Shillelagh too
/** A melee weapon attack (not a thrown javelin): what Dueling and Divine Smite need. */
export const isMelee = (attack) => isWeapon(attack) && attack.reach === 1;
/**
 * A ranged weapon's long range (rules 2): bows and javelins reach four times as far, at
 * disadvantage past their normal range (a spider's web, `long`, its own). Spells don't.
 */
/**
 * The chance (0 to 1) that d20 + `bonus` hits `ac`: a natural 1 always misses, a roll of
 * `critOn` or more always hits. With advantage the better of two dice, with disadvantage the worse.
 */
export function hitChance(bonus, ac, mode = 'normal', critOn = 20) {
  let faces = 0;
  for (let f = 2; f <= 20; f++) if (f >= critOn || f + bonus >= ac) faces++;
  const p = faces / 20;
  return mode === 'adv' ? 1 - (1 - p) ** 2 : mode === 'dis' ? p * p : p;
}

/** The chance (0 to 1) that a save of d20 + `bonus` falls short of `dc` (no natural 1s or 20s on saves). */
export function failChance(bonus, dc, mode = 'normal') {
  const p = Math.min(1, Math.max(0, (dc - bonus - 1) / 20));
  return mode === 'adv' ? p * p : mode === 'dis' ? 1 - (1 - p) ** 2 : p;
}

/** The lowest and highest a dice expression can roll, plus `bonus` (at least 1, like a hit). */
export function diceRange(expr, bonus = 0) {
  const d = parseDice(expr);
  return { min: Math.max(1, d.count + d.bonus + bonus), max: Math.max(1, d.count * d.sides + d.bonus + bonus) };
}

export const longReach = (attack) => (isWeapon(attack) && attack.reach > 1 ? attack.long ?? attack.reach * 4 : attack.reach);

/** Rules 4: the DEX save a hero thrown toward a chasm makes to catch its edge. */
const EDGE_DC = 10;

export class Game extends Spellcasting {
  /**
   * @param level  ASCII rows, or { rows, loot, asleep, patrols } where loot lists the
   *               contents of each '$' chest in reading order, e.g. [['potion'], ['potion', 'potion']],
   *               asleep lists the monsters asleep at the start by tile ('x,z'), and patrols
   *               maps a monster's tile to the waypoints of its beat, e.g. { '13,5': [[9,2]] }
   * @param party  hero state from the previous level, keyed by hero slot (F W R C)
   */
  /** senses: false makes every monster aware from the start (the old behaviour). */
  constructor(level, { rng = Math.random, party = null, senses = true, difficulty = null, relics = [], bonds = null, rules = RULES, scout = null, pacts = [], talents = null, weather = 'none', runes = null, chaos = false, companion = null, prestige = null, awakened = [], callings = null, eventBoon = null, mercenary = null } = {}) {
    super();
    // Which rules the fight is played by (see RULES): a saved fight, replay or link keeps its own.
    this.rules = rules;
    this.levelId = String(level.id ?? '');
    this.levelName = String(level.name ?? level.id ?? '');
    this.relics = [...relics]; // the run's boss relics (items.js RELICS)
    // Rules 16: Draft Gauntlet Cursed Pacts active for this fight.
    this.pacts = new Set(this.rules >= 16 && Array.isArray(pacts) ? pacts : []);
    // Rules 17: 3-Tier Hero Talent Trees (passed explicitly or null for legacy replays).
    this.talents = this.rules >= 17 && talents ? talents : null;
    // Rules 18: Dynamic 3D Weather & Runeforge elemental weapon/armor runes.
    this.weather = this.rules >= 18 && weather && weather !== 'none' ? weather : 'none';
    this.runes = this.rules >= 18 && runes ? runes : null;
    // Rules 19: Party Momentum (0..100), Synchro Bursts, and telegraphed Boss Hazard Zones.
    this.momentum = 0;
    this.hazards = [];
    this.synchrosUsed = 0;
    this.shrinesUsed = 0;
    // Rules 20: Optional Chaos Wheel twists every 2 rounds (Seeded Race / Chaos Mode).
    this.chaos = this.rules >= 20 && Boolean(chaos);
    // Rules 21: Floating 3D Crypt Companion & Class Prestige HP bonuses.
    this.companion = this.rules >= 21 && companion ? companion : null;
    this.prestige = this.rules >= 21 && prestige ? prestige : null;
    // Rules 22: Active 2-piece Artifact Sets & Awakened (+1) Relics.
    this.artifactSets = new Set(this.rules >= 22 ? activeArtifactSets(this.relics) : []);
    this.awakened = new Set(this.rules >= 22 && Array.isArray(awakened) ? awakened : []);
    // Rules 25: Hero Secondary Callings & Pending Crypt Event Boons.
    this.callings = this.rules >= 25 && callings ? callings : null;
    this.eventBoon = this.rules >= 25 && eventBoon ? eventBoon : null;
    // Rules 29: Active 1-room hired Mercenary contract.
    this.mercenary = this.rules >= 29 && mercenary ? mercenary : null;
    // Rules 15: the camp's scouting (roomGoals.js): 'ambush' (the heroes go first) or 'alert' (the room starts awake).
    this.scout = rules >= 15 && (scout === 'ambush' || scout === 'alert') ? scout : null;
    this.bonds = cleanBonds(bonds); // rules 14: forged hero bonds from the campaign
    this.bondGains = {}; // rules 14: bond progress earned in this fight
    this.tandemPairs = new Set(); // rules 14: pairs that already scored tandem progress this round
    const rows = Array.isArray(level) ? level : level.rows;
    // Every die rolled and every event (but a plain step) is counted, so a move that rolled
    // nothing and set nothing off can be taken back exactly (see undoMove).
    this.rolls = 0;
    this.events = 0;
    this.rng = () => { this.rolls++; return rng(); };
    this.listeners = {};
    this.grid = new Grid(rows);
    [...this.grid.chests.values()].forEach((c, i) => {
      c.loot = [...(level.loot?.[i] ?? ['potion'])];
      // A mimic waits as a chest until someone tries to open it (see openChest).
      if (level.mimics?.includes(key(c.x, c.z))) {
        c.mimic = true;
        c.loot = [];
      }
    });

    // Rules 6: monsters a room gained later (level.added, [code, x, z, young]); older fights keep the
    // room they had. A young one is a size smaller with half the hit points.
    if (this.rules >= 6 && level.added) {
      this.grid.spawns.push(...level.added.map(([code, x, z, young]) => ({ code, x, z, ...(young && { young }) })));
    }
    if (this.rules >= 7 && level.added7) this.grid.spawns.push(...level.added7.map(([code, x, z]) => ({ code, x, z })));
    if (this.rules >= 8 && level.added8) this.grid.spawns.push(...level.added8.map(([code, x, z]) => ({ code, x, z })));
    // Rules 9: the room's later monsters, its alarm gong, its prisoner, its hold-out waves and its
    // secret doors. `arrivals` lists the monsters who come in as a round begins (see newRound).
    this.arrivals = {};
    this.gong = null;
    this.captive = null;
    this.hold = null;
    this.secrets = new Map();
    if (this.rules >= 9) {
      if (level.added9) this.grid.spawns.push(...level.added9.map(([code, x, z]) => ({ code, x, z })));
      if (level.gong) {
        this.gong = { ...level.gong, rung: 0 };
        this.grid.props.set(key(level.gong.x, level.gong.z), { x: level.gong.x, z: level.gong.z, kind: 'gong', cover: null });
      }
      if (level.captive) {
        const { x, z, until, loot = [] } = level.captive;
        this.captive = { x, z, until, loot: [...loot], freed: false, lost: false };
        this.grid.props.set(key(x, z), { x, z, kind: 'captive', cover: null });
      }
      if (level.hold) {
        this.hold = { rounds: level.hold.rounds };
        for (const [round, wave] of Object.entries(level.hold.waves ?? {})) this.arrivals[round] = wave.map((w) => [...w, 'hold']);
      }
      for (const [x, z] of level.secrets ?? []) this.secrets.set(key(x, z), { x, z, found: false });
    }
    // Rules 10: pit traps, cracked ceilings, the room's later monsters and its scrolls in chests.
    this.ceilings = new Map(); // key -> {x, z, fallen}
    this.rubble = new Set();   // keys of fallen ceilings' tiles (difficult terrain)
    this.craters = new Set();  // rules 27: scorched blast craters (also difficult terrain)
    this.bridges = new Set();  // rules 27: collapsible bridge / chasm-edge walkway keys
    this.spikePlates = new Map(); // rules 28: interactive spike pressure plates
    this.lever = null;            // rules 28: pullable dungeon dart-volley lever
    this.secretWall = null;       // rules 28: blastable cracked secret vault wall
    this.limitBreaksUsed = new Set();
    this.vaultGoldBonus = 0;
    this.grease = new Map();   // key -> the DC of the Grease spread there (difficult, slippery)
    // Act six: black ice, difficult and slippery like Grease (ICE_DC) for good, except to a
    // creature with `icewalk`. Only act six's rooms have it, so no older fight changes.
    this.frozen = new Set();
    for (const [x0, z0, x1, z1] of level.ice ?? []) {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!this.grid.isSolid(x, z)) this.frozen.add(key(x, z));
    }
    this.fogs = [];            // Fog Cloud: { by, tiles } while its caster concentrates
    this.sandstorm = 0;        // the round Nekhet's sandstorm blows in
    // A boss's lair acts only in its own room, not when it turns up on an Endless floor.
    this.lairs = this.rules >= 10 && !String(level.id ?? '').startsWith('deep:');
    if (this.rules >= 10) {
      if (level.added10) this.grid.spawns.push(...level.added10.map(([code, x, z]) => ({ code, x, z })));
      for (const [x, z] of level.pits ?? []) this.grid.traps.set(key(x, z), { x, z, revealed: false, sprung: false, pit: true });
      // Rules 15: a ceiling's third number is the round it comes down by itself.
      for (const [x, z, falls] of level.ceilings ?? []) this.ceilings.set(key(x, z), { x, z, fallen: false, ...(this.rules >= 15 && falls && { falls }) });
      [...this.grid.chests.values()].forEach((c, i) => { if (level.loot10?.[i] && !c.mimic) c.loot = [...level.loot10[i]]; });
    }
    // Rules 16: upgrade one barrel in select rooms into an Explosive Powder Keg.
    if (this.rules >= 16 && ['warren', 'catacombs', 'vault', 'larder', 'sanctum', 'armory'].includes(this.levelId)) {
      const barrel = [...this.grid.props.values()].find((p) => p.kind === 'barrel');
      if (barrel) barrel.kind = 'keg';
    }
    // Rules 17: mid-fight interactive shrines & floodgate levers (explicit level.shrines or curated rooms).
    if (this.rules >= 17) {
      if (Array.isArray(level.shrines)) {
        for (const [kind, x, z] of level.shrines) {
          this.grid.props.set(key(x, z), { x, z, kind, cover: 'half', used: false });
        }
      } else {
        const autoKind = {
          warren: 'floodgate', catacombs: 'floodgate', armory: 'floodgate',
          sanctum: 'obelisk', vault: 'obelisk', labyrinth: 'obelisk',
          crypt: 'shrine', tomb: 'shrine', hoard: 'shrine',
        }[this.levelId];
        if (autoKind) {
          const cx = Math.floor(this.grid.width / 2);
          const cz = Math.floor(this.grid.height / 2);
          const taken = new Set([
            ...this.grid.spawns.map((s) => key(s.x, s.z)),
            ...this.grid.corpses.map((c) => key(c.x, c.z)),
            ...this.grid.props.keys(),
            ...this.grid.chests.keys(),
            ...this.grid.doors.keys(),
            ...this.grid.links.keys(),
          ]);
          let spot = null;
          for (let r = 0; r <= 5 && !spot; r++) {
            for (let dz = -r; dz <= r && !spot; dz++) {
              for (let dx = -r; dx <= r && !spot; dx++) {
                const x = cx + dx;
                const z = cz + dz;
                const k = key(x, z);
                if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.grid.water.has(k) || taken.has(k)) continue;
                spot = { x, z };
              }
            }
          }
          if (spot) this.grid.props.set(key(spot.x, spot.z), { x: spot.x, z: spot.z, kind: autoKind, cover: 'half', used: false });
        }
      }
    }
    // Rules 11: the room's later monsters and its high ground (ledges, [x0, z0, x1, z1] each):
    // climbing up costs a tile more, a shot from up there at a foe below has advantage, and a
    // push off the edge is a fall (see pushTo).
    this.high = new Set();
    if (this.rules >= 11) {
      if (level.added11) this.grid.spawns.push(...level.added11.map(([code, x, z]) => ({ code, x, z })));
      for (const [x0, z0, x1, z1] of level.high ?? []) {
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!this.grid.isSolid(x, z)) this.high.add(key(x, z));
      }
    }
    // Rules 12: heights in steps (level.heights: [x0, z0, x1, z1, h] each, later ones over earlier;
    // a rules-11 ledge is a step up) and ladders (level.ladders: [x0, z0, x1, z1], two tiles side
    // by side). A climb of a step costs a tile more per step, a rise of 2 or more is a cliff no one
    // walks (grid.neighbors) but a ladder, raised ground hides what lies beyond and below it
    // (grid.risesBetween), no one strikes in melee across a cliff (reachesAcross), and a fall
    // off it is 1d6 a step (pushTo).
    if (this.rules >= 12 && (level.heights || level.high)) {
      const h = this.grid.heights;
      for (const k of this.high) h.set(k, 1);
      for (const [x0, z0, x1, z1, n] of level.heights ?? []) {
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            if (this.grid.isSolid(x, z)) continue;
            if (n > 0) h.set(key(x, z), n);
            else h.delete(key(x, z));
          }
        }
      }
      for (const [x0, z0, x1, z1] of level.ladders ?? []) {
        for (const [a, b] of [[[x0, z0], [x1, z1]], [[x1, z1], [x0, z0]]]) {
          const k = key(...a);
          this.grid.ladders.set(k, [...this.grid.ladders.get(k) ?? [], { x: b[0], z: b[1] }]);
        }
      }
      this.high = new Set(h.keys());
    }
    this.grid.high = this.high; // the board raises these tiles
    // Rules 6: cracked floor gives way over the lower hall, `below` [dx, dz] from it (level.below).
    // Older fights walk it as plain floor.
    this.below = level.below ?? null;
    // Rules 6: a room's dark areas ([x0, z0, x1, z1] each), lit only by the heroes' torches.
    this.dark = new Set();
    if (this.rules >= 6) {
      for (const [x0, z0, x1, z1] of [...level.dark ?? [], ...(this.rules >= 11 ? level.dark11 ?? [] : [])]) {
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.dark.add(key(x, z));
      }
    }
    if (this.rules < 6 || !this.below) this.grid.cracks.clear();
    this.holes = new Set();
    this.lamps = []; // rules 7: thrown torches and Light, { x, z, r } // cracked floor that gave way (now chasm tiles), by key
    // Hard leaves a few monsters out of its worst rooms (level.thinned, by tile).
    if (difficulty?.thin && level.thinned) {
      this.grid.spawns = this.grid.spawns.filter((s) => !level.thinned.includes(key(s.x, s.z)));
    }
    // Grave mode: a hero who died in an earlier fight (party record `dead`) isn't here.
    if (party) this.grid.spawns = this.grid.spawns.filter((s) => !party[s.code]?.dead);
    const all = [...this.grid.spawns, ...this.grid.corpses];
    const totals = {};
    for (const s of all) totals[s.code] = (totals[s.code] || 0) + 1;
    const seen = {};
    const make = (s) => {
      seen[s.code] = (seen[s.code] || 0) + 1;
      // A hero slot may be played by another class (party record `cls`).
      const u = createUnit(party?.[s.code] ? classOf(s.code, party[s.code]) : s.code, s.x, s.z, seen[s.code], totals[s.code]);
      u.slot = s.code;
      if (s.young) {
        u.size = Math.max(0, (u.size ?? 1) - 1);
        u.hp = u.maxHp = Math.ceil(u.maxHp / 2);
      }
      return u;
    };
    this.difficulty = difficulty; // { hp, bonus } from DIFFICULTIES, or null for as written
    this.gentle = !!level.gentle; // the training yard: heroes stay on 1 HP (applyDamage)
    this.units = this.grid.spawns.map(make);
    for (const u of this.units) this.toughen(u);
    // New Game+ 2 and deeper: the room's strongest monster (most XP, the first on a tie) is an elite.
    if (difficulty?.elite >= 2) {
      const top = this.units.filter((u) => u.team === 'monsters').reduce((a, u) => (!a || u.xp > a.xp ? u : a), null);
      if (top) this.makeElite(top, eliteTrait(level.id, difficulty.elite).id);
    }
    for (const c of this.grid.corpses) {
      const u = make(c);
      Object.assign(u, { alive: false, hp: 0, corpse: true, name: `Dead ${u.cls}` });
      this.units.push(u);
    }
    if (party) {
      for (const u of this.units) {
        const saved = party[u.slot];
        if (u.team !== 'heroes' || !saved) continue;
        if (saved.level) applyLevel(u, saved.level, saved.picks);
        if (saved.name) u.name = saved.name;
        applyItems(u, saved.items);
        for (const f of ['hp', 'alive', 'slots', 'potions', 'layOnHands', ...SUPPLIES, 'scrolls', 'exhaustion']) {
          if (saved[f] !== undefined) u[f] = structuredClone(saved[f]);
        }
        if (!u.alive) Object.assign(u, { alive: true, hp: 1 }); // carried out by the party
        u.hp = Math.min(u.hp, u.maxHp); // an Amulet of Health handed back at camp
      }
    }
    // Rules 11: a Fighter's or Paladin's fighting style (the party record's, else the class's own).
    if (this.rules >= 11) for (const u of this.units) if (u.team === 'heroes' && !u.corpse) applyStyle(u, party?.[u.slot]?.style);
    // Rules 16: Tinderbox Charm gives every hero +1 Oil Flask at the start of every fight.
    if (this.rules >= 16 && this.relics.includes('tinderbox')) {
      for (const u of this.units) if (u.team === 'heroes' && !u.corpse && !u.servant) u.oils = (u.oils ?? 0) + 1;
    }
    // Rules 17: 3-Tier Hero Talent Trees.
    if (this.rules >= 17 && this.talents) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse || u.servant) continue;
        const active = new Set(activeTalentsFor(this.talents, u.slot, u.level ?? 3));
        u.talents = active;
        if (active.has('unbreakable') || active.has('beaconOfLife')) { u.maxHp += 10; u.hp += 10; }
        if ((active.has('arcaneSurge') || active.has('stormGrace')) && u.slots && Object.keys(u.slots).length) {
          u.slots[1] = (u.slots[1] ?? 0) + 1;
        }
        if (active.has('manaShield')) u.tempHp = Math.max(u.tempHp ?? 0, 8);
        if (active.has('fleetfoot')) u.speed = (u.speed ?? 6) + 2;
        if (active.has('relentlessFury') || active.has('lethalPrecision')) u.critRange = Math.min(u.critRange ?? 20, 19);
        if (active.has('ghostStep')) (u.immune ??= []).push('prone');
      }
    }
    // Rules 18: Runeforge elemental weapon & armor runes.
    if (this.rules >= 18 && this.runes) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse || u.servant) continue;
        const rune = this.runes[u.slot] ?? null;
        if (!rune) continue;
        u.rune = rune;
        if (rune === 'galestep') { u.speed = (u.speed ?? 6) + 2; u.initBonus = (u.initBonus ?? 0) + 2; }
        if (rune === 'bastion') u.tempHp = Math.max(u.tempHp ?? 0, 6);
      }
    }
    // Rules 21: Class Prestige HP bonuses from Hall of Legends.
    if (this.rules >= 21 && this.prestige) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse || u.servant) continue;
        const hpBonus = Number(this.prestige[u.cls] ?? 0);
        if (hpBonus > 0) { u.maxHp += hpBonus; u.hp += hpBonus; }
      }
    }
    // Rules 22: Artifact Set 2-piece start-of-fight bonuses & Awakened (+1) relic bonus.
    if (this.rules >= 22 && (this.artifactSets.size || this.awakened.size)) {
      if (this.artifactSets.has('stormlord')) this.momentum = Math.min(100, this.momentum + 10);
      const awakenedCount = this.relics.filter((id) => this.awakened.has(id)).length;
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse || u.servant) continue;
        if (this.artifactSets.has('cinder')) u.oils = (u.oils ?? 0) + 1;
        if (this.artifactSets.has('frostspire')) u.tempHp = Math.max(u.tempHp ?? 0, 8);
        if (this.artifactSets.has('crimson')) { u.maxHp += 10; u.hp += 10; }
        if (awakenedCount > 0) u.tempHp = Math.max(u.tempHp ?? 0, awakenedCount * 3);
      }
    }
    // Rules 24: Bonus-action weapon coating charges (Frost, Venom, Spark Oils).
    if (this.rules >= 24) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse || u.servant) continue;
        if (u.attacks.some((a) => isWeapon(a))) {
          u.coatings = 2;
          u.coating = null;
        }
      }
    }
    // Rules 25: Hero Secondary Callings & Pending Crypt Event Boon.
    if (this.rules >= 25 && (this.callings || this.eventBoon)) {
      if (this.callings) {
        for (const u of this.units) {
          if (u.team !== 'heroes' || u.corpse || u.servant) continue;
          const cal = this.callings[u.slot] ?? null;
          if (!cal) continue;
          u.calling = cal;
          if (cal === 'spellblade') u.tempHp = Math.max(u.tempHp ?? 0, 6);
          if (cal === 'arcaneTrickster') {
            u.coatings = (u.coatings ?? 2) + 1;
            u.initBonus = (u.initBonus ?? 0) + 2;
            u.critRange = Math.min(u.critRange ?? 20, 19);
          }
          if (cal === 'runesmith') u.tempHp = Math.max(u.tempHp ?? 0, 8);
        }
      }
      if (this.eventBoon) {
        const b = this.eventBoon;
        if (b.momentum) this.momentum = Math.min(100, this.momentum + b.momentum);
        let leadHit = false;
        for (const u of this.units) {
          if (u.team === 'heroes' && !u.corpse && !u.servant) {
            if (b.tempHp) u.tempHp = Math.max(u.tempHp ?? 0, b.tempHp);
            if (b.extraCoatings && u.attacks.some((a) => isWeapon(a))) u.coatings = (u.coatings ?? 2) + b.extraCoatings;
            if (b.speedBonus) u.speed = (u.speed ?? 6) + b.speedBonus;
            if (b.hitBonus) u.hitBonus = (u.hitBonus ?? 0) + b.hitBonus;
            if (b.leadHpDelta && !leadHit) {
              leadHit = true;
              u.hp = Math.max(1, Math.min(u.maxHp, u.hp + b.leadHpDelta));
            }
          } else if (u.team === 'monsters' && b.monsterHitBonus) {
            u.hitBonus = (u.hitBonus ?? 0) + b.monsterHitBonus;
          }
        }
      }
    }
    // Rules 26: Poise / Stagger Break bars & interactive Campaign Boss Phylactery Crystals.
    if (this.rules >= 26) {
      initStaggerUnits(this.units, Object.keys(BOSS_PHASE));
      const boss = this.units.find((u) => u.alive && u.team === 'monsters' && u.boss);
      if (boss && !this.hasActivePhylactery() && !String(this.levelId ?? '').startsWith('puzzle:')) {
        for (const spot of pickCrystalSpots(this.grid, this.units, boss, 2)) {
          this.grid.props.set(key(spot.x, spot.z), { x: spot.x, z: spot.z, kind: 'phylactery', campaignCrystal: true, cover: 'half', used: false });
        }
      }
    }
    // Rules 27: Destructible Arenas — mark collapsible chasm bridges & fragile walkways.
    if (this.rules >= 27) {
      for (const k of pickFragileBridges(this.grid, this.units, 4)) this.bridges.add(k);
    }
    // Rules 28: Interactive Dungeon Machinery (Spike Pressure Plates, Lever & Cracked Secret Wall).
    if (this.rules >= 28 && !String(this.levelId ?? '').startsWith('puzzle:')) {
      const usedKeys = new Set([...this.bridges]);
      for (const p of pickSpikePlates(this.grid, this.units, 2)) {
        this.spikePlates.set(p.k, p);
        usedKeys.add(p.k);
      }
      const lev = pickDungeonLever(this.grid, this.units, usedKeys);
      if (lev) { this.lever = lev; usedKeys.add(lev.k); }
      this.secretWall = pickCrackedSecretWall(this.grid, this.units, usedKeys);
    }
    // Rules 16: Cursed Pacts that alter hero stats or slots at fight start.
    if (this.rules >= 16 && this.pacts.size) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || u.corpse) continue;
        if (this.pacts.has('arcaneOverload')) {
          u.maxHp = Math.max(1, Math.round(u.maxHp * 0.85));
          u.hp = Math.min(u.hp, u.maxHp);
          if (u.slots && Object.keys(u.slots).length) u.slots[1] = (u.slots[1] ?? 0) + 1;
        }
        if (this.pacts.has('ironShackles')) {
          u.speed = Math.max(2, (u.speed ?? 6) - 2);
          (u.immune ??= []).push('prone');
        }
        if (this.pacts.has('bloodlust')) {
          u.hp = Math.max(1, Math.round(u.hp * 0.85));
        }
        if (this.pacts.has('glassCannon')) {
          u.critRange = Math.min(u.critRange ?? 20, 19);
        }
      }
    }
    // Rules 13: a hero's second path, if the party record names one.
    if (this.rules >= 13) for (const u of this.units) if (u.team === 'heroes' && !u.corpse) applyPath(u, party?.[u.slot]?.path);
    // Rules 15: exhaustion from pressing on (the party record's, 0 to 3): at 2 a hero's speed is halved.
    for (const u of this.units) {
      if (this.rules < 15 || u.team !== 'heroes' || u.corpse || !u.exhaustion) delete u.exhaustion;
      else if (u.exhaustion >= 2) u.speed = Math.floor(u.speed / 2);
    }
    // Rules 15: a room whose fire spreads (level.blaze: [round, x0, z0, x1, z1] each).
    this.blaze = this.rules >= 15 ? (level.blaze ?? []).map((b) => [...b]) : [];
    // Rules 9: whoever stands by the gong rings it once it knows the party is here, and a
    // Wizard or Warlock comes in with an owl familiar beside them.
    if (this.gong) {
      const ringer = this.units.find((u) => u.team === 'monsters' && key(u.x, u.z) === this.gong.by);
      if (ringer) ringer.ringer = true;
    }
    if (this.rules >= 9) {
      for (const u of this.units) {
        if (u.team !== 'heroes' || !u.alive || !FAMILIAR_CLASSES.includes(u.cls)) continue;
        const spot = this.freeNear(u, 1, (x, z) => !this.units.some((o) => o.familiar?.x === x && o.familiar?.z === z));
        if (spot) u.familiar = { ...spot, alive: true };
      }
    }
    // The Labyrinth Thread: every hero moves a tile further.
    if (this.relics.includes('thread')) for (const u of this.units) if (u.team === 'heroes') u.speed += 1;
    if (this.relics.includes('scale')) for (const u of this.units) if (u.team === 'heroes') u.acBonus += 1;

    // Monsters start out unaware of the party (see updateAwareness).
    if (senses && this.scout !== 'alert') { // rules 15: a scout who was spotted woke the room
      for (const u of this.units) {
        if (u.team !== 'monsters' || !u.alive) continue;
        u.unaware = true;
        const at = key(u.x, u.z);
        if (level.asleep?.includes(at)) u.asleep = true;
        if (u.transparent && this.rules >= 7) u.hidden = TRANSPARENT_DC;
        if (u.shadowy && this.rules >= 11 && this.dark.has(at)) u.hidden = SHADOW_DC; // Shadow Stealth
        const beat = level.patrols?.[at];
        if (beat && !u.asleep) u.patrol = { route: [{ x: u.x, z: u.z }, ...beat.map(([x, z]) => ({ x, z }))], next: 1 };
      }
    }

    this.order = [];
    this.turn = -1;
    this.round = 0;
    this.over = null; // 'victory' | 'defeat'
    this.found = [];  // non-potion loot taken from chests, for the party's pack
    this.ice = []; // Ice Storm ground: { by, turns, tiles } (see addIce)
    this.stats = {};  // per hero slot: { damage, kills, crits, healing, downed } (for the run's ending)
    this.hurtBy = {}; // per round: HP each side lost, { heroes, monsters } (the log's round headings)
    this.blows = [];  // every hit a hero took: { round, to, by, byId, kind, code, how, via, damage, hp, down } (for the fight's recap)
    this.drunk = 0;   // potions the heroes drank this fight
    this.blow = null;  // the weapon hit landing right now: { crit, radiant } (Undead Fortitude)
    this.cause = null; // what is dealing damage right now: an attack's or spell's name, or 'a trap'
    this.via = null;   // and how: 'melee', 'ranged', 'spell' or 'trap'
  }

  /** HP each side lost in `round` (temporary HP and overkill aside). */
  roundHurt(round) {
    return { heroes: 0, monsters: 0, ...this.hurtBy[round] };
  }

  /** The tally for a hero, or null for monsters. */
  tally(unit) {
    if (unit?.team !== 'heroes' || !unit.slot) return null;
    return (this.stats[unit.slot] ??= { damage: 0, kills: 0, crits: 0, healing: 0, downed: 0 });
  }

  /** XP for every monster slain in this fight (risen dead included, old corpses not). */
  xpEarned() {
    return this.units
      // A room held to the end (rules 9) pays for the monsters still standing too.
      .filter((u) => u.team === 'monsters' && (!u.alive || this.heldOut) && !u.corpse && !u.summoned)
      .reduce((sum, u) => sum + (TEMPLATES[u.code].xp ?? 0), 0);
  }

  /** Snapshot of the heroes to pass into the next level's Game. */
  partyState() {
    const out = {};
    for (const u of this.units) {
      if (u.team === 'heroes' && !u.corpse && !u.servant && !(u.slot in out)) {
        out[u.slot] = structuredClone(Object.fromEntries(CARRY.filter((f) => !SUPPLIES.includes(f) || u[f] > 0).map((f) => [f, u[f]])));
      }
    }
    return out;
  }

  // --- events -------------------------------------------------------------
  on(type, fn) {
    (this.listeners[type] ??= []).push(fn);
    return this;
  }

  emit(type, data) {
    if (type !== 'move') this.events++;
    for (const fn of this.listeners[type] || []) fn(data);
  }

  // --- queries ------------------------------------------------------------
  get current() {
    return this.order[this.turn];
  }

  living(team) {
    return this.units.filter((u) => u.alive && (!team || u.team === team));
  }

  enemiesOf(unit) {
    return this.units.filter((u) => u.alive && u.team !== unit.team);
  }

  /** Enemies whose whereabouts `unit` knows: monsters lose track of hidden heroes. */
  knownFoes(unit) {
    return this.enemiesOf(unit).filter((e) => !e.hidden);
  }

  alliesOf(unit) {
    return this.units.filter((u) => u.alive && u.team === unit.team && u.id !== unit.id);
  }

  unitAt(x, z) {
    return this.units.find((u) => u.alive && u.x === x && u.z === z);
  }

  /** Dead bodies that can still be raised. */
  corpses() {
    return this.units.filter((u) => !u.alive && !u.raised && !u.dying);
  }

  /** Rules 23: elevation difference (attacker height minus target height). */
  highGroundDiff(attacker, target) {
    if (this?.rules < 23 || !attacker || !target || !this.grid?.heights?.size) return 0;
    return this.grid.heightAt(attacker.x, attacker.z) - this.grid.heightAt(target.x, target.z);
  }

  toHitBonus(unit, attack, target = null) {
    const archery = unit.passives?.includes('archery') && isWeapon(attack) && !isMelee(attack) ? 1 : 0; // SRD +2, halved for balance
    let pact = 0;
    if (this?.rules >= 16 && this.pacts?.size) {
      if (unit.team === 'heroes' && isMelee(attack) && this.pacts.has('berserkVow')) pact += 2;
      if (unit.team === 'monsters' && this.pacts.has('vowOfGreed')) pact += 1;
    }
    let talent = 0;
    if (this?.rules >= 17 && unit.team === 'heroes') {
      if (isWeapon(attack) && (unit.talents?.has('relentlessFury') || unit.talents?.has('marksmanEye'))) talent += 1;
      if (this.units?.some((a) => a !== unit && a.alive && a.team === 'heroes' && a.talents?.has('battleHymn') && gridDistance(a, unit) <= 1)) talent += 1;
    }
    const rattled = this?.rules >= 23 && this.has(unit, 'rattled') ? -2 : 0;
    const highGround = target && this?.rules >= 23 && this.highGroundDiff(unit, target) > 0 ? 2 : 0;
    const spellblade = this?.rules >= 25 && unit.calling === 'spellblade' && isWeapon(attack) ? 1 : 0;
    const packFlankHit = this?.rules >= 29 && isPackFlanking(this, unit, target) ? 2 : 0;
    return abilityMod(unit.stats[attack.stat]) + unit.prof + (isWeapon(attack) ? unit.weaponBonus ?? 0 : 0) + archery + (unit.hitBonus ?? 0) + pact + talent + rattled + highGround + spellblade + packFlankHit;
  }

  /** Flat damage bonus added to an attack's dice. */
  damageBonus(unit, attack) {
    // Elemental Affinity: a draconic sorcerer's CHA on Fire Bolt (its other fire spells in spells.js).
    const chainRes = this?.rules >= 17 && !isWeapon(attack) && unit.talents?.has('chainResonance') ? 2 : 0;
    if (attack.projectile === 'fire' && unit.passives?.includes('elementalAffinity')) return abilityMod(unit.stats.cha) + chainRes;
    if (attack.addMod === false) return chainRes;
    const rage = unit.raging && isMelee(attack) && attack.stat === 'str' ? 2 : 0;
    const dueling = unit.passives?.includes('dueling') && isMelee(attack) ? 2 : 0;
    const ogre = attack.stat === 'str' ? unit.strDamage ?? 0 : 0; // Gauntlets of Ogre Power
    const pact = this?.rules >= 16 && unit.team === 'heroes' && isWeapon(attack) && this.pacts?.has('glassEdge') ? 3 : 0;
    const runeDmg = this?.rules >= 18 && unit.team === 'heroes' && ((isWeapon(attack) && unit.rune === 'frostbite') || unit.rune === 'embercore') ? 2 : 0;
    const weatherDmg = this?.rules >= 18 && ((this.weather === 'bloodmoon' && isMelee(attack)) || (this.weather === 'ashfall' && attack.projectile === 'fire')) ? 2 : 0;
    const setDmg = this?.rules >= 22 && unit.team === 'heroes' && (this.artifactSets?.has('stormlord') || this.artifactSets?.has('cinder')) ? 2 : 0;
    const tetherDmg = this?.rules >= 24 && this.ritualTetherFor?.(unit) ? 2 : 0;
    let r25Dmg = 0;
    if (this?.rules >= 25) {
      if (unit.calling === 'spellblade' && isMelee(attack)) r25Dmg += 2;
      if (unit.calling === 'shadowPriest') r25Dmg += 2;
      if (unit.calling === 'oathbreaker' && isMelee(attack)) r25Dmg += 2;
      if (unit.team === 'heroes' && this.units?.some((a) => a !== unit && a.alive && a.hp > 0 && a.team === 'heroes' && a.calling === 'battleChanter' && gridDistance(a, unit) <= 1)) r25Dmg += 1;
      if (unit.nemesis?.traitId === 'bloodiedFury' && unit.hp * 2 <= unit.maxHp) r25Dmg += 3;
    }
    const fusionDmg = unit.team === 'heroes' ? (unit.fusionDmgBonus ?? 0) : 0;
    const warhornDmg = this?.rules >= 29 && isWarhornRallied(this, unit) ? 2 : 0;
    return abilityMod(unit.stats[attack.stat]) + (isWeapon(attack) ? unit.weaponBonus ?? 0 : 0) + dueling + ogre + rage + pact + chainRes + runeDmg + weatherDmg + setDmg + tetherDmg + r25Dmg + fusionDmg + warhornDmg;
  }

  acOf(unit) {
    const base = unit.passives?.includes('barkskin') ? Math.max(16, unit.ac) : unit.ac; // rules 13, Barkskin
    let pact = 0;
    if (this?.rules >= 16 && unit.team === 'heroes' && this.pacts?.size) {
      if (this.pacts.has('glassEdge')) pact -= 2;
      if (this.pacts.has('ironShackles')) pact += 2;
    }
    let talent = 0;
    if (this?.rules >= 17 && unit.talents?.size) {
      if (unit.talents.has('shieldBash')) talent += 1;
      if (unit.talents.has('spellguard') && unit.concentrating) talent += 2;
      if (unit.talents.has('shadowReflex') && (this.round ?? 1) <= 1) talent += 2;
    }
    const runeAc = this?.rules >= 18 && unit.rune === 'bastion' ? 1 : 0;
    const setAc = this?.rules >= 22 && unit.team === 'heroes' && this.artifactSets?.has('frostspire') ? 1 : 0;
    const wallAc = this?.rules >= 24 && this.shieldWalled?.(unit) ? 2 : 0;
    const tetherAc = this?.rules >= 24 && this.ritualTetherFor?.(unit) ? 1 : 0;
    let r25Ac = 0;
    if (this?.rules >= 25) {
      if (unit.calling === 'runesmith') r25Ac += 1;
      if (unit.team === 'heroes' && this.units?.some((a) => a !== unit && a.alive && a.hp > 0 && a.team === 'heroes' && a.calling === 'battleChanter' && gridDistance(a, unit) <= 1)) r25Ac += 1;
    }
    const crystalAc = this?.rules >= 26 && unit.boss && unit.team === 'monsters' && this.hasCampaignCrystal?.() ? 2 : 0;
    const phalanxAc = this?.rules >= 29 && isPhalanxBraced(this, unit) ? 1 : 0;
    return base + (unit.acBonus ?? 0) + (unit.shielded ? 5 : 0) + (unit.faithFrom ? 2 : 0)
      + (this?.bulwarked(unit) ? 1 : 0) + (this?.bondedGuard(unit) ? 1 : 0) + pact + talent + runeAc + setAc + wallAc + tetherAc + r25Ac + crystalAc + phalanxAc; // (`this` null: out of a fight, unitCard.js)
  }

  /** Rules 24: adjacent awake armored monster allies form a Shield Wall (+2 AC). */
  shieldWalled(unit) {
    if (this?.rules < 24 || !unit?.alive || unit.team !== 'monsters' || unit.boss || unit.swarm || unit.ac < 13 || unit.unaware || unit.asleep) return false;
    if (['prone', 'stunned', 'paralyzed', 'petrified'].some((c) => this.has(unit, c))) return false;
    return this.units.some((a) => a !== unit && a.alive && a.team === 'monsters' && !a.boss && !a.swarm && a.ac >= 13
      && !a.unaware && !a.asleep && gridDistance(a, unit) === 1
      && !['prone', 'stunned', 'paralyzed', 'petrified'].some((c) => this.has(a, c)));
  }

  /** Rules 24: active monster spellcaster -> strongest non-caster ally tethers (+1 AC, +2 dmg). */
  ritualTethers() {
    if (this?.rules < 24 || !this.units) return [];
    const isCaster = (u) => (u.spells?.length > 0) || u.ai === 'caster';
    const out = [];
    for (const c of this.units) {
      if (!c.alive || c.team !== 'monsters' || c.unaware || c.asleep || !isCaster(c)) continue;
      if (['prone', 'stunned', 'paralyzed', 'petrified'].some((k) => this.has(c, k))) continue;
      const target = this.units
        .filter((t) => t !== c && t.alive && t.team === 'monsters' && !t.unaware && !t.asleep && !isCaster(t)
          && gridDistance(c, t) <= 6 && this.inSight(c, t))
        .sort((a, b) => b.maxHp - a.maxHp || a.id - b.id)[0];
      if (target) out.push({ caster: c, target });
    }
    return out;
  }

  /** Rules 24: the monster spellcaster currently tethering `unit`, or null. */
  ritualTetherFor(unit) {
    if (this?.rules < 24 || !unit?.alive || unit.team !== 'monsters') return null;
    return this.ritualTethers().find((t) => t.target === unit)?.caster ?? null;
  }

  /** Rules 24: cache formation flags on monsters for HUD and unit labels. */
  syncFormations() {
    if (this.rules < 24) return;
    for (const u of this.units) {
      if (u.team !== 'monsters') continue;
      u.shieldWall = false;
      u.tethered = false;
      u.tethering = false;
    }
    for (const m of this.living('monsters')) {
      m.shieldWall = this.shieldWalled(m);
    }
    for (const { caster, target } of this.ritualTethers()) {
      caster.tethering = true;
      target.tethered = true;
    }
  }

  /** Rules 24: why `unit` can't coat their weapon with `id`, or null. */
  coatProblem(unit, id) {
    if (this.rules < 24) return 'Weapon coatings require rules 24';
    if (this.over) return 'The battle is over';
    if (!unit || unit !== this.current) return 'Not this hero’s turn';
    if (unit.team !== 'heroes' || unit.servant) return 'Only a hero can coat their weapon';
    if (unit.bonusUsed) return 'Bonus action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (!(unit.coatings > 0)) return 'No weapon oils left this fight';
    if (!['frost', 'venom', 'spark'].includes(id)) return 'Unknown weapon oil';
    if (!unit.attacks.some((a) => isWeapon(a))) return 'No weapon to coat';
    return null;
  }

  /** Rules 24: coat the hero's weapon for 3 turns as a bonus action. */
  coatWeapon(unit, id) {
    const problem = this.coatProblem(unit, id);
    if (problem) return { ok: false, reason: problem };
    unit.bonusUsed = true;
    unit.coatings--;
    unit.coating = { id, turns: 3 };
    this.emit('coat', { unit, id, left: unit.coatings });
    return { ok: true, kind: 'coat', unit, id, left: unit.coatings };
  }

  /** Rules 14, Shield of Comrades: +1 AC while standing adjacent to a conscious bonded partner. */
  bondedGuard(unit) {
    if (this.rules < 14 || unit.team !== 'heroes' || !unit.slot) return false;
    return this.units.some((a) => a !== unit && a.alive && a.hp > 0 && a.team === 'heroes' && isBonded(this.bonds, unit.slot, a.slot) && gridDistance(a, unit) === 1);
  }

  /** Rules 14, Tandem Strike: attacking a foe already damaged by a bonded partner this round. */
  tandemBond(attacker, target) {
    if (this.rules < 14 || attacker.team !== 'heroes' || !attacker.slot || target.team !== 'monsters' || !target.hurtBySlots?.size) return false;
    for (const s of target.hurtBySlots) if (isBonded(this.bonds, attacker.slot, s)) return true;
    return false;
  }

  /** Rules 14: record bond progress between two heroes during a fight. */
  gainBond(a, b, pts) {
    if (this.rules < 14 || !pts || a?.team !== 'heroes' || b?.team !== 'heroes') return;
    const k = bondKey(a.slot, b.slot);
    if (k) this.bondGains[k] = (this.bondGains[k] ?? 0) + pts;
  }

  /** Rules 13: `unit` stands next to an ally Warden's Bulwark (+1 AC). */
  bulwarked(unit) {
    return this.units.some((a) => a !== unit && a.alive && a.team === unit.team && a.passives?.includes('bulwark') && gridDistance(a, unit) === 1);
  }

  /** Rules 13: `unit` stands within 10 ft of an ally paladin's Lantern Aura (or is that paladin). */
  lanternLit(unit) {
    return this.units.some((a) => a.alive && a.hp > 0 && a.team === unit.team && a.passives?.includes('lanternAura') && gridDistance(a, unit) <= 2);
  }

  /**
   * Half cover: +2 AC when a barrel, a crate or a lowered portcullis (rules 2: or another
   * creature, friend or foe) stands between attacker and target. One right next to the
   * attacker doesn't count (you lean over your own barricade, or past your friend).
   */
  coverBonus(attacker, target, gone = null) { // gone(u): already felled (the rays before)
    for (const [x, z] of this.grid.lineBetween(attacker.x, attacker.z, target.x, target.z)) {
      const p = this.grid.props.get(key(x, z)) ?? this.grid.gates.get(key(x, z))
        ?? (this.rules >= 2 ? this.unitAt(x, z) : null);
      if (p?.team && (p.id === attacker.id || p.id === target.id || gone?.(p))) continue; // (a copy of either, standing elsewhere: the AI's what-ifs)
      if ((p?.cover === 'half' || p?.down || p?.team) && gridDistance(attacker, p) > 1) return 2;
    }
    return 0;
  }

  /** Roll a saving throw: d20 + ability modifier + item bonuses + a paladin's aura. */
  save(unit, stat, dc) {
    let d20 = rollDice(1, 20, this.rng).total;
    // Paralysed, stunned or petrified: STR and DEX saves fail, whatever the die says.
    if ((stat === 'str' || stat === 'dex') && (this.has(unit, 'paralyzed') || this.has(unit, 'stunned') || this.has(unit, 'petrified'))) {
      return { unit, d20, total: d20 + abilityMod(unit.stats[stat]), aura: 0, luck: null, inspired: null, success: false, paralyzed: true };
    }
    // Advantage: a raging barbarian's STR saves, Danger Sense's DEX saves. Restrained: DEX at disadvantage.
    const adv = (stat === 'str' && unit.raging) || (stat === 'dex' && !!unit.passives?.includes('dangerSense'));
    const dis = (stat === 'dex' && this.has(unit, 'restrained')) || unit.exhaustion >= 3; // rules 15: exhaustion 3
    if (dis && !adv) d20 = Math.min(d20, rollDice(1, 20, this.rng).total);
    else if (adv && !dis) d20 = Math.max(d20, rollDice(1, 20, this.rng).total);
    const aura = this.auraBonus(unit);
    let total = d20 + abilityMod(unit.stats[stat]) + (unit.saveBonus ?? 0) + aura;
    // Dark One's Own Luck: once per fight, a d10 on a failed save that it could still turn.
    let luck = null;
    if (total < dc && total + 10 >= dc && unit.passives?.includes('ownLuck') && !unit.luckUsed) {
      unit.luckUsed = true;
      luck = rollDice(1, 10, this.rng).total;
      total += luck;
    }
    const inspired = total < dc ? this.useInspiration(unit, dc - total) : null;
    if (inspired) total += inspired.total;
    return { unit, d20, total, aura, luck, inspired, success: total >= dc };
  }

  /**
   * Bardic Inspiration: an inspired unit's attack or save that falls `short` of what it needed
   * by no more than the die rolls it and adds it. Dice are only rolled when they could help.
   */
  useInspiration(unit, short) {
    const ins = unit.inspired;
    if (!ins || short > ins.die) return null;
    unit.inspired = null;
    const roll = rollDice(1, ins.die, this.rng);
    return { by: ins.by, die: ins.die, total: roll.total };
  }

  /**
   * Cutting Words: a bard who can see `attacker` (within 60 ft) and has a reaction and an
   * inspiration use left takes the die off a hit the die could turn into a miss (`over`: how
   * far the roll beat the AC, plus one).
   */
  cuttingWords(attacker, over) {
    const bard = this.enemiesOf(attacker).find((b) => b.passives.includes('cuttingWords') && !b.reactionUsed
      && b.inspiration > 0 && b.inspirationDie >= over && this.inSight(b, attacker, 12));
    if (!bard) return null;
    bard.reactionUsed = true;
    bard.inspiration--;
    const roll = rollDice(1, bard.inspirationDie, this.rng);
    return { by: bard, die: bard.inspirationDie, total: roll.total };
  }

  /** Aura of Protection: the best CHA modifier (min +1) of a living paladin of its side within 10 ft. */
  auraBonus(unit) {
    let best = 0;
    for (const p of this.living(unit.team)) {
      if (!p.passives.includes('auraOfProtection') || gridDistance(p, unit) > 2) continue;
      best = Math.max(best, Math.max(1, abilityMod(p.stats.cha)));
    }
    return best;
  }

  spellDC(unit) {
    const pact = this?.rules >= 16 && unit.team === 'heroes' && this.pacts?.has('bloodPact') ? 1 : 0;
    const talent = this?.rules >= 17 && (unit.talents?.has('elementalMastery') || unit.talents?.has('beaconOfLife')) ? 1 : 0;
    return 8 + unit.prof + abilityMod(unit.stats[unit.castStat ?? 'int']) + pact + talent;
  }

  isAdjacentToEnemy(unit) {
    return this.enemiesOf(unit).some((e) => gridDistance(e, unit) <= 1);
  }

  /**
   * Rules 12: can `a` (on `at`, else where it stands) and `b` reach each other in melee? Not
   * across a cliff (2 steps or more), unless one of them flies. Distance is the caller's.
   */
  reachesAcross(a, b, at = a) {
    if (!this.grid.heights.size || a.flies || b.flies) return true;
    return Math.abs(this.grid.heightAt(at.x, at.z) - this.grid.heightAt(b.x, b.z)) < 2;
  }

  /** Can still attack this turn (Multiattack allows follow-up attacks). */
  canAttack(unit) {
    return !unit.actionUsed || unit.attacksLeft > 0;
  }

  /**
   * A strike past the Attack action, when its attacks are spent: Flurry of Blows' unarmed
   * strikes, a monk's Martial Arts unarmed strike or a raging berserker's Frenzy (each a bonus
   * action). Returns 'flurry' | 'martial' | 'frenzy' or null; `attack` null: any attack.
   */
  bonusStrike(unit, attack = null) {
    if (!unit.actionUsed || unit.attacksLeft > 0 || !unit.tookAttack) return null;
    const unarmed = attack ? attack.unarmed : unit.attacks.some((a) => a.unarmed);
    if (unit.strikes > 0 && unarmed) return 'flurry';
    if (unit.bonusUsed) return null;
    if (unarmed && unit.passives.includes('martialArts')) return 'martial';
    if (unit.raging && unit.passives.includes('frenzy') && (attack ? isMelee(attack) : unit.attacks.some(isMelee))) return 'frenzy';
    return null;
  }

  // --- senses ---------------------------------------------------------------
  /** 10 + WIS modifier: what a monster notices without trying. */
  passivePerception(m) {
    return 10 + abilityMod(m.stats.wis) + (m.perception ?? 0);
  }

  /** d20 + DEX, doubled proficiency for an expert, disadvantage in noisy armour. */
  stealthBonus(h) {
    return abilityMod(h.stats.dex) + (h.stealth === 'expert' ? 2 * h.prof : h.stealth === 'trained' ? h.prof : 0);
  }

  /** Rules 6: is (x, z) a dark tile no hero's torch reaches? */
  dim(x, z, lights = this.living('heroes').filter((u) => !u.servant)) { // a servant carries no torch
    if (!this.dark.has(key(x, z))) return false;
    const at = { x, z };
    if (this.lamps.some((l) => gridDistance(l, at) <= l.r)) return false;
    // Rules 7: a burning creature lights the tiles around it.
    if (this.rules >= 7 && this.units.some((u) => u.alive && gridDistance(u, at) <= 1 && this.has(u, 'burning'))) return false;
    return !lights.some((l) => gridDistance(l, at) <= TORCH);
  }

  /** Sight works both ways, except that heroes don't see into the dark past their torches. */
  inSight(a, b, range = SIGHT) {
    if (this.dark.size && a.team === 'heroes' && this.dim(b.x, b.z)) return false;
    return gridDistance(a, b) <= range
      && (this.grid.lineOfSight(a.x, a.z, b.x, b.z) || this.grid.lineOfSight(b.x, b.z, a.x, a.z))
      && !this.fogBlocks(a, b);
  }

  /** Rules 10: Fog Cloud's tiles. */
  fogTiles() {
    const out = new Set();
    for (const f of this.fogs) for (const k of f.tiles) out.add(k);
    return out;
  }

  /** Rules 10: does fog hide `b` from `a`? It does past 5 ft if either stands in it or it lies between. */
  fogBlocks(a, b) {
    if (!this.fogs.length || gridDistance(a, b) <= 1) return false;
    const fog = this.fogTiles();
    if (fog.has(key(a.x, a.z)) || fog.has(key(b.x, b.z))) return true;
    const through = (x0, z0, x1, z1) => [...this.grid.lineBetween(x0, z0, x1, z1)].some(([x, z]) => fog.has(key(x, z)));
    return through(a.x, a.z, b.x, b.z) && through(b.x, b.z, a.x, a.z);
  }

  /** A clear line from `a` to `b` for a shot or a spell: walls, doors and (rules 10) fog in the way. */
  clearShot(a, b) {
    return this.grid.lineOfSight(a.x, a.z, b.x, b.z) && !this.fogBlocks(a, b);
  }

  /**
   * Can monster `m` spot hero `h` from where it stands? (sight works both ways)
   * Sleepers see nothing. A hidden hero is spotted only by a monster whose passive
   * Perception reaches the Stealth roll, or one standing right next to them.
   */
  notices(m, h) {
    if (!h.alive || !m.alive || m.asleep) return false;
    if (h.hidden) return gridDistance(m, h) <= 1 || (this.passivePerception(m) >= h.hidden && this.inSight(m, h));
    return this.inSight(m, h, m.unaware && h.passives.includes('skulker') ? SKULK_SIGHT : SIGHT);
  }

  /**
   * Remember the last of `tiles` (in walking order) where an alert monster could see hero
   * `h`. That spot is where searching monsters head once the hero hides.
   */
  markSeen(h, tiles) {
    if (h.hidden || !h.alive) return;
    const watchers = this.living('monsters').filter((m) => !m.unaware && !m.asleep);
    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i];
      if (watchers.some((m) => this.inSight(m, t))) {
        h.lastSeen = { x: t.x, z: t.z };
        return;
      }
    }
  }

  /**
   * Can hero `h` spot hidden monster `m`? Next to it, or in sight with a passive Perception
   * that reaches its Stealth, or in sight with nothing between them: a goblin needs a wall,
   * column, barrel or crate to stay hidden behind.
   */
  spotsHidden(h, m) {
    if (!h.alive || !m.alive) return false;
    if (gridDistance(h, m) <= 1) return true;
    if (!this.inSight(h, m)) return false;
    if (m.transparent) return this.passivePerception(h) >= TRANSPARENT_DC;
    return this.passivePerception(h) >= m.hidden || this.coverBonus(h, m) === 0;
  }

  /** Heroes who can see `m` with nothing to hide behind (they stop it hiding). */
  hideWatchers(m) {
    return this.living('heroes').filter((h) => this.inSight(h, m) && this.coverBonus(h, m) === 0);
  }

  /** A hidden unit gives itself away (or is found). */
  reveal(h, cause, by = null) {
    if (!h.hidden) return;
    h.hidden = 0;
    this.emit('revealed', { unit: h, cause, by });
  }

  // --- conditions -------------------------------------------------------------
  has(unit, name) {
    return !!unit.conditions?.[name];
  }

  /**
   * Give `unit` a condition for `turns` of its own turns (Infinity: until removed).
   * Gained during its own turn, the rest of that turn doesn't count.
   */
  addCondition(unit, name, { turns = Infinity, by = null, dc = 10 } = {}) {
    if (!unit.alive || unit.immune?.includes(name)) return;
    if (name === 'prone' && unit.passives?.includes('stillMountain')) return; // rules 13
    if (name === 'frightened' && this.lanternLit(unit)) return; // rules 13, Lantern Aura
    const own = unit === this.current;
    const fresh = !unit.conditions[name];
    unit.conditions[name] = { turns: turns + (own && turns !== Infinity ? 1 : 0), by, dc };
    if ((name === 'prone' || name === 'restrained') && own) unit.movesLeft = 0; // knocked down or caught mid-move
    if (fresh) this.emit('condition', { unit, name, on: true, by });
    if (name === 'engulfed') this.addCondition(unit, 'restrained', { by }); // held inside the cube
    if (name === 'paralyzed' || name === 'stunned' || name === 'petrified') this.paralyze(unit);
    if (this.rules >= 24) this.syncFormations();
    if (fresh && by && !this.over) this.tryAssistStrike(unit, by, name);
  }

  /** Rules 23: knocking a foe prone, stunned, or restrained next to an ally triggers a free Assist Strike (1/round). */
  tryAssistStrike(target, by, condition) {
    if (this.rules < 23 || this.over || this._inAssist) return null;
    if (!target?.alive || target.team !== 'monsters' || by?.team !== 'heroes') return null;
    if (!['prone', 'stunned', 'restrained'].includes(condition)) return null;
    const ally = this.units.find((a) => {
      if (a === by || !a.alive || a.hp <= 0 || a.team !== 'heroes' || a.servant) return false;
      if (a.reactionUsed || a.assistRound === this.round) return false;
      if (gridDistance(a, target) !== 1) return false;
      if (['paralyzed', 'stunned', 'petrified', 'engulfed', 'pit'].some((c) => this.has(a, c))) return false;
      const melee = a.attacks.find((atk) => isMelee(atk));
      return melee && !this.attackProblem(a, target, melee, { opportunity: true });
    });
    if (!ally) return null;
    const melee = ally.attacks.find((atk) => isMelee(atk));
    this._inAssist = true;
    const [cause, via] = [this.cause, this.via];
    let atk = null;
    try {
      ally.assistRound = this.round;
      atk = this.attack(ally, target, melee, { opportunity: true });
      if (atk?.ok) {
        ally.reactionUsed = true;
        this.addMomentum(5, 'assist');
        this.emit('assist', { ally, by, target, condition, attack: atk });
      } else {
        ally.assistRound = undefined;
      }
    } finally {
      this._inAssist = false;
      [this.cause, this.via] = [cause, via];
    }
    return atk?.ok ? { ally, attack: atk } : null;
  }

  /** Paralysed: no move, action, bonus action or reaction, and what it held or kept up ends. */
  paralyze(unit) {
    const wasTethering = this.rules >= 24 && unit.team === 'monsters' && unit.tethering;
    Object.assign(unit, { movesLeft: 0, actionUsed: true, bonusUsed: true, reactionUsed: true, interacted: true, dodging: false, readied: false, readiedAttack: null, readiedSpell: null });
    if (unit.grappling) this.letGo(unit, 'paralyzed');
    if (unit.helping) this.endHelp(unit);
    this.endConcentration(unit, 'paralyzed');
    if (wasTethering) {
      unit.tethering = false;
      this.syncFormations();
      this.addMomentum(10, 'tetherBreak');
      this.emit('formationBreak', { kind: 'ritualTether', unit, by: null });
    }
  }

  removeCondition(unit, name, cause = 'expired') {
    if (!unit.conditions[name]) return;
    const was = unit.conditions[name];
    delete unit.conditions[name];
    if (name === 'engulfed' && unit.conditions.restrained?.by === was.by) this.removeCondition(unit, 'restrained', 'inside');
    this.emit('condition', { unit, name, on: false, cause });
    if (this.rules >= 24) this.syncFormations();
  }

  /** The unit the frightened `unit` is afraid of, if it is still up. */
  fearSource(unit) {
    const by = unit.conditions?.frightened?.by;
    return by?.alive ? by : null;
  }

  /** Start of a turn: get up off the floor (half of the movement goes on it). */
  standUp(unit) {
    if (!this.has(unit, 'prone')) return;
    unit.movesLeft = Math.max(0, unit.speed - Math.ceil(unit.speed / 2));
    this.removeCondition(unit, 'prone', 'stand');
  }

  /**
   * Start of a turn next to a ghast: CON save or poisoned until the end of this turn. A
   * hero who passes is used to the smell for the rest of the fight.
   */
  checkStench(u) {
    if (!u.alive || u.team !== 'heroes' || u.stenchSafe || this.has(u, 'poisoned') || u.immune?.includes('poisoned')) return;
    const by = this.enemiesOf(u).find((m) => m.stench && !m.unaware && gridDistance(m, u) <= 1);
    if (!by) return;
    const s = this.save(u, 'con', by.stench.dc);
    if (s.success) u.stenchSafe = true;
    else this.addCondition(u, 'poisoned', { turns: 0, by }); // the rest of this turn
    this.emit('stench', {
      by, target: u,
      rider: { stat: 'con', dc: by.stench.dc, d20: s.d20, total: s.total, success: s.success, condition: 'poisoned' },
    });
  }

  /**
   * Rules 6: alchemist's fire burns at the end of each of the burning creature's turns
   * (FLASK_DAMAGE), then a DEX save puts it out (a house rule: the SRD spends an action).
   */
  burnOn(unit) {
    const c = unit.conditions?.burning;
    if (!c || !unit.alive) return;
    const roll = rollExpr(FLASK_DAMAGE, { rng: this.rng });
    this.cause = 'alchemist’s fire';
    this.via = 'fire';
    const result = { unit, roll, damage: roll.total, by: c.by };
    this.emit('aflame', result);
    this.applyDamage(unit, roll.total, unit.team === 'monsters' ? c.by : null);
    if (!unit.alive || this.over) return;
    const s = this.save(unit, 'dex', FLASK_DC);
    result.save = { stat: 'dex', dc: FLASK_DC, d20: s.d20, total: s.total, success: s.success };
    if (s.success) this.removeCondition(unit, 'burning', 'save');
  }

  /** End of a turn: frightened units try to shake it off, and timed conditions tick down. */
  tickConditions(unit) {
    if (!unit.alive) return;
    if (this.has(unit, 'frightened')) {
      const c = unit.conditions.frightened;
      if (!this.fearSource(unit)) this.removeCondition(unit, 'frightened', 'expired');
      else if (this.save(unit, 'wis', c.dc).success) this.removeCondition(unit, 'frightened', 'save');
    }
    // Rules 13: a snare or a net holds until a STR save at the end of the creature's turn.
    const held = unit.conditions.restrained;
    if (held?.escape) {
      const s = this.save(unit, 'str', held.dc);
      this.emit('snareSave', { unit, by: held.by, d20: s.d20, total: s.total, dc: held.dc, success: s.success });
      if (s.success) this.removeCondition(unit, 'restrained', 'save');
    }
    for (const name of TIMED) {
      const c = unit.conditions[name];
      if (c && --c.turns <= 0) this.removeCondition(unit, name, 'expired');
    }
  }

  /**
   * An attack's rider (e.g. poisoned claws): the target saves or gains the condition.
   * Returns { stat, dc, d20, total, success, condition } or null.
   */
  applyRider(attacker, target, rider) {
    if (rider && this.rules >= 2 && rider.v2) rider = rider.v2; // a ghoul's claws paralyse under rules 2
    if (!rider || !target.alive || this.has(target, rider.condition) || target.immune?.includes(rider.condition)) return null;
    if (!rider.save) { // no save: a hit is enough (a web)
      this.addCondition(target, rider.condition, { turns: rider.turns ?? Infinity, by: attacker });
      return { stat: null, success: false, condition: rider.condition };
    }
    const s = this.save(target, rider.save, rider.dc);
    const out = { stat: rider.save, dc: rider.dc, d20: s.d20, total: s.total, success: s.success, condition: rider.condition };
    if (!s.success) this.addCondition(target, rider.condition, { turns: rider.turns ?? Infinity, by: attacker, dc: rider.dc });
    return out;
  }

  /** An unaware monster becomes aware; if it saw or was hurt, it shouts to friends in view. */
  alert(m, cause) {
    if (!m.unaware || !m.alive) return;
    const wasAsleep = !!m.asleep;
    m.unaware = false;
    m.asleep = false;
    m.patrol = null;
    this.emit('alert', { unit: m, cause, wasAsleep });
    // Only the monster that saw you or was hurt raises the alarm: no relay across the map.
    if (cause === 'noise' || cause === 'ally') return;
    for (const o of this.living('monsters')) {
      if (o.unaware && gridDistance(o, m) <= SHOUT && this.grid.lineOfSight(o.x, o.z, m.x, m.z)) this.alert(o, 'ally');
    }
  }

  /** Every monster looks around: unaware ones may spot the party, anyone may find a hidden hero. */
  updateAwareness() {
    const heroes = this.living('heroes');
    const monsters = this.living('monsters');
    for (const h of heroes) {
      if (!h.hidden) continue;
      const by = monsters.find((m) => this.notices(m, h));
      if (by) this.reveal(h, 'spotted', by);
    }
    for (const m of monsters) {
      if (m.unaware && heroes.some((h) => this.notices(m, h))) this.alert(m, 'sight');
    }
    for (const m of monsters) {
      if (!m.hidden) continue;
      const by = heroes.find((h) => this.spotsHidden(h, m));
      if (by) this.reveal(m, 'spotted', by);
    }
    for (const h of heroes) this.markSeen(h, [h]);
  }

  /** A noise at `at` wakes unaware monsters within `range` tiles of walking distance. */
  noise(at, range = NOISE) {
    if (!this.living('monsters').some((m) => m.unaware)) return;
    const dist = this.soundField(at, range);
    for (const m of this.living('monsters')) {
      const reach = m.asleep ? range - SLEEP_DEPTH : range;
      if (m.unaware && (dist.get(key(m.x, m.z)) ?? Infinity) <= reach) this.alert(m, 'noise');
    }
  }

  /** How far sound travels to each tile: walking steps, plus DOOR_MUFFLE per closed door. */
  soundField(at, range) {
    const dist = new Map([[key(at.x, at.z), 0]]);
    const open = [[at.x, at.z, 0]];
    while (open.length) {
      open.sort((a, b) => a[2] - b[2]);
      const [x, z, d] = open.shift();
      if (d > (dist.get(key(x, z)) ?? Infinity)) continue;
      for (const [nx, nz] of this.grid.neighbors(x, z)) {
        const door = this.grid.doors.get(key(nx, nz));
        const nd = d + 1 + (door && !door.open ? DOOR_MUFFLE : 0);
        if (nd > range || nd >= (dist.get(key(nx, nz)) ?? Infinity)) continue;
        dist.set(key(nx, nz), nd);
        open.push([nx, nz, nd]);
      }
    }
    return dist;
  }

  // --- turn flow ----------------------------------------------------------
  start() {
    for (const u of this.living()) {
      u.initRoll = rollDice(1, 20, this.rng).total;
      if (u.feral) u.initRoll = Math.max(u.initRoll, rollDice(1, 20, this.rng).total); // Feral Instinct
      u.initiative = u.initRoll + abilityMod(u.stats.dex);
    }
    // Varek's Barrow Horn: the heroes go first, each side in its own initiative order.
    // Rules 15: so does a party whose scout slipped close unseen (an ambush).
    const first = (u) => ((this.relics.includes('horn') || this.scout === 'ambush') && u.team === 'heroes' ? 0 : 1);
    this.order = this.living().sort(
      (a, b) => first(a) - first(b) || b.initiative - a.initiative || b.stats.dex - a.stats.dex,
    );
    this.emit('initiative', { order: this.order });
    this.round = 1;
    this.turn = 0;
    this.emit('round', { round: 1 });
    this.revealTraps();
    // Ysolde's Veil: the party starts hidden at 15 + Stealth, plate or not.
    if (this.relics.includes('veil')) {
      for (const h of this.living('heroes')) h.hidden = 15 + this.stealthBonus(h);
    }
    this.updateAwareness();
    if (this.rules >= 24) this.syncFormations();
    this.beginTurn();
  }

  beginTurn() {
    const u = this.current;
    if (u.quickened) u.sorcery += 2; // a Quickened Spell left unused comes back
    Object.assign(u, {
      movesLeft: u.speed,
      quickened: false,
      actionUsed: false,
      bonusUsed: false,
      reactionUsed: false,
      dodging: false,
      disengaged: false,
      shielded: false,
      attacksLeft: 0,
      sneakUsed: false,
      colossusUsed: false,
      strikeUsed: false,
      martialUsed: false,
      interacted: false,
      readied: false,
      readiedAttack: null,
      readiedSpell: null,
      reckless: false,
      chargeUsed: false,
      threw: false,
      tookAttack: false,
      strikes: 0,
      quickCast: false,
      leveledCast: false,
    });
    if (this.rules >= 24 && u.chilled > 0) {
      u.movesLeft = Math.max(1, u.movesLeft - 2);
      u.chilled--;
    }
    if (u.helping) this.endHelp(u); // Help lasts until the helper's next turn
    this.standUp(u);
    if (this.has(u, 'restrained')) u.movesLeft = 0;
    if (this.has(u, 'pit')) this.climbOut(u);
    // Paralysed: a CON save as the turn starts shakes it off in time to act (the SRD's is at the end).
    if (this.has(u, 'paralyzed')) {
      if (this.save(u, 'con', u.conditions.paralyzed.dc).success) this.removeCondition(u, 'paralyzed', 'save');
      else this.paralyze(u);
    }
    if (this.has(u, 'stunned') || this.has(u, 'petrified')) this.paralyze(u); // no save: it wears off as this turn ends
    if (this.rules >= 26 && u.alive && u.staggered > 0) {
      this.paralyze(u);
      u.staggered--;
      u.poise = u.maxPoise ?? 0;
      this.emit('staggerRecover', { unit: u });
    }
    if (u.recklessBrute && u.alive) u.reckless = true; // a minotaur: Reckless every turn
    u.startMoves = u.movesLeft; // what a Charge measures its run from (after standing up)
    if (u.grappledBy) this.struggle(u);
    this.recharge(u);
    if (u.elite === 'regenerating' && u.alive && u.hp < u.maxHp) {
      const amount = this.heal(u, ELITE_REGEN);
      if (amount) this.emit('regen', { unit: u, amount });
    }
    this.updateAwareness();
    if (this.rules >= 24) this.syncFormations();
    if (this.rules >= 9) this.turnStarts(u);
    this.emit('turnStart', { unit: u });
    this.checkStench(u);
    this.digest(u);
    this.rootsBite(u);
  }

  /** Rules 13, Biting Roots: a creature held by a Roots druid's Entangle takes 1d6 piercing as its turn starts. */
  rootsBite(u) {
    const c = u.conditions?.restrained;
    if (!c?.roots || !u.alive || this.over) return;
    const roll = rollExpr('1d6', { rng: this.rng });
    this.emit('roots', { unit: u, by: c.by, roll, damage: roll.total });
    this.cause = 'Biting Roots';
    this.via = 'piercing';
    this.applyDamage(u, roll.total, c.by);
  }

  /**
   * Rules 7: start of an engulfed creature's turn: it's out if the cube is gone or no longer next
   * to it; else ENGULF_DAMAGE acid, then a STR save (ENGULF_DC) gets it out.
   */
  digest(u) {
    const c = u.conditions?.engulfed;
    if (!c || !u.alive || this.over) return;
    const cube = c.by;
    if (!cube?.alive || gridDistance(cube, u) > 1) { this.removeCondition(u, 'engulfed', 'freed'); return; }
    const roll = rollExpr(ENGULF_DAMAGE, { rng: this.rng });
    const result = { unit: u, by: cube, roll, damage: roll.total };
    this.emit('digest', result);
    this.cause = 'a gelatinous cube';
    this.via = 'acid';
    this.applyDamage(u, roll.total, cube);
    if (!u.alive || this.over) return;
    const s = this.save(u, 'str', ENGULF_DC);
    result.save = { stat: 'str', dc: ENGULF_DC, d20: s.d20, total: s.total, success: s.success };
    if (s.success) this.removeCondition(u, 'engulfed', 'save');
  }

  /**
   * Start of a turn: each spent attack with `recharge: n` comes back on a d6 roll of n or
   * more (SRD "Recharge 5–6"). Dice are only rolled for spent attacks.
   */
  recharge(u) {
    if (!u.spent) return;
    for (const name of Object.keys(u.spent)) {
      // A breath weapon is spent as 'breath' (Game.breathe), and recharges on its own number.
      const attack = name === 'breath' ? u.breath : u.attacks.find((a) => a.name === name);
      const d6 = rollDice(1, 6, this.rng).total;
      if (d6 >= (attack?.recharge ?? 1)) {
        delete u.spent[name];
        this.emit('recharged', { unit: u, attack, d6, breath: name === 'breath' });
      }
    }
  }

  /** Rules 23: why `unit` can't delay their turn right now, or null. */
  delayProblem(unit) {
    if (this.rules < 23) return 'Delay Turn requires rules 23';
    if (this.over) return 'The battle is over';
    if (!unit || unit !== this.current) return 'Not this hero’s turn';
    if (unit.team !== 'heroes' || unit.servant) return 'Only a hero can delay their turn';
    if (unit.delayedRound === this.round) return 'Already delayed this round';
    if (unit.actionUsed || unit.bonusUsed || unit.movesLeft < unit.speed || unit.attacksLeft > 0) {
      return 'Can only delay before moving or acting';
    }
    const nextIdx = this.order.findIndex((u, i) => i > this.turn && u.alive);
    if (nextIdx === -1) return 'Already last in initiative this round';
    return null;
  }

  /** Rules 23: hold this hero's turn and act immediately after the next living unit in initiative. */
  delayTurn(unit) {
    const problem = this.delayProblem(unit);
    if (problem) return { ok: false, reason: problem };
    const nextIdx = this.order.findIndex((u, i) => i > this.turn && u.alive);
    const after = this.order[nextIdx];
    this.order.splice(this.turn, 1);
    const afterIdx = this.order.indexOf(after);
    this.order.splice(afterIdx + 1, 0, unit);
    this.turn = afterIdx;
    unit.delayedRound = this.round;
    this.emit('delay', { unit, after });
    this.emit('initiative', { order: this.order });
    this.beginTurn();
    return { ok: true, kind: 'delay', unit, after };
  }

  endTurn() {
    if (this.over) return;
    const u = this.current;
    if (u.turned > 0) u.turned--;
    if (!u.turned) u.routed = false;
    this.burnOn(u);
    if (this.over) return;
    if (this.rules >= 11) this.shadowStealth(u);
    this.tickConditions(u);
    this.thawIce(u);
    this.coolCoals(u);
    if (this.rules >= 24 && u.coating) {
      u.coating.turns--;
      if (u.coating.turns <= 0) u.coating = null;
    }
    this.emit('turnEnd', { unit: u });
    do {
      this.turn++;
      if (this.turn >= this.order.length) {
        this.turn = 0;
        this.round++;
        this.emit('round', { round: this.round });
        if (this.rules >= 9) {
          this.newRound();
          if (this.over) return;
        }
      }
      if (this.current.dying && !this.current.dying.stable) this.deathSave(this.current);
    } while (!this.current.alive);
    this.beginTurn();
  }

  /** Rules 11: a shadow ending its turn in the dark, no foe next to it, slips out of sight. */
  shadowStealth(u) {
    if (!u.shadowy || !u.alive || u.hidden || !this.dim(u.x, u.z)) return;
    if (this.enemiesOf(u).some((h) => h.alive && gridDistance(h, u) <= 1)) return;
    u.hidden = SHADOW_DC;
    this.emit('shadowHide', { unit: u });
  }

  /**
   * A dying hero's turn (rules 2): a d20, 10 or more a success. Three successes and they're
   * stable; three failures and they're out for the fight. A 1 counts as two failures; a 20
   * brings them round with 1 HP, in time to take the turn.
   */
  deathSave(u) {
    const d = u.dying;
    const d20 = rollDice(1, 20, this.rng).total;
    let result = null;
    if (d20 === 20) {
      result = 'rally';
      this.heal(u, 1, u, true);
    } else {
      if (d20 >= 10) d.successes++;
      else d.failures += d20 === 1 ? 2 : 1;
      if (d.failures >= 3) {
        result = 'dead';
        u.dying = null;
      } else if (d.successes >= 3) {
        result = 'stable';
        d.stable = true;
      }
    }
    this.emit('deathSave', { unit: u, d20, successes: d.successes, failures: Math.min(3, d.failures), result });
  }

  /**
   * End what `caster` is concentrating on (rules 2): Hex or Hunter's Mark, Shield of Faith,
   * Greater Invisibility, or Fear's frightened foes. `cause`: 'switch' (another such spell),
   * 'damage' (a failed CON save) or 'fell'. Returns the units whose tags changed.
   */
  endConcentration(caster, cause, save = null) {
    const id = caster.concentrating;
    if (!id) return [];
    caster.concentrating = null;
    const touched = [];
    if (id === 'callLightning') caster.storm = null;
    if (id === 'fogCloud') { // rules 10: the fog thins away
      this.fogs = this.fogs.filter((f) => f.by !== caster);
      this.emit('fog', { tiles: this.fogTiles() });
    }
    if (caster.mark && (id === 'hex' || id === 'huntersMark')) {
      const old = this.units.find((u) => u.id === caster.mark.id);
      if (old?.marked === caster.mark.spell) { old.marked = false; touched.push(old); }
      caster.mark = null;
    }
    for (const u of this.units) {
      if (id === 'shieldOfFaith' && u.faithFrom === caster.id) { u.faithFrom = null; touched.push(u); }
      if (id === 'greaterInvisibility' && u.invisibleFrom === caster.id) { u.invisibleFrom = null; touched.push(u); }
      if (id === 'fear' && u.conditions?.frightened?.by === caster) { this.removeCondition(u, 'frightened', 'concentration'); touched.push(u); }
    }
    this.emit('concentration', { unit: caster, spell: id, cause, save, broken: true, touched });
    return touched;
  }

  /** Hurt while concentrating (rules 2): a CON save, DC 10 or half the damage, to keep it. */
  concentrationCheck(unit, damage) {
    if (!unit.concentrating || damage <= 0) return;
    const dc = Math.max(10, Math.floor(damage / 2));
    const s = this.save(unit, 'con', dc);
    const save = { stat: 'con', dc, d20: s.d20, total: s.total, success: s.success };
    if (s.success) this.emit('concentration', { unit, spell: unit.concentrating, cause: 'damage', save, broken: false, touched: [] });
    else this.endConcentration(unit, 'damage', save);
  }

  /** A dying hero healed (or rallying on a 20) is back in the fight, prone, from 0 HP. */
  revive(u, by) {
    u.dying = null;
    u.alive = true;
    u.hp = 0;
    if (this.unitAt(u.x, u.z) && this.unitAt(u.x, u.z) !== u) { // someone was shoved onto the body
      const free = this.teleportTiles(u, 2).sort((a, b) => gridDistance(u, a) - gridDistance(u, b))[0];
      if (free) Object.assign(u, { x: free.x, z: free.z });
    }
    this.addCondition(u, 'prone', { by });
    this.emit('revive', { unit: u, by });
  }

  /** Make `u` an elite with the trait `id` (one of ELITE_TRAITS). */
  makeElite(u, id) {
    u.elite = id;
    if (id === 'relentless') u.deathWard = true; // works as Death Ward does
    else if (id === 'frenzied') u.multiattack = (u.multiattack ?? 1) + 1;
    else if (id === 'swift') u.speed += 2;
    else if (id === 'warded') {
      u.ac += 2;
      u.immune = [...new Set([...(u.immune ?? []), 'frightened', 'prone', 'poisoned'])];
    }
    return u;
  }

  /** Add a unit mid-fight, acting right after `after` in the initiative order. */
  /** Apply the run's difficulty to a monster (on creation, and to a mimic as it wakes). */
  toughen(u) {
    const d = this.difficulty;
    if (!d || u.team !== 'monsters') return u;
    u.maxHp = Math.max(1, Math.round(u.maxHp * d.hp));
    u.hp = u.maxHp;
    u.weaponBonus += d.bonus;
    return u;
  }

  addUnit(unit, after) {
    this.units.push(unit);
    const i = this.order.indexOf(after);
    const at = i < 0 ? this.order.length : i + 1;
    this.order.splice(at, 0, unit);
    if (at <= this.turn) this.turn++;
    unit.initiative = after?.initiative ?? 0;
  }

  // --- damage & healing -----------------------------------------------------
  applyDamage(target, amount, source) {
    // Rules 11: radiant spells burn a shadow twice over (a weapon's radiant is doubled in attack).
    if (this.rules >= 11 && target.vulnerable === 'radiant' && amount > 0 && !this.blow
      && Object.values(SPELLS).some((sp) => sp.radiant && sp.name === this.cause)) {
      this.emit('vulnerable', { unit: target, extra: amount });
      amount *= 2;
    }
    if (this.rules >= 21 && target.boss && target.team === 'monsters' && amount > 0 && this.cause !== 'Phylactery Backlash' && this.hasActivePhylactery()) {
      amount = Math.max(1, Math.floor(amount * 0.5));
    }
    if (this.rules >= 26 && target.staggered > 0 && amount > 0) {
      amount = Math.round(amount * 1.5);
    }
    if (this.rules >= 16 && this.pacts?.size && amount > 0) {
      if (target.team === 'heroes' && source?.team === 'monsters') {
        if (this.pacts.has('glassCannon')) amount += 1;
        if (this.pacts.has('staticAura') && this.blow?.crit) amount += 2;
      } else if (source?.team === 'heroes' && target.team === 'monsters' && this.blow?.crit && this.pacts.has('glassCannon')) {
        amount = Math.round(amount * 1.25);
      }
    }
    this.alert(target, 'hurt');
    if (target.lurks && amount > 0) target.stirred = true;
    const before = target.hp;
    if (amount > 0) this.reveal(target, 'hurt'); // caught in a blast: no hiding that
    if (amount > 0 && !target.routed) target.turned = 0; // damage breaks Turn Undead (not a rout)
    // Temporary HP soak up damage first.
    const soaked = Math.min(target.tempHp ?? 0, Math.max(0, amount));
    if (soaked) target.tempHp -= soaked;
    const over = amount - soaked - target.hp; // damage past 0 HP
    target.hp = Math.max(0, target.hp - (amount - soaked));
    // Death Ward: the first blow that would drop the warded leaves them on 1 HP instead.
    if (target.hp <= 0 && target.alive && target.deathWard) {
      target.hp = 1;
      target.deathWard = false;
      const saved = this.tally(target);
      if (saved) saved.warded = (saved.warded ?? 0) + 1;
      this.emit('ward', { unit: target, source, ...(target.elite === 'relentless' && { relentless: true }) });
    }
    // Rules 8: Undead Fortitude (a zombie). Dropped to 0 by anything but a crit or radiant damage,
    // it makes a CON save against 5 + the damage taken and stays on 1 HP if it succeeds.
    if (target.hp <= 0 && target.alive && target.fortitude && this.rules >= 8 && amount > 0) {
      const radiant = !!this.blow?.radiant || Object.values(SPELLS).some((sp) => sp.radiant && sp.name === this.cause);
      const why = this.blow?.crit ? 'crit' : radiant ? 'radiant' : null;
      const dc = 5 + (amount - soaked);
      const s = why ? null : this.save(target, 'con', dc);
      if (s?.success) target.hp = 1;
      this.emit('fortitude', { unit: target, why, dc, d20: s?.d20 ?? null, total: s?.total ?? null, success: !!s?.success });
    }
    // Morvath's Phylactery: once a fight, the first hero who would drop stays on 1 HP.
    if (target.hp <= 0 && target.alive && target.team === 'heroes' && !target.corpse && !target.servant
      && this.relics.includes('phylactery') && !this.phylacteryUsed) {
      target.hp = 1;
      this.phylacteryUsed = true;
      this.emit('ward', { unit: target, source, relic: 'phylactery' });
    }
    // Rules 13, Keep Watch: once a fight, a Vigil cleric keeps an ally within 30 ft on 1 HP.
    if (target.hp <= 0 && target.alive && target.team === 'heroes' && !target.corpse && !target.servant) {
      const watcher = this.units.find((c) => c.alive && c.hp > 0 && c.team === 'heroes' && c.passives?.includes('keepWatch')
        && !c.watchKept && gridDistance(c, target) <= 6);
      if (watcher) {
        target.hp = 1;
        watcher.watchKept = true;
        this.emit('ward', { unit: target, source, keepWatch: watcher });
      }
    }
    // The training yard (a room's `gentle`, game/training.js): no hero drops there.
    if (target.hp <= 0 && target.alive && target.team === 'heroes' && this.gentle) {
      target.hp = 1;
      this.emit('ward', { unit: target, source, gentle: true });
    }
    const t = target.team === 'monsters' ? this.tally(source) : null;
    if (t) t.damage += before - target.hp; // only what landed, not overkill
    if (before > target.hp) {
      const hurt = (this.hurtBy[this.round] ??= { heroes: 0, monsters: 0 });
      hurt[target.team] = (hurt[target.team] ?? 0) + before - target.hp;
      if (this.rules >= 26 && target.hp > 0 && target.alive && source?.team === 'heroes') {
        this.chipPoise(target, this.blow?.crit ? 2 : 1, source, this.blow?.crit ? 'crit' : 'hit');
      }
    }
    if (target.team === 'heroes' && !target.servant && before > target.hp) {
      const down = target.hp <= 0 && target.alive;
      // A fall also notes, for the recap's tip, whether no other hero standing was within 10 ft
      // and the conditions the hero had.
      const friends = down ? this.units.filter((u) => u.team === 'heroes' && u !== target && u.alive && !u.corpse) : [];
      this.blows.push({
        round: this.round, to: target.name, by: source?.name ?? null, byId: source?.id ?? null, kind: source?.cls ?? null, code: source?.code ?? null, how: this.cause, via: this.via,
        damage: before - target.hp, hp: target.hp, down,
        ...(this.blow?.crit && { crit: true }), ...(this.blow?.reaction && { reaction: this.blow.reaction }),
        ...(down && { alone: friends.length > 0 && friends.every((u) => gridDistance(u, target) > 2), conds: CONDITIONS.filter((c) => this.has(target, c)) }),
      });
    }
    if (target.hp <= 0 && target.alive) {
      const wasTethering = this.rules >= 24 && target.team === 'monsters' && target.tethering;
      if (t) t.kills++;
      const down = this.tally(target);
      if (down) down.downed++;
      target.alive = false;
      // Rules 2: a hero at 0 HP is dying, making death saves, unless what's left of the blow
      // is as much as their HP maximum.
      const dying = this.rules >= 2 && target.team === 'heroes' && !target.corpse && !target.servant && over < target.maxHp;
      if (dying) target.dying = { successes: 0, failures: 0, stable: false };
      for (const u of this.units) if (u.faithFrom === target.id) u.faithFrom = null; // Shield of Faith drops
      target.spiritWeapon = null; // and a fallen cleric's spectral weapon fades
      if (target.grappling) this.letGo(target, 'fell');
      if (target.grappledBy?.grappling === target) this.letGo(target.grappledBy, 'fell');
      let unmarked = null;
      if (target.mark) { // a fallen ranger's Hunter's Mark ends
        unmarked = this.units.find((u) => u.id === target.mark.id) ?? null;
        if (unmarked?.marked === target.mark.spell) unmarked.marked = false;
        target.mark = null;
      }
      this.endConcentration(target, 'fell'); // rules 2: the rest of what they held ends too
      // Dark One's Blessing: a warlock who drops a foe gains CHA + level temporary HP.
      let blessing = null;
      if (source?.alive && source.team !== target.team && source.passives?.includes('darkOnesBlessing')) {
        const gain = Math.max(1, abilityMod(source.stats.cha) + source.level);
        if (gain > (source.tempHp ?? 0)) {
          source.tempHp = gain;
          blessing = { unit: source, tempHp: gain };
        }
      }
      for (const u of this.units) if (u.conditions?.engulfed?.by === target) this.removeCondition(u, 'engulfed', 'freed');
      if (target.conditions?.engulfed) this.removeCondition(target, 'engulfed', 'fell');
      this.emit('death', { unit: target, source, unmarked, blessing, ...(dying && { dying: true }), ...(this.rules >= 2 && !dying && target.team === 'heroes' && !target.servant && { outright: true }) });
      if (this.rules >= 18 && source && source.alive && source !== target) {
        let vamp = 0;
        if (source.rune === 'vampiric') vamp += 4;
        if (this.weather === 'bloodmoon') vamp += 3;
        if (vamp > 0) this.heal(source, vamp, source);
      }
      if (this.rules >= 19 && target.team === 'monsters' && !target.servant && !target.summoned) {
        this.addMomentum(20, 'kill');
      }
      if (this.rules >= 25) {
        if (source?.alive && source.calling === 'shadowPriest' && source !== target) this.heal(source, 3, source);
        if (source?.alive && source.calling === 'oathbreaker' && target.team === 'monsters') this.addMomentum(10, 'oathbreaker');
        if (target.nemesis && target.team === 'monsters') this.emit('nemesisSlain', { nemesis: target.nemesis, unit: target, source });
      }
      if (this.rules >= 23 && target.team === 'monsters' && (target.leader || target.boss || target.maxHp >= 25)) {
        this.moraleShock(target, source, 'leader', 4);
      }
      if (wasTethering && source?.team === 'heroes') {
        target.tethering = false;
        this.addMomentum(10, 'tetherBreak');
        this.emit('formationBreak', { kind: 'ritualTether', unit: target, by: source });
      }
      if (this.rules >= 24) this.syncFormations();
      if (this.rules >= 24 && !this._inOverkill && target.team === 'monsters' && !target.servant
        && source?.team === 'heroes' && source.alive && !source.servant && over >= 6) {
        const stride = source === this.current ? 2 : 0;
        if (stride) source.movesLeft = (source.movesLeft ?? 0) + stride;
        this.addMomentum(10, 'overkill');
        const spill = this.living('monsters')
          .filter((m) => m !== target && gridDistance(m, target) <= 1)
          .sort((a, b) => a.hp - b.hp || a.id - b.id)[0] ?? null;
        const spillRoll = spill ? rollExpr('1d6', { rng: this.rng }) : null;
        this.emit('overkill', { source, target, overkill: over, spill, roll: spillRoll, stride });
        if (spill && spillRoll) {
          this._inOverkill = true;
          const [c, v] = [this.cause, this.via];
          try {
            this.cause = 'Overkill Cleave';
            this.via = 'melee';
            this.applyDamage(spill, spillRoll.total, source);
          } finally {
            this._inOverkill = false;
            [this.cause, this.via] = [c, v];
          }
        }
      }
      if (this.rules >= 16 && this.pacts?.size && target.team === 'monsters') {
        if (this.pacts.has('bloodlust') && source?.team === 'heroes' && source.alive) {
          source.movesLeft = (source.movesLeft ?? 0) + 2;
          this.heal(source, 4, source);
        }
        if (this.pacts.has('volatileCorpses') && !target.exploded) {
          target.exploded = true;
          const nearby = this.units.filter((u) => u.alive && u !== target && gridDistance(u, target) === 1);
          if (nearby.length) {
            const roll = rollExpr('1d8', { rng: this.rng });
            const hits = nearby.map((u) => ({ unit: u, damage: roll.total }));
            this.emit('elemental', { kind: 'corpseBlast', unit: target, roll, hits });
            this.cause = 'volatile corpse';
            this.via = 'fire';
            for (const h of hits) this.applyDamage(h.unit, h.damage, source);
          }
        }
      }
      this.checkEnd();
      // Rules 9: the skeletons a cult fanatic called fall to dust with it.
      const called = this.rules >= 9 ? this.units.filter((c) => c.alive && c.summonedBy === target.id) : [];
      if (called.length) {
        const [cause, via] = [this.cause, this.via];
        this.emit('crumble', { unit: target, called });
        for (const c of called) {
          this.cause = 'its caller’s fall';
          this.via = null;
          this.applyDamage(c, c.hp, null);
        }
        [this.cause, this.via] = [cause, via];
      }
    }
    if (this.rules >= 14 && amount > 0 && source?.team === 'heroes' && source.slot && target.team === 'monsters') {
      for (const s of target.hurtBySlots ?? []) {
        const bk = bondKey(source.slot, s);
        if (bk && !this.tandemPairs.has(bk)) {
          this.tandemPairs.add(bk);
          this.gainBond(source, { team: 'heroes', slot: s }, 1);
        }
      }
      (target.hurtBySlots ??= new Set()).add(source.slot);
    }
    if (this.rules >= 7 && !this.over) this.moraleAfter(target, amount);
    if (target.alive && amount > 0) this.concentrationCheck(target, amount);
    if (target.alive && target.rises && !target.roused && target.hp * 2 <= target.maxHp) this.houseRises(target);
    if (this.rules >= 14 && target.alive && !this.over && !target.phased && target.team === 'monsters'
      && target.hp * 2 <= target.maxHp && (BOSS_PHASE[target.name] || (target.elite && this.levelId.startsWith('deep:')))) {
      this.bossPhase(target);
    }
  }

  /**
   * Rules 7, morale: a `morale` monster brought under a quarter of its HP, or every one of them
   * when a `leader` falls, makes a WIS save (MORALE_DC) once a fight; on a failure it breaks and
   * runs as if turned, for MORALE_ROUNDS of its turns, and blows don't stop it.
   */
  moraleAfter(target, amount) {
    if (target.team !== 'monsters') return;
    if (target.alive && amount > 0 && target.hp * 4 <= target.maxHp) this.moraleCheck(target, 'hurt');
    if (!target.alive && target.leader) for (const u of this.living('monsters')) this.moraleCheck(u, 'leader');
    // Rules 13, Dirge of Ruin: a foe slain within 30 ft of a Dirges bard shakes its friends who see it fall.
    if (!target.alive && this.units.some((b) => b.alive && b.hp > 0 && b.team === 'heroes' && b.passives?.includes('dirge') && gridDistance(b, target) <= 6)) {
      for (const u of this.living('monsters')) if (this.inSight(u, target)) this.moraleCheck(u, 'dirge');
    }
  }

  moraleCheck(unit, why) {
    if (!unit.morale || unit.braved || !unit.alive || unit.asleep) return null;
    unit.braved = true;
    const s = this.save(unit, 'wis', MORALE_DC);
    const result = { unit, why, d20: s.d20, total: s.total, dc: MORALE_DC, success: s.success };
    if (!s.success) {
      unit.turned = MORALE_ROUNDS;
      unit.routed = true;
      unit.unaware = false;
    }
    this.emit('morale', result);
    return result;
  }

  /** Rules 23: morale shockwave rattles nearby non-boss foes (-2 to hit) and tests morale on weak-willed ones. */
  moraleShock(origin, by, why, radius = 3) {
    if (this.rules < 23 || this.over) return [];
    const affected = [];
    for (const m of this.living('monsters')) {
      if (why !== 'synchro' && m === origin) continue;
      if (m.boss || m.immune?.includes('frightened') || m.unaware || m.asleep) continue;
      if (why === 'synchro') {
        if (m.hidden) continue;
      } else {
        if (gridDistance(m, origin) > radius) continue;
        if (!m.morale && m.maxHp > 24) continue;
      }
      this.addCondition(m, 'rattled', { turns: 2, by });
      if (m.morale && !m.braved) this.moraleCheck(m, why);
      affected.push(m);
    }
    if (affected.length) this.emit('moraleShock', { origin, by, why, units: affected });
    return affected;
  }

  /**
   * Rules 6, Split: an ochre jelly of Medium size or more with 10 HP or more left splits in two.
   * It keeps half its HP (rounded down) and goes a size smaller, and the new jelly takes the
   * same on the first free tile next to it (east, west, south, north, then the corners; none
   * free: no split). The new
   * one acts right after it. Returns the new jelly, or null.
   */
  split(jelly) {
    if (!(jelly.size >= 1) || jelly.hp < 10) return null;
    let spot = null;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const x = jelly.x + dx, z = jelly.z + dz;
      if (this.grid.isSolid(x, z) || this.units.some((u) => (u.alive || u.dying) && u.x === x && u.z === z)) continue;
      spot = { x, z };
      break;
    }
    if (!spot) return null;
    const half = Math.floor(jelly.hp / 2);
    const unit = createUnit('j', spot.x, spot.z);
    Object.assign(unit, { team: jelly.team, unaware: false, size: jelly.size - 1, hp: half, maxHp: half });
    unit.name = `${jelly.name.replace(/ \d+$/, '')} ${this.units.filter((u) => u.code === 'j').length + 1}`;
    unit.weaponBonus = jelly.weaponBonus; // Hard's bonus to hit and damage
    jelly.hp = half;
    jelly.maxHp = half;
    jelly.size -= 1;
    this.addUnit(unit, jelly);
    this.emit('split', { unit: jelly, spawn: unit });
    return unit;
  }

  /**
   * Nekhet, bloodied, calls up his house (once a fight): up to `rises` of his fallen undead
   * stand again as skeletons, and fresh ones climb out beside him to make up the number.
   * His glare sweeps every hero within 2 tiles who can see him: WIS save or frightened.
   */
  houseRises(lord) {
    lord.roused = true;
    const free = (x, z) => !this.grid.isSolid(x, z) && !this.unitAt(x, z);
    const risen = [];
    const bodies = this.units.filter((u) => !u.alive && !u.raised && !u.corpse && u !== lord
      && u.team === lord.team && u.undead && free(u.x, u.z));
    for (const body of bodies.slice(0, lord.rises)) {
      body.raised = true;
      risen.push({ body, unit: createUnit('s', body.x, body.z) });
      risen.at(-1).unit.name = `Risen ${body.cls}`;
    }
    for (let r = 1; r <= 2 && risen.length < lord.rises; r++) {
      for (let dz = -r; dz <= r && risen.length < lord.rises; dz++) {
        for (let dx = -r; dx <= r && risen.length < lord.rises; dx++) {
          const x = lord.x + dx, z = lord.z + dz;
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !free(x, z)) continue;
          if (risen.some((e) => e.unit.x === x && e.unit.z === z)) continue;
          const unit = createUnit('s', x, z);
          unit.name = 'Risen Servant';
          risen.push({ body: null, unit });
        }
      }
    }
    for (const { unit } of risen) {
      unit.team = lord.team;
      unit.unaware = false;
      this.toughen(unit);
      this.addUnit(unit, lord);
    }
    const dc = this.spellDC(lord);
    const glare = this.living('heroes')
      .filter((h) => gridDistance(h, lord) <= 2 && this.grid.lineOfSight(lord.x, lord.z, h.x, h.z))
      .map((target) => ({ target, ...this.save(target, 'wis', dc) }));
    for (const g of glare) {
      if (!g.success) this.addCondition(g.target, 'frightened', { turns: SPELLS.dread.turns, by: lord, dc });
    }
    this.emit('rising', { unit: lord, risen, glare, dc });
    this.updateAwareness();
  }

  /**
   * Rules 14, Multi-Phase Bosses: at half HP a boss shifts into phase two (once a fight),
   * reshaping the room or rallying its forces with a dramatic bark.
   */
  bossPhase(boss) {
    boss.phased = true;
    const kind = BOSS_PHASE[boss.name] ?? 'endless';
    const result = { unit: boss, kind, saves: [], risen: [], tiles: [], tempHp: 0, line: '' };
    const heroes = this.living('heroes');
    if (kind === 'darkness') {
      result.line = 'The torches die. Only my dead see in the dark!';
      result.tempHp = 12;
      boss.tempHp = Math.max(boss.tempHp ?? 0, result.tempHp);
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = boss.x + dx, z = boss.z + dz;
          if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z)) continue;
          const k = key(x, z);
          if (!this.dark.has(k)) { this.dark.add(k); result.tiles.push({ x, z }); }
        }
      }
    } else if (kind === 'rally') {
      result.line = 'Rise, oathbreakers! The barrow does not yield!';
      for (const ally of this.living('monsters')) {
        if (ally.undead) this.addCondition(ally, 'blessed', { turns: 2, by: boss });
      }
      const spot = this.freeNear(boss, 2);
      if (spot) {
        const skel = createUnit('s', spot.x, spot.z);
        Object.assign(skel, { team: boss.team, unaware: false, name: 'Barrow Guard' });
        this.toughen(skel);
        this.addUnit(skel, boss);
        result.risen.push(skel);
      }
    } else if (kind === 'wail') {
      result.line = 'Hear the throne weep!';
      result.tempHp = 15;
      boss.tempHp = Math.max(boss.tempHp ?? 0, result.tempHp);
      const dc = this.spellDC(boss);
      for (const h of heroes.filter((u) => gridDistance(u, boss) <= 3)) {
        const s = { target: h, ...this.save(h, 'wis', dc), dc };
        if (!s.success) this.addCondition(h, 'frightened', { turns: 1, by: boss, dc });
        result.saves.push(s);
      }
    } else if (kind === 'tremor') {
      result.line = 'The labyrinth breaks beneath you!';
      result.tempHp = 18;
      boss.tempHp = Math.max(boss.tempHp ?? 0, result.tempHp);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = boss.x + dx, z = boss.z + dz;
        if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.rubble.has(key(x, z))) continue;
        this.rubble.add(key(x, z));
        result.tiles.push({ x, z });
        if (result.tiles.length >= 2) break;
      }
      for (const h of heroes.filter((u) => !u.flies && gridDistance(u, boss) <= 2)) {
        const s = { target: h, ...this.save(h, 'dex', LAIR_DC.quake), dc: LAIR_DC.quake };
        if (!s.success) this.addCondition(h, 'prone', { by: boss });
        result.saves.push(s);
      }
    } else if (kind === 'blizzard') {
      result.line = 'Freeze where you stand!';
      result.tempHp = 20;
      boss.tempHp = Math.max(boss.tempHp ?? 0, result.tempHp);
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const x = boss.x + dx, z = boss.z + dz;
          if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z)) continue;
          const k = key(x, z);
          if (!this.frozen.has(k)) { this.frozen.add(k); result.tiles.push({ x, z }); }
        }
      }
    } else {
      result.line = 'Enough! Taste the deep!';
      result.tempHp = Math.max(8, Math.round(boss.maxHp * 0.15));
      boss.tempHp = Math.max(boss.tempHp ?? 0, result.tempHp);
      this.addCondition(boss, 'blessed', { turns: 2, by: boss });
    }
    this.emit('bossPhase', result);
    this.updateAwareness();
  }

  heal(target, amount, source = target, rally = false) {
    if (this.has(target, 'rotting')) return 0; // mummy rot: no HP back until it wears off
    const wasDying = !!target.dying;
    if (target.dying && amount > 0) this.revive(target, rally ? null : source);
    if (!target.alive) return 0;
    const before = target.hp;
    if (target.healTwice) amount *= 2; // a Periapt of Wound Closure
    if (this.rules >= 16 && target.team === 'heroes' && this.pacts?.has('berserkVow') && amount > 0) {
      amount = Math.max(1, Math.floor(amount / 2));
    }
    if (this.rules >= 17 && source?.talents?.has('radiantAura') && amount > 0) amount += 2;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const healed = target.hp - before;
    if (this.rules >= 17 && healed > 0 && source?.talents?.has('sanctuaryWard')) {
      target.tempHp = Math.max(target.tempHp ?? 0, 4);
    }
    const t = this.tally(source);
    if (t) t.healing += healed;
    if (healed > 0 && source && source !== target) this.gainBond(source, target, wasDying ? 3 : 2);
    return healed;
  }

  checkEnd() {
    if (this.over) return;
    // Rules 9: monsters still to come (a wave the gong called, or a hold-out's) keep it going.
    if (!this.living('monsters').length && !Object.keys(this.arrivals).length) this.over = 'victory';
    else if (!this.living('heroes').some((u) => !u.servant)) this.over = 'defeat'; // a Bone Servant alone can't win it
    if (this.over) this.emit('gameOver', { result: this.over });
  }

  // --- movement -----------------------------------------------------------
  // You may move through allies but not through enemies (5e). Heroes avoid traps they know
  // about. The frightened can't step any closer to what they fear.
  passableFor(unit) {
    const fear = this.fearSource(unit);
    const keep = fear ? gridDistance(unit, fear) : 0;
    const floor = this.lurking(unit) ? this.grid.lower.has(key(unit.x, unit.z)) : null;
    return (x, z) => {
      const o = this.unitAt(x, z);
      if (o && o.team !== unit.team && !(unit.swarm && this.rules >= 8)) return false; // a swarm pours through
      if (floor !== null && this.grid.lower.has(key(x, z)) !== floor) return false; // it keeps to its floor
      if (fear && gridDistance({ x, z }, fear) < keep) return false;
      if (unit.team === 'heroes') {
        const t = this.grid.traps.get(key(x, z));
        if (t && t.revealed && !t.sprung && !t.rigged) return false; // rules 8: a rigged one is safe
        if (this.fire?.length && this.burningTiles().has(key(x, z))) return false; // the party walks around coals
        if (this.caltropTiles?.has(key(x, z))) return false; // and their own caltrops
      }
      return true;
    };
  }

  canEndOn(unit, x, z) {
    const o = this.unitAt(x, z) ?? this.dyingAt(x, z);
    return !o || o === unit;
  }

  /** The dying hero lying on a tile, if any (rules 2: death saves). */
  dyingAt(x, z) {
    return this.units.find((u) => u.dying && u.x === x && u.z === z) ?? null;
  }

  /**
   * Rules 5: a monster that `lurks` (ghouls) keeps to its own floor of a two-floor room, waiting
   * at the stairs' foot, until a foe sets foot on that floor or it's hurt; then it's `stirred`.
   */
  lurking(unit) {
    if (!unit.lurks || unit.stirred || this.rules < 5 || !this.grid.links.size) return false;
    const below = (t) => this.grid.lower.has(key(t.x, t.z));
    if (this.enemiesOf(unit).some((e) => e.alive && below(e) === below(unit))) unit.stirred = true;
    return !unit.stirred;
  }

  reachable(unit) {
    return this.grid.flood(unit.x, unit.z, unit.movesLeft, this.passableFor(unit), this.moveCost(unit));
  }

  // --- difficult terrain (Ice Storm, shallow water) -----------------------------
  /** Keys of the tiles that are difficult terrain right now. */
  icyTiles() {
    const out = new Set();
    for (const f of this.ice ?? []) for (const k of f.tiles) out.add(k);
    return out;
  }

  /**
   * What entering a tile costs `unit` (2 on difficult ground: ice or water), or null when
   * nothing slows it: no ice or water in the room, or a flier (specters, wraiths, Ysolde) passing
   * over it. Null keeps the plain breadth-first paths, so rooms without either never change.
   */
  moveCost(unit = null) {
    const water = this.grid.water;
    const rough = this.rules >= 10 || this.frozen.size ? this.roughTiles(unit) : null;
    const high = this.high?.size ? this.high : null; // rules 11: climbing onto a ledge costs a tile more
    if ((!this.ice?.length && !water.size && !rough?.size && !high) || unit?.flies) return null;
    const icy = this.icyTiles();
    const g = this.grid;
    const steps = this.rules >= 12 && g.heights.size;
    return (x, z, fx, fz) => {
      const k = key(x, z);
      const climb = fx === undefined ? 0 // rules 12: a tile more for each step up
        : steps ? Math.max(0, g.heightAt(x, z) - g.heightAt(fx, fz))
          : high?.has(k) && !high.has(key(fx, fz)) ? 1 : 0;
      return (icy.has(k) || water.has(k) || rough?.has(k) ? 2 : 1) + climb;
    };
  }

  /** Rules 10: rubble, grease and open pits, difficult terrain; and black ice, unless `unit` walks on ice. */
  roughTiles(unit = null) {
    const out = new Set([...this.rubble, ...this.grease.keys()]);
    if (!unit?.icewalk) for (const k of this.frozen) out.add(k);
    for (const t of this.grid.traps.values()) if (t.pit && t.sprung) out.add(key(t.x, t.z));
    return out;
  }

  /** Ice Storm's ground stays difficult until the end of the caster's next turn. */
  addIce(caster, tiles) {
    (this.ice ??= []).push({ by: caster, turns: 2, tiles: new Set(tiles.map((t) => key(t.x, t.z))) });
    this.emit('ice', { tiles: this.icyTiles(), melted: false });
  }

  /** At the end of `unit`'s turn: its storms (or a fallen caster's) wear on, and thaw. */
  thawIce(unit) {
    if (!this.ice?.length) return;
    const before = this.ice.length;
    for (const f of this.ice) if (f.by === unit || !f.by.alive) f.turns--;
    this.ice = this.ice.filter((f) => f.turns > 0);
    if (this.ice.length !== before) this.emit('ice', { tiles: this.icyTiles(), melted: true });
  }

  /**
   * Where `monster` could hurt someone on its next turn, moving at its normal speed (no Dash):
   * `melee`, the tiles it could step next to and strike; `ranged`, the tiles it could shoot
   * from somewhere it could stand, with a line of sight. Both are Sets of tile keys. `ignore`
   * is a unit to leave out of the way: the hero deciding where to go, who won't be there.
   * `far` (rules 2): the tiles only a long-range shot reaches, at disadvantage.
   * `charge`: the melee tiles a charger (Tharok) can reach after a run of 2 tiles or more.
   * Monsters that haven't noticed the party, or are fleeing a Turn Undead, threaten nothing.
   */
  threatOf(monster, { ignore = null } = {}) {
    const melee = new Set();
    const ranged = new Set();
    const far = new Set();
    const charge = new Set();
    if (!monster.alive || monster.unaware || monster.turned) return { melee, ranged, far, charge };
    const ready = monster.attacks.filter((a) => !monster.spent?.[a.name]);
    const reach = Math.max(0, ...ready.filter((a) => a.reach > 1).map((a) => a.reach));
    const long = this.rules >= 2 ? Math.max(reach, ...ready.filter((a) => a.reach > 1).map(longReach)) : reach;
    if (!ready.length) return { melee, ranged, far, charge };

    let moves = monster.speed;
    if (this.has(monster, 'restrained')) moves = 0;
    else if (this.has(monster, 'prone')) moves -= Math.ceil(monster.speed / 2);
    const pass = this.passableFor(monster);
    const away = (x, z) => ignore && ignore.x === x && ignore.z === z;
    const map = this.grid.flood(monster.x, monster.z, Math.max(0, moves), (x, z) => away(x, z) || pass(x, z), this.moveCost(monster));
    const spots = [...map.values()].filter((n) => {
      if (n.dist === 0) return true;
      const o = this.unitAt(n.x, n.z);
      return !o || o === ignore;
    });

    if (ready.some((a) => a.reach === 1)) {
      const charger = ready.some((a) => a.reach === 1 && a.charge);
      for (const { x, z, dist } of spots) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!(dx || dz) || this.grid.isSolid(x + dx, z + dz)) continue;
            melee.add(key(x + dx, z + dz));
            if (charger && dist >= 2) charge.add(key(x + dx, z + dz));
          }
        }
      }
    }
    if (reach > 1) {
      for (let z = 0; z < this.grid.height; z++) {
        for (let x = 0; x < this.grid.width; x++) {
          if (this.grid.isSolid(x, z) || melee.has(key(x, z))) continue;
          const t = { x, z };
          const within = (r) => spots.some((p) => gridDistance(p, t) <= r && this.grid.lineOfSight(p.x, p.z, x, z));
          if (within(reach)) ranged.add(key(x, z));
          else if (long > reach && within(long)) far.add(key(x, z));
        }
      }
    }
    return { melee, ranged, far, charge };
  }

  /** Tiles the unit could end its move on (excludes its own tile). */
  destinations(unit) {
    return [...this.reachable(unit).values()].filter(
      (n) => n.dist > 0 && this.canEndOn(unit, n.x, n.z),
    );
  }

  /** The single rule for who gets an opportunity attack when `mover` steps from → to. */
  canOpportunityAttack(foe, mover, from, to) {
    return foe.alive && foe.team !== mover.team && !mover.disengaged && !foe.reactionUsed && !foe.unaware
      && !foe.turned && foe.attacks.some((a) => a.reach === 1)
      && gridDistance(foe, from) <= 1 && this.reachesAcross(mover, foe, from)
      && (gridDistance(foe, to) > 1 || !this.reachesAcross(mover, foe, to));
  }

  /**
   * What a readied hero sees of a foe on `at`: whether it is in reach, and whether it is in sight.
   * Taken before the foe steps on (and before a door on its way opens).
   */
  readyWatch(hero, at) {
    return { near: gridDistance(hero, at) <= 1, saw: this.grid.lineOfSight(hero.x, hero.z, at.x, at.z) };
  }

  /** A spell a hero can ready: one cast as an action at a single foe (Magic Missile, Sacred Flame…). */
  readySpellProblem(hero, id) {
    const s = SPELLS[id];
    if (!s || s.targeting !== 'enemy' || s.time !== 'action') return 'That spell can’t be readied';
    return this.spellProblem(hero, id);
  }

  /** A readied spell goes off at `target`, on the slot spent when it was readied. Uses the reaction. */
  castReadied(hero, target) {
    const { id, slot } = hero.readiedSpell;
    hero.readiedSpell = null;
    hero.reactionUsed = true;
    return this.castSpell(hero, id, target, { readied: slot });
  }

  /** The attack a hero readies: the one they picked, else their first (main weapon or cantrip). */
  readyWeapon(hero) {
    return hero.readiedAttack ?? hero.attacks[0];
  }

  /**
   * The attack a readied hero makes as `foe` steps onto `at`, or null. A melee weapon strikes a
   * foe stepping into reach; a ranged one (Fire Bolt, Eldritch Blast) a foe stepping into view
   * (`before.saw` false) within range, so one already in sight can walk on. Needs the reaction.
   */
  readyAttack(hero, foe, at, before) {
    if (!hero.readied || !hero.alive || hero.reactionUsed) return null;
    const spell = hero.readiedSpell;
    const a = spell ? null : this.readyWeapon(hero);
    const now = this.readyWatch(hero, at);
    if (a?.reach === 1 ? !now.near || before.near : !now.saw || before.saw) return null;
    const there = Object.create(foe);
    there.x = at.x;
    there.z = at.z;
    if (spell) return this.spellProblem(hero, spell.id, there, { readied: true }) ? null : spell;
    return this.attackProblem(hero, there, a, { opportunity: true }) ? null : a;
  }

  /** Enemies that would get an opportunity attack if `unit` walked `path`. */
  provokers(unit, path) {
    const out = new Set();
    for (let i = 0; i < path.length - 1; i++) {
      for (const foe of this.enemiesOf(unit)) {
        if (this.canOpportunityAttack(foe, unit, path[i], path[i + 1])) out.add(foe);
      }
    }
    return [...out];
  }

  /**
   * Move along the shortest path. Along the way: closed doors swing open, hidden
   * traps spring on heroes, and leaving an enemy's reach provokes opportunity attacks.
   * Returns { steps, path, interrupted? } where steps is a list of
   *   { type: 'walk', path }  { type: 'door', x, z }
   *   { type: 'opportunity', result, at }  { type: 'trap', result }  { type: 'burn', result }
   *   { type: 'readied', result, at } (a readied hero's attack as the mover steps into it)
   *   { type: 'stairs', from, to, down } (down or up a stair to the room's other floor)
   *   { type: 'bash', result } (rules 8: a monster at a barred door; it stops there unless it breaks it)
   * for the controller to animate in order; or null if the move is illegal.
   */
  move(unit, x, z) {
    if (this.over || unit !== this.current) return null;
    const map = this.reachable(unit);
    const node = map.get(key(x, z));
    if (!node || node.dist === 0 || !this.canEndOn(unit, x, z)) return null;
    const path = pathFrom(map, x, z);
    const before = {
      unit, x: unit.x, z: unit.z, movesLeft: unit.movesLeft, path,
      lastSeen: this.living('heroes').map((h) => [h, h.lastSeen]),
      rolls: this.rolls, events: this.events,
    };

    const steps = [];
    let walked = [path[0]];
    let slipped = false; // rules 10: one save on Grease a move
    const flush = (from) => {
      if (walked.length > 1) steps.push({ type: 'walk', path: walked });
      walked = [from];
    };
    const stop = (i) => {
      flush(path[i]);
      unit.movesLeft -= map.get(key(path[i].x, path[i].z)).dist;
      this.emit('move', { unit, path: path.slice(0, i + 1) });
      return { steps, path: path.slice(0, i + 1), interrupted: true };
    };

    for (let i = 0; i < path.length - 1; i++) {
      const from = path[i];
      const to = path[i + 1];
      // Readied heroes, and what they saw of the mover before this step (and before a door opens).
      const waiting = this.enemiesOf(unit).filter((h) => h.readied).map((h) => [h, this.readyWatch(h, from)]);
      for (const foe of this.enemiesOf(unit)) {
        if (!this.canOpportunityAttack(foe, unit, from, to)) continue;
        flush(from);
        unit.x = from.x;
        unit.z = from.z;
        const atk = foe.attacks.find((a) => a.reach === 1);
        const result = this.attack(foe, unit, atk, { opportunity: true });
        const step = { type: 'opportunity', result, at: { x: from.x, z: from.z } };
        steps.push(step);
        if (!unit.alive || this.over) return stop(i);
        if (result.shadowStep) { // rules 13, Pact of the Deep: the step ends the move where it landed
          const out = stop(i);
          unit.x = result.shadowStep.to.x;
          unit.z = result.shadowStep.to.z;
          unit.movesLeft = 0;
          return out;
        }
        if (result.hit && foe.passives.includes('holdLine')) { // rules 13, a Warden: the foe stops dead
          step.held = true;
          this.emit('holdLine', { unit, by: foe });
          const out = stop(i);
          unit.movesLeft = 0;
          return out;
        }
      }
      const door = this.grid.closedDoorAt(to.x, to.z);
      if (door?.barred && unit.team !== 'heroes') { // rules 8: it has to be broken down
        flush(from);
        unit.x = from.x;
        unit.z = from.z;
        const result = this.bashDoor(unit, door);
        steps.push({ type: 'bash', result });
        if (!result.success) {
          unit.movesLeft = 0; // the try takes the rest of its move
          this.emit('move', { unit, path: path.slice(0, i + 1) });
          this.updateAwareness();
          return { steps, path: path.slice(0, i + 1), interrupted: true };
        }
      }
      if (door) {
        flush(from);
        door.open = true;
        door.barred = false; // a hero lifts the bar on the way through
        steps.push({ type: 'door', x: to.x, z: to.z });
        this.emit('door', { unit, x: to.x, z: to.z });
      }
      if (gridDistance(from, to) > 1) { // a stair to the other floor: down out of sight, up at its other end
        flush(from);
        steps.push({ type: 'stairs', from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z }, down: !this.grid.lower.has(key(from.x, from.z)) });
        this.emit('stairs', { unit, from, to });
        walked = [to];
      } else walked.push(to);
      const trap = this.grid.traps.get(key(to.x, to.z));
      if (trap && !trap.sprung && (trap.rigged ? unit.team !== 'heroes' && !unit.flies : unit.team === 'heroes')) {
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        const result = this.springTrap(trap, unit);
        steps.push({ type: 'trap', result });
        if (!unit.alive || this.over) return stop(i + 1);
        if (result.prone || result.held) {
          // Knocked flat or caught: the move ends here (addCondition already spent the movement).
          flush(to);
          this.emit('move', { unit, path: path.slice(0, i + 2) });
          for (const st of steps) if (st.type === 'door') this.noise(st, 3);
          this.revealTraps();
          this.updateAwareness();
          return { steps, path: path.slice(0, i + 2), interrupted: true };
        }
      }
      if (this.fire?.length && !unit.flies && this.burningTiles().has(key(to.x, to.z)) && unit.burnTurn !== this.turnId()) {
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        steps.push({ type: 'burn', result: this.burn(unit) });
        if (!unit.alive || this.over) return stop(i + 1);
      }
      if (this.rules >= 28 && !unit.flies && this.spikePlates.get(key(to.x, to.z))?.armed) {
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        this.triggerSpikePlate(to.x, to.z, unit);
        if (!unit.alive || this.over) return stop(i + 1);
      }
      if (this.caltropTiles?.size && !unit.flies && this.caltropsAt(to.x, to.z)) { // rules 6
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        const result = this.stepOnCaltrops(unit);
        steps.push({ type: 'caltrops', result });
        if (!unit.alive || this.over) return stop(i + 1);
        if (!result.success) { // spiked: the move ends here
          this.emit('move', { unit, path: path.slice(0, i + 2) });
          for (const st of steps) if (st.type === 'door') this.noise(st, 3);
          this.revealTraps();
          this.updateAwareness();
          return { steps, path: path.slice(0, i + 2), interrupted: true };
        }
      }
      if ((this.grease.size || this.frozen.size) && !unit.flies && !slipped && this.slippery(unit, to)) { // rules 10, and black ice
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        slipped = true;
        const result = this.slip(unit);
        steps.push({ type: 'slip', result });
        if (!result.success) { // down on the grease: the move ends here
          this.emit('move', { unit, path: path.slice(0, i + 2) });
          for (const st of steps) if (st.type === 'door') this.noise(st, 3);
          this.revealTraps();
          this.updateAwareness();
          return { steps, path: path.slice(0, i + 2), interrupted: true };
        }
      }
      for (const [h, before] of waiting) {
        const atk = this.readyAttack(h, unit, to, before);
        if (!atk) continue;
        flush(to);
        unit.x = to.x;
        unit.z = to.z;
        h.readied = false;
        const result = atk === h.readiedSpell ? this.castReadied(h, unit) : this.attack(h, unit, atk, { readied: true });
        steps.push({ type: 'readied', result, at: { x: to.x, z: to.z } });
        if (!unit.alive || this.over) return stop(i + 1);
      }
    }
    flush(path[path.length - 1]);
    unit.movesLeft -= node.dist;
    unit.x = x;
    unit.z = z;
    if (unit.grappling && gridDistance(unit, unit.grappling) > 1) this.letGo(unit); // walked off
    this.emit('move', { unit, path });
    if (unit.team === 'heroes') this.markSeen(unit, path); // ducking out of view mid-move
    this.revealTraps();
    // A door creaks open: anything close by hears it.
    for (const st of steps) if (st.type === 'door') this.noise(st, 3);
    this.updateAwareness();
    if (this.rules >= 24) this.syncFormations();
    const clean = this.rolls === before.rolls && this.events === before.events && steps.every((st) => st.type === 'walk');
    return clean ? { steps, path, undo: before } : { steps, path };
  }

  /**
   * Take back a move that rolled no dice and set nothing off (a move result's `undo`): the
   * mover goes back with its movement, as if the move never happened. False if it's too late.
   */
  undoMove(undo) {
    const { unit } = undo ?? {};
    if (!unit || this.over || unit !== this.current || !unit.alive) return false;
    if (this.rolls !== undo.rolls || unit.x !== undo.path.at(-1).x || unit.z !== undo.path.at(-1).z) return false;
    unit.x = undo.x;
    unit.z = undo.z;
    unit.movesLeft = undo.movesLeft;
    for (const [h, seen] of undo.lastSeen) {
      if (seen === undefined) delete h.lastSeen;
      else h.lastSeen = seen;
    }
    return true;
  }

  springTrap(trap, unit) {
    if (trap.pit) return this.fallInPit(trap, unit);
    if (trap.snare) return this.catchInSnare(trap, unit);
    trap.sprung = true;
    trap.revealed = true;
    const { d20, total, success } = this.save(unit, 'dex', TRAP_DC);
    const roll = rollExpr(TRAP_DAMAGE, { rng: this.rng });
    const damage = dexSaveDamage(unit, success, roll.total);
    // Spikes through the boots: fail the save and you go down as well.
    const result = { trap, unit, d20, total, dc: TRAP_DC, success, roll, damage, prone: false };
    this.emit('trap', result);
    this.cause = 'a trap';
    this.via = 'trap';
    this.applyDamage(unit, damage, null);
    if (!success && unit.alive) {
      this.addCondition(unit, 'prone');
      result.prone = this.has(unit, 'prone'); // not if it can't be knocked down (a Warded elite)
    }
    return result;
  }

  /** Heroes with Keen Eyes spot hidden traps within 2 tiles they can see. */
  revealTraps() {
    const found = [];
    // Rules 9: a secret door next to a hero whose passive Perception reaches SECRET_DC, or
    // within 10 ft of one with Keen Eyes, gives itself away.
    for (const sd of this.secrets.values()) {
      if (sd.found) continue;
      const by = this.living('heroes').find((u) => gridDistance(u, sd) <= (u.passives.includes('trapSense') ? 2 : 1)
        && (u.passives.includes('trapSense') || this.passivePerception(u) >= SECRET_DC));
      if (by) this.openSecret(sd, by, 'eye');
    }
    for (const u of this.living('heroes')) {
      if (!u.passives.includes('trapSense')) continue;
      for (const t of this.grid.traps.values()) {
        if (t.revealed || gridDistance(u, t) > 2) continue;
        if (!this.grid.lineOfSight(u.x, u.z, t.x, t.z)) continue;
        t.revealed = true;
        found.push(t);
        this.emit('trapFound', { trap: t, unit: u });
      }
      // The same eye for detail sees teeth marks on a chest that isn't one.
      for (const c of this.grid.chests.values()) {
        if (!c.mimic || c.suspected || gridDistance(u, c) > 2) continue;
        if (!this.grid.lineOfSight(u.x, u.z, c.x, c.z)) continue;
        c.suspected = true;
        this.emit('mimicFound', { chest: c, unit: u });
      }
    }
    return found;
  }

  // --- braziers and burning coals ---------------------------------------------
  /** This turn, as a key: walking onto coals burns a creature once a turn. */
  turnId() {
    return `${this.round}.${this.turn}`;
  }

  /** Keys of the tiles where coals burn right now. */
  burningTiles() {
    const out = new Set();
    for (const f of this.fire ?? []) for (const k of f.tiles) out.add(k);
    return out;
  }

  /**
   * Where a brazier's coals land when `unit` tips it: the tile straight past it, away from
   * `unit`, and the two beside that one (for a push along a diagonal, the two it leans
   * between). Walls, props, chests and water are left out.
   */
  spillTiles(unit, b) {
    const dx = Math.sign(b.x - unit.x);
    const dz = Math.sign(b.z - unit.z);
    const spots = dx && dz
      ? [[dx, dz], [dx, 0], [0, dz]]
      : [[dx, dz], [dx + (dz ? 1 : 0), dz + (dx ? 1 : 0)], [dx - (dz ? 1 : 0), dz - (dx ? 1 : 0)]];
    return spots.map(([ox, oz]) => ({ x: b.x + ox, z: b.z + oz }))
      .filter((t) => !this.grid.isSolid(t.x, t.z) && !this.grid.water.has(key(t.x, t.z)));
  }

  brazierProblem(unit, x, z) {
    const b = this.grid.props.get(key(x, z));
    if (b?.kind !== 'brazier') return 'Nothing to tip over here';
    if (unit.team !== 'heroes') return 'Only heroes tip braziers';
    if (b.tipped) return 'The brazier is already on its side';
    if (gridDistance(unit, b) > 1) return 'Move next to the brazier to tip it';
    if (unit.actionUsed) return 'Action already used this turn';
    if (!this.spillTiles(unit, b).length) return 'The coals would have nowhere to land';
    return null;
  }

  /**
   * Tip a brazier over (the action): its coals spill onto the tiles past it. Anyone there makes
   * a DEX save against SPILL_DAMAGE (half on a success), and the coals burn for BURN_TURNS of
   * the tipper's turns: whoever walks onto them takes BURN_DAMAGE, once a turn.
   */
  tipBrazier(unit, x, z) {
    const problem = this.brazierProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    const b = this.grid.props.get(key(x, z));
    const tiles = this.spillTiles(unit, b);
    unit.actionUsed = true;
    b.tipped = true;
    b.from = { x: unit.x, z: unit.z }; // which way it fell (the board draws it so)
    this.reveal(unit, 'attack');
    (this.fire ??= []).push({ by: unit, turns: BURN_TURNS, tiles: new Set(tiles.map((t) => key(t.x, t.z))) });
    const result = { ok: true, unit, brazier: b, tiles, hits: [] };
    this.emit('brazier', result);
    this.cause = 'burning coals';
    this.via = 'fire';
    const caught = this.units.filter((u) => u.alive && !u.corpse && tiles.some((t) => t.x === u.x && t.z === u.z));
    for (const u of caught) {
      const { d20, total, success } = this.save(u, 'dex', SPILL_DC);
      const roll = rollExpr(SPILL_DAMAGE, { rng: this.rng });
      const damage = dexSaveDamage(u, success, roll.total);
      u.burnTurn = this.turnId();
      const hit = { unit: u, d20, total, dc: SPILL_DC, success, roll, damage };
      result.hits.push(hit);
      this.emit('spill', hit); // before the damage lands, so the log tells it first
      this.applyDamage(u, damage, u.team === 'monsters' ? unit : null);
    }
    this.noise(b, 4); // a crash and a roar of sparks
    this.fireCombo(unit, tiles, caught);
    this.updateAwareness();
    return result;
  }

  // --- Elemental Terrain Engine (rules 16) -------------------------------------------
  /** Rules 16: lightning hitting water arcs through connected water tiles. */
  electrifyWater(caster, tiles, exclude = new Set()) {
    if (this.rules < 16 || !this.grid.water.size) return null;
    const rod = this.relics.includes('stormRod');
    const puddle = connectedTiles(this.grid.water, tiles, rod ? 32 : 24);
    if (!puddle.length) return null;
    const keys = new Set(puddle.map((t) => t.key));
    const victims = this.units.filter((u) => u.alive && !u.flies && !exclude.has(u.id) && keys.has(key(u.x, u.z)));
    const dc = this.spellDC(caster);
    const roll = victims.length ? rollExpr(rod ? '3d6' : ELECTRIFY_DAMAGE, { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
    const saves = victims.length ? this.areaSaves(victims, dc, roll.total) : [];
    const ev = { kind: 'electrify', caster, tiles: puddle, dc, roll, saves };
    this.emit('elemental', ev);
    if (saves.length) {
      this.cause = 'electrified water';
      this.via = 'spell';
      for (const s of saves) this.applyDamage(s.unit, s.damage, caster);
    }
    return ev;
  }

  /** Rules 16: fire ignites connected grease, burns away webs on restrained targets, and melts ice. */
  fireCombo(caster, tiles, targets = []) {
    if (this.rules < 16) return [];
    const events = [];
    // 1. Ignite connected grease slick -> blazing coals + 2d6 fire (DEX save for half)
    if (this.grease.size && tiles?.length) {
      const slick = connectedTiles(this.grease, tiles);
      if (slick.length) {
        const slickKeys = new Set(slick.map((t) => t.key));
        for (const k of slickKeys) this.grease.delete(k);
        (this.fire ??= []).push({ by: caster, turns: BURN_TURNS, tiles: slickKeys });
        const victims = this.units.filter((u) => u.alive && !u.flies && slickKeys.has(key(u.x, u.z)));
        const dc = Math.max(SPILL_DC, this.spellDC(caster));
        const roll = victims.length ? rollExpr(this.relics.includes('tinderbox') ? '3d6' : IGNITE_DAMAGE, { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
        const saves = victims.length ? this.areaSaves(victims, dc, roll.total) : [];
        const ev = { kind: 'ignite', caster, tiles: slick, dc, roll, saves };
        this.emit('elemental', ev);
        events.push(ev);
        if (saves.length) {
          this.cause = 'ignited grease';
          this.via = 'fire';
          for (const s of saves) {
            s.unit.burnTurn = this.turnId();
            this.applyDamage(s.unit, s.damage, caster);
          }
        }
      }
    }
    // 2. Melt black ice & Ice Storm patches on fire tiles
    if (tiles?.length && (this.frozen.size || this.ice?.length)) {
      const melted = [];
      for (const t of tiles) {
        const k = key(t.x, t.z);
        let hit = false;
        if (this.frozen.delete(k)) hit = true;
        if (this.ice?.length) {
          for (const patch of this.ice) if (patch.tiles.delete(k)) hit = true;
        }
        if (hit) melted.push({ x: t.x, z: t.z, key: k });
      }
      if (this.ice?.length) this.ice = this.ice.filter((p) => p.tiles.size > 0);
      if (melted.length) {
        const ev = { kind: 'melt', caster, tiles: melted };
        this.emit('elemental', ev);
        events.push(ev);
        if (this.relics.includes('cryoLens')) {
          const mKeys = new Set(melted.map((t) => t.key));
          const scalded = this.units.filter((u) => u.alive && u.team !== caster.team && mKeys.has(key(u.x, u.z)));
          for (const u of scalded) {
            const roll = rollExpr('1d6', { rng: this.rng });
            this.cause = 'Cryo Lens steam';
            this.via = 'fire';
            this.applyDamage(u, roll.total, caster);
          }
        }
      }
    }
    // 3. Burn away webs/roots on restrained creatures hit by fire (+1d6 bonus fire damage)
    const seen = new Set();
    for (const u of targets ?? []) {
      if (!u?.alive || seen.has(u.id) || !this.has(u, 'restrained')) continue;
      seen.add(u.id);
      this.removeCondition(u, 'restrained', 'burned');
      const roll = rollExpr(WEB_BURN_DAMAGE, { rng: this.rng });
      const ev = { kind: 'burnWeb', caster, unit: u, roll, damage: roll.total };
      this.emit('elemental', ev);
      events.push(ev);
      this.cause = 'burning webs';
      this.via = 'fire';
      this.applyDamage(u, roll.total, caster);
    }
    // 4. Detonate any Explosive Powder Kegs touched by fire
    for (const p of breakableOn(this.grid.props, tiles ?? [])) {
      if (p.prop === 'keg') {
        const kegEv = this.detonateKeg(caster, p.x, p.z);
        if (kegEv) events.push(kegEv);
      }
    }
    return events;
  }

  /** Rules 16: detonate an Explosive Powder Keg at (x, z) for a 3x3 3d6 fire blast. */
  detonateKeg(caster, x, z) {
    if (this.rules < 16) return null;
    const k = key(x, z);
    const prop = this.grid.props.get(k);
    if (prop?.kind !== 'keg') return null;
    this.grid.props.delete(k);
    const tiles = areaTiles(this.grid, { x, z }, 1);
    const victims = this.units.filter((u) => u.alive && tiles.some((t) => t.x === u.x && t.z === u.z));
    const roll = rollExpr(KEG_DAMAGE, { rng: this.rng });
    const saves = victims.length ? this.areaSaves(victims, KEG_DC, roll.total) : [];
    (this.fire ??= []).push({ by: caster, turns: BURN_TURNS, tiles: new Set(tiles.map((t) => key(t.x, t.z))) });
    const ev = { kind: 'kegBlast', caster, x, z, tiles, dc: KEG_DC, roll, saves };
    this.emit('elemental', ev);
    if (saves.length) {
      this.cause = 'powder keg';
      this.via = 'fire';
      for (const s of saves) {
        s.unit.burnTurn = this.turnId();
        this.applyDamage(s.unit, s.damage, caster);
      }
    }
    this.noise({ x, z }, 6);
    this.fireCombo(caster, tiles, victims);
    return ev;
  }

  /** Rules 16: why `unit` can't throw an Oil Flask at (x, z), or null. */
  oilProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 16) return 'This fight began before oil flasks';
    if (!(unit.oils > 0)) return 'No oil flasks left';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.grid.blocksSight(x, z)) return 'Pick a floor tile';
    if (gridDistance(unit, { x, z }) > OIL_RANGE) return `Too far: ${OIL_RANGE * 5} ft at most`;
    if (!this.grid.lineOfSight(unit.x, unit.z, x, z)) return 'No clear throw';
    return null;
  }

  /** Rules 16: throw an Oil Flask at (x, z), coating a 3x3 oil slick (or igniting immediately if thrown on coals). */
  throwOil(unit, x, z) {
    const problem = this.oilProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    unit.oils--;
    this.reveal(unit, 'attack');
    const tiles = areaTiles(this.grid, { x, z }, 1);
    for (const t of tiles) this.grease.set(key(t.x, t.z), OIL_DC);
    const victims = tiles.map((t) => this.unitAt(t.x, t.z)).filter((u) => u?.alive && !u.flies);
    const saves = victims.map((v) => this.save(v, 'dex', OIL_DC));
    const result = { ok: true, kind: 'oil', unit, x, z, tiles, dc: OIL_DC, saves };
    this.emit('oil', result);
    for (const s of saves) {
      if (!s.success) this.addCondition(s.unit, 'prone', { by: unit });
      this.alert(s.unit, 'hurt');
    }
    const burning = this.burningTiles();
    if (tiles.some((t) => burning.has(key(t.x, t.z)))) this.fireCombo(unit, tiles, []);
    this.noise({ x, z }, 3);
    this.updateAwareness();
    return result;
  }

  // --- Mid-Fight Interactive Shrines & Floodgate Levers (rules 17) ----------------
  shrineProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 17) return 'This fight began before shrines';
    const prop = this.grid.props.get(key(x, z));
    if (!prop || !['floodgate', 'obelisk', 'shrine', 'phylactery'].includes(prop.kind)) return 'No shrine or floodgate here';
    if (unit.team !== 'heroes') return 'Only heroes can activate this';
    if (prop.used) return 'Already activated this fight';
    if (gridDistance(unit, prop) > 1) return 'Move next to it to activate';
    if (prop.kind === 'floodgate' && unit.interacted) return 'Already interacted with something this turn';
    if ((prop.kind === 'obelisk' || prop.kind === 'phylactery') && unit.actionUsed) return 'Action already used this turn';
    if (prop.kind === 'shrine' && unit.bonusUsed) return 'Bonus action already used this turn';
    return null;
  }

  useShrine(unit, x, z) {
    const problem = this.shrineProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    const prop = this.grid.props.get(key(x, z));
    prop.used = true;
    this.shrinesUsed++;
    if (this.rules >= 19) this.addMomentum(20, 'shrine');
    this.reveal(unit, 'attack');
    if (prop.kind === 'phylactery') {
      unit.actionUsed = true;
      this.grid.props.delete(key(x, z));
      const left = [...this.grid.props.values()].filter((p) => p.kind === 'phylactery' && !p.used).length;
      const bosses = left === 0 ? this.units.filter((u) => u.alive && u.team === 'monsters' && u.boss) : [];
      const backlash = bosses.length ? rollExpr('3d6', { rng: this.rng }) : null;
      const result = { ok: true, kind: 'shrine', shrine: 'phylactery', unit, x, z, remaining: left, backlash, bosses };
      this.emit('shrine', result);
      if (this.rules >= 26) {
        for (const b of this.units.filter((u) => u.alive && u.team === 'monsters' && u.boss)) {
          this.chipPoise(b, 2, unit, 'phylactery');
        }
      }
      if (backlash) {
        this.cause = 'Phylactery Backlash';
        this.via = 'arcane';
        for (const b of bosses) this.applyDamage(b, backlash.total, unit);
      }
      this.updateAwareness();
      return result;
    }
    if (prop.kind === 'floodgate') {
      unit.interacted = true;
      const tiles = areaTiles(this.grid, { x, z }, 2).filter((t) => !this.grid.isSolid(t.x, t.z) && !this.grid.links.has(key(t.x, t.z)));
      for (const t of tiles) this.grid.water.add(key(t.x, t.z));
      const result = { ok: true, kind: 'shrine', shrine: 'floodgate', unit, x, z, tiles };
      this.emit('shrine', result);
      this.noise({ x, z }, 5);
      this.updateAwareness();
      return result;
    }
    if (prop.kind === 'obelisk') {
      unit.actionUsed = true;
      const foes = this.enemiesOf(unit)
        .filter((e) => !e.hidden && this.grid.lineOfSight(x, z, e.x, e.z))
        .sort((a, b) => gridDistance({ x, z }, a) - gridDistance({ x, z }, b))
        .slice(0, 3);
      const roll = foes.length ? rollExpr('2d6', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
      const dc = 14;
      const saves = foes.length ? this.areaSaves(foes, dc, roll.total) : [];
      const result = { ok: true, kind: 'shrine', shrine: 'obelisk', unit, x, z, dc, roll, saves };
      this.emit('shrine', result);
      this.cause = 'Arcane Obelisk';
      this.via = 'spell';
      for (const s of saves) this.applyDamage(s.unit, s.damage, unit);
      if (foes.length) this.electrifyWater(unit, foes.map((f) => ({ x: f.x, z: f.z })), new Set(foes.map((f) => f.id)));
      this.noise({ x, z }, 6);
      this.updateAwareness();
      return result;
    }
    // Blood Shrine: bonus action, trade 25% max HP (min 1 HP left) for +1 1st-level slot or +10 temp HP
    unit.bonusUsed = true;
    const cost = Math.min(Math.max(1, Math.floor(unit.maxHp * 0.25)), Math.max(0, unit.hp - 1));
    if (cost > 0) {
      this.cause = 'Blood Shrine';
      this.applyDamage(unit, cost, unit);
    }
    let restored = '+10 Temp HP';
    if (unit.slots && Object.keys(unit.slots).length) {
      unit.slots[1] = (unit.slots[1] ?? 0) + 1;
      restored = '+1 1st-level spell slot';
    } else {
      unit.tempHp = Math.max(unit.tempHp ?? 0, 10);
    }
    const result = { ok: true, kind: 'shrine', shrine: 'shrine', unit, x, z, cost, restored };
    this.emit('shrine', result);
    this.updateAwareness();
    return result;
  }

  /** Rules 16: cold magic freezes water tiles into walkable black ice. */
  freezeWater(caster, tiles) {
    if (this.rules < 16 || !this.grid.water.size || !tiles?.length) return null;
    const pool = this.relics.includes('cryoLens') ? connectedTiles(this.grid.water, tiles, 16) : tiles;
    const newly = [];
    for (const t of pool) {
      const k = key(t.x, t.z);
      if (this.grid.water.has(k) && !this.frozen.has(k)) {
        this.frozen.add(k);
        newly.push({ x: t.x, z: t.z, key: k });
      }
    }
    if (!newly.length) return null;
    const ev = { kind: 'freeze', caster, tiles: newly };
    this.emit('elemental', ev);
    return ev;
  }

  /** Rules 16/27: heavy AoE blasts shatter barrels, crates, stone columns, collapse bridges & carve blast craters. */
  blastProps(caster, tiles) {
    if (this.rules < 16 || !tiles?.length) return null;
    if (this.rules >= 27) {
      for (const t of tiles) {
        if (this.grid.props.get(key(t.x, t.z))?.kind === 'column') this.shatterColumn(t.x, t.z, caster);
        if (this.bridges.has(key(t.x, t.z))) this.collapseBridge(t.x, t.z, caster);
      }
      const center = tiles[0];
      if (center) this.carveCrater(center.x, center.z, caster);
    }
    if (this.rules >= 28 && this.secretWall && !this.secretWall.breached) {
      if (tiles.some((t) => gridDistance(t, this.secretWall) <= 1)) {
        this.breachSecretWall(this.secretWall.x, this.secretWall.z, caster);
      }
    }
    const props = breakableOn(this.grid.props, tiles);
    if (!props.length) return null;
    const plain = [];
    for (const p of props) {
      if (p.prop === 'keg') this.detonateKeg(caster, p.x, p.z);
      else {
        this.grid.props.delete(p.key);
        plain.push(p);
      }
    }
    if (!plain.length) return null;
    const ev = { kind: 'blastProps', caster, props: plain };
    this.emit('elemental', ev);
    return ev;
  }

  /** Rules 27: carve a persistent scorched blast crater (difficult terrain) at (x, z). */
  carveCrater(x, z, source = null) {
    if (this.rules < 27) return null;
    const k = key(x, z);
    if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.grid.chasms.has(k) || this.grid.doors.has(k) || this.grid.links.has(k) || this.grid.water.has(k)) return null;
    if (this.craters.has(k)) return null;
    this.craters.add(k);
    this.rubble.add(k);
    const ev = { x, z, source };
    this.emit('crater', ev);
    return ev;
  }

  /** Rules 27: collapse a fragile bridge/walkway into an instant chasm (DC 14 DEX save to leap clear). */
  collapseBridge(x, z, source = null) {
    if (this.rules < 27) return null;
    const k = key(x, z);
    if (!this.bridges.delete(k)) return null;
    this.grid.chasms.add(k);
    this.rubble.delete(k);
    this.craters.delete(k);
    this.grease.delete(k);
    this.burns?.delete(k);
    this.grid.props.delete(k);
    const victim = this.unitAt(x, z);
    let saved = false;
    let escapedTo = null;
    if (victim?.alive) {
      const saveRoll = rollDice(20, { rng: this.rng });
      const total = saveRoll + abilityMod(victim.stats.dex);
      const esc = safeEscapeTile(this.grid, x, z, (nx, nz) => Boolean(this.unitAt(nx, nz)));
      if (total >= BRIDGE_COLLAPSE_DC && esc) {
        saved = true;
        escapedTo = esc;
        victim.x = esc.x;
        victim.z = esc.z;
      } else {
        victim.fell = true;
        this.cause = 'Collapsed Bridge';
        this.via = 'fall';
        this.applyDamage(victim, victim.hp + (victim.tempHp ?? 0) + 99, source);
      }
    }
    const ev = { x, z, source, victim, saved, escapedTo };
    this.emit('bridgeCollapse', ev);
    return ev;
  }

  // --- levers and portcullises ------------------------------------------------------
  leverProblem(unit, x, z) {
    const lever = this.grid.props.get(key(x, z));
    if (lever?.kind !== 'lever') return 'No lever here';
    if (unit.team !== 'heroes') return 'Only heroes work the levers';
    if (gridDistance(unit, lever) > 1) return 'Move next to the lever to pull it';
    if (unit.interacted) return 'Already interacted with something this turn';
    if (!lever.pulled && [...this.grid.gates.values()].some((g) => this.unitAt(g.x, g.z))) {
      return 'Someone stands under the portcullis';
    }
    return null;
  }

  /**
   * Free object interaction: pull an adjacent lever, and every portcullis in the room drops (or
   * rises again). Down, its bars stop walking but not sight. The crash carries.
   */
  pullLever(unit, x, z) {
    const problem = this.leverProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    const lever = this.grid.props.get(key(x, z));
    unit.interacted = true;
    const down = !lever.pulled;
    for (const p of this.grid.props.values()) if (p.kind === 'lever') p.pulled = down; // they work as one
    const gates = [...this.grid.gates.values()];
    for (const g of gates) g.down = down;
    const result = { ok: true, unit, lever, gates, down };
    this.emit('lever', result);
    if (gates.length) this.noise(gates[0], 4);
    this.updateAwareness();
    return result;
  }

  /** `unit` walks onto burning coals: BURN_DAMAGE, credited to whoever tipped them. */
  burn(unit) {
    const k = key(unit.x, unit.z);
    const fire = this.fire.find((f) => f.tiles.has(k));
    unit.burnTurn = this.turnId();
    const roll = rollExpr(BURN_DAMAGE, { rng: this.rng });
    this.cause = 'burning coals';
    this.via = 'fire';
    const result = { unit, roll, damage: roll.total };
    this.emit('burn', result);
    this.applyDamage(unit, roll.total, unit.team === 'monsters' ? fire?.by ?? null : null);
    return result;
  }

  /** At the end of `unit`'s turn: coals it tipped (or a fallen tipper's) burn lower, and go out. */
  coolCoals(unit) {
    if (!this.fire?.length) return;
    const before = this.fire.length;
    for (const f of this.fire) if (f.by && (f.by === unit || !f.by.alive)) f.turns--; // a room's own fire (rules 15) burns on
    this.fire = this.fire.filter((f) => f.turns > 0);
    if (this.fire.length !== before) this.emit('coals', { tiles: this.burningTiles(), out: true });
  }

  // --- object interaction -----------------------------------------------------
  chestProblem(unit, x, z) {
    const c = this.grid.chests.get(key(x, z));
    if (!c) return 'Nothing to open here';
    if (unit.team !== 'heroes') return 'Only heroes loot chests';
    if (c.opened) return 'The chest is empty';
    if (gridDistance(unit, c) > 1) return 'Move next to the chest to open it';
    if (unit.interacted) return 'Already interacted with something this turn';
    return null;
  }

  /** Free object interaction: open an adjacent chest and take what's inside. */
  openChest(unit, x, z) {
    const problem = this.chestProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    const c = this.grid.chests.get(key(x, z));
    unit.interacted = true;
    if (c.mimic) return this.springMimic(unit, c);
    c.opened = true;
    const loot = c.loot.splice(0);
    const scrolls = [];
    for (const item of loot) {
      if (item === 'potion') unit.potions++;
      else if (ITEMS[item]?.kind === 'scroll') scrolls.push({ item, to: this.takeScroll(unit, item) });
      else this.found.push(item);
    }
    const result = { ok: true, unit, chest: c, loot, ...(scrolls.length && { scrolls }) };
    this.emit('chest', result);
    return result;
  }

  /**
   * The "chest" was a mimic. It joins the fight right after the hero who touched it and
   * bites at once, with advantage unless someone had already seen through it (Keen Eyes).
   */
  springMimic(unit, c) {
    this.grid.chests.delete(key(c.x, c.z));
    const mimic = this.toughen(createUnit('m', c.x, c.z));
    this.addUnit(mimic, unit);
    const result = { ok: true, unit, chest: c, loot: [], mimic, bite: null };
    this.emit('mimic', result);
    result.bite = this.attack(mimic, unit, mimic.attacks[0], { ambush: !c.suspected });
    return result;
  }

  // --- attacks ------------------------------------------------------------
  /** Returns a reason string if the attack is not allowed, else null. */
  attackProblem(attacker, target, attack, { opportunity = false } = {}) {
    if (this.over) return 'The battle is over';
    if (opportunity ? attacker.reactionUsed : !this.canAttack(attacker) && !this.bonusStrike(attacker, attack)) {
      if (!opportunity && attacker.strikes > 0) return 'Flurry of Blows: unarmed strikes only';
      if (!opportunity && this.bonusStrike(attacker)) return attacker.raging ? 'Frenzy: a melee weapon only' : 'Martial Arts: an unarmed strike only';
      return opportunity ? 'Reaction already used' : 'Action already used this turn';
    }
    if (!opportunity && attacker.turned) return 'Turned: can only flee';
    if (!opportunity && attacker.actionUsed && attacker.extraAttackWith && attack.name !== attacker.extraAttackWith) {
      return `Only ${attacker.extraAttackWith} fires again`;
    }
    if (!target?.alive) return 'No valid target';
    if (target.team === attacker.team) return 'That is an ally';
    if (attacker.spent?.[attack.name]) return `${attack.name} hasn't recharged`;
    if (attack.net && attacker.netTurn === this.turnId()) return 'A net only once a turn';
    if (target.hidden && target.team === 'monsters') return `${target.name} is hidden: Search to find it`;
    const d = gridDistance(attacker, target);
    const highReach = this.rules >= 23 && attack.reach > 1 && this.highGroundDiff(attacker, target) > 0 ? 2 : 0;
    const far = (this.rules >= 2 ? longReach(attack) : attack.reach) + highReach;
    if (d > far) return `Out of range (${d * 5} ft, ${attack.name} reaches ${far * 5} ft${far > attack.reach ? ' at long range' : ''})`;
    if (isMelee(attack) && !this.reachesAcross(attacker, target)) return 'Too far above or below to reach';
    if (d > 1 && this.grid.lineOfSight(attacker.x, attacker.z, target.x, target.z) && this.fogBlocks(attacker, target)) return 'The fog hides it';
    if (d > 1 && !this.grid.lineOfSight(attacker.x, attacker.z, target.x, target.z)) {
      const lower = this.grid.lower;
      if (lower.size && lower.has(key(attacker.x, attacker.z)) !== lower.has(key(target.x, target.z))) return 'On the other floor: take the stairs first';
      return 'No line of sight';
    }
    return null;
  }

  /** First listed attack that can legally hit the target, or null. */
  bestAttack(attacker, target) {
    return attacker.attacks.find((a) => !this.attackProblem(attacker, target, a)) ?? null;
  }

  /** An ally of the attacker stands on the opposite side of the target. */
  isFlanking(attacker, target) {
    if (gridDistance(attacker, target) !== 1) return false;
    const ox = target.x - (attacker.x - target.x);
    const oz = target.z - (attacker.z - target.z);
    return this.alliesOf(attacker).some((a) => a.x === ox && a.z === oz);
  }

  /** Another ally of the attacker is right next to the target. */
  allyNextTo(attacker, target) {
    return this.alliesOf(attacker).some((a) => gridDistance(a, target) <= 1);
  }

  /** Advantage / disadvantage sources for an attack. They cancel out (5e). */
  attackMods(attacker, target, attack, { opportunity = false, ambush = false } = {}) {
    const adv = [];
    const dis = [];
    if (ambush) adv.push('ambush');
    if (attack.reach > 1 && this.isAdjacentToEnemy(attacker)) dis.push('enemy adjacent');
    const highReach = this.rules >= 23 && attack.reach > 1 && this.highGroundDiff(attacker, target) > 0 ? 2 : 0;
    if (this.rules >= 2 && attack.reach > 1 && gridDistance(attacker, target) > attack.reach + highReach) dis.push('long range');
    if (target.dodging) dis.push('target is dodging');
    if (attacker.clumsyMultiattack && attacker.actionUsed && !opportunity) dis.push('second attack');
    if (this.has(attacker, 'prone')) dis.push('prone');
    if (this.has(target, 'prone')) {
      if (gridDistance(attacker, target) <= 1) adv.push('target prone');
      else dis.push('target prone');
    }
    if (this.has(attacker, 'poisoned')) dis.push('poisoned');
    if (this.has(attacker, 'mocked')) dis.push('mocked');
    if (this.has(attacker, 'blinded')) dis.push('blinded');
    if (this.has(target, 'blinded')) adv.push('target blinded');
    if (attacker.undead && this.lanternLit(target)) dis.push('lantern');
    if (attacker.invisibleFrom) adv.push('invisible');
    if (target.invisibleFrom) dis.push('target invisible');
    if (this.has(attacker, 'restrained')) dis.push('restrained');
    if (attacker.exhaustion >= 3) dis.push('exhausted'); // rules 15
    if (this.has(target, 'restrained')) adv.push('target restrained');
    if (this.has(target, 'paralyzed')) adv.push('target paralyzed');
    if (this.has(target, 'stunned')) adv.push('target stunned');
    if (this.has(target, 'petrified')) adv.push('target petrified');
    if (attacker.reckless && !opportunity && isMelee(attack) && attack.stat === 'str') adv.push('reckless');
    if (target.reckless) adv.push('target is reckless');
    const fear = this.fearSource(attacker);
    if (fear && this.inSight(attacker, fear, 99)) dis.push('frightened');
    if (attack.reach === 1 && this.isFlanking(attacker, target)) adv.push('flanking');
    if (attacker.passives.includes('packTactics') && this.allyNextTo(attacker, target)) adv.push('pack tactics');
    if (opportunity && target.passives.includes('escapeTheHorde')) dis.push('escape the horde');
    if (target.turned) adv.push('target is fleeing');
    const helper = this.helperFor(attacker, target);
    if (helper) adv.push(`help from ${helper.name}`);
    else if (this.owlFor(attacker, target)) adv.push('the owl');
    if (target.asleep) adv.push('asleep');
    else if (target.unaware) adv.push('unaware');
    if (attacker.hidden && !opportunity) adv.push('hidden');
    if (target.hidden) dis.push('target hidden');
    if (this.dark.size && attacker.team === 'heroes' && this.dim(target.x, target.z)) dis.push('in the dark');
    if (this.has(attacker, 'pit') && !this.has(target, 'pit')) dis.push('in a pit');
    if (this.has(target, 'pit') && gridDistance(attacker, target) > 1) dis.push('target in a pit');
    if (this.sandstorm && this.sandstorm === this.round && attack.reach > 1 && gridDistance(attacker, target) > 1) dis.push('sandstorm');
    if (this.high?.size && attack.reach > 1 && gridDistance(attacker, target) > 1
      && (this.rules >= 12 ? this.grid.heightAt(attacker.x, attacker.z) > this.grid.heightAt(target.x, target.z) // rules 12: any step lower
        : this.high.has(key(attacker.x, attacker.z)) && !this.high.has(key(target.x, target.z)))) adv.push('high ground');
    const mode = adv.length && !dis.length ? 'adv' : dis.length && !adv.length ? 'dis' : 'normal';
    return { adv, dis, mode };
  }

  /**
   * Rules 11: the ally of `target` whose Protection (a fighting style) can take its reaction to
   * put `attacker`'s attack at disadvantage: next to the target, up and able, and seeing the attacker.
   */
  protector(attacker, target) {
    return this.alliesOf(target).find((h) => h.passives.includes('protection') && !h.reactionUsed && h.hp > 0
      && gridDistance(h, target) <= 1 && !['paralyzed', 'stunned', 'petrified', 'engulfed', 'pit'].some((c) => this.has(h, c))
      && this.inSight(h, attacker)) ?? null;
  }

  rollD20(mode) {
    const a = rollDice(1, 20, this.rng).total;
    if (mode === 'normal') return { d20: a, rolls: [a] };
    const b = rollDice(1, 20, this.rng).total;
    return { d20: mode === 'adv' ? Math.max(a, b) : Math.min(a, b), rolls: [a, b] };
  }

  /** Sneak Attack applies: once per turn, with advantage or an ally next to the target. */
  /**
   * Divine Smite: spends the lowest slot for 2d8 radiant, +1d8 per slot level above 1st
   * (5d8 at most), +1d8 against undead. Dice double on a crit. Disarms afterwards.
   */
  smite(attacker, target, crit) {
    const slot = this.spendSlot(attacker, 1);
    attacker.smiteArmed = false;
    const dice = Math.min(5, 1 + slot) + (target.undead ? 1 : 0);
    const roll = rollExpr(`${dice}d8`, { crit, rng: this.rng });
    return { slot, dice, total: roll.total, roll };
  }

  /** Why `unit` can't arm Divine Smite, or null. */
  smiteProblem(unit) {
    if (!unit.passives.includes('divineSmite')) return 'Unknown feature';
    if (this.over) return 'The battle is over';
    if (!unit.smiteArmed && !this.hasSlot(unit, 1)) return 'No spell slots left';
    return null;
  }

  /** Arm or disarm Divine Smite for the next melee hit (a free choice, not an action). */
  toggleSmite(unit) {
    const problem = this.smiteProblem(unit);
    if (problem) return { ok: false, reason: problem };
    unit.smiteArmed = !unit.smiteArmed;
    return { ok: true, armed: unit.smiteArmed };
  }

  /**
   * Attacks left after the first of the Attack action. A warlock's second beam comes only
   * with Eldritch Blast: opening with the dagger (or a shove) is the whole action.
   */
  followUps(attacker, attack) {
    if (attacker.extraAttackWith && attack?.name !== attacker.extraAttackWith) return 0;
    return (attacker.multiattack ?? attacker.extraAttack ?? 1) - 1;
  }

  /** Why `unit` can't arm Hellish Rebuke, or null. */
  rebukeProblem(unit) {
    if (!unit.passives.includes('hellishRebuke')) return 'Unknown feature';
    if (this.over) return 'The battle is over';
    if (!unit.rebukeArmed && !this.hasSlot(unit, 1)) return 'No spell slots left';
    return null;
  }

  /** Arm or disarm Hellish Rebuke for the next enemy that damages you (a free choice). */
  toggleRebuke(unit) {
    const problem = this.rebukeProblem(unit);
    if (problem) return { ok: false, reason: problem };
    unit.rebukeArmed = !unit.rebukeArmed;
    return { ok: true, armed: unit.rebukeArmed };
  }

  /**
   * Hellish Rebuke, armed: the warlock's reaction to being damaged by `foe` within 60 ft and
   * in sight. 2d10 fire, +1d10 per slot level above 1st, DEX save for half. Returns the
   * spell result (already emitted and applied), or null if it didn't go off.
   */
  rebuke(warlock, foe) {
    if (!warlock.rebukeArmed || !warlock.alive || warlock.reactionUsed || !foe?.alive) return null;
    if (foe.team === warlock.team || !this.hasSlot(warlock, 1)) return null;
    const d = gridDistance(warlock, foe);
    if (d > 12 || (d > 1 && !this.clearShot(warlock, foe))) return null;
    warlock.rebukeArmed = false;
    warlock.reactionUsed = true;
    const slot = this.spendSlot(warlock, 1);
    const dc = this.spellDC(warlock);
    const save = this.save(foe, 'dex', dc);
    const roll = rollExpr(`${1 + slot}d10`, { rng: this.rng });
    const damage = dexSaveDamage(foe, save.success, roll.total);
    const r = {
      ok: true, kind: 'spell', id: 'hellishRebuke', spell: SPELLS.hellishRebuke,
      caster: warlock, target: foe, slot, dc, save, roll, damage,
    };
    this.reveal(warlock, 'spell');
    this.emit('spell', r);
    this.applyDamage(foe, damage, warlock);
    return r;
  }

  /** What a hit by `attacker` on `target` with `attack` would cost it in barbs (0: none). */
  barbsAgainst(attacker, target, attack) {
    return target.elite === 'barbed' && isMelee(attack) && attacker.team !== target.team ? ELITE_BARBS : 0;
  }

  /**
   * A Barbed elite hit by a melee weapon: the attacker takes ELITE_BARBS piercing damage, no
   * roll (the killing blow too). Returns { unit, target, damage } (already emitted and applied), or null.
   */
  barbs(elite, foe, attack) {
    if (!foe?.alive || !this.barbsAgainst(foe, elite, attack)) return null;
    const r = { unit: elite, target: foe, damage: ELITE_BARBS };
    this.emit('barbs', r);
    this.cause = 'barbs';
    this.via = 'melee';
    this.applyDamage(foe, r.damage, elite);
    return r;
  }

  /** Hunter's Mark (weapon hits) or Hex (any hit) on this target: the extra roll, or null. */
  markDamage(attacker, target, attack, crit) {
    const m = attacker.mark;
    if (m?.id !== target.id) return null;
    const spell = m.spell ?? 'huntersMark';
    if (spell === 'huntersMark' && !isWeapon(attack)) return null;
    return { ...rollExpr(SPELLS[spell].damage, { crit, rng: this.rng }), spell };
  }

  /**
   * The odds of an attack before it's made, for the preview: `chance` to hit (cover counted, the
   * reactions that might turn it left out), and the damage a hit does, `min` to `max` (no crit).
   */
  attackOdds(attacker, target, attack) {
    const mods = this.attackMods(attacker, target, attack);
    const cover = this.coverBonus(attacker, target);
    const critOn = isWeapon(attack) && attacker.critRange ? attacker.critRange : 20;
    const highGround = this.highGroundDiff(attacker, target) > 0;
    const chance = hitChance(this.toHitBonus(attacker, attack, target), this.acOf(target) + cover, mods.mode, critOn);
    const dmg = attack.damage ? diceRange(attack.damage, this.damageBonus(attacker, attack)) : { min: 0, max: 0 };
    if (attack.damage && this.canSneak(attacker, target, mods)) {
      const n = attacker.sneakDice ?? 2;
      dmg.min += n;
      dmg.max += n * 6;
    }
    return { chance, cover, mods, highGround, ...dmg };
  }

  /** The chance `unit` fails a `stat` save against `dc`, for the preview (luck and inspiration left out). */
  saveOdds(unit, stat, dc) {
    if ((stat === 'str' || stat === 'dex') && this.has(unit, 'paralyzed')) return 1;
    const bonus = abilityMod(unit.stats[stat]) + (unit.saveBonus ?? 0) + this.auraBonus(unit);
    return failChance(bonus, dc, stat === 'dex' && this.has(unit, 'restrained') ? 'dis' : 'normal');
  }

  canSneak(attacker, target, mods) {
    if (!attacker.passives.includes('sneakAttack') || attacker.sneakUsed) return false;
    return mods.mode === 'adv' || (mods.mode === 'normal' && (this.allyNextTo(attacker, target) || this.alone(attacker)));
  }

  /** Rules 13, Lone Knife: a Nightblade with no other hero within 5 ft. */
  alone(unit) {
    return unit.passives.includes('loneKnife') && !this.alliesOf(unit).some((a) => gridDistance(a, unit) <= 1);
  }

  /** Rules 13, Grasp of the Deep: once a turn, pull `target` a tile toward `attacker` (by the push rules, mirrored). */
  deepGrasp(attacker, target) {
    if (!target.alive || target.huge || attacker.graspTurn === this.turnId()) return null;
    const behind = { x: target.x + Math.sign(target.x - attacker.x), z: target.z + Math.sign(target.z - attacker.z) };
    const to = this.pushTo(behind, target);
    if (to.why) return null;
    attacker.graspTurn = this.turnId();
    this.emit('pull', { attacker, target });
    const p = { from: { x: target.x, z: target.z }, to: { x: to.x, z: to.z }, fall: to.fall, burn: null, ...(to.tumble && { stair: to.tumble }), ...(to.crash && { crash: true }), ...(to.drop && { drop: true }) };
    this.pushed(target, attacker, to, p);
    return p;
  }

  /**
   * Rules 13, Shadow Step: once a room, a blow that takes a Deep warlock from half HP or more to
   * below it sends them to the free tile within 6 tiles (on their floor) farthest from `by`.
   */
  shadowStep(unit, by, hpBefore) {
    if (!unit.alive || !unit.passives?.includes('shadowStep') || unit.stepUsed) return null;
    const half = unit.maxHp / 2;
    if (!(hpBefore >= half && unit.hp < half)) return null;
    const lower = this.grid.lower.has(key(unit.x, unit.z));
    let best = null;
    for (let z = unit.z - 6; z <= unit.z + 6; z++) {
      for (let x = unit.x - 6; x <= unit.x + 6; x++) {
        if (gridDistance(unit, { x, z }) > 6 || !this.grid.inBounds(x, z) || this.grid.isSolid(x, z)) continue;
        if (this.grid.lower.has(key(x, z)) !== lower || this.unitAt(x, z) || !this.canEndOn(unit, x, z)) continue;
        const d = gridDistance(by, { x, z });
        if (!best || d > best.d) best = { x, z, d };
      }
    }
    if (!best) return null;
    unit.stepUsed = true;
    const out = { from: { x: unit.x, z: unit.z }, to: { x: best.x, z: best.z } };
    unit.x = best.x;
    unit.z = best.z;
    if (unit.grappledBy) this.letGo(unit.grappledBy, 'pushed');
    this.emit('shadowStep', { unit, ...out });
    return out;
  }

  /** A monk's technique: `target` saves or gains `condition`. Returns the save. */
  monkSave(target, stat, dc, condition, turns = Infinity) {
    const s = this.save(target, stat, dc);
    const immune = target.immune?.includes(condition);
    if (!s.success && !immune) this.addCondition(target, condition, { turns });
    return { stat, dc, d20: s.d20, total: s.total, success: s.success || !!immune, condition };
  }

  attack(attacker, target, attack, { opportunity = false, ambush = false, readied = false } = {}) {
    const problem = this.attackProblem(attacker, target, attack, { opportunity: opportunity || readied });
    if (problem) return { ok: false, reason: problem };
    // Act six: a charged breath weapon takes the place of the whole Attack action, at the first
    // foe it would strike within the breath's reach. A template field, so no AI change.
    if (attacker.breath && !opportunity && !readied && !attacker.actionUsed && !attacker.spent?.breath
        && gridDistance(attacker, target) <= attacker.breath.range) return this.breathe(attacker, target);

    const mods = this.attackMods(attacker, target, attack, { opportunity, ambush });
    // Rules 11: Protection, an ally's reaction, puts the attack at disadvantage.
    const guard = this.rules >= 11 && !mods.dis.length ? this.protector(attacker, target) : null;
    if (guard) {
      guard.reactionUsed = true;
      mods.dis.push(`${guard.name}’s Protection`);
      mods.mode = mods.adv.length ? 'normal' : 'dis';
    }
    this.useHelp(attacker, target);
    this.reveal(attacker, 'attack');
    let bonus = null; // a bonus-action strike: 'flurry' | 'martial' | 'frenzy'
    if (opportunity || readied) {
      attacker.reactionUsed = true;
    } else if (!attacker.actionUsed) {
      attacker.actionUsed = true;
      attacker.tookAttack = true;
      attacker.attacksLeft = this.followUps(attacker, attack);
    } else if (attacker.attacksLeft > 0) {
      attacker.attacksLeft--;
    } else {
      bonus = this.bonusStrike(attacker, attack);
      if (bonus === 'flurry') attacker.strikes--;
      else attacker.bonusUsed = true;
    }
    if (attack.recharge) (attacker.spent ??= {})[attack.name] = true;

    if (this.has(attacker, 'mocked')) this.removeCondition(attacker, 'mocked', 'used');
    const tandem = this.tandemBond(attacker, target);
    const highGround = this.highGroundDiff(attacker, target) > 0;
    const { d20, rolls } = this.rollD20(mods.mode);
    const toHit = this.toHitBonus(attacker, attack, target) + (tandem ? 1 : 0);
    let total = d20 + toHit;
    // Improved Critical: a fighter's weapon crits on 19 too.
    let crit = d20 >= (isWeapon(attack) && attacker.critRange ? attacker.critRange : 20);
    const fumble = d20 === 1;
    if (crit && this.tally(attacker)) this.tally(attacker).crits++;
    const cover = this.coverBonus(attacker, target);
    const ac = this.acOf(target) + cover;
    let hit = crit || (!fumble && total >= ac);

    // Bardic Inspiration turns a near miss; Cutting Words a near hit.
    let inspired = null;
    let cutting = null;
    if (!hit && !fumble) {
      inspired = this.useInspiration(attacker, ac - total);
      if (inspired) {
        total += inspired.total;
        hit = total >= ac;
      }
    } else if (hit && !crit) {
      cutting = this.cuttingWords(attacker, total - ac + 1);
      if (cutting) {
        total -= cutting.total;
        hit = total >= ac;
      }
    }

    // Shield: a reaction that turns a would-be hit into a miss.
    let shielded = false;
    let shieldSlot = null;
    if (hit && !crit && this.canShield(target) && total < ac + 5) {
      shieldSlot = this.castShield(target);
      shielded = true;
      hit = false;
    }
    // Paralysed: any hit from within 5 ft is a critical hit.
    if (hit && !crit && this.has(target, 'paralyzed') && gridDistance(attacker, target) <= 1) {
      crit = true;
      if (this.tally(attacker)) this.tally(attacker).crits++;
    }

    let damage = 0;
    let damageRoll = null;
    let sneak = null;
    let smite = null;
    let mark = null;
    let colossus = null;
    let strike = null;
    let charge = null;
    let martial = null;
    let coating = null;
    if (hit && attack.damage) { // a web hits for no damage: only its rider matters
      // A swarm's bites thin out once it's down to half its HP (SRD swarm of rats).
      const weak = attack.weak && this.rules >= 8 && attacker.hp <= attacker.maxHp / 2;
      damageRoll = rollExpr(weak ? attack.weak : attack.damage, { crit, rng: this.rng });
      // Rules 11: Great Weapon Fighting rerolls a melee weapon's 1s and 2s once.
      if (this.rules >= 11 && isMelee(attack) && attacker.passives.includes('greatWeapon')) {
        const { sides } = parseDice(attack.damage);
        const low = damageRoll.rolls.filter((r) => r <= 2).length;
        if (low) {
          damageRoll.rerolled = low;
          damageRoll.rolls = damageRoll.rolls.map((r) => (r <= 2 ? rollDice(1, sides, this.rng).total : r));
          damageRoll.total = damageRoll.rolls.reduce((a, b) => a + b, 0) + damageRoll.bonus;
        }
      }
      damage = Math.max(1, damageRoll.total + this.damageBonus(attacker, attack));
      if (this.canSneak(attacker, target, mods)) {
        attacker.sneakUsed = true;
        sneak = rollExpr(`${attacker.sneakDice ?? 2}d6`, { crit, rng: this.rng });
        damage += sneak.total;
      }
      if (attacker.smiteArmed && isMelee(attack) && this.hasSlot(attacker, 1)) {
        smite = this.smite(attacker, target, crit);
        damage += smite.total;
      }
      mark = this.markDamage(attacker, target, attack, crit);
      if (mark) damage += mark.total;
      // Colossus Slayer looks at the foe as the arrow lands, before this hit's damage.
      if (isWeapon(attack) && attacker.passives.includes('colossusSlayer') && !attacker.colossusUsed && target.hp < target.maxHp) {
        attacker.colossusUsed = true;
        colossus = rollExpr('1d8', { crit, rng: this.rng });
        damage += colossus.total;
      }
      // Divine Strike (Life Domain): +1d8 radiant on a weapon hit, once per turn.
      if (isWeapon(attack) && attacker.passives.includes('divineStrike') && !attacker.strikeUsed) {
        attacker.strikeUsed = true;
        strike = rollExpr('1d8', { crit, rng: this.rng });
        damage += strike.total;
      }
      // Charge (a minotaur's gore): the first hit on a turn it moved 2 tiles or more first.
      if (attack.charge && !opportunity && !readied && attacker === this.current && !attacker.chargeUsed && (attacker.startMoves ?? 0) - attacker.movesLeft >= 2) {
        attacker.chargeUsed = true;
        charge = rollExpr(attack.charge.damage, { crit, rng: this.rng });
        damage += charge.total;
      }
      // Rules 11: Martial Advantage (a hobgoblin): +2d6 once a turn with an ally of its next to the target.
      if (attacker.martial && this.rules >= 11 && !attacker.martialUsed && this.allyNextTo(attacker, target)) {
        attacker.martialUsed = true;
        martial = rollExpr(attacker.martial, { crit, rng: this.rng });
        damage += martial.total;
      }
      // Rules 24: active Weapon Coating (Frost / Venom / Spark Oil) adds 1d4 elemental damage.
      if (this.rules >= 24 && isWeapon(attack) && attacker.coating) {
        const coatRoll = rollExpr('1d4', { crit, rng: this.rng });
        damage += coatRoll.total;
        coating = { id: attacker.coating.id, roll: coatRoll };
      }
    }

    // Rage: half damage from weapon attacks.
    let resisted = false;
    if (hit && damage && (target.raging || (target.swarm && this.rules >= 8)) && isWeapon(attack)) { // a swarm shrugs off blades too
      resisted = true;
      damage = Math.floor(damage / 2);
    }
    // Rules 11: a shadow takes half damage from weapons that aren't magic, and double radiant.
    let shade = null;
    if (this.rules >= 11 && hit && damage && (target.mundaneResist || target.vulnerable === 'radiant')) {
      const radiant = (smite?.total ?? 0) + (strike?.total ?? 0);
      const halved = !!target.mundaneResist && isWeapon(attack) && !(attacker.weaponBonus > 0) && !attack.weapon;
      const burned = target.vulnerable === 'radiant' && radiant > 0;
      if (halved || burned) {
        damage = (halved ? Math.floor((damage - radiant) / 2) : damage - radiant) + radiant * (burned ? 2 : 1);
        shade = { halved, burned };
      }
    }
    // Deflect Missiles: a monk's reaction takes 1d10 + DEX + level off a ranged weapon hit.
    let deflect = null;
    if (hit && damage && isWeapon(attack) && attack.reach > 1 && target.alive && target.passives.includes('deflectMissiles') && !target.reactionUsed) {
      target.reactionUsed = true;
      deflect = rollExpr(`1d10+${abilityMod(target.stats.dex) + target.level}`, { rng: this.rng });
      damage = Math.max(0, damage - deflect.total);
    }
    // Rules 13, Still Mountain: the first weapon hit on the monk each fight does half damage.
    let steady = false;
    if (hit && damage && isWeapon(attack) && target.passives?.includes('stillMountain') && !target.steadied) {
      target.steadied = true;
      steady = true;
      damage = Math.floor(damage / 2);
    }
    // Uncanny Dodge: a reaction that halves an attack's damage. Saved for hits that matter.
    let uncanny = false;
    if (hit && damage && this.canUncannyDodge(target) && (damage >= 6 || damage >= target.hp)) {
      target.reactionUsed = true;
      uncanny = true;
      damage = Math.floor(damage / 2);
    }

    if (hit && damage && tandem) damage += 2;
    if (this.rules >= 17 && hit && damage && attacker.talents?.size && isWeapon(attack)) {
      if (attacker.talents.has('cleaveMomentum') && isMelee(attack) && this.enemiesOf(attacker).filter((e) => gridDistance(e, attacker) <= 1).length >= 2) damage += 2;
      if (attacker.talents.has('executioner') && target.hp <= target.maxHp / 2) damage += 3;
      if (attacker.talents.has('viperStrike') && target.hp < target.maxHp) damage += 2;
    }
    if (this.rules >= 25 && hit && crit && attacker.calling === 'oathbreaker') damage += 4;
    const result = {
      ok: true, kind: 'attack', attacker, target, attack, opportunity, readied,
      d20, rolls, mods, toHit, total, ac: this.acOf(target) + cover, cover,
      hit, crit, fumble, shielded, inspired, cutting, damage, damageRoll, sneak, smite, mark, colossus, strike, uncanny, rider: null, rebuke: null, barbs: null,
      bonus, resisted, deflect, stun: null, topple: null, charge, knock: null, thrown: null,
      ...(guard && { guard }), ...(martial && { martial }), ...(shade && { shade }), ...(steady && { steady }), ...(tandem && { tandem }), ...(highGround && { highGround }), ...(coating && { coating }),
    };
    this.emit('attack', result);
    if (shielded) {
      this.emit('spell', { ok: true, kind: 'spell', id: 'shield', spell: SPELLS.shield, caster: target, slot: shieldSlot });
    }
    if (attack.net) attacker.netTurn = this.turnId(); // thrown, hit or miss
    if (hit) {
      this.cause = attack.name;
      this.via = attack.reach === 1 ? 'melee' : 'ranged';
      this.blow = { crit, radiant: !!(smite || strike), reaction: opportunity ? 'opportunity' : readied ? 'readied' : null }; // what Undead Fortitude can't stand up to (and the recap's turning point)
      const hpBefore = target.hp;
      if (damage) this.applyDamage(target, damage, attacker);
      this.blow = null;
      if (this.rules >= 24 && coating) {
        if (coating.id === 'frost') {
          this.freezeWater(attacker, [{ x: target.x, z: target.z }]);
          if (target.alive) target.chilled = 1;
        } else if (coating.id === 'venom') {
          if (target.alive && !target.immune?.includes('poisoned')) {
            const vs = this.save(target, 'con', 13);
            coating.save = vs;
            if (!vs.success) this.addCondition(target, 'poisoned', { turns: 2, by: attacker, dc: 13 });
          }
        } else if (coating.id === 'spark') {
          this.electrifyWater(attacker, [{ x: target.x, z: target.z }], new Set([target.id]));
        }
        this.emit('coatingProc', { attacker, target, id: coating.id, roll: coating.roll, save: coating.save ?? null });
      }
      if (this.rules >= 23 && crit && damage > 0 && attacker.team === 'heroes' && target.team === 'monsters') {
        this.moraleShock(target, attacker, 'crit', 3);
      }
      if (this.rules >= 17 && damage && isMelee(attack) && target.alive && target.talents?.has('aegisRiposte') && attacker.alive) {
        this.cause = 'Aegis Riposte';
        this.applyDamage(attacker, 3, target);
      }
      if (this.rules >= 16 && (attack.projectile === 'fire' || attack.name === 'Fire Bolt')) {
        this.fireCombo(attacker, [{ x: target.x, z: target.z }], [target]);
      }
      // Rules 13: a Deep warlock's blast drags the foe in; a blow below half HP sends one stepping away.
      if (attack.projectile === 'eldritch' && attacker.passives.includes('deepGrasp')) result.pulled = this.deepGrasp(attacker, target);
      if (damage) result.shadowStep = this.shadowStep(target, attacker, hpBefore);
      // Rules 6: a melee weapon hit splits an ochre jelly.
      if (this.rules >= 6 && damage && target.splits && target.alive && attack.reach === 1 && isWeapon(attack)) result.split = this.split(target);
      result.rider = this.applyRider(attacker, target, attack.rider);
      if (result.rider) this.emit('rider', result);
      if (attack.net) result.netted = this.netCatch(attacker, target);
      // Rules 11: a shadow's touch drains Strength for the rest of the fight (never below 1).
      if (attack.drain && this.rules >= 11 && target.alive && target.stats?.[attack.drain.stat] > 1) {
        const { stat } = attack.drain;
        const roll = rollExpr(attack.drain.dice, { rng: this.rng });
        const from = target.stats[stat];
        target.stats[stat] = Math.max(1, from - roll.total);
        result.drain = { stat, roll, from, to: target.stats[stat] };
        this.emit('drain', result);
      }
      // A charge's gore knocks the target down unless it makes a STR save.
      if (charge && target.alive && !this.has(target, 'prone')) {
        result.knock = this.monkSave(target, 'str', attack.charge.dc, 'prone');
        // Rules 4: and it throws them back 5 ft (no second save).
        if (this.rules >= 4 && !result.knock.success && target.alive) result.thrown = this.throwBack(attacker, target, null);
      }
      // Rules 4: a gargoyle's claws throw a foe back once a turn, unless it makes a STR save.
      if (this.rules >= 4 && attack.throws && !result.thrown && target.alive && !attacker.threw && gridDistance(attacker, target) <= 1) {
        attacker.threw = true;
        result.thrown = this.throwBack(attacker, target, attack.throws.dc);
      }
      if (result.thrown) this.emit('throw', { attacker, target, ...result.thrown });
      // Rules 10: the charge shakes a cracked ceiling down over the charger.
      if (charge && this.rules >= 10 && attacker.alive) result.caveIns = this.shake([attacker], 1);
      // A monk's hit: Stunning Strike (armed, 1 ki) and Open Hand's push to the floor.
      const dc = 8 + attacker.prof + abilityMod(attacker.stats.wis);
      if (attacker.stunArmed && isMelee(attack) && attacker.ki > 0 && target.alive) {
        attacker.stunArmed = false;
        attacker.ki--;
        result.stun = this.monkSave(target, 'con', dc, 'stunned', 1);
      }
      if (bonus === 'flurry' && attacker.passives.includes('openHand') && target.alive && !this.has(target, 'prone')) {
        result.topple = this.monkSave(target, 'dex', dc, 'prone');
      }
      if (bonus === 'flurry' && attacker.passives.includes('ringingBlow') && target.alive) result.ringing = this.ringingBlow(attacker, target, dc);
      if (result.stun || result.topple || result.knock || result.ringing) this.emit('technique', result);
      if (damage) result.rebuke = this.rebuke(target, attacker);
      result.barbs = this.barbs(target, attacker, attack);
    }
    this.alert(target, 'hurt'); // a miss gives you away too
    this.noise(attacker);
    return result;
  }

  // --- giving a potion ---------------------------------------------------------
  /** Why `unit` can't pour a potion into `target`, or null. */
  feedProblem(unit, target) {
    if (this.over) return 'The battle is over';
    if (unit.team !== 'heroes') return 'Only heroes carry potions';
    if (!(unit.potions > 0)) return 'No potions left';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    const toss = this.rules >= 6 ? TOSS_RANGE : 1; // rules 6: toss it to an ally up to 15 ft away
    if (!(target?.alive || target?.dying) || target.team !== unit.team || target === unit) return toss > 1 ? 'Choose an ally within 15 ft' : 'Choose an ally next to you';
    const d = gridDistance(unit, target);
    if (d > toss) return toss > 1 ? 'Too far: 15 ft at most' : 'Must stand next to them';
    if (d > 1 && !this.inSight(unit, target)) return 'No clear throw';
    if (target.hp >= target.maxHp) return `${target.name} is at full HP`;
    if (this.has(target, 'rotting')) return `${target.name} is rotting: no healing takes`;
    return null;
  }

  /**
   * Pour one of `unit`'s potions into an ally next to it, or (rules 6) toss it to one up to
   * 15 ft away, who drinks it as it lands: 2d4 + 2 HP. Uses the action.
   */
  feedPotion(unit, target) {
    const problem = this.feedProblem(unit, target);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    unit.potions--;
    this.drunk++;
    const roll = rollExpr('2d4+2', { rng: this.rng });
    const healed = this.heal(target, roll.total, unit);
    const result = { ok: true, kind: 'feed', unit, target, roll, healed, ...(gridDistance(unit, target) > 1 && { thrown: true }) };
    this.emit('feed', result);
    return result;
  }

  // --- the pedlar's flasks and caltrops (rules 6) --------------------------------
  /** Why `unit` can't throw alchemist's fire at `target`, or null. */
  flaskProblem(unit, target) {
    if (this.over) return 'The battle is over';
    if (this.rules < 6) return 'This fight began before flasks';
    if (!(unit.flasks > 0)) return 'No flasks left';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (!target?.alive || target.team === unit.team) return 'Choose an enemy within 20 ft';
    if (target.hidden) return `${target.name} is hidden: Search to find it`;
    if (gridDistance(unit, target) > FLASK_RANGE) return 'Too far: 20 ft at most';
    if (!this.inSight(unit, target)) return 'No clear throw';
    return null;
  }

  /**
   * Alchemist's fire (the action): a ranged attack, DEX + proficiency against AC (cover
   * counts). A hit deals FLASK_DAMAGE fire and sets the target burning (see burnOn).
   */
  throwFlask(unit, target) {
    const problem = this.flaskProblem(unit, target);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    unit.flasks--;
    this.reveal(unit, 'attack');
    const throwing = { name: 'Alchemist’s fire', stat: 'flask', reach: FLASK_RANGE };
    const mods = this.attackMods(unit, target, throwing);
    const { d20, rolls } = this.rollD20(mods.mode);
    const bonus = abilityMod(unit.stats.dex) + unit.prof;
    const cover = this.coverBonus(unit, target);
    const ac = this.acOf(target) + cover;
    const crit = d20 === 20;
    const hit = crit || (d20 !== 1 && d20 + bonus >= ac);
    const roll = hit ? rollExpr(FLASK_DAMAGE, { crit, rng: this.rng }) : null;
    const result = { ok: true, kind: 'flask', unit, target, d20, rolls, mods, bonus, total: d20 + bonus, ac, cover, hit, crit, roll, damage: roll?.total ?? 0 };
    this.emit('flask', result);
    this.alert(target, 'hurt');
    if (hit) {
      this.cause = 'alchemist’s fire';
      this.via = 'ranged';
      this.applyDamage(target, roll.total, unit);
      if (target.alive) this.addCondition(target, 'burning', { by: unit, dc: FLASK_DC });
      this.fireCombo(unit, [{ x: target.x, z: target.z }], [target]);
    }
    this.noise(unit);
    this.updateAwareness();
    return result;
  }

  /** Why `unit` can't scatter caltrops on (x, z), or null. */
  caltropProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 6) return 'This fight began before caltrops';
    if (!(unit.caltrops > 0)) return 'No caltrops left';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.grid.closedDoorAt(x, z)) return 'Pick an open floor tile';
    if (this.grid.links.has(key(x, z))) return 'Not on a stair';
    if (this.caltropsAt(x, z)) return 'Caltrops lie there already';
    if (gridDistance(unit, { x, z }) > CALTROP_RANGE) return 'Too far: 10 ft at most';
    if (!this.grid.lineOfSight(unit.x, unit.z, x, z)) return 'No clear throw';
    return null;
  }

  /** The caltrops on (x, z), if any. */
  caltropsAt(x, z) {
    return this.caltropTiles?.get(key(x, z)) ?? null;
  }

  /**
   * Caltrops (the action): a bag of spikes spread over one tile within 10 ft, for the rest of
   * the fight. Whoever walks onto them (a flier skims over) makes a DEX save or takes 1
   * piercing and stops there (see stepOnCaltrops); the party walks round them.
   */
  scatterCaltrops(unit, x, z) {
    const problem = this.caltropProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    unit.caltrops--;
    (this.caltropTiles ??= new Map()).set(key(x, z), { x, z, by: unit });
    const result = { ok: true, kind: 'caltrops', unit, x, z };
    this.emit('caltrops', result);
    this.updateAwareness();
    return result;
  }

  /** `unit` steps onto caltrops: a DEX save, or 1 piercing and its move ends. */
  stepOnCaltrops(unit) {
    const c = this.caltropsAt(unit.x, unit.z);
    const s = this.save(unit, 'dex', CALTROP_DC);
    const result = { unit, d20: s.d20, total: s.total, dc: CALTROP_DC, success: s.success, damage: s.success ? 0 : 1 };
    this.emit('caltropStep', result);
    if (!s.success) {
      this.cause = 'caltrops';
      this.via = 'trap';
      this.applyDamage(unit, 1, unit.team === 'monsters' ? c?.by ?? null : null);
      if (unit.alive) unit.movesLeft = 0;
    }
    return result;
  }

  // --- rules 13: a Trapper's snares and net ------------------------------------
  /** The DC to break out of a Trapper's snare: the spell DC, +2 with Net (level 6). */
  snareDC(unit) {
    return this.spellDC(unit) + (unit.passives.includes('netter') ? 2 : 0);
  }

  /** Why `unit` can't rig a snare on (x, z), or null. */
  snareProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (!unit.passives.includes('snare')) return 'Only a Trapper of level 5 sets snares';
    if ((unit.snares ?? 0) >= SNARES) return 'No snares left this fight';
    if (unit.bonusUsed) return 'Bonus action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (gridDistance(unit, { x, z }) !== 1) return 'Pick a tile next to you';
    if (!this.grid.inBounds(x, z) || this.grid.isSolid(x, z) || this.grid.closedDoorAt(x, z) || this.grid.links.has(key(x, z))) return 'Pick an open floor tile';
    const trap = this.grid.traps.get(key(x, z));
    if ((trap && (!trap.sprung || trap.pit)) || this.unitAt(x, z) || this.caltropsAt(x, z)) return 'Pick a free tile';
    return null;
  }

  /** Snare (a bonus action, SNARES a fight): a hidden trap beside the ranger that only monsters spring. */
  setSnare(unit, x, z) {
    const problem = this.snareProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.bonusUsed = true;
    unit.snares = (unit.snares ?? 0) + 1;
    const trap = { x, z, revealed: true, rigged: true, snare: { by: unit, dc: this.snareDC(unit) } };
    this.grid.traps.set(key(x, z), trap);
    const result = { ok: true, kind: 'snare', unit, x, z, trap, left: SNARES - unit.snares };
    this.emit('snare', result);
    return result;
  }

  /** A monster steps into a snare: restrained until a STR save at the end of one of its turns. */
  catchInSnare(trap, unit) {
    trap.sprung = true;
    const { by, dc } = trap.snare;
    this.ensnare(unit, by, dc);
    const result = { trap, unit, snare: true, by, dc, held: this.has(unit, 'restrained'), damage: 0 };
    this.emit('trap', result);
    return result;
  }

  /** A net that hits holds a Large or smaller foe the same way, once a turn. */
  netCatch(attacker, target) {
    if (!target.alive || target.huge) return false;
    this.ensnare(target, attacker, this.spellDC(attacker));
    const caught = this.has(target, 'restrained');
    this.emit('net', { attacker, target, caught, dc: this.spellDC(attacker) });
    return caught;
  }

  ensnare(unit, by, dc) {
    if (!unit.alive) return;
    this.addCondition(unit, 'restrained', { by, dc });
    const c = unit.conditions.restrained;
    if (c) Object.assign(c, { by, dc, escape: true });
  }

  // --- light and smashing (rules 7) -----------------------------------------
  /**
   * Why `unit` can't light (x, z): a torch thrown (spell false: a bonus action, once a fight,
   * 20 ft) or the Light cantrip (an action, 30 ft, Wizards, Clerics, Sorcerers and Bards).
   */
  lightProblem(unit, x, z, spell = false) {
    if (this.over) return 'The battle is over';
    if (this.rules < 7) return 'This fight began before torches';
    if (unit.team !== 'heroes') return 'Only heroes carry light';
    if (!this.dark.size) return 'Nothing here needs light';
    if (unit.turned) return 'Turned: can only flee';
    if (spell) {
      if (!LIGHT_CLASSES.includes(unit.cls)) return `${unit.name} doesn’t know Light`;
      if (unit.actionUsed) return 'Action already used this turn';
    } else {
      if (unit.torchThrown) return 'Your torch is thrown already';
      if (unit.bonusUsed) return 'Bonus action already used this turn';
    }
    if (!this.grid.inBounds(x, z) || this.grid.isWall(x, z)) return 'Pick a floor tile';
    if (gridDistance(unit, { x, z }) > (spell ? LIGHT_RANGE : TORCH_THROW)) return spell ? 'Too far: 30 ft at most' : 'Too far: 20 ft at most';
    if (!this.grid.lineOfSight(unit.x, unit.z, x, z)) return 'No clear throw';
    return null;
  }

  /** Throw a torch, or cast Light, onto (x, z): it lights the tiles around it for the fight. */
  lightTile(unit, x, z, spell = false) {
    const problem = this.lightProblem(unit, x, z, spell);
    if (problem) return { ok: false, reason: problem };
    if (spell) unit.actionUsed = true;
    else { unit.bonusUsed = true; unit.torchThrown = true; }
    const lamp = { x, z, r: spell ? LIGHT_RADIUS : TORCH };
    this.lamps.push(lamp);
    const result = { ok: true, kind: spell ? 'light' : 'torch', unit, x, z, radius: lamp.r, spell };
    this.emit('light', result);
    this.updateAwareness();
    return result;
  }

  /** Why `unit` can't smash the barrel or crate on (x, z), or null. */
  smashProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 7) return 'This fight began before smashing';
    if (unit.team !== 'heroes') return 'Only heroes smash';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    const prop = this.grid.props.get(key(x, z));
    if (!prop || !PROP_HP[prop.kind]) return 'Pick a barrel or crate';
    if (gridDistance(unit, prop) > 1) return 'Must stand next to it';
    if (!this.smashWeapon(unit)) return 'No melee weapon';
    return null;
  }

  smashWeapon(unit) {
    return unit.attacks.find((a) => a.reach === 1) ?? null;
  }

  /**
   * Smash (the action): a barrel (5 HP) or crate (8 HP) next to you takes your melee weapon's
   * damage (it always hits). At 0 it breaks and the tile is open floor: no cover, no hiding.
   */
  smash(unit, x, z) {
    const problem = this.smashProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    this.reveal(unit, 'attack');
    const k = key(x, z);
    const prop = this.grid.props.get(k);
    const weapon = this.smashWeapon(unit);
    const roll = rollExpr(weapon.damage, { rng: this.rng });
    const damage = Math.max(1, roll.total + (weapon.addMod === false ? 0 : abilityMod(unit.stats[weapon.stat])));
    prop.hp = unit.passives.includes('crush') ? 0 : (prop.hp ?? PROP_HP[prop.kind]) - damage; // rules 13: a Breaker's blow
    const broken = prop.hp <= 0;
    if (broken) {
      if (prop.kind === 'keg' && this.rules >= 16) {
        const result = { ok: true, kind: 'smash', unit, x, z, prop: prop.kind, weapon, roll, damage, hp: 0, broken: true };
        this.emit('smash', result);
        this.detonateKeg(unit, x, z);
        this.updateAwareness();
        return result;
      }
      this.grid.props.delete(k);
    }
    const result = { ok: true, kind: 'smash', unit, x, z, prop: prop.kind, weapon, roll, damage, hp: Math.max(0, prop.hp), broken };
    this.emit('smash', result);
    this.noise(unit);
    this.updateAwareness();
    return result;
  }

  // --- doors and traps (rules 8) ---------------------------------------------
  /** The door next to `unit` at (x, z) that it could shut and bar, or why not. */
  // --- rules 9: gongs, waves, prisoners, the owl, secret doors and the cult fanatic -------
  /** The free tile nearest `at` within `maxR` tiles (ring by ring, in reading order), or null. */
  freeNear(at, maxR, ok = () => true, center = false) {
    const free = (x, z) => !this.grid.isSolid(x, z) && ok(x, z)
      && !this.units.some((u) => (u.alive || u.dying) && u.x === x && u.z === z);
    if (center && free(at.x, at.z)) return { x: at.x, z: at.z };
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(at.x + dx, at.z + dz)) return { x: at.x + dx, z: at.z + dz };
        }
      }
    }
    return null;
  }

  /**
   * As `u`'s turn starts: its owl's distraction ends; a monster that knows the party is here
   * swats at an owl beside it, rings the gong it stands by, or calls up a skeleton.
   */
  turnStarts(u) {
    if (u.familiar) {
      u.owlUsed = false;
      for (const o of this.units) if (o.owlHelp === u.id) o.owlHelp = null;
    }
    if (this.rules >= 16 && this.pacts?.has('staticAura') && u.team === 'heroes' && u.alive && !u.servant) {
      const adj = this.enemiesOf(u).filter((e) => gridDistance(e, u) === 1);
      if (adj.length) {
        const hits = adj.map((unit) => ({ unit, damage: 3 }));
        this.emit('elemental', { kind: 'staticAura', unit: u, hits });
        this.cause = 'Storm Conduit';
        this.via = 'spell';
        for (const h of hits) this.applyDamage(h.unit, h.damage, u);
      }
    }
    if (u.team !== 'monsters' || !u.alive || u.unaware || u.turned) return;
    if (this.has(u, 'paralyzed') || this.has(u, 'stunned') || this.has(u, 'petrified')) return;
    for (const h of this.units) {
      const owl = h.team === 'heroes' && h.familiar;
      if (!owl?.alive || gridDistance(u, owl) > 1) continue;
      const attack = u.attacks.find((a) => a.reach === 1 && a.damage) ?? u.attacks[0];
      const d20 = rollDice(1, 20, this.rng).total;
      const total = d20 + this.toHitBonus(u, attack);
      const hit = d20 === 20 || (d20 !== 1 && total >= OWL_AC);
      if (hit) {
        owl.alive = false;
        for (const o of this.units) if (o.owlHelp === h.id) o.owlHelp = null;
      }
      this.emit('owlSwat', { unit: u, master: h, attack, d20, total, ac: OWL_AC, hit });
    }
    if (u.ringer && this.gong && !this.gong.rung && !u.actionUsed && gridDistance(u, this.gong) <= 1) this.ringGong(u);
    else if (u.summons && !u.actionUsed && this.units.filter((c) => c.alive && c.summonedBy === u.id).length < u.summons) this.summon(u);
  }

  // --- rules 10: lair actions, pits, cave-ins, Grease, scrolls and Counterspell ---------------
  /**
   * A boss's lair acts as a round begins (initiative 20), once it knows the party is here:
   * Morvath's grasping hands restrain the nearest hero (STR save), every other round Nekhet's
   * sandstorm puts every ranged attack that round at disadvantage and Tharok's labyrinth shakes
   * (each hero a DEX save or prone).
   */
  lairAction(u) {
    const result = { unit: u, kind: u.lair, saves: [] };
    const heroes = this.living('heroes').filter((h) => !h.dying);
    if (u.lair === 'hands') {
      const h = heroes.filter((o) => !this.has(o, 'restrained') && gridDistance(o, u) <= 12)
        .sort((a, b) => gridDistance(a, u) - gridDistance(b, u) || a.id - b.id)[0];
      if (!h) return null;
      const s = { ...this.save(h, 'str', LAIR_DC.hands), dc: LAIR_DC.hands };
      result.saves.push(s);
      this.emit('lair', result);
      if (!s.success) this.addCondition(h, 'restrained', { turns: 1, by: u });
    } else if (u.lair === 'sandstorm') {
      if (this.round % 2) return null;
      this.sandstorm = this.round;
      this.emit('lair', result);
    } else if (u.lair === 'quake') {
      if (this.round % 2) return null;
      result.saves = heroes.filter((h) => !h.flies).map((h) => ({ ...this.save(h, 'dex', LAIR_DC.quake), dc: LAIR_DC.quake }));
      this.emit('lair', result);
      for (const s of result.saves) if (!s.success) this.addCondition(s.unit, 'prone', { by: u });
    } else if (u.lair === 'icefall') {
      // Act six: ice breaks from Skarnvald's roof over up to three heroes she can see, nearest first.
      if (this.round % 2) return null;
      const under = heroes.filter((h) => this.inSight(u, h)).sort((a, b) => gridDistance(a, u) - gridDistance(b, u) || a.id - b.id).slice(0, ICEFALL_TARGETS);
      if (!under.length) return null;
      result.roll = rollExpr(ICEFALL_DAMAGE, { rng: this.rng });
      result.saves = this.areaSaves(under, LAIR_DC.icefall, result.roll.total).map((s) => ({ ...s, dc: LAIR_DC.icefall }));
      this.emit('lair', result);
      this.cause = 'falling ice';
      this.via = 'lair';
      for (const s of result.saves) this.applyDamage(s.unit, s.damage, u);
    } else return null;
    return result;
  }

  /**
   * A breath weapon (a template's `breath`: { name, save, dc, damage, range, recharge }): a cone
   * toward `target`, every foe in it saving for half; it spares the breather's own side (a house
   * rule). It can bring a cracked ceiling down on top (the Icefall's icicles).
   */
  breathe(u, target) {
    const b = u.breath;
    u.actionUsed = true;
    u.tookAttack = true;
    u.attacksLeft = 0;
    (u.spent ??= {}).breath = true;
    this.reveal(u, 'attack');
    const dir = directionTo(u, target);
    const tiles = coneTiles(this.grid, u, dir, b.range);
    if (!tiles.some((t) => t.x === target.x && t.z === target.z)) tiles.push({ x: target.x, z: target.z }); // off the cone's eight lines
    const roll = rollExpr(b.damage, { rng: this.rng });
    const victims = tiles.map((t) => this.unitAt(t.x, t.z)).filter((v) => v?.alive && v.team !== u.team);
    const result = { ok: true, breath: b, attacker: u, target, dir, tiles, roll, dc: b.dc, saves: this.areaSaves(victims, b.dc, roll.total, b.save) };
    this.emit('breath', result);
    this.cause = b.name;
    this.via = 'breath';
    for (const s of result.saves) {
      this.applyDamage(s.unit, s.damage, u);
      this.alert(s.unit, 'hurt');
    }
    if (u.alive) result.caveIns = this.shake(tiles);
    this.noise(u, 6);
    return result;
  }

  /** A pit trap gives way under `unit`: a DEX save catches the edge; else it falls in, hurt and prone. */
  fallInPit(trap, unit) {
    trap.sprung = true;
    trap.revealed = true;
    const { d20, total, success } = this.save(unit, 'dex', PIT_DC);
    const roll = success ? null : rollExpr(PIT_DAMAGE, { rng: this.rng });
    const result = { trap, unit, pit: true, d20, total, dc: PIT_DC, success, roll, damage: roll?.total ?? 0, prone: !success };
    this.emit('trap', result);
    if (success) return result;
    this.cause = 'a pit';
    this.via = 'trap';
    this.applyDamage(unit, result.damage, null);
    if (unit.alive) {
      this.addCondition(unit, 'pit');
      this.addCondition(unit, 'prone');
      unit.movesLeft = 0;
    }
    return result;
  }

  /** As its turn starts, a creature in a pit climbs out with a STR check (half its movement), or stays. */
  climbOut(u) {
    const trap = this.grid.traps.get(key(u.x, u.z));
    if (!trap?.pit) { this.removeCondition(u, 'pit', 'moved'); return null; } // pushed or teleported out
    const d20 = rollDice(1, 20, this.rng).total;
    const total = d20 + abilityMod(u.stats.str);
    const success = total >= CLIMB_DC;
    const result = { unit: u, d20, total, dc: CLIMB_DC, success };
    this.emit('climb', result);
    if (success) {
      this.removeCondition(u, 'pit', 'climb');
      u.movesLeft = Math.min(u.movesLeft, Math.floor(u.speed / 2));
    } else u.movesLeft = 0;
    return result;
  }

  /** Is the tile `at` slick underfoot for `unit`: Grease, or black ice it can't walk on? */
  slippery(unit, at) {
    const k = key(at.x, at.z);
    return this.grease.has(k) || (this.frozen.has(k) && !unit.icewalk);
  }

  /** `unit` walks onto Grease or black ice: a DEX save against the caster's DC (ICE_DC on ice), or it falls and stops there. */
  slip(unit) {
    const k = key(unit.x, unit.z);
    const ice = !this.grease.has(k);
    const dc = ice ? ICE_DC : this.grease.get(k);
    const s = this.save(unit, 'dex', dc);
    const result = { unit, d20: s.d20, total: s.total, dc, success: s.success, ice };
    this.emit('slip', result);
    if (!s.success) this.addCondition(unit, 'prone');
    return result;
  }

  /** Bring down every cracked ceiling within `reach` of any of `spots` (rules 10); the cave-ins, or null. */
  shake(spots, reach = 0) {
    if (!this.ceilings.size) return null;
    const down = [...this.ceilings.values()].filter((c) => !c.fallen && spots.some((p) => gridDistance(p, c) <= reach));
    const out = down.map((c) => this.caveIn(c)).filter(Boolean);
    return out.length ? out : null;
  }

  /**
   * Rules 15: the room changes as the rounds go by. A blaze (level.blaze) catches on its round and
   * burns for the rest of the fight, burning whoever stands there; a cracked ceiling with a round
   * (level.ceilings' third number) creaks the round before and comes down on its round.
   */
  roomShifts() {
    const lit = [];
    for (const [round, x0, z0, x1, z1] of this.blaze) {
      if (round !== this.round) continue;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!this.grid.isSolid(x, z)) lit.push({ x, z });
    }
    if (lit.length) {
      (this.fire ??= []).push({ by: null, turns: Infinity, room: true, tiles: new Set(lit.map((t) => key(t.x, t.z))) });
      const result = { tiles: lit, burns: [] };
      this.emit('blaze', result);
      for (const u of this.units.filter((o) => o.alive && !o.corpse && !o.flies && lit.some((t) => t.x === o.x && t.z === o.z))) {
        result.burns.push(this.burn(u));
        if (this.over) return;
      }
      this.noise(lit[0], 4);
    }
    const creaks = [...this.ceilings.values()].filter((c) => !c.fallen && c.falls === this.round + 1);
    if (creaks.length) this.emit('creak', { ceilings: creaks });
    const due = [...this.ceilings.values()].filter((c) => !c.fallen && c.falls && c.falls <= this.round);
    const caveIns = due.map((c) => this.caveIn(c)).filter(Boolean);
    if (caveIns.length) this.emit('collapse', { caveIns });
    if (lit.length || caveIns.length) this.updateAwareness();
  }

  /** A cracked ceiling falls: CAVE_DAMAGE on everyone within 5 ft (DEX save for half, prone on a failure); rubble after. */
  caveIn(c) {
    if (c.fallen || this.over) return null;
    c.fallen = true;
    const tiles = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = c.x + dx;
        const z = c.z + dz;
        if (!this.grid.isSolid(x, z)) tiles.push({ x, z });
      }
    }
    const roll = rollExpr(CAVE_DAMAGE, { rng: this.rng });
    const victims = tiles.map((t) => this.unitAt(t.x, t.z)).filter((v) => v?.alive);
    const result = { x: c.x, z: c.z, tiles, roll, dc: CAVE_DC, saves: this.areaSaves(victims, CAVE_DC, roll.total) };
    for (const t of tiles) this.rubble.add(key(t.x, t.z));
    this.emit('caveIn', result);
    this.cause = 'a cave-in';
    this.via = 'trap';
    for (const sv of result.saves) {
      this.applyDamage(sv.unit, sv.damage, null);
      if (!sv.success && sv.unit.alive) this.addCondition(sv.unit, 'prone');
      if (this.over) break;
    }
    this.noise(c, 8);
    this.updateAwareness();
    return result;
  }

  /** A scroll from a chest: the opener keeps it if they can read it, else the reader carrying fewest (else the opener). */
  takeScroll(opener, item) {
    const readers = this.living('heroes').filter((h) => readsScroll(h.code, item));
    const to = readers.includes(opener) ? opener
      : readers.reduce((a, b) => (!a || (b.scrolls?.length ?? 0) < (a.scrolls?.length ?? 0) ? b : a), null) ?? opener;
    (to.scrolls ??= []).push(item);
    return to;
  }

  /** The hero who would Counterspell `caster`'s spell (rules 10): in range and sight, reaction and a 3rd-level slot to spare. */
  counterer(caster) {
    return this.living('heroes').find((h) => h.spells.includes('counterspell') && !h.reactionUsed && !h.dying
      && !this.has(h, 'paralyzed') && !this.has(h, 'stunned') && !this.has(h, 'petrified')
      && this.hasSlot(h, 3) && gridDistance(h, caster) <= COUNTER_RANGE && this.inSight(h, caster)) ?? null;
  }

  /** `h` Counterspells a spell of `level`: a 3rd-level slot stops one of 3rd or lower; higher ones take a check. */
  counterspell(h, level) {
    h.reactionUsed = true;
    const slot = this.spendSlot(h, 3);
    if (level <= slot) return { by: h, slot, success: true };
    const d20 = rollDice(1, 20, this.rng).total;
    const total = d20 + abilityMod(h.stats[h.castStat]);
    return { by: h, slot, d20, total, dc: 10 + level, success: total >= 10 + level };
  }

  /** The gong is struck (the ringer's action): the room wakes, and its wave comes in `after` rounds. */
  ringGong(u) {
    u.actionUsed = true;
    this.gong.rung = this.round;
    const round = this.round + (this.gong.after ?? 2);
    (this.arrivals[round] ??= []).push(...this.gong.wave.map((w) => [...w, 'gong']));
    const result = { unit: u, x: this.gong.x, z: this.gong.z, round, count: this.gong.wave.length };
    this.emit('gong', result);
    this.noise(this.gong, 99);
    return result;
  }

  /** A cult fanatic (`summons`: how many at once) spends its action calling up a skeleton nearby. */
  summon(u) {
    const spot = this.freeNear(u, 2);
    if (!spot) return null;
    u.actionUsed = true;
    const unit = createUnit(u.summonCode ?? 's', spot.x, spot.z);
    const n = this.units.filter((c) => c.summoned).length + 1;
    Object.assign(unit, { team: u.team, unaware: false, summoned: true, summonedBy: u.id, name: `Called ${unit.cls} ${n}` });
    this.toughen(unit);
    this.addUnit(unit, u);
    this.emit('summon', { unit: u, spawn: unit });
    return unit;
  }

  /**
   * A new round (rules 9): a prisoner not freed in time is dragged off, a hold-out the heroes
   * lasted through is won, and the monsters due this round come in.
   */
  newRound() {
    this.tandemPairs.clear();
    for (const u of this.units) u.hurtBySlots?.clear();
    if (this.rules >= 10) { // initiative 20: the bosses' lairs act first
      for (const u of this.units) {
        if (this.lairs && u.lair && u.alive && u.team === 'monsters' && !u.unaware && !u.asleep) this.lairAction(u);
        if (this.over) return;
      }
    }
    if (this.rules >= 15) this.roomShifts();
    if (this.over) return;
    if (this.rules >= 18 && this.weather !== 'none') {
      this.weatherTick();
      if (this.over) return;
    }
    if (this.rules >= 19) {
      this.bossHazardsTick();
      if (this.over) return;
    }
    if (this.rules >= 20 && this.chaos && this.round % 2 === 0) {
      this.chaosTick();
      if (this.over) return;
    }
    if (this.rules >= 21 && this.companion) {
      this.companionTick();
      if (this.over) return;
    }
    if (this.rules >= 29 && this.mercenary) {
      executeMercenaryTurn(this, this.mercenary);
      if (this.over) return;
    }
    const c = this.captive;
    if (c && !c.freed && !c.lost && c.until && this.round > c.until) {
      c.lost = true;
      this.grid.props.delete(key(c.x, c.z));
      this.emit('captive', { kind: 'lost', x: c.x, z: c.z });
    }
    if (this.hold && this.round > this.hold.rounds) {
      this.over = 'victory';
      this.heldOut = true;
      this.emit('gameOver', { result: this.over, held: true });
      return;
    }
    const wave = this.arrivals[this.round];
    if (!wave) return;
    delete this.arrivals[this.round];
    const units = [];
    for (const [code, x, z] of wave) {
      const spot = this.freeNear({ x, z }, 3, () => true, true);
      if (!spot) continue;
      const unit = createUnit(code, spot.x, spot.z);
      unit.name = `${unit.name} ${this.units.filter((o) => o.code === code).length + 1}`;
      unit.unaware = false;
      this.toughen(unit);
      this.addUnit(unit, this.order.at(-1));
      units.push(unit);
    }
    if (units.length) this.emit('arrive', { units, why: wave[0][3] });
    this.updateAwareness();
    this.checkEnd();
  }

  /** Rules 18: per-round Dynamic Weather effects (storm, blizzard, ashfall, bloodmoon). */
  weatherTick() {
    if (this.weather === 'storm') {
      const tiles = [];
      const candidates = [];
      for (let z = 1; z < this.grid.height - 1; z++) {
        for (let x = 1; x < this.grid.width - 1; x++) {
          const k = key(x, z);
          if (!this.grid.isSolid(x, z) && !this.grid.water.has(k) && !this.grid.chasms.has(k) && !this.grid.links.has(k)) {
            candidates.push({ x, z });
          }
        }
      }
      for (let i = 0; i < 2 && candidates.length; i++) {
        const pick = Math.floor(this.rng() * candidates.length);
        const t = candidates.splice(pick, 1)[0];
        this.grid.water.add(key(t.x, t.z));
        tiles.push(t);
      }
      const wetFoes = this.units.filter((u) => u.alive && u.team === 'monsters' && !u.unaware && this.grid.water.has(key(u.x, u.z)));
      let struck = null;
      if (wetFoes.length) {
        const target = wetFoes[Math.floor(this.rng() * wetFoes.length)];
        const dmg = rollDice(1, 4, this.rng).total + 2;
        this.cause = 'Thunderstorm';
        this.via = 'lightning';
        this.applyDamage(target, dmg, null);
        struck = { unit: target, damage: dmg };
      }
      this.emit('weather', { weather: 'storm', tiles, struck });
      return;
    }
    if (this.weather === 'blizzard') {
      const foes = this.units.filter((u) => u.alive && u.team === 'monsters' && !u.unaware);
      const chilled = foes.slice(0, 2);
      for (const f of chilled) f.speed = Math.max(2, (f.speed ?? 6) - 2);
      this.emit('weather', { weather: 'blizzard', chilled });
      return;
    }
    this.emit('weather', { weather: this.weather });
  }

  /** Rules 26: chip a monster's Poise bar; reaching 0 triggers STAGGERED (+50% dmg & skipped turn). */
  chipPoise(target, amount, source = null, reason = 'hit') {
    if (this.rules < 26 || !target?.alive || target.team !== 'monsters' || !(target.maxPoise > 0) || target.staggered > 0 || amount <= 0) return false;
    target.poise = Math.max(0, (target.poise ?? target.maxPoise) - amount);
    this.emit('poise', { unit: target, amount, poise: target.poise, maxPoise: target.maxPoise, source, reason });
    if (target.poise <= 0) {
      target.staggered = 1;
      this.addMomentum(15, 'stagger');
      this.emit('stagger', { unit: target, source, reason });
      return true;
    }
    return false;
  }

  /** Rules 19: charge Party Momentum (0..100) for 2-Hero Synchro Bursts. */
  addMomentum(amount, why = '') {
    if (this.rules < 19 || amount <= 0) return this.momentum;
    const prev = this.momentum;
    this.momentum = Math.min(100, prev + amount);
    if (this.momentum !== prev) this.emit('momentum', { momentum: this.momentum, delta: this.momentum - prev, why });
    return this.momentum;
  }

  synchroProblem(unit, id) {
    if (this.over) return 'The battle is over';
    if (this.rules < 19) return 'Synchro Bursts require rules 19';
    if (!unit || unit.team !== 'heroes' || !unit.alive) return 'Only a living hero can unleash a Synchro Burst';
    if (this.momentum < 100) return `Need 100% Party Momentum (currently ${this.momentum}%)`;
    if (!['tempestShatter', 'cataclysmicNova', 'aegisPhalanx', 'shadowEclipse'].includes(id)) return 'Unknown Synchro Burst';
    return null;
  }

  /** Rules 19: unleash a 100%-Momentum 2-Hero Combo Ultimate ("Synchro Burst"). */
  useSynchro(unit, id) {
    const problem = this.synchroProblem(unit, id);
    if (problem) return { ok: false, reason: problem };
    this.momentum = 0;
    this.synchrosUsed++;
    this.emit('momentum', { momentum: 0, delta: -100, why: 'synchro' });
    const foes = this.enemiesOf(unit).filter((e) => !e.hidden && !e.unaware);
    if (id === 'tempestShatter') {
      const roll = foes.length ? rollExpr('3d6', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
      const saves = foes.length ? this.areaSaves(foes, 15, roll.total) : [];
      for (const f of foes) this.grid.water.add(key(f.x, f.z));
      const result = { ok: true, kind: 'synchro', id, unit, roll, saves };
      this.emit('synchro', result);
      this.cause = 'Tempest Shatter';
      this.via = 'lightning';
      for (const s of saves) this.applyDamage(s.unit, s.damage, unit);
      if (foes.length) this.electrifyWater(unit, foes.map((f) => ({ x: f.x, z: f.z })), new Set(foes.map((f) => f.id)));
      if (this.rules >= 23 && !this.over) this.moraleShock(unit, unit, 'synchro', 99);
      return result;
    }
    if (id === 'cataclysmicNova') {
      const roll = foes.length ? rollExpr('3d8', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
      const saves = foes.length ? this.areaSaves(foes, 15, roll.total) : [];
      const result = { ok: true, kind: 'synchro', id, unit, roll, saves };
      this.emit('synchro', result);
      this.cause = 'Cataclysmic Nova';
      this.via = 'fire';
      for (const s of saves) this.applyDamage(s.unit, s.damage, unit);
      for (const p of [...this.grid.props.values()]) {
        if (p.kind === 'column' && gridDistance(unit, p) <= 5) this.shatterColumn(p.x, p.z, unit);
      }
      if (this.rules >= 23 && !this.over) this.moraleShock(unit, unit, 'synchro', 99);
      return result;
    }
    if (id === 'aegisPhalanx') {
      const allies = this.units.filter((u) => u.team === 'heroes' && u.alive && !u.servant);
      for (const a of allies) {
        this.heal(a, 12, unit);
        a.tempHp = Math.max(a.tempHp ?? 0, 10);
        for (const c of ['prone', 'poisoned', 'frightened']) {
          if (a.conditions?.[c]) this.removeCondition(a, c, 'synchro');
        }
      }
      const result = { ok: true, kind: 'synchro', id, unit, allies };
      this.emit('synchro', result);
      return result;
    }
    // shadowEclipse
    const targets = [...foes].sort((a, b) => b.hp - a.hp).slice(0, 2);
    const roll = targets.length ? rollExpr('4d6', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
    const allies = this.units.filter((u) => u.team === 'heroes' && u.alive && !u.servant);
    for (const a of allies) a.speed = (a.speed ?? 6) + 3;
    const result = { ok: true, kind: 'synchro', id, unit, roll, targets };
    this.emit('synchro', result);
    this.cause = 'Shadow Eclipse';
    this.via = 'necrotic';
    for (const t of targets) this.applyDamage(t, roll.total, unit);
    if (this.rules >= 23 && !this.over) this.moraleShock(unit, unit, 'synchro', 99);
    return result;
  }

  /** Rules 19: shatter a stone column into 2d6 rubble AoE (5 ft radius) and remove the pillar. */
  shatterColumn(x, z, source = null) {
    if (this.rules < 19) return null;
    const k = key(x, z);
    const prop = this.grid.props.get(k);
    if (!prop || prop.kind !== 'column') return null;
    this.grid.props.delete(k);
    if (this.rules >= 27) this.rubble.add(k);
    const hits = this.units.filter((u) => u.alive && gridDistance(u, { x, z }) <= 1);
    const roll = hits.length ? rollExpr('2d6', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
    const res = { x, z, source, roll, hits };
    this.emit('shatter', res);
    this.cause = 'Shattered Column';
    this.via = 'bludgeoning';
    for (const u of hits) this.applyDamage(u, roll.total, source);
    return res;
  }

  /** Rules 28: spring an armed Spike Pressure Plate under any stepping or shoved unit. */
  triggerSpikePlate(x, z, victim, source = null) {
    if (this.rules < 28 || !victim?.alive) return null;
    const plate = this.spikePlates.get(key(x, z));
    if (!plate || !plate.armed) return null;
    plate.armed = false;
    const roll = rollExpr('2d6', { rng: this.rng });
    const prevCause = this.cause;
    const prevVia = this.via;
    this.cause = 'Spike Pressure Plate';
    this.via = 'piercing';
    this.applyDamage(victim, roll.total, source ?? victim);
    if (victim.alive && typeof victim.poise === 'number') victim.poise = Math.max(0, victim.poise - 2);
    this.cause = prevCause;
    this.via = prevVia;
    const ev = { x, z, victim, roll, source };
    this.emit('spikeTrap', ev);
    return ev;
  }

  /** Rules 28: pull the room's Dungeon Lever (free tactical action) to unleash a hidden Dart Volley. */
  pullDungeonLever(unit) {
    if (this.rules < 28 || !unit?.alive || unit.team !== 'heroes' || !this.lever || this.lever.pulled) {
      return { ok: false, reason: 'No active lever within reach.' };
    }
    if (gridDistance(unit, this.lever) > 1) {
      return { ok: false, reason: 'Move adjacent to the lever to pull it.' };
    }
    this.lever.pulled = true;
    const foes = this.units
      .filter((u) => u.alive && u.team === 'monsters' && !u.corpse)
      .sort((a, b) => gridDistance(this.lever, a) - gridDistance(this.lever, b))
      .slice(0, 3);
    const roll = foes.length ? rollExpr('2d6', { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
    const prevCause = this.cause;
    const prevVia = this.via;
    this.cause = 'Dungeon Dart Volley';
    this.via = 'piercing';
    const hits = [];
    for (const f of foes) {
      const before = f.hp;
      this.applyDamage(f, roll.total, unit);
      if (f.alive && typeof f.poise === 'number') f.poise = Math.max(0, f.poise - 2);
      hits.push({ unit: f, damage: Math.max(0, before - Math.max(0, f.hp)) });
    }
    this.cause = prevCause;
    this.via = prevVia;
    const ev = { ok: true, unit, lever: this.lever, roll, hits };
    this.emit('leverPull', ev);
    return ev;
  }

  /** Rules 28: blast open the Cracked Secret Vault Wall for bonus gold & Party Momentum. */
  breachSecretWall(x, z, by = null) {
    if (this.rules < 28 || !this.secretWall || this.secretWall.breached) return null;
    if (this.secretWall.x !== x || this.secretWall.z !== z) return null;
    this.secretWall.breached = true;
    const gold = 35;
    const momentum = 25;
    this.vaultGoldBonus = (this.vaultGoldBonus ?? 0) + gold;
    this.momentum = Math.min(100, (this.momentum ?? 0) + momentum);
    const ev = { x, z, by, gold, momentum };
    this.emit('secretWall', ev);
    return ev;
  }

  /** Rules 19/28: detonate previous round's Boss Hazard / Lair Action, then telegraph new 1-turn danger zones. */
  bossHazardsTick() {
    if (this.hazards.length) {
      const pending = this.hazards;
      this.hazards = [];
      for (const hz of pending) {
        const tileSet = new Set(hz.tiles.map((t) => key(t.x, t.z)));
        const targets = this.units.filter((u) => u.alive && tileSet.has(key(u.x, u.z)));
        const roll = targets.length ? rollExpr(hz.dice, { rng: this.rng }) : { rolls: [], bonus: 0, total: 0 };
        const saves = targets.length ? this.areaSaves(targets, 14, roll.total) : [];
        this.emit('hazardDetonate', { hazard: hz, roll, saves });
        this.cause = hz.name;
        this.via = 'hazard';
        for (const s of saves) this.applyDamage(s.unit, s.damage, hz.by);
        for (const t of hz.tiles) {
          if (this.grid.props.get(key(t.x, t.z))?.kind === 'column') this.shatterColumn(t.x, t.z, hz.by);
          if (this.rules >= 27 && this.bridges.has(key(t.x, t.z))) this.collapseBridge(t.x, t.z, hz.by);
        }
        if (this.rules >= 27 && hz.tiles[0]) this.carveCrater(hz.tiles[0].x, hz.tiles[0].z, hz.by);
        if (this.over) return;
      }
    }
    const boss = this.units.find((u) => u.alive && u.team === 'monsters' && u.boss && !u.unaware && !u.asleep);
    if (!boss) return;
    const heroes = this.units.filter((u) => u.alive && u.team === 'heroes' && !u.servant && !u.hidden);
    if (!heroes.length) return;
    const focus = [...heroes].sort((a, b) => gridDistance(boss, a) - gridDistance(boss, b))[0];
    let hazard = null;
    if (this.rules >= 28) {
      hazard = buildLairHazard(this.grid, boss, focus, this.levelId);
    } else {
      const deltas = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      const tiles = deltas
        .map(([dx, dz]) => ({ x: focus.x + dx, z: focus.z + dz }))
        .filter((t) => this.grid.inBounds(t.x, t.z) && !this.grid.isSolid(t.x, t.z));
      if (tiles.length) hazard = { name: `${boss.name}'s Siege Ruin`, dice: '2d6', by: boss, tiles };
    }
    if (!hazard) return;
    this.hazards.push(hazard);
    this.emit('hazardTelegraph', { hazard });
  }

  /** Rules 20: Chaos Wheel twist triggered every 2 rounds when Chaos Mode is enabled. */
  chaosTick() {
    const ev = rollChaosEvent(this.rng);
    const placed = [];
    const openSpots = () => {
      const out = [];
      for (let z = 1; z < this.grid.height - 1; z++) {
        for (let x = 1; x < this.grid.width - 1; x++) {
          const k = key(x, z);
          if (!this.grid.isSolid(x, z) && !this.grid.props.has(k) && !this.unitAt(x, z) && !this.grid.chasms.has(k)) {
            out.push({ x, z });
          }
        }
      }
      return out;
    };
    if (ev.id === 'rainOfKegs') {
      const spots = openSpots();
      for (let i = 0; i < 2 && spots.length; i++) {
        const pick = spots.splice(Math.floor(this.rng() * spots.length), 1)[0];
        this.grid.props.set(key(pick.x, pick.z), { x: pick.x, z: pick.z, kind: 'keg', cover: 'half' });
        placed.push(pick);
      }
    } else if (ev.id === 'bloodMoon') {
      this.weather = 'bloodmoon';
    } else if (ev.id === 'doubleMomentum') {
      this.addMomentum(50, 'chaos');
    } else if (ev.id === 'shrineSurge') {
      const spots = openSpots();
      if (spots.length) {
        const pick = spots[Math.floor(this.rng() * spots.length)];
        this.grid.props.set(key(pick.x, pick.z), { x: pick.x, z: pick.z, kind: 'obelisk', cover: 'half', used: false });
        placed.push(pick);
      }
    } else if (ev.id === 'galeWinds') {
      for (const u of this.units) if (u.team === 'heroes' && u.alive && !u.servant) u.speed = (u.speed ?? 6) + 3;
    }
    this.emit('chaos', { event: ev, round: this.round, placed });
    return ev;
  }

  /** Rules 21: true while any unshattered Mythic Raid Phylactery Pillar shields the bosses (50% DR). */
  hasActivePhylactery() {
    if (this.rules < 21) return false;
    for (const p of this.grid.props.values()) if (p.kind === 'phylactery' && !p.used && !p.campaignCrystal) return true;
    return false;
  }

  /** Rules 26: true while any unshattered Campaign Boss Phylactery Crystal grants +2 AC Ward. */
  hasCampaignCrystal() {
    if (this.rules < 26) return false;
    for (const p of this.grid.props.values()) if (p.kind === 'phylactery' && !p.used && p.campaignCrystal) return true;
    return false;
  }

  /** Rules 21: per-round automatic tactical assist from the equipped 3D Crypt Companion. */
  companionTick() {
    const heroes = this.units.filter((u) => u.alive && u.team === 'heroes' && !u.servant);
    if (!heroes.length) return null;
    const foes = this.units.filter((u) => u.alive && u.team === 'monsters' && !u.unaware && !u.hidden);
    if (this.companion === 'clockworkBeetle') {
      const hurt = [...heroes].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      hurt.tempHp = Math.max(hurt.tempHp ?? 0, 4);
      const res = { companion: 'clockworkBeetle', target: hurt, tempHp: 4 };
      this.emit('companion', res);
      return res;
    }
    if (this.companion === 'shadowRaven') {
      this.addMomentum(10, 'companion');
      const target = foes.length ? [...foes].sort((a, b) => a.hp - b.hp)[0] : null;
      const dmg = target ? rollDice(1, 4, this.rng).total : 0;
      const res = { companion: 'shadowRaven', target, damage: dmg, momentum: 10 };
      this.emit('companion', res);
      if (target && dmg) {
        this.cause = 'Shadow Raven';
        this.via = 'companion';
        this.applyDamage(target, dmg, heroes[0]);
      }
      return res;
    }
    if (!foes.length) return null;
    const target = [...foes].sort((a, b) => gridDistance(heroes[0], a) - gridDistance(heroes[0], b))[0];
    if (this.companion === 'frostWisp') {
      const dmg = rollDice(1, 4, this.rng).total;
      target.speed = Math.max(2, (target.speed ?? 6) - 2);
      const res = { companion: 'frostWisp', target, damage: dmg };
      this.emit('companion', res);
      this.cause = 'Frost Wisp';
      this.via = 'cold';
      this.applyDamage(target, dmg, heroes[0]);
      return res;
    }
    // emberDrake
    const dmg = rollDice(1, 4, this.rng).total + 1;
    const res = { companion: 'emberDrake', target, damage: dmg };
    this.emit('companion', res);
    this.cause = 'Ember Drake';
    this.via = 'fire';
    this.applyDamage(target, dmg, heroes[0]);
    return res;
  }

  /** Export hero state keyed by slot (F, W, R, C) for Draft Gauntlet / Boss Rush persistence. */
  exportParty() {
    const out = {};
    for (const u of this.units) {
      if (u.team !== 'heroes' || u.servant || !u.slot) continue;
      out[u.slot] = {
        hp: Math.max(0, u.hp),
        alive: Boolean(u.alive),
        level: u.level ?? 3,
        potions: u.potions ?? 0,
        oils: u.oils ?? 0,
        flasks: u.flasks ?? 0,
        ...(u.slots && { slots: { ...u.slots } }),
        ...(u.layOnHands != null && { layOnHands: u.layOnHands }),
      };
    }
    return out;
  }

  /** The hero whose owl is distracting `target` for `attacker`'s side, or null. */
  owlFor(attacker, target) {
    if (!target.owlHelp || attacker.team !== 'heroes') return null;
    const master = this.units.find((u) => u.id === target.owlHelp);
    return master?.familiar?.alive ? master : null;
  }

  /** Why `unit`'s owl can't fly to (x, z) now, or null. */
  owlProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 9) return 'This fight began before familiars';
    const owl = unit.familiar;
    if (!owl) return 'No familiar';
    if (!owl.alive) return 'Your owl is gone until the next fight';
    if (unit.owlUsed) return 'The owl has flown this turn';
    if (this.grid.isWall(x, z) || (this.grid.isSolid(x, z) && !this.grid.chasms.has(key(x, z)))) return 'The owl can’t perch there';
    if (owl.x === x && owl.z === z) return 'The owl is already there';
    if (this.unitAt(x, z) || this.dyingAt(x, z)) return 'Someone is there';
    if (gridDistance(owl, { x, z }) > OWL_RANGE) return 'Too far: the owl flies 60 ft';
    return null;
  }

  /** The foe an owl at `at` would distract: the weakest one next to it that `unit` knows of. */
  owlTarget(unit, at) {
    return this.knownFoes(unit).filter((e) => gridDistance(e, at) <= 1).sort((a, b) => a.hp - b.hp)[0] ?? null;
  }

  /**
   * Once a turn, free: the owl flies to (x, z) (Flyby: no opportunity attacks) and takes the Help
   * action against the weakest foe next to it, so the next hero to attack it has advantage,
   * until its master's next turn. Rolls nothing.
   */
  sendOwl(unit, x, z) {
    const problem = this.owlProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.owlUsed = true;
    for (const o of this.units) if (o.owlHelp === unit.id) o.owlHelp = null;
    const owl = unit.familiar;
    const from = { x: owl.x, z: owl.z };
    Object.assign(owl, { x, z });
    const target = this.owlTarget(unit, owl);
    if (target) target.owlHelp = unit.id;
    const result = { ok: true, kind: 'owl', unit, from, x, z, target };
    this.emit('owl', result);
    return result;
  }

  /** A secret door is found (`how`: 'eye' or 'search'): the wall is a closed door from now on. */
  openSecret(sd, unit, how) {
    sd.found = true;
    this.grid.walls[sd.z][sd.x] = false;
    this.grid.doors.set(key(sd.x, sd.z), { x: sd.x, z: sd.z, open: false });
    this.emit('secret', { unit, x: sd.x, z: sd.z, how });
  }

  /** Why `unit` can't free the prisoner at (x, z), or null. */
  freeProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 9) return 'This fight began before prisoners';
    const c = this.captive;
    if (!c || c.x !== x || c.z !== z) return 'Pick the prisoner';
    if (c.freed) return 'Already free';
    if (c.lost) return 'Too late: they’re gone';
    if (unit.team !== 'heroes') return 'Only heroes free prisoners';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (gridDistance(unit, c) > 1) return 'Must stand next to them';
    return null;
  }

  /** Free (the action): the prisoner slips away and hands over what they kept hidden. */
  freeCaptive(unit, x, z) {
    const problem = this.freeProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    const c = this.captive;
    c.freed = true;
    this.grid.props.delete(key(x, z));
    const loot = c.loot.splice(0);
    for (const item of loot) {
      if (item === 'potion') unit.potions++;
      else this.found.push(item);
    }
    const result = { ok: true, kind: 'free', unit, x, z, loot };
    this.emit('captive', result);
    return result;
  }

  barProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 8) return 'This fight began before barring doors';
    if (unit.team !== 'heroes') return 'Only heroes bar doors';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    const door = this.grid.doors.get(key(x, z));
    if (!door) return 'Pick a door';
    if (door.barred) return 'Already barred';
    if (gridDistance(unit, door) !== 1) return 'Must stand next to it';
    if (this.unitAt(x, z) || this.dyingAt(x, z)) return 'Someone is in the doorway';
    return null;
  }

  /**
   * Bar (the action): shut the door next to you and drop its bar. Heroes lift it again by
   * walking through; a monster has to break it, a STR check against its DC (BAR_DC), and each
   * failed try splinters it, BAR_SPLINTER easier the next time.
   */
  barDoor(unit, x, z) {
    const problem = this.barProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    const door = this.grid.doors.get(key(x, z));
    const shut = door.open;
    door.open = false;
    door.barred = { dc: BAR_DC };
    const result = { ok: true, kind: 'bar', unit, x, z, shut, dc: BAR_DC };
    this.emit('bar', result);
    this.noise({ x, z }, 3);
    this.updateAwareness();
    return result;
  }

  /** A monster throws itself at a barred door: { unit, x, z, d20, total, dc, success }. */
  bashDoor(unit, door) {
    const d20 = rollDice(1, 20, this.rng).total;
    const total = d20 + abilityMod(unit.stats.str);
    const dc = door.barred.dc;
    const success = total >= dc;
    if (success) door.barred = false;
    else door.barred.dc = Math.max(5, dc - BAR_SPLINTER);
    const result = { unit, x: door.x, z: door.z, d20, total, dc, success };
    this.emit('bash', result);
    this.noise(door, 4);
    return result;
  }

  /** Why `unit` can't disarm the trap at (x, z), or null. */
  disarmProblem(unit, x, z) {
    if (this.over) return 'The battle is over';
    if (this.rules < 8) return 'This fight began before disarming traps';
    if (unit.team !== 'heroes') return 'Only heroes disarm traps';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    const trap = this.grid.traps.get(key(x, z));
    if (!trap || !trap.revealed || trap.sprung) return 'Pick a trap you’ve found';
    if (trap.rigged) return 'Already turned on the monsters';
    if (gridDistance(unit, trap) > 1) return 'Must stand next to it';
    return null;
  }

  /** The DEX bonus a hero disarms with: proficiency too for an eye for traps (thieves' tools). */
  disarmBonus(unit) {
    return abilityMod(unit.stats.dex) + (unit.passives.includes('trapSense') ? unit.prof : 0);
  }

  /**
   * Disarm (the action): a DEX check against TRAP_DC. A success resets the trap against the
   * monsters: heroes cross it safely, and the next monster to step on it springs it. Failing by
   * 5 or more sets it off on you; otherwise nothing happens.
   */
  disarm(unit, x, z) {
    const problem = this.disarmProblem(unit, x, z);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    const trap = this.grid.traps.get(key(x, z));
    const d20 = rollDice(1, 20, this.rng).total;
    const bonus = this.disarmBonus(unit);
    const total = d20 + bonus;
    const success = total >= TRAP_DC;
    const result = { ok: true, kind: 'disarm', unit, x, z, d20, bonus, total, dc: TRAP_DC, success, sprung: null };
    if (success) trap.rigged = true;
    this.emit('disarm', result);
    if (!success && total <= TRAP_DC - 5) result.sprung = this.springTrap(trap, unit);
    return result;
  }

  // --- grappling ------------------------------------------------------------
  /** Grapple: like Shove, it takes one attack of the Attack action. */
  grappleProblem(attacker, target) {
    if (this.over) return 'The battle is over';
    if (attacker.team !== 'heroes') return 'Only heroes grapple';
    if (!this.canAttack(attacker)) return 'Action already used this turn';
    if (attacker.actionUsed && attacker.extraAttackWith) return `Only ${attacker.extraAttackWith} fires again`;
    if (attacker.turned) return 'Turned: can only flee';
    if (!target?.alive || target.team === attacker.team) return 'Choose an enemy';
    if (target.hidden) return `${target.name} is hidden: Search to find it`;
    if (gridDistance(attacker, target) > 1) return 'Must stand next to them';
    if (!this.reachesAcross(attacker, target)) return 'Too far above or below to reach';
    if (target.huge) return `${target.name} is too big to grapple`;
    if (target.swarm) return `${target.name} is a swarm: nothing to hold`;
    if (target.grappledBy === attacker) return `Already holding ${target.name}`;
    return null;
  }

  /**
   * Athletics against the target's best of STR or DEX (the target wins ties). Won: its speed is 0
   * while the grappler stays next to it. Returns { ok, kind: 'grapple', attacker, target, roll, resist, success }.
   */
  grapple(attacker, target) {
    const problem = this.grappleProblem(attacker, target);
    if (problem) return { ok: false, reason: problem };
    this.reveal(attacker, 'attack');
    if (!attacker.actionUsed) {
      attacker.actionUsed = true;
      attacker.attacksLeft = this.followUps(attacker, null);
    } else {
      attacker.attacksLeft--;
    }
    const { roll, resist } = this.contest(attacker, target);
    const result = { ok: true, kind: 'grapple', attacker, target, roll, resist, success: roll.total > resist.total };
    this.emit('grapple', result);
    this.alert(target, 'hurt');
    if (result.success) {
      if (attacker.grappling) this.letGo(attacker); // one hold at a time
      if (target.grappledBy) this.letGo(target.grappledBy);
      attacker.grappling = target;
      target.grappledBy = attacker;
      target.movesLeft = 0;
    }
    this.noise(attacker);
    this.updateAwareness();
    return result;
  }

  /** An ability check's d20: at disadvantage when poisoned, or (rules 15) exhausted. */
  checkMode(unit) {
    return this.has(unit, 'poisoned') || unit.exhaustion >= 1 ? 'dis' : 'normal';
  }

  /** Athletics (d20 + STR + proficiency) against the defender's best of STR or DEX. */
  contest(attacker, defender) {
    const a = this.rollD20(this.checkMode(attacker));
    const b = rollDice(1, 20, this.rng).total;
    const bonus = this.shoveBonus(attacker);
    const resistBonus = this.shoveResist(defender);
    return {
      roll: { d20: a.d20, rolls: a.rolls, bonus, total: a.d20 + bonus },
      resist: { d20: b, bonus: resistBonus, total: b + resistBonus },
    };
  }

  /** Whether `unit`'s grappler still holds it: alive, and next to it. */
  held(unit) {
    const g = unit.grappledBy;
    return !!g && g.alive && g.grappling === unit && gridDistance(g, unit) <= 1;
  }

  /** `grappler` lets go (it moved off, fell, or its hold was broken). */
  letGo(grappler, why = 'let go') {
    const t = grappler.grappling;
    if (!t) return;
    grappler.grappling = null;
    if (t.grappledBy === grappler) t.grappledBy = null;
    this.emit('grappleEnd', { unit: t, by: grappler, why });
  }

  /**
   * Start of a grappled creature's turn: free if the hold has lapsed, else it tries to break
   * free at once (its best of STR or DEX against the grappler's Athletics), without spending
   * its action. Still held: speed 0 this turn.
   */
  struggle(u) {
    const g = u.grappledBy;
    if (!this.held(u)) {
      if (g?.grappling === u) this.letGo(g, 'gone');
      else u.grappledBy = null;
      return;
    }
    const d20 = rollDice(1, 20, this.rng).total;
    const bonus = this.shoveResist(u);
    const hold = rollDice(1, 20, this.rng).total + this.shoveBonus(g);
    const result = { unit: u, by: g, d20, bonus, total: d20 + bonus, hold, success: d20 + bonus > hold };
    this.emit('struggle', result);
    if (result.success) this.letGo(g, 'broken');
    else u.movesLeft = 0;
  }

  // --- the Help action -------------------------------------------------------
  /** Why `unit` can't Help against `target` (a foe next to it), or null. */
  helpProblem(unit, target) {
    if (this.over) return 'The battle is over';
    if (unit.team !== 'heroes') return 'Only heroes help';
    if (unit.actionUsed) return 'Action already used this turn';
    if (unit.turned) return 'Turned: can only flee';
    if (!target?.alive || target.team === unit.team) return 'Choose an enemy';
    if (target.hidden) return `${target.name} is hidden: Search to find it`;
    if (gridDistance(unit, target) > 1) return 'Must stand next to them';
    if (!this.reachesAcross(unit, target)) return 'Too far above or below to reach';
    if (target.helped === unit) return `Already distracting ${target.name}`;
    return null;
  }

  /**
   * Help: distract `target`, so the next attack an ally of `unit` makes against it, before
   * `unit`'s next turn, has advantage. Uses the action; rolls nothing.
   */
  help(unit, target) {
    const problem = this.helpProblem(unit, target);
    if (problem) return { ok: false, reason: problem };
    unit.actionUsed = true;
    if (unit.helping) this.endHelp(unit);
    if (target.helped) this.endHelp(target.helped); // one distraction at a time: the latest
    unit.helping = target;
    target.helped = unit;
    const result = { ok: true, kind: 'help', unit, target };
    this.emit('help', result);
    return result;
  }

  /** The hero whose Help gives `attacker` advantage against `target`, or null. */
  helperFor(attacker, target) {
    const h = target.helped;
    return h && h !== attacker && h.alive && h.team === attacker.team ? h : null;
  }

  /** An attack roll against a helped foe uses the Help up. */
  useHelp(attacker, target) {
    const helper = this.helperFor(attacker, target);
    if (helper) {
      this.gainBond(helper, attacker, 2);
      this.endHelp(helper);
    } else if (this.owlFor(attacker, target)) target.owlHelp = null;
  }

  endHelp(helper) {
    if (helper.helping?.helped === helper) helper.helping.helped = null;
    helper.helping = null;
  }

  /**
   * Shove: knock an adjacent enemy prone, or (rules 3, `push`) push it 5 ft straight back.
   * Takes one attack of the Attack action.
   */
  shoveProblem(attacker, target, push = false) {
    if (this.over) return 'The battle is over';
    if (push && this.rules < 3) return 'This fight began before pushing';
    const shoulder = push && this.shoulders(attacker);
    if (!shoulder && !this.canAttack(attacker)) return 'Action already used this turn';
    if (!shoulder && attacker.actionUsed && attacker.extraAttackWith) return `Only ${attacker.extraAttackWith} fires again`;
    if (attacker.turned) return 'Turned: can only flee';
    if (!target?.alive || target.team === attacker.team) return 'Choose an enemy';
    if (gridDistance(attacker, target) > 1) return 'Must stand next to them';
    if (!this.reachesAcross(attacker, target)) return 'Too far above or below to reach';
    if (target.huge) return `${target.name} is too big to shove`;
    if (push) {
      const to = this.pushTo(attacker, target);
      return to.blocked && attacker.passives.includes('crush') ? null : to.why ?? null; // rules 13: a Breaker crushes it there
    }
    if (this.has(target, 'prone')) return `${target.name} is already prone`;
    if (target.immune?.includes('prone')) return `${target.name} can’t be knocked prone`; // a Warded elite
    return null;
  }

  /**
   * Where a push from `attacker` sends `target`: the tile straight behind it, { x, z, fall }
   * (fall: a chasm), or { why } when there's no room: a wall, a door, a prop or someone there.
   * Fliers and the surefooted don't go over a chasm's edge.
   */
  pushTo(attacker, target) {
    const g = this.grid;
    if (target.passives?.includes('stillMountain')) return { why: `${target.name} stands like a mountain` }; // rules 13
    const dx = Math.sign(target.x - attacker.x);
    const dz = Math.sign(target.z - attacker.z);
    const x = target.x + dx;
    const z = target.z + dz;
    const down = this.stairwell(target, x, z);
    if (down) return down;
    const fall = g.chasms.has(key(x, z));
    const blocked = (bx, bz) => g.isSolid(bx, bz) && !g.chasms.has(key(bx, bz));
    if (!fall && (blocked(x, z) || g.closedDoorAt(x, z))) return { why: `No room to push ${target.name} back`, blocked: true };
    if (dx && dz && (blocked(target.x + dx, target.z) || blocked(target.x, target.z + dz))) return { why: `No room to push ${target.name} back`, blocked: true };
    if (this.unitAt(x, z)) return { why: `Someone stands behind ${target.name}`, blocked: true };
    const crash = this.cracked(target, x, z);
    if (crash) return crash;
    if (fall && target.flies) return { why: `${target.name} would only fly` };
    if (fall && target.surefooted) return { why: `${target.name} won’t be pushed off the edge` };
    // Rules 12: up against higher ground, no room; off it, a fall of 1d6 a step.
    if (this.rules >= 12 && !fall && g.heights.size && !target.flies) {
      const steps = g.heightAt(target.x, target.z) - g.heightAt(x, z);
      if (steps < 0) return { why: `No room to push ${target.name} back`, blocked: true };
      if (steps > 0) return { x, z, fall: false, drop: true, steps };
    }
    // Rules 11: off a ledge, a fall to the floor below it.
    if (this.rules >= 11 && this.rules < 12 && !fall && !target.flies && this.high.has(key(target.x, target.z)) && !this.high.has(key(x, z))) {
      return { x, z, fall: false, drop: true };
    }
    return { x, z, fall };
  }

  /**
   * Rules 5: a push into a stairwell (onto a stair down, or from one) sends `target` tumbling
   * down to the stair at its foot: { x, z, fall: false, tumble: { x, z } } (the stair it fell
   * down), or null when that's not it: older rules, a flier, no stair, or someone at the foot.
   */
  stairwell(target, x, z) {
    const g = this.grid;
    if (this.rules < 5 || !g.links.size || target.flies) return null;
    const top = [[x, z], [target.x, target.z]].find(([sx, sz]) => g.links.has(key(sx, sz)) && !g.lower.has(key(sx, sz)));
    if (!top) return null;
    if (this.unitAt(top[0], top[1]) && this.unitAt(top[0], top[1]) !== target) return null;
    const foot = g.links.get(key(top[0], top[1]));
    if (this.unitAt(foot.x, foot.z)) return null;
    return { x: foot.x, z: foot.z, fall: false, tumble: { x: top[0], z: top[1] } };
  }

  /**
   * Rules 6: a push onto cracked floor (or into the hole it left) drops `target` through to the
   * lower hall, onto the tile `below` it: { x, z, fall: false, tumble: { x, z } (the crack),
   * crash: true }, or null: no crack there, a flier, or the tile below taken or solid (the crack
   * holds; a hole then is no way down, and the push is refused).
   */
  cracked(target, x, z) {
    const g = this.grid;
    const k = key(x, z);
    if (this.rules < 6 || !this.below || !(g.cracks.has(k) || this.holes.has(k))) return null;
    const lx = x + this.below[0], lz = z + this.below[1];
    const free = g.inBounds(lx, lz) && g.lower.has(key(lx, lz)) && !g.isSolid(lx, lz) && !this.unitAt(lx, lz);
    if (target.flies || !free) return this.holes.has(k) ? { why: target.flies ? `${target.name} would only fly` : `Someone stands below the hole` } : null;
    return { x: lx, z: lz, fall: false, tumble: { x, z }, crash: true };
  }

  /** The crack at `at` gives way: a hole to the lower hall from now on, walked round like a chasm. */
  breakCrack(at) {
    const k = key(at.x, at.z);
    if (!this.grid.cracks.delete(k)) return;
    this.holes.add(k);
    this.grid.chasms.add(k);
  }

  /**
   * Athletics (d20 + STR + proficiency) against the target's best of STR or DEX.
   * The target wins ties. Returns { ok, kind: 'shove', attacker, target, roll, resist, success },
   * and with `push`, `push: { from, to, fall, burn }` when it wins.
   */
  shove(attacker, target, push = false) {
    const problem = this.shoveProblem(attacker, target, push);
    if (problem) return { ok: false, reason: problem };
    this.reveal(attacker, 'attack');
    const shoulder = push && this.shoulders(attacker); // rules 13, Shoulder Charge: the bonus action
    if (shoulder) attacker.bonusUsed = true;
    else if (!attacker.actionUsed) {
      attacker.actionUsed = true;
      attacker.attacksLeft = this.followUps(attacker, null);
    } else {
      attacker.attacksLeft--;
    }
    const mode = this.checkMode(attacker);
    const a = this.rollD20(mode);
    const b = rollDice(1, 20, this.rng).total;
    const bonus = this.shoveBonus(attacker);
    const resistBonus = this.shoveResist(target);
    const roll = { d20: a.d20, rolls: a.rolls, bonus, total: a.d20 + bonus };
    const resist = { d20: b, bonus: resistBonus, total: b + resistBonus };
    const result = { ok: true, kind: 'shove', attacker, target, roll, resist, success: roll.total > resist.total, ...(shoulder && { shoulder }) };
    const hadWall = this.rules >= 24 && this.shieldWalled(target);
    let to = push && result.success ? this.pushTo(attacker, target) : null;
    if (to?.why) to = null; // rules 13: crushed against what's behind it (below)
    const crush = push && result.success && !to;
    if (to) result.push = { from: { x: target.x, z: target.z }, to: { x: to.x, z: to.z }, fall: to.fall, burn: null, ...(to.tumble && { stair: to.tumble }), ...(to.crash && { crash: true }), ...(to.drop && { drop: true }) };
    this.emit('shove', result);
    this.alert(target, 'hurt');
    if (to) this.pushed(target, attacker, to, result.push);
    else if (crush) result.crush = this.crush(attacker, target);
    else if (result.success) this.addCondition(target, 'prone', { by: attacker });
    this.noise(attacker);
    this.updateAwareness();
    if (this.rules >= 24) {
      this.syncFormations();
      if (hadWall && !this.shieldWalled(target) && attacker.team === 'heroes') {
        this.addMomentum(10, 'shieldBreak');
        this.emit('formationBreak', { kind: 'shieldWall', unit: target, by: attacker });
      }
    }
    if (this.rules >= 26 && result.success && attacker.team === 'heroes' && target.alive) {
      this.chipPoise(target, 2, attacker, 'shove');
    }
    return result;
  }

  /** `target` is pushed onto `to`: a hold that's now out of reach lets go; coals burn; a chasm is the end. */
  pushed(target, by, to, out) {
    target.x = to.x;
    target.z = to.z;
    if (target.grappling && gridDistance(target, target.grappling) > 1) this.letGo(target, 'pushed');
    if (target.grappledBy && !this.held(target)) this.letGo(target.grappledBy, 'pushed');
    if (to.fall) this.fall(target, by);
    else if (to.drop) out.tumble = this.tumble(target, by, 'ledge', to.steps);
    else if (to.tumble) {
      if (to.crash) this.breakCrack(to.tumble);
      out.tumble = this.tumble(target, by, !!to.crash);
    }
    else if (this.fire?.length && !target.flies && this.burningTiles().has(key(to.x, to.z))) out.burn = this.burn(target);
  }

  /** Rules 5: down a flight of stone steps (rules 6: or through cracked floor): 1d6 bludgeoning, and prone at the bottom. */
  tumble(target, by, through = false, steps = 1) { // through: true (cracked floor) or 'ledge' (rules 11; rules 12: `steps` d6)
    const roll = rollExpr(steps > 1 ? `${steps}d6` : TUMBLE_DAMAGE, { rng: this.rng });
    const ledge = through === 'ledge';
    const ledgeBonus = this.rules >= 23 && ledge ? steps * 2 : 0;
    const damage = roll.total + ledgeBonus;
    this.cause = ledge ? 'a fall from a ledge' : through ? 'a fall through the floor' : 'a fall down the stairs';
    this.via = 'fall';
    const result = { unit: target, roll, damage, lands: damage < target.hp + (target.tempHp ?? 0), ...(through === true && { through: true }), ...(ledge && { ledge: true }), ...(ledgeBonus && { ledgeBonus }), ...(steps > 1 && { steps }) };
    target.tumbled = (target.tumbled ?? 0) + 1; // for play stats; no dice
    this.emit('tumble', result);
    this.applyDamage(target, damage, by);
    if (this.rules >= 23 && ledge && by?.team === 'heroes') this.addMomentum(10, 'ledge');
    if (target.alive && target.hp > 0) this.addCondition(target, 'prone', { by });
    return result;
  }

  /** Over the edge: no saving throw, no Death Ward, and no body left to raise. */
  fall(target, by) {
    target.deathWard = false;
    target.fell = true;
    target.raised = true;
    this.cause = 'a fall';
    this.via = 'fall';
    this.applyDamage(target, target.hp + (target.tempHp ?? 0) + target.maxHp, by);
  }

  /**
   * Rules 4: a monster's blow throws `target` 5 ft straight back: a STR save against `dc`
   * resists it (`dc` null: already failed). Nowhere to go, and it stays put. A hero sent over
   * a chasm's edge makes a DEX save (DC 10) to catch the lip, and lies prone there instead.
   * Returns { stat, dc, d20, total, success, push, edge }.
   */
  throwBack(attacker, target, dc) {
    const s = dc ? this.save(target, 'str', dc) : null;
    const out = { stat: 'str', dc, d20: s?.d20 ?? null, total: s?.total ?? null, success: !!s?.success, push: null, edge: null };
    if (out.success || target.huge) return out;
    const to = this.pushTo(attacker, target);
    if (to.why) return out;
    if (to.fall && target.team === 'heroes') {
      const e = this.save(target, 'dex', EDGE_DC);
      out.edge = { stat: 'dex', dc: EDGE_DC, d20: e.d20, total: e.total, success: e.success };
      if (e.success) {
        this.addCondition(target, 'prone', { by: attacker });
        return out;
      }
    }
    out.push = { from: { x: target.x, z: target.z }, to: { x: to.x, z: to.z }, fall: to.fall, burn: null, ...(to.tumble && { stair: to.tumble }), ...(to.crash && { crash: true }), ...(to.drop && { drop: true }) };
    this.pushed(target, attacker, to, out.push);
    return out;
  }

  /** Rules 13, Shoulder Charge: a raging Breaker's Push takes the bonus action. */
  shoulders(unit) {
    return unit.passives.includes('shoulder') && unit.raging && !unit.bonusUsed;
  }

  /** Rules 13, Crush: `target`, pushed against a wall, a prop or someone, takes 1d6 bludgeoning. */
  crush(by, target) {
    const roll = rollExpr('1d6', { rng: this.rng });
    this.cause = 'a crushing shove';
    this.via = 'melee';
    const out = { roll, damage: roll.total };
    this.emit('crush', { by, target, ...out });
    this.applyDamage(target, roll.total, by);
    return out;
  }

  /**
   * Rules 13, Ringing Blow: an Iron Bell monk's Flurry hit drives `target` back 10 ft, one tile at a
   * time along the push rules, unless it makes a STR save against `dc`.
   */
  ringingBlow(attacker, target, dc) {
    const s = this.save(target, 'str', dc);
    const out = { stat: 'str', dc, d20: s.d20, total: s.total, success: s.success || !!target.huge, push: [] };
    if (out.success) return out;
    for (let n = 0; n < 2 && target.alive; n++) {
      const to = this.pushTo(attacker, target);
      if (to.why) break;
      const p = { from: { x: target.x, z: target.z }, to: { x: to.x, z: to.z }, fall: to.fall, burn: null, ...(to.tumble && { stair: to.tumble }), ...(to.crash && { crash: true }), ...(to.drop && { drop: true }) };
      out.push.push(p);
      this.pushed(target, attacker, to, p);
      if (to.fall || to.tumble || to.drop) break;
    }
    return out;
  }

  shoveBonus(unit) {
    const rs = this?.rules >= 25 && unit.calling === 'runesmith' ? 2 : 0;
    return abilityMod(unit.stats.str) + (unit.team === 'heroes' ? unit.prof : 0) + rs;
  }

  shoveResist(unit) {
    return Math.max(abilityMod(unit.stats.str), abilityMod(unit.stats.dex));
  }

  canUncannyDodge(unit) {
    return unit.alive && unit.passives.includes('uncannyDodge') && !unit.reactionUsed;
  }

  // --- actions --------------------------------------------------------------
  /** Action ids this unit can choose from (standard actions, its features, items). */
  actionsFor(unit) {
    const list = [...STANDARD_ACTIONS, ...unit.features];
    if (unit.potions > 0) list.push('potion');
    if (unit.team === 'heroes') list.push('ready'); // last, so the number keys before it stay put
    return list;
  }

  /**
   * Rules 13: the remains a Gravecaller's Bone Servant rises from: the nearest slain monster
   * within 30 ft (not a fallen hero, nothing called up, no ooze, swarm or shadow), seen, its tile free.
   */
  servantBody(unit) {
    return this.corpses()
      .filter((c) => c.team === 'monsters' && !c.summoned && !c.servant && !c.splits && !c.transparent && !c.swarm && !c.shadowy
        && gridDistance(c, unit) <= ACTIONS.boneServant.range && !this.unitAt(c.x, c.z) && this.grid.lineOfSight(unit.x, unit.z, c.x, c.z))
      .sort((a, b) => gridDistance(a, unit) - gridDistance(b, unit) || a.id - b.id)[0] ?? null;
  }

  /** Rules 13: undead and shadows within Lantern Burst's reach that the paladin can see. */
  lanternTargets(unit) {
    return this.enemiesOf(unit).filter((e) => (e.undead || e.shadowy) && gridDistance(e, unit) <= ACTIONS.lanternBurst.range
      && this.grid.lineOfSight(unit.x, unit.z, e.x, e.z));
  }

  /** Undead within Turn Undead range that the cleric can see. */
  turnTargets(unit) {
    return this.enemiesOf(unit).filter((e) => e.undead && gridDistance(e, unit) <= ACTIONS.turnUndead.range
      && this.grid.lineOfSight(unit.x, unit.z, e.x, e.z));
  }

  actionProblem(unit, id) {
    const def = ACTIONS[id];
    if (!def || !this.actionsFor(unit).includes(id)) return 'Unknown action';
    if (this.over) return 'The battle is over';
    if (def.time === 'action' && unit.actionUsed) return 'Action already used this turn';
    if (def.time === 'bonus' && unit.bonusUsed) return 'Bonus action already used this turn';
    if (id === 'secondWind') {
      if (unit.secondWindUsed) return 'Already used this fight';
      if (unit.hp >= unit.maxHp) return 'Already at full HP';
    }
    if (id === 'potion' && unit.hp >= unit.maxHp) return 'Already at full HP';
    if (id === 'rage' && unit.raging) return 'Already raging';
    if (id === 'reckless') {
      if (unit.reckless) return 'Already reckless this turn';
      if (!this.canAttack(unit)) return 'No attacks left this turn';
    }
    if (id === 'quicken' && !unit.quickened) {
      if (unit.sorcery < 2) return 'Not enough sorcery points (2)';
      if (unit.bonusUsed) return 'Bonus action already used this turn';
      if (unit.actionUsed) return 'Action already used this turn';
    }
    if (['flurry', 'patientDefense', 'stepOfTheWind'].includes(id) && !(unit.ki > 0)) return 'No ki left this fight';
    if (id === 'flurry' && !unit.tookAttack) return 'Take the Attack action first';
    if (id === 'stunningStrike' && !unit.stunArmed && !(unit.ki > 0)) return 'No ki left this fight';
    if (id === 'wholeness') {
      if (unit.wholenessUsed) return 'Already used this fight';
      if (unit.hp >= unit.maxHp) return 'Already at full HP';
    }
    if (id === 'ready' && unit.readied) return 'Already readied';
    if ((id === 'secondWind' || id === 'potion' || id === 'wholeness') && this.has(unit, 'rotting')) return 'Rotting: you can’t regain HP';
    if (id === 'boneServant') {
      if (unit.servantUsed) return 'Already used this fight';
      if (!this.servantBody(unit)) return 'No remains within 30 ft';
    }
    if (id === 'lanternBurst') {
      if (unit.lanternUsed) return 'Already used this fight';
      if (!(unit.layOnHands >= 5)) return 'Not enough Lay on Hands (5)';
      if (!this.lanternTargets(unit).length) return 'No undead within 10 ft';
    }
    if (id === 'turnUndead') {
      if (unit.channelUsed >= (unit.channelUses ?? 1)) return 'Already used this fight';
      if (!this.turnTargets(unit).length) return 'No undead within 30 ft';
    }
    if (['disengage', 'nimbleEscape', 'cunningDisengage'].includes(id) && unit.disengaged) return 'Already disengaged';
    if (unit.turned && !['dash', 'dodge', 'disengage', 'nimbleEscape'].includes(id)) return 'Turned: can only flee';
    if (id === 'hide' || id === 'cunningHide' || id === 'nimbleHide') {
      if (unit.hidden) return 'Already hidden';
      // Rules 13, Cloak of Night: with no foe within 10 ft, a Nightblade hides in plain sight.
      const cloaked = unit.passives.includes('nightCloak') && !this.enemiesOf(unit).some((e) => gridDistance(e, unit) <= 2);
      const watcher = cloaked ? null : unit.team === 'monsters' ? this.hideWatchers(unit)[0]
        : this.enemiesOf(unit).find((e) => !e.unaware && this.inSight(e, unit));
      if (watcher) return `${watcher.name} is watching you`;
    }
    if (id === 'search' && unit.team === 'heroes' && this.rules < 9
        && !this.enemiesOf(unit).some((e) => e.hidden && this.inSight(unit, e))) {
      return 'Nothing hidden in sight';
    }
    return null;
  }

  /**
   * `attack`: for Ready, the index of the attack to hold (the first when left out); `spell`, a
   * spell to hold instead, whose slot is spent now (as in the SRD) and lost if nothing comes.
   */
  doAction(unit, id, { attack, spell } = {}) {
    const problem = this.actionProblem(unit, id) ?? (id === 'ready' && spell ? this.readySpellProblem(unit, spell) : null);
    if (problem) return { ok: false, reason: problem };
    const def = ACTIONS[id];
    if (def.time === 'action') unit.actionUsed = true;
    else if (def.time === 'bonus') unit.bonusUsed = true; // 'free': a choice, not an action

    const result = { ok: true, kind: 'action', unit, id, name: def.name };
    switch (id) {
      case 'dash':
      case 'cunningDash':
      case 'aggressive':
        if (!this.has(unit, 'restrained') && !this.held(unit)) unit.movesLeft += unit.speed; // speed 0 doubled is 0
        break;
      case 'dodge':
        unit.dodging = true;
        break;
      case 'ready':
        unit.readied = true;
        if (spell) {
          unit.readiedSpell = { id: spell, slot: this.spendSlot(unit, SPELLS[spell].level) };
          result.spell = SPELLS[spell];
          break;
        }
        unit.readiedAttack = unit.attacks[attack] ?? null;
        result.attack = this.readyWeapon(unit);
        break;
      case 'hide':
      case 'cunningHide':
      case 'nimbleHide': {
        const poisoned = this.has(unit, 'poisoned');
        const { d20, rolls } = this.rollD20(unit.noisyArmor || this.checkMode(unit) === 'dis' ? 'dis' : 'normal');
        const bonus = this.stealthBonus(unit);
        Object.assign(result, { d20, rolls, bonus, total: d20 + bonus, noisy: !!unit.noisyArmor, poisoned });
        unit.hidden = Math.max(1, d20 + bonus);
        break;
      }
      case 'search': {
        // Perception (d20 + the passive bonus) against each hidden enemy it could see.
        const bonus = this.passivePerception(unit) - 10;
        result.checks = this.enemiesOf(unit)
          .filter((h) => h.hidden && this.inSight(unit, h))
          .map((h) => {
            const { d20 } = this.rollD20(this.checkMode(unit));
            return { unit: h, d20, bonus, total: d20 + bonus, dc: h.hidden, success: d20 + bonus >= h.hidden };
          });
        result.found = result.checks.filter((c) => c.success).map((c) => c.unit);
        // Rules 9: and runs a hand along the walls within 10 ft for a secret door.
        if (unit.team === 'heroes' && this.rules >= 9) {
          result.walls = [...this.secrets.values()].filter((sd) => !sd.found && gridDistance(unit, sd) <= 2).map((sd) => {
            const { d20 } = this.rollD20(this.checkMode(unit));
            return { door: sd, d20, bonus, total: d20 + bonus, dc: SECRET_DC, success: d20 + bonus >= SECRET_DC };
          });
        }
        break;
      }
      case 'disengage':
      case 'nimbleEscape':
      case 'cunningDisengage':
        unit.disengaged = true;
        break;
      case 'secondWind':
        unit.secondWindUsed = true;
        result.roll = rollExpr(`1d10+${unit.level ?? 1}`, { rng: this.rng });
        result.healed = this.heal(unit, result.roll.total);
        break;
      case 'rage':
        unit.raging = true;
        // Mindless Rage: no fear while raging.
        if (unit.passives.includes('mindlessRage')) {
          unit.immune = [...(unit.immune ?? []), 'frightened'];
          if (this.has(unit, 'frightened')) this.removeCondition(unit, 'frightened', 'rage');
        }
        break;
      case 'reckless':
        unit.reckless = true;
        break;
      case 'quicken':
        unit.quickened = !unit.quickened;
        unit.sorcery += unit.quickened ? -2 : 2;
        result.armed = unit.quickened;
        result.left = unit.sorcery;
        break;
      case 'stunningStrike':
        unit.stunArmed = !unit.stunArmed;
        result.armed = unit.stunArmed;
        break;
      case 'flurry':
        unit.ki--;
        unit.strikes = 2;
        result.left = unit.ki;
        break;
      case 'patientDefense':
        unit.ki--;
        unit.dodging = true;
        result.left = unit.ki;
        break;
      case 'stepOfTheWind':
        unit.ki--;
        unit.disengaged = true;
        if (!this.has(unit, 'restrained') && !this.held(unit)) unit.movesLeft += unit.speed;
        result.left = unit.ki;
        break;
      case 'wholeness':
        unit.wholenessUsed = true;
        result.healed = this.heal(unit, 3 * unit.level);
        break;
      case 'potion':
        unit.potions--;
        this.drunk++;
        result.roll = rollExpr('2d4+2', { rng: this.rng });
        result.healed = this.heal(unit, result.roll.total);
        break;
      case 'boneServant': {
        unit.servantUsed = true;
        const body = this.servantBody(unit);
        body.raised = true;
        const risen = createUnit('s', body.x, body.z);
        const n = this.units.filter((u) => u.servant).length + 1;
        Object.assign(risen, { team: unit.team, servant: true, summonedBy: unit.id, unaware: false, name: `Bone Servant${n > 1 ? ` ${n}` : ''}` });
        this.addUnit(risen, unit);
        Object.assign(result, { corpse: body, risen });
        break;
      }
      case 'lanternBurst': {
        unit.lanternUsed = true;
        unit.layOnHands -= 5;
        const dc = this.spellDC(unit);
        result.dc = dc;
        result.roll = rollExpr('2d6', { rng: this.rng });
        result.saves = this.lanternTargets(unit).map((v) => {
          const s = this.save(v, 'wis', dc);
          s.damage = result.roll.total * (v.vulnerable === 'radiant' ? 2 : 1);
          return s;
        });
        result.left = unit.layOnHands;
        break;
      }
      case 'turnUndead': {
        unit.channelUsed = (unit.channelUsed || 0) + 1;
        const dc = this.spellDC(unit);
        result.dc = dc;
        result.saves = this.turnTargets(unit).map((v) => {
          const s = this.save(v, 'wis', dc);
          if (!s.success) v.turned = 2;
          // Destroy Undead: weak undead that fail are destroyed outright.
          s.destroyed = !s.success && unit.destroyUndead != null && (v.cr ?? 99) <= unit.destroyUndead;
          return s;
        });
        break;
      }
    }
    this.emit('action', result);
    for (const w of result.walls ?? []) if (w.success) this.openSecret(w.door, unit, 'search');
    for (const h of result.found ?? []) {
      this.reveal(h, 'searched', unit);
      if (h.team === 'heroes') h.lastSeen = { x: h.x, z: h.z };
    }
    if (unit.hidden) this.updateAwareness(); // anyone close enough spots the attempt
    for (const s of result.saves ?? []) if (s.destroyed) this.applyDamage(s.unit, s.unit.hp, unit);
    if (id === 'lanternBurst') {
      this.cause = 'Lantern Burst';
      this.via = 'radiant';
      for (const s of result.saves) {
        this.blow = { crit: false, radiant: true }; // radiant: no Undead Fortitude, no second doubling
        this.applyDamage(s.unit, s.damage, unit);
        this.blow = null;
        if (!s.success) this.addCondition(s.unit, 'blinded', { turns: 1, by: unit });
        if (this.over) break;
      }
    }
    return result;
  }
}
