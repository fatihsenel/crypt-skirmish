# Crypt Skirmish

Turn-based isometric dungeon tactics with SRD 5e-style rules, built with Vite, three.js and
Vitest. It deploys to GitHub Pages at https://fatihsenel.github.io/crypt-skirmish/ on every
push to `main`. README.md describes the game for players; this file is for working on it.

## Commands

```bash
npm run dev            # dev server, use http://localhost:5173
npm test               # Vitest, run before every commit
npm run lint           # ESLint: undefined names and unused code, run before every commit
npm run sim -- 300     # headless balance check, run after changing monsters, spells or rooms
npm run touch-check    # phone taps and layout in headless Chrome (dev server on 5173), after
                       # changing input or the HUD and overlays;
                       # the deploy runs it against the build on seeds 3, 1 and 5,
                       # SEED=3 LATE=700 (a late lift must still be a tap) and
                       # SEED=3 SIDEWAYS=1 (the phone on its side, 812×375)
npm run logo           # the title's logo and the app icons from docs/logo/, after changing it (needs ffmpeg)
npm run stills         # re-render the 3D emblem's still and README shots, after changing it or the title
npm run hero-voices    # make the heroes' spoken lines again (fal.ai, needs FAL_KEY and ffmpeg;
                       # -- --list shows the words), after changing them
npm run battle-lines   # speak the speech bubbles' lines that have no clip yet (as above, `-- --list` too;
                       # -- m-goblin --redo again), after changing speech.js
npm run narrator       # read the camp scenes' words aloud (as above, `-- --list` too; -- lament --redo again),
                       # after changing the words of a scene, stop, rest, choice or ending
npm run sound-effects  # make the blows', spells' and monsters' sounds that are missing (as above, `-- --list` too;
                       # -- hit-bone --redo again; $KEEP keeps the raw clips, -- --pack cuts and levels them again),
                       # after adding one to audio/samples.js
npm run scene-art      # make the camp scenes' pictures again (fal.ai, needs FAL_KEY and ffmpeg;
                       # -- <id> for one, -- --list shows the words), after adding a scene, stop or rest
npm run bestiary-plates # draw the monsters for the bestiary from their 3D figures (needs Chrome; -- goblin for one),
                       # after adding a monster or changing its model or colours
npm run boss-models    # the heroes', bosses' and some monsters' own figures (fal.ai, needs FAL_KEY; -- tharok --paint
                       # paints his picture again, --mesh makes him from it, about $0.80; -- tharok alone fits
                       # the kept raw mesh in .boss-models/ to its rig again, after changing the fit)
npm run steam:capsules # lay the title over the store art again (docs/steam/key-art/) at every Steam and itch.io
                       # size (needs Chrome and ffmpeg; -- small for one), after changing the art or a layout
npm run coop-relay     # the co-op relay on ws://localhost:8788: the dev server's Play together
                       # connects to it (the built game to the Worker's Durable Object)
npm run build          # production bundle (base path /crypt-skirmish/ in vite.config.js)
npm run build:itch     # the itch.io build: relative paths, no offline copy, zipped by
                       # scripts/itch-zip.mjs as crypt-skirmish-itch.zip (docs/itch.md)
npm run size-check     # after a build: the title's code and the end banner's skull, gzipped, within budget;
                       # the deploy runs it
npm run digest         # the last 7 days of play stats and stored losses, as Markdown, from the
                       # Worker's tallies (and Umami's visitors with UMAMI_API_KEY); LOSS_READ_KEY
                       # from the environment. GitHub Actions runs it on Mondays (digest.yml,
                       # the keys repository secrets)
```

The `dnd-dev` entry in `.claude/launch.json` uses port 5179. Don't use it: run the dev
server on 5173.

## Architecture

- **`src/game/` is pure rules:** no three.js, no DOM. It is unit-tested in `tests/` and run
  headlessly by `scripts/sim.js`. Keep it that way.
