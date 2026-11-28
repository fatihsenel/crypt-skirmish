# Second paths (our own subclasses)

## Intent

Every class already plays its one SRD 5.1 subclass (Champion, Evocation, Hunter, Life, Berserker,
Open Hand, Draconic, Fiend, Lore, Land, Thief, Devotion). Players have no build choice beyond
classes, fighting styles and ability increases. This adds a **second path** for each of the 12
classes, original to this game (our own names; a House rule), that plays differently in this
game's dungeons: pushing, traps, undead, chasms, morale. The goal is replay variety:
the same class in the same room makes different moves.

## Goals

- One new path per class, 12 in all, each with two (sometimes three) features.
- Chosen in camp like a fighting style, and changeable between rooms, so trying one is safe.
- A party that never picks plays exactly as today (the SRD path is the default).
- Neither path is clearly better: checked with `npm run sim`.
- Old saves, records and `#watch=`/`#play=` links replay unchanged.

## Non-goals

- No more SRD subclasses (there are none), no multiclassing, no feats.
- No new monsters, rooms or achievements. Daily and weekly heroes keep the default path.
- No changes to `ai.js` (CLAUDE.md rule), beyond what already works for hero-team units.

## Anti-goals

- A path that's a strict upgrade, so everyone takes it.
- A path that only works in a few rooms (each one should matter in most fights).
- Breaking replays: every new rule is gated on `this.rules >= 13`.

## Approaches considered

1. **Camp pick, changeable between rooms (chosen).** It copies fighting styles: a party record
   field, a `choosePath` step, a camp control, coop's own-hero step, and links. It's cheap, the
   patterns already exist, and players can try both paths.
2. Locked at the start of a campaign (on the title's class picker). It gives more weight to the
   choice, but a bad pick sticks for a whole run and it adds title UI. Rejected.
3. Unlocked by achievements. It hides content from new players and adds a progression layer.
   Rejected.

## How it fits the code

- `PATHS` in `game/units.js`: `{ id: { cls, name, short, desc, levels: { 3: {...}, 6: {...} } } }`,
  one per class. `PATH_CLASSES` maps a class code to its new path's id. `SRD_PATH` names each
  class's default path for the UI ("Champion").
- `pathOf(code, path)` gives the new path's id or null. `applyPath(unit, path)` runs after
  `applyLevel` and items, next to `applyStyle` (campaign.js:315). It **removes the SRD path's
  pieces** listed in `PATH_SWAPS[code]` (passives, features, spells, fields such as `critRange`
  or `sculpt`) and **adds** the new path's pieces up to the unit's level. `PROGRESSION` itself is
  unchanged, so a default hero builds byte-for-byte as now.
- The party record's `path` holds the new path's id (absent means SRD). Supporting pieces:
  - `cleanParty` drops a path that's unknown or belongs to another class;
  - `heroPath`/`choosePath` in campaign.js, like `heroStyle`/`chooseStyle`;
  - `fightLink.js` carries it as `pa` (like `style`), and `replay.js` rebuilds with it;
  - `coopRun.js` gets a `path` step beside `style` (a player's own).
- A path is applied only when the fight's `rules >= 13`. `RULES` becomes 13 in
  `game/elites.js`. Rules-12 fights are replayed by `tests/fixtures/v12-fights.json`
  (`scripts/v12-fixtures.mjs`), like the earlier fixtures.
- The camp shows a path control on each hero card beside the fighting style. It has two buttons
  (the SRD path and the new one), each with its `short` line and a `data-hint` with `desc`.
- Every new action or spell gets a case in `playAction`/`playSpell` (`tests/animate.test.js`),
  an `ACTIONS`/passive description in `abilities.js`, and an AI use in `scripts/sim.js`'s
  policies where the AI wouldn't use it.
- README: a Paths section under The party and the House rules lines. CLAUDE.md: a Rules 13
  paragraph and an "Adding content: Path" bullet.

## The twelve paths

Levels follow where the SRD path's features sit in this game. Each path below names what it
replaces.

| Class | New path (id) | Replaces | Features |
|---|---|---|---|
| Fighter | Warden (`warden`) | Improved Critical (7) | **3 Hold the Line** (`holdLine`): an opportunity attack that hits sets the target's remaining movement to 0. **7 Bulwark** (`bulwark`): allies next to you have +1 AC (`acOf`). |
| Paladin | Oath of the Lantern (`lantern`) | nothing (Devotion isn't in the game); the cost is Lay on Hands | **3 Lantern Burst** (`lanternBurst`, action, once a fight, spends 5 Lay on Hands): undead and `shadowy` creatures within 2 tiles take 2d6 radiant and make a WIS save (spell DC) or are blinded until the end of their next turn. **7 Lantern Aura** (`lanternAura`): allies within 2 tiles can't be frightened, and undead attack them at disadvantage. |
| Barbarian | Breaker (`breaker`) | Frenzy (3), Mindless Rage (6) | **3 Shoulder Charge** (`shoulder`, bonus action while raging): a shove that pushes 1 tile with the push rules (chasms, stairwells, cracked floor all apply). **6 Crush** (`crush`): a creature you push that stops against a wall, prop or creature takes 1d6 bludgeoning; your melee hits break a barrel or crate in one blow. |
| Wizard | Gravecaller (`gravecaller`) | Sculpt Spells (6) | **3 Grim Harvest** (`grimHarvest`): a spell of 1st level or higher that kills a creature (not undead or a construct) heals you 2 × the slot's level. **6 Bone Servant** (`boneServant`, action, once a fight): a slain humanoid or skeleton within 6 tiles rises as an allied skeleton (stat block `s`, hero team, no XP, crumbles when the fight ends or the wizard drops). It takes its own turn after the wizard's, played by the AI like a monster's turn (see Open). |
| Warlock | Pact of the Deep (`deep`) | Dark One's Blessing (3), Own Luck (6) | **3 Grasp of the Deep** (`deepGrasp`): an Eldritch Blast hit pulls a Large or smaller target 1 tile toward you, once a turn. **6 Shadow Step** (`shadowStep`, once a room): when an attack takes you below half HP, you step to the free tile within 6 tiles that's farthest from the attacker. |
| Sorcerer | Thunderborn (`thunderborn`) | Elemental Affinity (6); Burning Hands → Thunderwave (3) (Fireball kept: losing it cost 10 points at level 5 in the sim) | **3 Tailwind** (`tailwind`): after you cast a spell of 1st level or higher, you get +2 tiles of movement this turn, and moving provokes no opportunity attacks for the rest of the turn. **6 Heart of the Storm** (`stormHeart`): when you cast a spell of 1st level or higher, foes next to you take lightning damage equal to half your level. Keeps Draconic AC and HP (a House rule). |
| Rogue | Nightblade (`nightblade`) | Skulker | **3 Lone Knife** (`loneKnife`): Sneak Attack needs no advantage and no ally when no other hero is within 1 tile of you. **6 Cloak of Night** (`nightCloak`): you can Hide even while seen, when no foe is within 2 tiles of you. Keeps Sneak Attack, Cunning Action and trap sense. |
| Ranger | Trapper (`trapper`) | Colossus Slayer (5), Escape the Horde (6) | **5 Snare** (`snare`, bonus action, 2 a fight): rig a hidden trap on a free tile next to you, as a rules-8 `rigged` trap. The first foe to step in is restrained (STR save at spell DC to escape at the end of its turn). **6 Net** (`net`, an attack, range 3 tiles, once a turn): on a hit, a Large or smaller target is restrained (the same escape), and your snares' DC is +2. |
| Monk | Iron Bell (`ironBell`) | Open Hand (3), Wholeness of Body (6) | **3 Ringing Blow** (`ringingBlow`): a Flurry of Blows hit pushes the target 2 tiles unless it makes a STR save (ki DC), with the push rules. **6 Still Mountain** (`stillMountain`): you can't be pushed, thrown or knocked prone, and the first weapon hit against you each fight does half damage. |
| Cleric | Vigil (`vigil`) | Blessed Healer (6) | **3 Keep Watch** (`keepWatch`, once a fight): an ally within 6 tiles who would drop to 0 HP drops to 1 instead. **6 Cleansing Light** (`cleanse`): your healing spells also end frightened and poisoned on whoever they heal. Keeps Divine Strike. |
| Bard | College of Dirges (`dirges`) | Cutting Words (3), Magical Secrets' Mass Healing Word (6) | **3 Mocking Dirge** (`mockingDirge`): a creature that fails its save against Vicious Mockery is also frightened of you until the end of its next turn. **6 Dirge of Ruin** (`dirge`): when a foe dies within 6 tiles of you, each of its allies with `morale` that can see it makes a morale check (`moraleCheck`). |
| Druid | Circle of Roots (`roots`) | nothing in the game for Land; the cost is the Druid's 6th-level gain | **3 Biting Roots** (`bitingRoots`): creatures restrained by your Entangle take 1d6 piercing at the start of their turn, and make the save to escape at disadvantage. **6 Barkskin** (`barkskin`): your AC is never below 16. |

## Constraints

- `src/game/` stays pure. Randomness goes through `this.rng`. All new rules are gated on
  `rules >= 13` (a path in a rules-12 record is ignored).
- Only SRD 5.1 names for SRD things. Path and feature names are ours and are listed under House
  rules.
- The README and CLAUDE.md are updated in the same change.

## What's left to the builder

- Exact HP and AC numbers stay as above unless `npm run sim -- 300` shows a path winning or losing
  clearly more often than its SRD path (within about 3 points of win rate), in which case tune the
  numbers in the table and note it.
- The camp control's look, follows fighting styles.
- Animations for each new action (`playAction`): reuse existing effects (shove, glow, roots,
  bone rise through `enterView`'s `dig`).
- Speech lines for the new actions are optional.

## Calls made after the builder check

- **No darkness rules:** few rooms are dark and every hero carries a torch, so Nightblade and the
  Lantern Aura work in every room instead (agreed with the user).

- **Bone Servant:** `team: 'heroes'` with `servant: true`. Every dispatcher that now picks AI or
  command by `team !== 'heroes'` (replay.js:155, `isHeroTurn` in main.js, co-op) checks
  `servant` too, so it takes its turn by `monsterTurn`/`nextMonsterStep` in play and in replay
  alike. Auras and buffs apply to it. It doesn't count in `checkEnd`'s living heroes (a fight
  with only the servant left is lost), earns no XP and isn't tallied. It reuses the `summon` code
  (combat.js:2883). "A body" means any slain monster that left remains (not a split ooze, a
  summoned creature, or one that fell into a chasm). A fallen hero never rises.
- **Early features with a late cost** (Warden, Gravecaller, Vigil, Roots): accepted, and the
  sim decides. Each early feature stays modest and is tuned down if the path wins clearly more.
- **Sim acceptance:** fixed-level fights (`partyAt(level)`) at levels 3, 5 and 8 over every
  room. One path at a time against its SRD path, the rest of the party unchanged, with the same
  seeds for both so the comparison is paired, at least 300 fights a side. A path passes within
  5 points of win rate.
- **Changing path in camp:** saved resources (slots, Lay on Hands, sorcery or ki carried in
  the record) are clamped to the new path's maximum and never refilled by the change.