- `src/boot.js` is the entry: it makes the `Camp` and shows the title before three.js and
  `main.js` arrive, so it must not import three.js or `render/` (`npm run size-check` fails if
  the title's code grows past 80 kB). The camp's handlers are filled in by `main.js`
  (`later`); a press before then waits for it. The dungeon tiles load behind the title (the backdrop stays hidden,
  `#stage.veiled`, and fades in once they're here), and `newGame` and `startReplay` wait for them
  (`kit` in `main.js`). A finished fight is settled in
  `fightEnd.js` (`settleFight`): records, achievements, dailies and the banner's facts.
- The rules engine (`Game` in `combat.js`, built on `Spellcasting` in `spells.js`) resolves
  everything instantly and emits events (`attack`, `move`, `spell`, `death`, …). `move()` returns steps (doors, traps, coals, and the opportunity and readied attacks it sets off). `src/main.js` turns them
  into HUD updates, and `src/animate.js` into animations and sound.
- **Randomness in rules goes through `this.rng`** (or a passed-in `rng`), never
  `Math.random`. Fights are saved as a seed plus the heroes' commands and replayed on load
  (`replay.js`). Anything that changes the dice order makes old saves fall back to camp.
  The end banner's Watch replay plays the same record back (`startReplay` in `main.js`), and
  Past runs keep each run's last one (`history.js`). `#watch=` links carry the same record
  (`fightLink.js`, copied and opened by `links.js`) and are replayed headlessly first, so a rules change refuses old links.
  To change the rules without breaking them, bump `RULES` in `combat.js` and gate the new rule
  on `this.rules >= N`: records, saves and links carry their `rules` (`ru` in a link; none means
  1) and are rebuilt with it, and `tests/rulesVersion.test.js` replays fights recorded under the
  first rules (`tests/fixtures/v1-fights.json`, made by `scripts/v1-fixtures.mjs`). `RULES=1
  npm run sim` plays the old rules. Rules 2: death saves (`dying`, `deathSave`, `revive`),
  concentration (`concentrating`, `endConcentration`), ghoul paralysis (a rider's `v2`), long
  range (`longReach`) and creatures giving cover. Rules 3: Push, a shove's `push` choice
  (`pushTo`, `pushed`, `fall`: over a chasm's edge, `fell` and `raised`, no body left).
  Rules 4: monsters throw heroes back (`throwBack`: an attack's `throws: { dc }` once a turn,
  `threw`, and Tharok's failed charge knock; a hero thrown at a chasm saves DEX vs `EDGE_DC` to
  catch the edge; the `throw` event, `playThrown` in `animate.js`). Rules 5: a push into a
  stairwell tumbles down (`stairwell`, `tumble`: a push's `stair`, `tumbleDown` in `animate.js`),
  and a `lurks` monster keeps to its floor (`lurking`, through `passableFor`). Rules 6: a potion
  tossed to an ally within `TOSS_RANGE` (`feedPotion`'s `thrown`), the ochre jelly's `splits`
  (`split`, the `split` event, `playSplit`), cracked floor (`cracked`, `breakCrack`: a push's
  `crash`, a tumble's `through`), the supplies (`SUPPLIES`: `flasks` and `caltrops`, carried
  like potions; the `flask` and `caltrops` commands, the `burning` condition's `burnOn`,
  `caltropTiles`) and dark areas (`dark`, `dim`, `TORCH`: heroes don't see past their torches,
  in `inSight` and the fog). Rooms gate their rules-6 parts through `level.added` (spawns
  `[code, x, z, young]`), `level.below` and `level.dark`; rules-5 fights are replayed by
  `tests/fixtures/v5-fights.json` (`scripts/v5-fixtures.mjs`). Rules 7: thrown torches and the
  Light cantrip (`lightTile`, the `torch` command with `spell`, `lamps`; `LIGHT_CLASSES`), morale
  (`morale` and `leader` stat-block fields, `moraleCheck`: a rout is `turned` with `routed`),
  smashing barrels and crates (`smash`, `PROP_HP`, `board.removeProp`) and the gelatinous cube
  (`i`: `transparent`, the `engulfed` condition and `digest`); rooms add rules-7 spawns through
  `level.added7`, and rules-6 fights are replayed by `tests/fixtures/v6-fights.json`
  (`scripts/v6-fixtures.mjs`). Rules 8: barred doors (the `bar` command, `barDoor`, a door's
  `barred: { dc }`; a monster stepping into one makes `bashDoor`, a `bash` move step), disarmed
  traps (the `disarm` command, `disarmBonus`; a `rigged` trap springs on monsters, not heroes),
  the zombie (`d`: `fortitude`, Undead Fortitude in `applyDamage`, beaten by `this.blow`'s crit or
  radiant or a `radiant` spell) and the swarm of rats (`c`: `swarm`, half weapon damage, through
  foes in `passableFor`, an attack's `weak` dice at half HP); rooms add rules-8 spawns through
  `level.added8`, and rules-7 fights are replayed by `tests/fixtures/v7-fights.json`
  (`scripts/v7-fixtures.mjs`). Rules 9: mid-fight arrivals (`addUnit`, `arrivals[round]`, spawned
  by `newRound` with the `arrive` event), the alarm gong (`level.gong`, a `gong` prop; its
  `ringer` strikes it in `turnStarts`, `ringGong`), holding out (`level.hold`: waves by round, won
  as round `rounds + 1` begins, `gameOver` with `held`), the prisoner (`level.captive`, a
  `captive` prop, the `free` command, `freeCaptive`), the owl familiar (`FAMILIAR_CLASSES`,
  `u.familiar`, the `owl` command, `sendOwl`, `owlHelp`, swatted in `turnStarts`; drawn by
  `render/owl.js`, its eyes only in the fog), secret doors (`level.secrets`, found by Search,
  passive Perception or Keen Eyes, `openSecret`, `board.revealSecret`) and the cult fanatic (`f`:
  `summons`, `summon`, the called crumble with it, no XP); rooms add rules-9 spawns through
  `level.added9`, and rules-8 fights are replayed by `tests/fixtures/v8-fights.json`
  (`scripts/v8-fixtures.mjs`). Rules 10: lair actions (a boss's `lair`: `hands`, `sandstorm`,
  `quake`; `lairAction` in `newRound`, the `lair` event), spell scrolls (`kind: 'scroll'` items,
  carried in `u.scrolls`, `readsScroll` and `classSpells`; a spell command's `scroll`, `takeScroll`
  from chests, the pedlar's one in `stock`), Counterspell (`counterer`, `counterspell`, a spell
  result's `countered`), pit traps (`level.pits`, a trap's `pit`, `fallInPit`, the `pit` condition,
  `climbOut`), cracked ceilings (`level.ceilings`, `shake` from a charge, Shatter or Thunderwave,
  `caveIn`, `rubble`; a result's `caveIns`, `playCaveIns`), Fog Cloud (`fogs`, `fogBlocks`,
  `clearShot`; kept out of `Grid`) and Grease (`grease`, a `slip` move step); rubble, grease and
  open pits are difficult through `roughTiles`. Rooms add rules-10 chest loot through
  `level.loot10` (and spawns through `level.added10`), and rules-9 fights are replayed by
  `tests/fixtures/v9-fights.json` (`scripts/v9-fixtures.mjs`). Rules 11: fighting styles
  (`FIGHTING_STYLES`, `STYLE_CLASSES`, `applyStyle` in `units.js`; a party record's `style`,
  `chooseStyle` and `heroStyle` in `campaign.js`, `rec.style` in links; Protection is
  `protector`, Great Weapon Fighting a damage roll's `rerolled`), high ground (`level.high`
  rects, `this.high` and `grid.high`: a climb in `moveCost`, which now gets the tile it's
  entered from, `high ground` advantage in `attackMods`, a push's `drop` and a `ledge` tumble;
  drawn by `liftAt` and `LEDGE` in `render/board.js`, figures lifted by `raise` in
  `unitView.js`), the shadow (`p`: `shadowy`, `shadowStealth`, an attack's `drain`, `shade`
  half weapon damage, radiant `vulnerable`), the hobgoblin (`H`: `martial`, once a turn
  through `martialUsed`) and the kobold (`Y`, pack tactics); rooms add rules-11 spawns through
  `level.added11` and dark through `level.dark11` (`filesForRoom` takes the level, so every
  `added*` spawn's figure loads), and rules-10 fights are replayed by
  `tests/fixtures/v10-fights.json` (`scripts/v10-fixtures.mjs`). Rules 12: heights in steps
  (`level.heights` `[x0, z0, x1, z1, h]`, a `high` ledge is 1; `grid.heights`, `heightAt`) and
  ladders (`level.ladders`, `grid.ladders`): a rise of 2 or more is a `cliff`, skipped by
  `grid.neighbors` (so paths, the AI's fields and sound) unless a ladder joins the two tiles,
  each step climbed costs a tile more in `moveCost`, raised ground hides what lies past it
  (`risesBetween` in `lineOfSight`, for the rules and the fog alike; it only ever takes sight
  away), no melee, shove, grapple or Help across a cliff unless one flies (`reachesAcross`,
  also in `canOpportunityAttack`), high ground from any step higher, and a push off is
  `steps`d6 (`pushTo`'s `steps`, `tumble`'s) while higher ground stops one. Drawn by STEP a
  step in `render/board.js` (a course a step, `ladderMesh`; the blocks are `pickables`, so a
  tap on top picks the raised tile). Rules-11 fights are replayed by
  `tests/fixtures/v11-fights.json` (`scripts/v11-fixtures.mjs`); `tests/heights.test.js`
  checks every tile of a room with heights can be walked to. Rules 13: second paths
  (`PATHS`, `PATH_CLASSES`, `SRD_PATH`, `applyPath` in `units.js`: a path's `swaps` take the SRD
  path's pieces out, its `levels` add its own; a party record's `path`, `choosePath` and
  `heroPath` in `campaign.js`, a link's hero `path`, co-op's own `path` step, the camp's `pathHtml`).
  The pieces only exist under rules 13, so each rule is just a passive or feature check:
  `holdLine`, `bulwark` in `acOf`, `lanternBurst`, `lanternAura` (`lanternLit`), `shoulder`,
  `crush`, `grimHarvest` (the `harvest` event), `boneServant` (a `servant: true` hero-team
  skeleton played by `monsterTurn`: `heroCommands` in `main.js`; it never counts as a hero in
  `checkEnd`, the party record or the tallies), `deepGrasp` (`pull`), `shadowStep`, `tailwind`,
  `stormHeart` (`storm`), `loneKnife` (`alone`), `nightCloak`, `snare` (the `snare` command,
  `setSnare`, `SNARES`; a trap's `snare`, `ensnare` and the `snareSave` event), `netter` (an
  attack's `net`), `ringingBlow`, `stillMountain`, `keepWatch`, `cleanse`, `mockingDirge`,
  `dirge` (in `moraleAfter`), `bitingRoots` (`rootsBite`) and `barkskin`; `blinded` is a
  condition. Their lines are `hud.logPath`, their animations `playPathBlow` in `animate.js`.
  Rules-12 fights are replayed by `tests/fixtures/v12-fights.json` (`scripts/v12-fixtures.mjs`);
  `tests/paths.test.js` checks each path.
  Rules 15: exhaustion (a party record's `exhaustion` 1-3, copied onto the hero: `checkMode`
  makes ability checks disadvantaged from 1, speed halves at 2, `exhausted` attacks and saves at
  3), scouting (the Game's `scout`, `ambush` puts the heroes first like the horn, `alert` leaves
  no one `unaware`; `sc` in a link) and rooms that change by round (`roomShifts` from `newRound`:
  `level.blaze` `[round, x0, z0, x1, z1]` adds lasting `room` coals, the `blaze` event; a
  ceiling's third number is the round it falls, `creak` the round before, then `collapse` with
  `caveIns`). Rules-14 fights are replayed by `tests/fixtures/v14-fights.json`
  (`scripts/v14-fixtures.mjs`). The camp side is outside the rules: `game/roomGoals.js` (a
  room's bounty, `roomGoal`/`goalMet`; pressing on, `PRESS_AFTER`, `state.pressed`, cleared by
  `restParty`) and `game/scouting.js` (`scoutRoom`, its d20 from the run, `state.scout`), and
  attunement is `attune: true` items, `ATTUNE_MAX` in `equipProblem`. A won room is settled by
  `completeFight` in `game/settle.js`, kept out of `campaign.js` because the title loads that.
  The camp shows these through `ui/campExtras.js` (`decorateCamp` from the camp's `onShown`,
  its styles in `styles/campMap.css`), since `camp.js` is on the title's budget.
  `RULES` lives in `game/elites.js`.
  Act six (the Frozen Deep: `rimegate`, `icefall`, `hoard`) needed no bump: its rules are
  template and room fields older fights never had. Black ice is `level.ice` rects (`this.frozen`:
  difficult unless `icewalk`, and `slippery` steps make a DEX save, `ICE_DC`, a slip with `ice`;
  drawn by `board.frozen` through `setIce`, the `blackIce` layer and frost). A breath weapon is
  a template's `breath` (`breathe`: it takes the whole Attack action in `attack()` while charged
  and the foe is within `range`, a cone that spares its own side, `shake`s cracked ceilings,
  recharges as `spent.breath`; the `breath` event, `playBreath` in `animate.js`, `coneFx`'s
  `frost`). Skarnvald's lair is `icefall` (`iceShardsFx`), her relic `scale`. The wolf and the
  dragons are Quaternius models recoloured by a spec's `paint` (a material name to a colour, set
  before `tint`).
- `src/render/` is three.js only. Animations use `tween`/`wait` from `render/tween.js`, so
  they follow the monster-turn speed setting (`playback.rate`). `calm()` there is reduced
  motion (the Motion setting, or the system's on System; `data-motion` on `<html>` for CSS):
  no shake, no camera pans, no drifting text, a still banner skull, steady torches without
  embers or dust (`Motes` in `render/motes.js`) and no hit-stop.
  The 3D view draws every frame only while something moves (`animating()` in `tween.js`:
  tweens, waits, input), else about 15 a second (`stage.js`). Anything else that moves the
  scene for a while (a camera glide, a clip, fog) calls `keepAwake(ms)`, or it will stutter.
  Shadows are redrawn on those frames and every 4th idle one (`shadowMap.autoUpdate` is off).
  With Glow on a fine pointer, the torch nearest the hero whose turn it is casts shadows too
  (`board.setTorchShadow`: only ever one, so the light count holds and nothing recompiles).
  The pixel ratio adapts to frame time (`sharpness` in `stage.js`: 1 to 2, a phone up to 2
  from its 1.5 start, a desktop never above its start).
  Draw a frame with `stage.render()`, never `renderer.render`: with glow (bloom, the `glow`
  setting: `auto` is off on a coarse pointer, `applyGlow` in `main.js`) or photo mode's blur on,
  `stage.setEffects` loads `render/post.js` (its own chunk: `vite.config.js` keeps three's
  `postprocessing/` and `shaders/` out of the three chunk) and frames go through its composer,
  which swaps the background for its inverse-ACES colour so it isn't tone-mapped twice. Only
  light above its threshold glows, so keep plain highlights below white.
  Walls get a shading strip at their feet (`addAO` in `board.js`; `redoAO` after a secret
  door opens). The pack's floors and walls get stone grain (`render/grain.js`, `stoneGrain`, its
  act's stone from `ACT_STONE`: moss, veins, sandstone, soot, rime; by world
  position, from a material's `userData.grain` set in `dungeonKit.js`) and every board and figure
  material the bounce light (`render/bounce.js`: up to `MAX` spots filled each frame by
  `board.tickBounce`, the camera from `stage.render`); both are patched in `addToCell` after the
  clone, since `clone()` drops `onBeforeCompile`. Puffs and blasts that meet the floor fade
  there (`softGround` in `render/soft.js`). A torch's flame is a camera-facing card drawn by `render/flame.js`
  (`flameMaterial`, patched in `addToCell` by `userData.flame`; `flameTime` from `board.tick`).
  Tharok (`v`), Nekhet (`l`), the gargoyle (`a`), Grukk (`b`), Varek (`w`), Ysolde (`q`), the goblin
  (`g`), ghoul (`u`), ghast (`h`: the ghoul's, bigger), zombie (`d`), fallen knight (`x`),
  basilisk (`z`), mummy (`y`), wraith (`t`), shadow (`p`), hobgoblin (`H`), kobold (`Y`), cult fanatic
  (`f`) and ice mephit (`E`) are generated meshes in `public/models/bosses/`,
  skinned by `scripts/boss-models.mjs` to a KayKit figure's rig (its `base`; the basilisk's `beast` is
  the Quaternius rat's), so they play the
  pack's clips and hold its weapons; the script widens joints in the clips' tracks and gives the
  gargoyle and the mephit `wing.l`/`wing.r` bones with a beat of their own. A clip added to `SPECS` for one of
  them needs the script run again (`tests/bossModels.test.js` checks).
  The heroes' figures (`public/models/heroes/`, `hero` in the script) are made the same way: a hero is
  painted without a cape and keeps the pack's `_Cape` mesh, which `regalia.js` dyes, and its spec's
  `clasp` says where the cape's clasp sits; a spec's `tint` and `recolor` reach only the pack's
  pieces they hold, never the painted body. The pack figures no one wears any more, whose rigs the
  script still needs, are in `docs/boss-models/rigs/`.
  A model spec's `ghost` makes its materials `userData.ghostly` (`edge` the glow's colour),
  patched by `ghostly` in `UnitView` (`render/ghostly.js`); a walking ghost, or a solid figure
  with `wisps` (a colour), leaves `ghostWisp`s, and `hover` holds one off the floor until it falls
  (`GltfRig.float`). A felled figure falls with the killing blow
  (`impact` keeps `lastBlow`, `fallWith` in `die`; `getUp` brings it back to its base). A struck figure flashes and its rig freezes (`impact` in `unitView.js`,
  `GltfRig.freeze`); a slain monster burns away (`burnAway`, `render/dissolve.js` patched into
  its own materials, `edgeColor` picks the rim), so a figure's materials are cloned (`own`)
  before they're changed.
  An effect's light is a `SpellLight` (`render/lights.js`), never a new `PointLight`: the scene
  keeps 4 point lights and lends them to the brightest stand-ins, since changing the light count
  recompiles every lit material. Floor marks (`render/marks.js`: soot, char, remains through
  `board.marks.add`) are drawn only and gone on reload; so are footprints (`render/tracks.js`,
  aged by the `round` event) and the floor's loose bits (`render/clutter.js`, one instanced
  mesh a kind, fogged per piece), both fed each step through `board.tread` from `moveAlong`'s
  `onStep`; a scorch or char mark also `blast`s the clutter. Water reflections
  (`render/reflect.js`, one three `Reflector` over every pool, its fog a vertex attribute) go with
  the Glow setting (`board.setReflections`); they leave the floor's meshes out of the mirror.
  A caster's runes are `castGlyphs` (`render/glyphs.js`, from `cast` and `shoot` in `unitView.js`;
  `schoolColor` maps a spell id, so a new spell needs a school in `SPELL_SCHOOL`), and the light
  gathering at their hands is `windUp` (`render/windup.js`, by `spellLevel`; not awaited, so a
  spell's timing is unchanged). A scorch or char
  mark also scars the walls facing the camera beside it (`board.scars`, `render/scars.js`; Shatter
  and Thunderwave through `crackWalls` in `animate.js`); a missed arrow or javelin aims wide
  (`wideOf`) and `shootProjectile`'s `missed` hands it to `board.arrows.fly` (`render/arrows.js`),
  which sticks it (a closed door's shafts ride its hinge; `removeProp` and `revealSecret` clear them).
  Taking the stairs, `board.focusFloor` ghosts the floor being left (`lowerCells`, in `tickFog`)
  and `stairCamera` in `camera.js` tips and leans the camera (skipped under `calm()`).
  `setVision`'s `from` (the eyes) delays each newly seen cell (`cell.delay`), so sight sweeps in. The haze at the explored map's edge and
  over a lower hall is `render/wisps.js`. A new fight's room rises into place (`board.rise`,
  skipped on a restored fight and under `calm()`); while it does, `liftAt` carries each tile's
  offset, so figures and overlays ride up with it. Outlines (`render/outline.js`,
  `UnitView.setOutline`) follow `board.hover` and `board.targets` from a ticker in `main.js`.
  An area spell's rune circle is `board.setRunes` (the preview) and `flashRunes` (a monster's
  cast, awaited in `animate.js`). A wounded figure stoops and sways through its `lean` group
  (`animateHurt`, from the HP its bar shows). In a dark room (`board.setDark`, `DARK_SEEN`) each
  hero gets a torch at the fight's start (`carryTorch`): those lights are made once a fight,
  never added later. Banners, cobwebs, drips and the rat out of sight are `render/life.js`,
  drawn only. A smashed prop goes through `board.smashProp` (debris), not `removeProp` alone.
  Conditions drawn on a figure are `render/auras.js`, set from `updateStatus` (a new condition
  that shows needs a kind there; buffs are `runeRing` kinds: `faith`, `inspired`, `ward`, `blessed`); a paralysed or petrified figure's pose holds (`held`, the rig's
  `held`). Idle looks and glances (`idle`, `glance`, called by `lookToward` in `animate.js`) turn
  `lean` about y. An act's light is `render/mood.js` through `stage.setMood` (colours only); a
  new room needs its act in `ACT` there. The camera's moves live in `src/camera.js`
  (`createCamera`: framing round the HUD with `hudInsets`, `keepInView` on a phone, a named
  foe's sweep `bossSweep`, the last blow's slow close-up `lastBlow` through `easeCamera`,
  `stairCamera`, the Floor peek `peekFloor`, turning the view `turnView`; a newer pan takes
  over through `panTween`), and they skip under `calm()`, as does `board.lairShake` in `main.js`. The red edges are `#vignette` (`data-level`).
  Raised ground is `stoneBlock` with `stoneSide`/`stoneTop` (`render/stone.js`, canvas textures
  made once). The rock under the room's edge (cliff, foundations, roots, a mist far below) is
  `render/bedrock.js` (`board.bedrock`, each stretch in its border tile's cell); a chasm's faces
  share its `rockTexture` and get `shaftRubble`. The walls' dressing (cracks, fallen bricks,
  alcoves, chains, moss) is `render/wallDecor.js`, through `board.dressWalls(secrets)` from
  `main.js` (never on a secret door; in the wall's cell, faded with it through
  `board.wallDecor`); what hangs from above is `render/hangings.js` (`board.hangings`, faded
  when it would cover a figure on screen, swung from its top). The wall lights after the first
  act are `render/sconces.js` (`sconce(act)`; the act from `actFor` in `mood.js`, passed to
  `new Board(grid, stage, { act })`), and moths round them and steam off the water are
  `render/moths.js` (`board.moths`, hidden under `calm()`). Light off the pools and the rings and splashes
  of a figure wading are `render/water.js` (`board.water`: one caustics mesh, its fog a vertex
  attribute; `step` from `board.tread`). A monster first seen on the tile it began on (`homes` in
  `main.js`, none on a restored fight) or arriving mid-fight comes on through `enterView`
  (`render/entrance.js`, `UnitView.enter`: `dig`, `drop`, `mist`, `step`, after `board.riseEnds`);
  its turn waits for `view.entered`. `hitFx` picks its debris by what the target is made of
  (`STUFF` by code, `MAKEUP`, sparks off AC 17 and up). A killing blow throws a monster back (`impact`);
  a skeleton falls into a heap (`collapse`, `render/bones.js`, also on a restored fight; its
  meshes are `userData.keep`, out of `fadeMeshes`), and Undead Fortitude plays `stagger`. An
  opened chest's loot flies to the hero (`lootFx`, `render/loot.js`, in `playChest`) after a beam in its best find's colour (`rarityBeam`, `rarityOf`: `RARITY_COLORS`), A creaking ceiling sheds grit until it falls
  (`board.creak`, from the `creak` event), an ambush's scout shows where the monsters wait
  (`glimpse` in `main.js`, through `board.eyes`), and an exhausted figure droops (`animateHurt`
  reads `unit.exhaustion`). The
  `round` event lets `board.critters` (`render/critters.js`) send bats, dust or a wall spider. Many small parts of one piece (links, a lamp's
  parts) are joined into a mesh a material by `mergeMeshes` (`render/merge.js`) before the piece
  goes into its cell: a draw call each otherwise, again in the shadow and GTAO passes. Doors, chests and portcullises
  rattle, jolt and slam in `openDoor`, `shutDoor`, `openChest` (`chestGlow`) and `setGates`,
  with grit through `board.sift`; under `calm()` they keep the plain swing. Lingering smoke, embers and
  frost crystals in `effects.js` run on after the spell's own effect without being awaited,
  and skip under `calm()` where they'd drift; GTAO leaves out sprites as well as see-through
  meshes. Mist in chasms and over the lower hall and, with Glow, the torches' and braziers'
  light shafts are `render/haze.js` (`board.haze`; `setReflections` toggles the shafts); a door
  opened onto unseen ground spills light through it (`haze.doorBeam`, from `openDoor`). A blast
  calls `board.gust(at, radius, strength)` (`render/gust.js`, none under `calm()`): the mist,
  wisps and motes read `push(x, z)` each frame and are blown aside, then drift back; the
  hangings swing after it as damped pendulums and banners and webs stir (`blown` in `life.js`). The turn
  order's portraits are the figures' models drawn once a kind by a throwaway renderer
  (`render/portraits.js`, `hud.portrait`; the icon until it's ready, `onReady` redraws).
  The camp's hearth (`render/hearth.js`, `mountHearth`, lazily from `showHearth` in `main.js`,
  styles in `styles/hearth.css`) is a third renderer: the living party seated round a fire at
  the foot of the camp's left column (held mid `rise` clip, `SIT`), drawn only while `#camp`
  shows, at most 30 frames a second; its fire is a PointLight of its own scene, its flames a
  `flameShader(material, time)` on its own clock.
  A figure holding a weapon mesh (`rig.blade`, `bladeOf` in `render/weaponTrail.js`) leaves a
  `weaponTrail` through its melee clip; the rest keep `slashFx`. A hero's plain blow takes its
  class's colour (`CLASS_TRAIL` in `animate.js`). When a fight ends the winners cheer and a hero
  beside a fallen friend kneels (`celebrate` in `animate.js`, `UnitView.cheer` and `kneel`),
  before the banner (a sword class holds its swing's wind-up, `BLADE_CHEER`). The camp's
  parchment (map, room card, headings, hero cards) is `styles/campMap.css`, loaded by `main.js`;
  the party's token on the map is `ui/mapToken.js` (`watchMapToken`: it watches `#camp-map`'s
  redraws, leans toward the chosen room and walks the line after a fight; drawn only), and
  `ui/mapDress.js` (`watchMapDress`) dresses each act's stretch of the map and stamps cleared rooms.
  Clean feet print the act's ground (`GROUND` in `tracks.js`: moss, sand, ash, frost), and sand
  and snow puff up under a step in sight (`PUFF`, `board.tread`). A speech bubble opens with its
  first word written, so a busy frame never shows it empty.
  How a blow lands is `render/blows.js`, from `blowOf` in `animate.js` (the attack's name: blunt
  squashes, an edge cuts, an arrow, bolt, javelin or dart sticks in `view.stuck` until its turn,
  `unstick` from `onTurnStart`); the damage float's `k-<kind>` class comes from `blowOf`'s `dmg`
  or `SPELL_DAMAGE` (through `setFloatKind` round `castSpell`), styled in `styles/flourish.css`
  on the float's inner span. A named foe's title card is `ui/bossCard.js` (`showBossCard`, its
  ink from `ACT_INK`), placed under the turn order. Spells meeting water are
  `render/waterSpells.js` through `board.water.meet(kind, tiles)` (`soak` in `animate.js`); the
  glaze melts on the `round` event (`water.thaw()`) or under fire.
  A monster's alert shows `alertMark` (`UnitView`, a `!` or a `?` for noise, from the `alert`
  event's flush in `main.js`, styled in `flourish.css`); a miss is drawn by `evade` with
  `evasionOf` (`render/evade.js`: `block` at `BLOCK_AC` and up, `parry` for a melee blow on a
  figure with a blade, else `dodge`; `EVADE_WORD` is the float's word). A felled foe's `xpWisps`
  (`render/sparkle.js`) fly to its killer (`app.killer`, kept from the `death` event's `source`),
  and `board.sparkle` (`Sparkle`) glints closed chests (a chest's `opened`) and coins in sight.
  The hearth's sky is `render/campSky.js` (`campSky`, its act from `skyAct`, `SKIES`), the map's
  new act inks in through `inkAct` in `ui/mapDress.js` (the furthest act seen under
  `crypt-skirmish:map-act`), and `ui/pageTurn.js` (`pageTurn('fight' | 'camp')`, styled in
  `flourish.css`) turns a page from `enterRoom` and from `showCamp` when the banner was up.
  A slain monster in sight spills coins (`render/coins.js`, `board.coins.spill` from
  `damageReaction`, `coinsFor`: by XP, none in `NO_GOLD`); a won fight's `battleMapEnd` in
  `main.js` gathers them (`coins.gather`), raises the camera over the room (`overview` in
  `camera.js`, its `back` undone by the next `startFight`) and inks the fight's map
  (`inkBattleMap`, `render/battleMap.js`: the heroes' `move` paths kept in `trails`, `kills`;
  `#stage > canvas.inked` warms the picture). The turn order's portraits are live through
  `--hp` and `hud.flinch` (styles in `flourish.css`); a new round deals them in (`dealt`, `--deal-at`) and a slain foe's burns away (`hud.burn` from `damageReaction`, then it's left out). A concentrating caster stands on the `focus` aura's sigil (`auras.jolt` when a save holds, `auras.shatter` when it breaks, from the `concentration` event in `main.js`). A new fight's room name is `showRoomCard` (`ui/roomCard.js`, its act's sketch; `hideRoomCard` before a boss's card). A level-up lights a pillar over the hero
  by the fire (`hearth.celebrate(codes)` from `showCamp`) and gilds their camp card
  (`leveled` in `decorateCamp`, styles in `campMap.css`). The hearth's `dress` bandages a hero
  under three quarters of their HP and puts each relic in a hand (`handslotr`: the glTF loader
  drops dots from names), and `hearth.mood('defeat')` from `showCamp` lowers the fire and slumps
  the party. A won room's finds are the banner's `spoils` (from `completeFight` in `settleFight`,
  drawn by `renderSpoils` in `ui/banner.js`, styles in `banner.css`).
  A hero's gear is `render/regalia.js` (`regalia(fig, unit)`: the relic charm at the hips, an
  `attune` item's glint on the chest, from level 5 the `_Cape` dyed by `unit.color` and a clasp),
  as `UnitView.regalia` (its relic set by `main.js` from `game.relics`, ticked in `animate`) and in
  the hearth's `dress` (`fig.userData.regalia`); portraits are drawn once a kind, so they don't
  show it. Snow, spores and seeping drips are `render/weather.js` (`board.weather`, by act: one
  point cloud, its size in world units through the camera's zoom, each point fogged by its tile,
  blown by `push`; a drip on water rings it, `water.ring`). Glowing mushrooms and crystals are `render/glowcaps.js` (`board.glowcaps`, by act,
  along walls, through `addToCell`; `step` from `board.tread` brightens them). A crit in sight
  is `critPanel` (`ui/critPanel.js`, from the hit in `animate.js`, at most one every `GAP`, none
  under `calm()`), and `dmg`/`crit` floats are brushed ink in `flourish.css` (`--dry` flakes them
  through a mask, so anything round the float stays inside its box; `big` from `animate.js`, a
  crit or a third of the target's HP, adds the splatter).
  `render/floors.js` (`board.floors`) draws damp stone by water, frost from `setIce`
  (`setFrost`), glowing seams from `setFire` (`setSeams`) and a blaze's oil not yet alight
  (`setOil`, from `oilTiles` in `main.js`; `raceFlames` spreads a `blaze` event's fire tile by
  tile); burning tiles get flame cards (`board.setTongues`); blood marks dry and a Fireball's `molten`
  ring cools through `marks.age()` on the `round` event (lightning leaves `glass`, frost `rime`,
  cracked by a step through `marks.step` in `board.tread`), updating the fog's `base` colour, not the material's.
  A figure going up or down a step or a ladder in `moveAlong` sets `climbing` (so `animate`
  doesn't ease its lift) and hops or climbs (`climbLadder`), then `settle`s; `impact` also
  knocks the figure back from its attacker. With Glow, `post.js` adds GTAO (`aoPass`, off on a
  coarse pointer, at half size on a pixel ratio of 1.5 and up, where the frame isn't
  multisampled either from 2 up; transparent no-depth meshes are left out of its depth pass) and the act's
  grade (`mood.js` `grade`, `stage.setMood` → `post.setGrade`). Shadows are `PCFShadowMap`
  with `sun.shadow.radius` (three r187 dropped `PCFSoftShadowMap`).
  The view turns in quarters (`stage.turn(dir)`, Q/E, `#turn-toggle`, a two-finger twist, a
  pad's LT/RT) about the ground in the middle of the free area; `stage.view()` is the diagonal
  the camera stands on (`render/view.js`: `inFront` for wall fading, `compass`, `twistTurn`), and
  a new fight calls `stage.turnHome()`. Anything drawn to face the camera reads `stage.view()`
  (the brazier shafts in `haze.js`); wall decor stays on the walls facing the usual corner, and
  from another side a stair may sit behind a wall. A turn rotates the camera a little each frame
  by what's left (`rotateBy`), and every other camera move, and photo mode, calls
  `stage.finishTurn()` first, so the view always ends square on a diagonal.
  A wall in the way fades by `ditherable` (`render/dither.js`, a `uFade` that discards pixels in
  a Bayer pattern), never by `transparent`. Figures get `rimLight` and `contactShadow`
  (`render/rim.js`); these, `dither` and `dissolve` patch `onBeforeCompile`, so each chains the
  one before it and adds to `customProgramCacheKey`. Water's depth and alpha ride its vertex
  colours (`waterSheet`, RGBA) and dry edges get a shore strip (`this.shores`). With Glow,
  `post.js` blurs the screen's top and bottom (`TILT`, off while photo mode's Blur is on) and
  warps it for a moment (`stage.warp(at, 'ring' | 'heat', { radius, ms })`, at most `WARPS`
  at once, skipped under `calm()`); a spell's warp goes in its case in `animate.js`. A crit or a
  kill punches through the grade pass (`stage.punch(strength, ms)`: split colour at the edges, a
  drained picture, skipped under `calm()`) with `sfx.thump`; a heavy blow splashes the wall
  behind the target (`board.scars.splat`, its colour from `splashOf` in `effects.js`).
  Clamp any `pow` in vertex or colour maths (`Math.max(0, …)`): one NaN pixel spreads over the
  whole screen through the glow's bloom.
- The logo is `docs/logo/` (its README says how it was made): `npm run logo` makes `public/logo.webp`
  (the title's and boot screen's heading) and the app icons, `npm run steam:capsules` lays its
  lettering over the store art and the link preview, `npm run steam:assets` frames the desktop icons.
- The end banner's 3D emblem (`render/titleLogo.js`, its own renderer and chunk) laughs at the won
  campaign and chatters after a defeat (`bannerSkull` in `main.js`, loaded the first time). It replaces
  its still (`public/banner-skull.jpg`, the same size) once the skull in `public/models/skull/` loads;
  without WebGL, with Data Saver or on 2G the still stays. Clicking it (or K) plays its moves in turn
  with `sfx.skull(move)`; its eyes follow the pointer (`pose.look`). `npm run stills` re-renders the
  still and the README's title and victory screenshots. The skull is `skull.glb` (from its OBJ scan by
  `scripts/skull-glb.mjs`).
- The itch.io build is `--mode itch` (`import.meta.env.MODE === 'itch'`): base `./`, no service
  worker, replay and challenge links point at the GitHub Pages site (`SITE` in `links.js`), co-op
  invites copy a room code (`ITCH` in `ui/coop.js`), Umami takes its frame's hosts (`ITCH_HOSTS` in `stats.js`) into a website of its own (`ITCH_WEBSITE`),
  and `LOSS_API`/`COOP_URL` point at its own Worker, `crypt-skirmish-itch` (`[env.itch]` in
  `worker/wrangler.toml`: its own D1, rooms and rate limits; `npx wrangler deploy --env itch`).
  A Worker takes calls only from its `PLAYERS` var's pages (`playersOf`; none means GitHub
  Pages). Check the build in a frame on another origin.
  Its title says where the GitHub Pages copy is and links the page's discussion board
  (`mountItchNote` in `ui/screenTools.js`, from `SITE` and `COMMUNITY` in `links.js`). After a deploy, `.github/workflows/itch.yml` pushes `dist-itch` with butler to the
  `ITCH_GAME` variable's `:html` channel (`BUTLER_API_KEY` secret); it skips without them.
- Production builds register `public/sw.js` (`src/offline.js`), an offline copy: pages from the
  network first (4 s), hashed `assets/` from the cache, everything else from the cache and
  refreshed behind it. The page posts the files it loaded before the worker ran; the worker
  saves the Latin font files from the saved Google Fonts stylesheet itself. Change `CACHE` in
  `sw.js` to drop every saved file. When the page has sent everything, the worker answers and
  the title's foot says it's saved (`ui/appStatus.js`, with the install tip, the no-signal line
  and a new deploy found by fetching the page with `no-store`, which the worker passes by).
  The dev server never registers it, so that line never shows there; test it on
  `npm run preview` in a throwaway headless Chrome, not the browser pane's profile.
  A page left open across a deploy asks for files that are gone (Vite's `vite:preloadError`):
  `staleFiles.js` (from `offline.js`, every build) reloads it once, and a failure straight after
  that reload is reported. `vite preview` answers a missing file with the page, so test it on a
  server that 404s (Python's `http.server`), like GitHub Pages.
- Play stats (`src/stats.js`): Umami Cloud, loaded by `boot.js` after the page has loaded,
  only on fatihsenel.github.io, with the `stats` setting on and no Do Not Track. Events go
  through `track()`: `settleFight` (real runs, dailies and links, not `?level=` fights),
  `startCampaign`, Continue, New Game+, dailies, the stops, replays, challenges and sharing, a fight
  left on `pagehide` (`leftEvent`), and crashes (`watchErrors`, from `boot.js`: type, file, line,
  column, browser, never the message; 3 a visit). Fight events carry the input used most
  (`watchInput`, `takeInput` at a fight's start and end), and `perf` goes once a visit from
  `stage.perf` (frames drawn back to back while moving). On the dev server they're logged
  as `[stats]` in the console instead. A new event goes there, with no names or free text; its
  builder goes in `src/statsEvents.js` (stats.js is on the title's budget) and a row in
  `docs/stats.md`.
  Each event is also counted by day in the Worker (`sendTally` → `/event`, the `tallies` table,
  read by `/tallies` with the read key); a new event or property needs a line in `TALLY_EVENTS`
  in `worker/src/index.js`, or the Worker refuses or drops it.
  A lost run or daily also sends its record, names stripped (`withoutNames`, `sendLoss`), to the
  loss-replay Worker in `worker/` (Cloudflare, D1, deployed with `npx wrangler deploy` from there);
  `?losses` (`ui/losses.js`, loaded by `boot.js` instead of the game) reads both Workers (`SITES`:
  GitHub Pages' and itch.io's, each with its own read key, `crypt-skirmish:loss-key` and
  `loss-key-itch`, both kept out of backups; the itch Worker lets GitHub Pages read it through its
  `READERS` var, `readersOf`, never upload): play stats from `/tallies` as tiles (`statsHtml`,
  with the rooms to tune: `toTune` in `tallies.js`, a room lost or left clearly more often than
  the rest, `TUNE_MIN` fights and a Wilson interval; the digest lists them too),
  losses over time from `/days` (fights won and lost a day, in all and by room: `dailyFights`,
  `trendHtml`; left out quietly when a Worker hasn't got it; a balance change is a `TUNINGS`
  line in `ui/tunings.js`, drawn by `changesIn`: add one with each change),
  where they fall from `/summary` (`summaryRows`, `summaryHtml`), and the losses merged newest
  first (`mergeLosses`) as cards (`lossCard`), each replayed by `game/lossStory.js` (`lossStory`:
  the party, the round, tile and foe each hero fell to, the foes left), and between them the
  Autopsy adding up the replayed cards (`autopsy` there, drawn by `autopsyHtml` and `deathMap`:
  the deadliest foes, the classes that fall and how soon, what the fallen left unused (`keptBy`),
  how they came in (HP, level, d20s: `start`, `dice`), a room's map with a dot a fall). Cards
  carry Seen and a note (`triageOf`, `setTriage`, `crypt-skirmish:losses-seen`), and Play
  stats the comebacks (a campaign fight's `attempt`, `attemptOf` in `statsEvents.js`, added by
  `fightEnd.js`; `comebacks` and `comebackText` in `tallies.js`). `src/tallies.js` (`readTallies`) reads the tallies for
  that page, the digest and the daily crash check (`scripts/crash-check.mjs`, `crash-check.yml`:
  yesterday's `/tallies?day=`, failing the run on any crash) and the daily spike check
  (`scripts/spike-check.mjs`, `spike-check.yml`: yesterday's loss rate a room from `/days`
  against the 28 days before, `spikes`). The scripts run in plain Node, so
  they take the Workers' addresses (`WORKERS`, the itch build's read with `ITCH_READ_KEY`) and
  Umami's two websites (`UMAMI_WEBSITES`) from `tallies.js`, never `stats.js`, whose `import.meta.env` only Vite fills.
  Uploads are limited per address (`UPLOADS` in `wrangler.toml`), unpacked to check they're a lost
  fight in the room they name (`checkCode`), and capped at `DAILY_CAP` a day.
  The Worker's tests (`tests/worker.test.js`) use a fake D1.
- Co-op (Play together): `src/coop.js` (`CoopLink`: the socket to a room, its `log` in the
  relay's order, `next(game, at, stop)`), `ui/coop.js` (`CoopLobby`, `fightFrom`: a fight is
  `{ node, level, difficulty, classes, seed, rules }`) and the relay, `worker/src/room.js`
  (`RoomCore`: players, host, `seats` by hero code, the log; a command's `at` must be the log's
  length, else `stale`, and that player is refused until it sends `ready`; `CoopRoom` is the
  Durable Object, `scripts/coop-relay.mjs` the same core on this machine). In `main.js`, `coop`
  holds the fight: our heroes' commands apply at once and go out from `command` (`coop.at`), a
  friend's are played by `coopRemoteTurn` like a replay, `coopStale` and a reconnect's sync
  rebuild the fight from the relay's log (`coopRebuild`, a `resume` with `coop: true` that
  `replaySaved` doesn't check), and `coopTick` runs the turn line, the 90 s turn timer (a friend's
  device ends a turn 45 s past it, in case that device stalled) and the host's takeover of a
  player gone 15 s. `isHeroTurn` is false for a hero that isn't ours; undo
  is off; nothing is saved (`fight` is null, `settleFight` gets a store that does nothing).
  A whole run together (`fight.run`) is `game/coopRun.js`: one log for the run, the heroes'
  commands and camp steps (`{ type: 'camp', act }`), `CoopRun.step` applying the camp's rules
  and `rebuildRun` building a run from its log (on joining or out of step: `coopLoadRun`); a
  step that no longer fits is skipped on every device. Camp steps apply when the relay echoes
  them (`coopPull`); ways on, scenes, events and the banner's buttons are votes (the relay's
  `votes`, `coopVote`), settled by the host's device (`coopDecide`, a `decided` step); gear,
  picks, styles and trades are a player's own (`coopOwn`). The relay keeps a run 30 days
  (`RUN_IDLE_MS`), its log in `log:<k>` chunks, gives heroes it `lent` the host back on return,
  and `hello` under an away player's name takes their place (`rename`).
  The relay never runs rules, so a rules change needs nothing there: a fight carries `rules`,
  and a host on newer rules than a guest is refused on the guest's side. Test it with several
  headless Chromes (each its own player: the id is per tab, in sessionStorage) against
  `npm run coop-relay`.
  Versus is a one-fight co-op whose `fight.versus` is the dungeon's player id (the lobby's
  `draft.monsters`): `game.versus` on every device, `aiTurn` in `game/replay.js` decides once a turn
  (memo `game.versusTurn`) which monsters the AI plays (unaware, routed, turned, summoned) and which
  are commanded; `replayFight` and `commanded(u)` in `main.js` follow it. A monster's `auto` command
  runs the AI's steps without ending the turn (`playCommand` draws them); `dungeonPass` sends it and
  an `end` (the Dungeon plays button, `MONSTER_TURN_MS`, or the host's takeover). `coopSeat` gives
  monsters to that player, `dungeonSide()` lifts the fog for them, `versusBanner` words the end. Only
  the device whose turn it is throws the d20 (`throwsOwn` asks `app.isHeroTurn()`).
- Input lives in `src/controls.js`: mouse, touch and the arrow-key cursor (`stepTile` in
  `input.js`), which reuses the hover tile. Enter picks a tile and Enter again acts, like a
  second tap (`enterStep`). A move click on a party member picks the free tile behind it
  (`floorBehind`). Screen readers hear log lines, turns and the cursor's tile
  through `announce()` (`ui/announce.js`), so a new spoken message goes there. 1-9 and 0
  press the action bar's first ten buttons (`pickByNumber` in `hud.js`; moves few turns need
  fold behind its More button, `RARE_ACTIONS` and `more`); R reads `surroundings()`; V (or the Floor button, shown in rooms on two floors) looks along the nearest stair
  (`otherFloor`, `peekFloor` in `camera.js`). A foe that acts out of sight leaves rings where it
  was heard (`heard` in `main.js`, `board.heard`) and a pair of eyes over them (`board.eyes`,
  `render/eyes.js`, coloured by `eyesOf`), drawn only, never in the rules.
  The log can show one figure's lines (`filterLog`: double-click, F or a long press on a name);
  rounds and turns fold through `fold`, so a filtered log refolds them once it's cleared.
  What the hovered tile would do (path, odds, blast, the hint) is drawn by `refresh` in `preview.js`.
  A gamepad (`gamepad.js`, polled on a 16 ms timer while one is connected) presses those same
  keys on the board (A is Enter, after an arrow puts the cursor out), and outside a fight moves
  focus to the nearest control in a direction (`nearest`, inside `layer()`: an open overlay, the
  settings, the banner, the title or the camp). A new key shortcut that a pad should reach needs a
  button in `press`; `body.pad` shows the pad's help and focus rings, and the hint says A.
- Speech bubbles: `speech.js` has the lines and picks the moment (`attackMoment`: a kill, a
  crit, a hero's first blow, a monster now and then; `spellMoment`: a big spell, a heal on a
  friend, a monster's spell; `downSpeaker` when a hero falls; `thanks` from `rises`, `intro`
  when the ticker in `main.js` first sees a named foe; `hurt` under a quarter HP in
  `damageReaction`; `flee` for a turned monster's move; `replySpeaker`, a minion answering a
  named foe; `lastWordsSpeaker` from `checkGameOver`) with `Math.random`, never the fight's
  dice; `banter` gives `leaveRoom` two heroes' camp talk (`report.banter`), and a monster's
  line is kept for the bestiary (`hear`, `crypt-skirmish:heard`); `quip` in `animate.js` shows them through
  `render/speechBubble.js` (one at a time, inside the speaker's label, the `bubbles` setting;
  its styles are `styles/speechBubble.css`, loaded with the game to keep them off the title's budget).
  Each line is spoken too: `voices.say` (`audio/voices.js`, from `quip`) plays its clip from the
  speaker's pack (`public/sounds/lines/<id>.bin`, `audio/linePack.js`: `SPEAKERS`, keyed by the
  line as written, `{name}` and all, though no clip says a name), fetched by `voices.learn` at a
  fight's start and for arrivals. `tests/linePack.test.js` fails until a new or changed line has its
  clip (`npm run battle-lines`); one the model's content checker turned down is in
  `scripts/unspoken.json` and stays silent.
  A new talking monster or class needs its lines in `speech.js`, a pack in `SPEAKERS` and a voice in
  `CAST` (`scripts/battle-lines.mjs`).
- Sound effects (`audio/sfx.js`): blows, spells, falls and the cries of monsters with no recorded
  voice are made clips, one pack (`public/sounds/effects.bin`, `linePack.js`'s layout) fetched by
  `sfx.learn` on the first tap. `audio/samples.js` has each one's takes and level (`EFFECTS`: every
  clip is mastered equally loud, so the levels are the mix), what a blow lands on (`HIT`), how it
  falls (`FALL`) and who cries how (`CRY_OF`, `CRIES`; `voices.js` plays them). A method plays
  `this.sample(id)` and, while the pack isn't in or on a thrifty connection, its old synth below; footsteps,
  doors, chests and the interface are synth only. Their words are `WORDS` in
  `scripts/sound-effects.mjs`; `tests/samples.test.js` fails until a new one has its clip.
- The narrator (`ui/narrator.js`, its toggle in `ui/audioStudio.js`) reads what a choice led to
  and then the words under a scene's, stop's or rest's picture, once a run, through
  `voices.narrate`: `showArt` in `ui/campExtras.js` tells it what's shown (`camp({ news, pic })`),
  and it stops when that goes or the camp closes. On the won campaign's banner `showEnding`
  (`ui/ending.js`) puts up `public/scenes/ending.webp` and has it read the outro's lines
  (`ENDINGS` in `game/story.js`). Its words are `NARRATED` (`audio/narration.js`), a pack each,
  `public/sounds/scenes/<id>.bin`, keyed by the words, so a reworded line is silent and
  `tests/narrator.test.js` fails until `npm run narrator` speaks it.
- Photo mode (`src/photo.js`, P or the camera button) hides the HUD and the board's highlights,
  centres the view on the current figure and lets the camera turn; Blur (B) is a depth of field
  focused on the camera's target (`stage.setEffects({ blur })`); Looks (L, a
  `#photo-look` button made by `photo.js`) are `stage.setEffects`'s `look` (`print` or
  `miniature`: `LookShader` and a strong tilt-shift in `post.js`; `ink`: its `ink()`, Sobel lines
  and hatching by tone in CSS pixels through `texel` and `px`) and `torch` (the sky and sun
  lights down in `stage.js`); Save image renders a frame
  through `stage.render()` and reads the canvas back. Monster turns wait for it (`whileAway`), and leaving restores the camera
  and frustum exactly.
- `src/ui/` is plain HTML overlays. Styles are in `src/styles/` (one file per part of the screen, imported in cascade order by
  `src/style.css`; the panels loaded later, `banner`, `bestiary`, `shop`, `town`, `coop`, `speechBubble`, `campMap`, `phoneFit`, `flourish` and `losses`, are
  there too but imported by their own scripts, off the title's budget), markup in `index.html`.
  `phoneFit.css` is how the screens fit a phone, upright and on its side (one scrolling card with a sticky ✕,
  the notch's insets, finger-sized buttons, what steps aside for what); its `body:not(#_)` outranks
  the panels' own styles, which load later.
  The camp redraws itself on every change; `show` in `camp.js` puts focus back on the same
  control (`focusKey`), and `arrive` focuses the way on and announces the room's results.
  A short note on a small label is `data-hint="…"`, never `title=`: `ui/hints.js` shows it
  as a card on hover, focus or a tap, and gives it to screen readers (a control's
  `aria-description`, else hidden text in a `.hint-read` span). A tip's words are `ui/tipList.js`
  (`pickTip`, set as `tips.pick` by `main.js`), off the title's budget. The Text size setting is CSS `zoom` on the panels
  (`data-text` on `<html>`), so cards placed by script divide by the element's zoom; the
  board's labels scale their type by `--t` instead, since zoom would move them. Copying text
  goes through `copyText` (`ui/copyBox.js`), which falls back to a panel with it selected.
- The bestiary (`ui/bestiary.js`, `styles/bestiary.css`) is a book: an index of heads (a strip on a
  phone) and one page at a time (`turnTo`), its leaf the creature's drawing, name and lore, then
  `unitCard`. The drawings are `public/bestiary/<id>.webp` and `<id>-s.webp` (`plateId`), see-through
  ink and wash made from the figures by `scripts/bestiary-plates.page.js`, so no 3D runs there.
- Settings and progress live in localStorage under `crypt-skirmish:*` keys (and the campaign
  under `crypt-skirmish.save`; Settings › Saves writes all of them but `loss-key` to a backup
  file and loads one back, `backup.js` and `mountSaveBackup` in `ui/screenTools.js`; a new key
  is backed up as long as it keeps that prefix). The corner's Full screen button is
  `mountFullscreen` there, made before the Hud so `buttonTips` gives it a card. The keys are `settings`,
  `threats`, `tips`, `history`, `achievements`, `daily`, `weekly`, `best-fights`, `bestiary`, `bestiary-read`, `slain`, `elites-slain`, `hurt`, `heard`, `last-fight`, `won-run`, `deepest`, `map-act`, `install-tip`, `loss-key`, `endless`, `endless-best`, `drills`, ….

## Adding content

- **Monster:** stat block in `game/units.js` (a free letter: the map reads every letter as a
  unit, and `m` is the mimic), model in `render/modelSpecs.js` (and a fallback builder in
  `render/models.js`), an icon in `ui/icons.js`, lore in `ui/bestiary.js` (its count is in
  the `scholar` achievement), its drawing (`npm run bestiary-plates -- <id>`, `tests/bestiary.test.js` checks), what it's made of in `audio/samples.js` (`HIT`, and `CRY_OF` if it has a made cry), a sound alias in `audio/sfx.js` (and `MONSTER_VOICE` in
  `audio/voices.js` if it shouts or growls), and lines in `speech.js` if it
  talks. Monster abilities are template fields that `combat.js` reads (`rider`, `charge`, `lurks`,
  `recklessBrute`, `rises`), never changes to `ai.js`.
- **Condition:** add it to `CONDITIONS` in `combat.js` and a line in `attackMods`. Monsters
  apply it through an attack `rider` or a spell's `condition`.
- **Elite trait:** `ELITE_TRAITS` and `makeElite` in `combat.js`; the bestiary lists them.
- **Room:** a map in `LEVELS` (`game/maps.js`) and a node in `NODES` (`game/campaign.js`).
  For the daily and weekly to draw it, add it to a new room list from a date on (like
  `TWO_FLOORS_DAILY_FROM` in `daily.js`, its weekly list filtered by `TOO_HARD`), so past days keep their room.
  Map symbols are listed in `Grid` (`game/grid.js`): `'~'` shallow water (double cost, through
  `moveCost`; a room without water or ice keeps the plain paths, so its old saves still
  replay), `'*'` a brazier (the `brazier` command, `tipBrazier`; its coals are `this.fire`, a
  `burn` move step), `'!'` a lever and `':'` a portcullis (the `lever` command, `pullLever`; down,
  `grid.gates` are solid but see-through), `'_'` a chasm (`grid.chasms`: solid for everyone,
  fliers too, but see-through and no cover), `'['` a stair down and `']'` a stair up (a room on
  two floors: the n-th `[` is linked to the n-th `]` in `grid.links`, one step apart through
  `neighbors`, so paths, the AI and sound use them; `','` cracked floor (`grid.cracks`, plain floor
  unless the room has `below`, the `[dx, dz]` to the tile under it); `grid.lower` is the lower hall, drawn shaded;
  a `stairs` move step, `takeStairs` in `unitView.js` walking each flight the board drew (`flightAt`); a hero standing on a stair sees from its
  other end too, in `updateVision`, but rules' sight is unchanged). Keep a wall two tiles thick between the
  floors, and the stairs against a far (`-x` or `-z`) wall so the camera sees them. Adding any of these to an existing room changes its
  paths or dice, so its old saves and links fall back. The last room has `final` and an
  `outro`; an earlier act's boss has `actBreak`, and a save that finished at it before the
  next act existed is reopened by `parseSave`.
- **Relic:** `RELICS` in `game/items.js` (its `boss` is the room that drops it) and its rule in
  `Game` (`this.relics`) or `completeFight` (`game/settle.js`). Relics ride in the fight record and links (`rl`).
- **Endless Crypt:** `game/endless.js`. A floor is the room id `deep:<seed>:<floor>` (and
  `:<gen>` from generation 2), rebuilt by `makeFloor` (`levelOf(id)` finds any room, campaign or
  floor; use it, not `levelById(NODES[id].level)`, where a fight's room is looked up). The dive is
  a campaign state with `endless: { seed, floor, rested, gen }`, saved under
  `crypt-skirmish:endless` (`writeSave` picks the key); `afterFloor` follows `completeFight`. A
  dive keeps the `gen` it began with (none means 1), so new monsters go in a new generation's
  pool (`GEN`, `POOL_TWO`, `BOSSES_TWO`). Generation 3 cuts chasms with their own dice
  (`crng`), so a gen-3 floor without one is its gen-2 floor; generation 4 sinks the exit's
  chamber below a stair (`sinkEnd`, its own dice too; a one-tile wall is enough there); generation 5
  turns a monster into an ochre jelly now and then (`oozeIn`, its own dice), generation 6 into a
  gelatinous cube (`cubeIn`), generation 7 a skeleton into a zombie and a rat into a swarm
  (`restlessIn`), generation 8 a skeleton into a cult fanatic (`cultIn`), and generation 9 rats into kobolds,
  the orc into a hobgoblin and a ghoul into a shadow in a dark chamber (`rankIn`); changing `makeFloor`, `POOL` or `floorBudget` itself
  changes every floor, and a saved mid-floor fight falls back to camp.
  `npm run sim -- 100 endless` checks its balance.
- **Gold and the pedlar:** `game/shop.js` (`goldFor` in `completeFight`, `canTrade`, `stock`,
  `PRICES`); `ui/shop.js` is the panel, opened from camp through `onTrade`. A new item for sale
  needs a price in `PRICES` and a place in `STOCK`. Supplies (`kind: 'supply'` in `ITEMS`, its
  `carry` the hero field) are always in stock and go to whoever carries fewest.
- **Village stage:** `TOWN` in `game/town.js` (a stage's `desc`, `look`, `news`; `COSTS`), its
  rule where it lands: the pedlar's `stock`, `priceOf` or `sellPrice(id, state)` in `shop.js`,
  or `villageGifts` in `completeFight` (`game/settle.js`; between rooms, or at an act's end; never in a fight, so
  no `RULES` bump). The campaign's `town` (`cleanTown` in `parseSave`); `ui/town.js` is the
  panel (`onTown`), and in a run together a `town` step settled by vote (`GROUP_ACTS`).
- **Grave mode:** `game/grave.js` (`state.grave`, opt-in, no `RULES` bump). A true death (a hero
  unit `!alive && !dying`, rules 2 and up: `deathsIn`) is written down by `recordDeaths` from
  `completeFight` and `recordDefeat`: the party record's `dead`, the run's `fallen`; the Game
  constructor leaves out a slot whose record is `dead`, and healing, gifts and loot go to
  `livingCodes`. `raiseHero` (at a long rest, `raiseCost`) and `recruitHero` change the record;
  `settleFight` ends the run (`'fallen'` in Past runs, `graveEnd` on the banner) when no one is
  left. The screens are `ui/grave.js` with `styles/grave.css`, loaded lazily (`graveSwitch`,
  `fillGrave` filling `partyHtml`'s empty `data-fallen` cards, `markRuns`), since the title is
  at its budget. In a run together `raise` is a vote and `recruit` a player's own step.
  A true death in a fight is drawn by `graveDeath` in `main.js` (from the `death` event's
  `!dying` and a `deathSave`'s `dead`, and `restoreBoard` with `instant`): `UnitView.passAway`
  waits for the fall (`this.fell`), greys the body to stone (`stoneSkin` in `render/stone.js`,
  swapping maps only, so no shader recompiles), raises `soulFx` with `sfx.soul`, then
  `board.graveCandle` leaves a candle (a flame card with no light, in the tile's cell).
- **Guild hall:** `game/guild.js` (`state.guild`: `stage`, `bench`, `hired`; read through
  `guildOf`, which checks it, since `parseSave` is on the title's budget). A benched hero is a
  party record with its place's `code` (`away: { id, left }` on a job, `hurt`). `hire`, `swap`
  (drops the place's bonds; a dead hero's record is left out), `send` and `expand` are camp
  steps; `returnMissions` from `completeFight` brings jobs home (`report.guild`, its d20 a
  `hash` of the run) and `restBench` goes with `restParty`. A new job is a `MISSIONS` entry.
  The panel is `ui/guild.js` (`styles/guild.css`), opened by `#camp-guild`, which
  `decorateCamp` adds beside the village; the report's lines are `missionLine` there. Not in the
  Endless Crypt or a run together; no `RULES` bump (fights only see the four in the party).
- **Training yard:** `game/training.js` (the room, `TRAINING_ID`, found by `levelOf`, so on the
  title's budget: keep it small; its `gentle` keeps heroes on 1 HP in `applyDamage`, a `ward`
  with `gentle`) and `game/lesson.js` (`LESSON`: steps done by a command, `lessonDone`,
  `lessonStep`; `LESSON_TIPS`, the tip each step stands for; `lessonPoint`, the tile or foe a
  step points at, drawn by `coach.point` from a ticker in `main.js`). `offersTraining` in
  `enterRoom` asks once before `START_NODE` on a new run while tips are on (`tips.seen`'s
  `training`); `startTraining` keeps the real campaign aside (`training.back`, `saving` off, the
  Controls panel folded without remembering it, other tips silent through `tips.pick`) and
  `leaveTraining` brings it back and enters the first room, or goes back to camp when it was
  opened from camp's `#camp-yard` (`decorateCamp`, `watchCampExtras`' third handler; `from`). `ui/coach.js` (`Coach`, styles in
  `styles/coach.css`) is the offer and the card (left column under the controls on a wide
  screen, else above the action bar; `body[data-lesson]` lights the button), fed by `heroCommand`
  and `checkGameOver`. Its play stats are `lessonEvent`. No `RULES` bump: nothing is recorded.
  Class drills are `DRILLS` in `game/lesson.js` (a class code to its room `rows`, `hurt` HP and
  `steps`, each with the action bar's `button` to light and a `point` of `'foe'` or `'ally'`),
  registered as `drill:<code>` rooms in `ROOMS` (`game/training.js`, read by `levelOf`); the
  hero stands in its slot (`DRILL_SLOT`), a friend is a fighter. Camp's button opens
  `coach.choose` (the basics or the party's classes), `startTraining('camp', code)` plays one,
  and a win is kept by `markDrill` (`crypt-skirmish:drills`; `drillsDone` puts the dot on
  `#camp-yard`). A new class needs a drill (`tests/training.test.js` checks each step can be done).
- **Stop with no fight:** a node of `kind: 'event'` in `NODES`, its words and options in
  `EVENTS`, and its rule in `takeEvent` and `eventProblem` (`game/campaign.js`); the camp
  draws its options as buttons (`data-enter="altar:offer"`) and `EVENT_NEWS` beside them says
  what happened. It needs a picture, `public/scenes/<id>.webp`: its words in `scripts/scene-art.mjs`,
  shown by `showArt` in `ui/campExtras.js` (`tests/sceneArt.test.js` checks; a `kind: 'rest'` node needs one
  too). Lasting effects ride with the party (potions, the pack, a `boon` item), so fight records need nothing new.
- **Story scene:** `SCENES` in `game/story.js` (`after` a room, `when` earlier answers, words
  and options with `desc` and `news`), with a picture as a stop has; what it pays goes in `GOLD` or `POTIONS` there, never into
  a fight. Answers live in the campaign's `story` (checked by `cleanStory` in `parseSave`), a
  waiting scene blocks the way on (`pendingScene`, `data-enter="scene:id:opt"`), a node's or
  edge's `story` hides it until those answers are given (`nodeShown`, `choices`), and the last
  room's ending is `storyOutro`. Every variant needs a branch for no answer (old saves).
- **Ability increases:** a `PROGRESSION` level with `stats` is an Ability Score Improvement
  the player may swap (`picks` in the party record, `{ 4: 'con' }`; none means the class's own,
  so old records build the same heroes). What follows from an ability (CON's hit points per
  level, DEX's AC in light armour, a bard's inspiration from CHA) is worked out in `raise` and
  `applyLevel`, never written into `PROGRESSION`. The camp offers them (`openPicks`,
  `pickOptions`, `choosePick`), and `enterRoom` settles open ones (`settlePicks`).
- **Class:** `CLASS_CHOICES` and `PROGRESSION` in `units.js`, a model spec, and a policy in
  `scripts/sim.js` if the AI wouldn't use its abilities, its lines in `speech.js`, an icon, a voice
  (`HERO_VOICE` in `audio/voices.js`), a `CLASS_BLURB` in `ui/camp.js` and a URL flag in `main.js`. A daily or
  weekly may only pick it from a date on (`THIRD_FROM` in `daily.js` and `weekly.js`), so
  earlier days stay the same. A per-turn toggle (Reckless Attack, Quickened Spell, Stunning
  Strike) is an `ACTIONS` entry with `time: 'free'` through the `action` command; bonus attacks
  after the Attack action go through `bonusStrike` in `combat.js`.
- **Path:** an entry in `PATHS` (`game/units.js`: `cls`, `name`, `short`, `desc`, `swaps`,
  `levels`), a line in `PASSIVES` for each passive it gives (`tests/paths.test.js` checks), its
  rule behind that passive, a sim policy if the AI wouldn't use it, and the README's Paths table
  and House rules.
- **Spell or action:** it needs a case in `castSpell` (wrapped by `playSpell`) or `playAction` in `animate.js`, and a spell that deals damage a kind in `SPELL_DAMAGE`;
  `tests/animate.test.js` fails until it has one.
- Rules that differ from the SRD go in the README's House rules section.

## Testing in the browser

- `?level=N` jumps into a room with a fresh party and never touches the save. Add
  `&party=5`, `&difficulty=hard|story`, `&tier=N` (New Game+; elites from 2), `&relics=veil,horn`, `&paladin`, `&ranger`, `&warlock`, `&bard`, `&barbarian`, `&sorcerer`, `&monk`, `&druid`, `&paths` (every hero on its second path),
  `&seed=S` (the same dice every time; `SEED=S npm run touch-check` uses it).
- `?losses` lists real players' lost fights from both sites (needs each Worker's read key, kept
  under `crypt-skirmish:loss-key` and `crypt-skirmish:loss-key-itch`).
- `?victory` shows the won-campaign screen for a sample run (Copy result, Save image);
  `&tier=2` makes it a New Game+ run with elites slain.
- `#watch=…` (from Copy replay link) opens a fight's replay, with Play it yourself on its bar.
- `#play=…` (from Copy challenge link) opens the same fight to play, from the same dice.
- `window.__debug` in the console (set up in `debug.js`): `command({type:'move', x, z})`,
  `command({type:'attack', target, attack})`, `autoplay()`, `win()`, `lose()`, `reveal()` (no fog until the next fight), `board()` (the Board, e.g. `board().rise(at)`), `game()` (the fight's Game),
  `level(n)` (or a room id, an Endless floor too: `level('deep:3:4:3')`), `focus(x, z)`, `tileToScreen(x, z)`, `pickAt(x, y)` (the tile a tap there picks), `threats()`, `heard()` (the rings' tiles).
- Monster turns wait while the page is hidden (`whileAway` in `main.js`): script fights in a
  showing tab or headless Chrome, or they stall.
- Back up the `crypt-skirmish:*` localStorage keys before a scripted test and restore them
  afterwards. The browser pane is the user's real profile.
- Check phones too: 375×812 and 812×375. Touch shows its own controls (tap to preview, tap
  again to act).

## Conventions

- Commit and push only when asked. Commit messages are a short imperative summary, like
  "Add an enemy reach overlay".
- Keep the README up to date when a feature, control or file changes, in the same short
  style.
- Model packs are CC0 (KayKit, Quaternius). Use only SRD 5.1 names, no Wizards of the Coast
  trademarks.
