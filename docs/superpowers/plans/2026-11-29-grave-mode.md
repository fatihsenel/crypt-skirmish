# Grave Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An opt-in campaign mode where a hero who truly dies stays dead, with the temple
raising the dead for gold, recruits filling empty places, and a memorial.

**Architecture:** Everything happens between fights. A fight leaves out heroes whose party
record says `dead`; `completeFight` (and a lost fight's retry) records who died. New pure
functions in `src/game/grave.js` handle raising, recruiting and save-cleaning; the camp
draws them, and co-op runs take them as steps.

**Tech Stack:** Vite, plain JS modules, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-grave-mode-design.md`

## Global Constraints

- No `RULES` bump and no change to how a fight plays: old saves, replays, links and
  `tests/fixtures/v*-fights.json` must replay exactly as before.
- `src/game/` stays pure (no DOM, no three.js); randomness only through `this.rng`.
- `state.grave` is kept only when `=== true`; a save without it is an ordinary run.
- The temple's price is 100 gold × (raisings so far this run + 1); a built temple stage
  (`state.town.temple >= 1`) takes a quarter off (rounded down to a whole number).
- A raised hero comes back at their old level with half their maximum HP (rounded up) and
  empty spell slots.
- A recruit starts at `max(1, party level − 2)` with the class's starter kit.
- Raising is offered only at a stop where the long rest happens (`NODES[state.at]?.actBreak`
  or a `rest` node). Recruiting is offered at any camp stop with a dead hero.
- The title's budget is 80 kB gzipped and is at 79 kB: new camp UI beyond a few lines loads
  with its panel (a dynamic `import('./grave.js')`, like `ui/shop.js`).
- Only SRD 5.1 names. Use `data-hint`, never `title=`. Respect `calm()` for any motion.
- Commit only when the user asks (message format in CLAUDE.md). The task steps say "stage",
  not "commit".

## Review Focus

1. **Dodging a death by losing:** a hero who dies in a fight that's then lost must stay dead
   on the retry. Pinned in Task 2: `a lost fight keeps its deaths`.
2. **A mid-fight reload:** a restored save replays the same commands, so the same deaths, and
   nothing in `resume` brings a dead hero back. Pinned in Task 1: `a party record with dead
   builds no unit for that slot`, plus a replay check in Task 2.
3. **Links from a Grave fight:** a `#watch=` link of a fight fought by three heroes must
   replay with three. Pinned in Task 1: `cleanParty keeps dead`.
4. **Every hero dead:** the run ends and the save is cleared like any lost run, never a camp
   with no one in it. Pinned in Task 2: `no one left ends the run`.
5. **Co-op:** a recruit is one player's own step and a raising is a group vote, applied the same
   on every device. Pinned in Task 4.

---

### Task 1: A fight leaves out the dead

**Files:**
- Modify: `src/game/combat.js:273-296` (the `Game` constructor, where spawns become units)
- Modify: `src/game/fightLink.js:23-45` (`cleanParty`)
- Test: `tests/grave.test.js` (new)

**Interfaces:**
- Produces: a party record field `dead` (truthy object `{ room, round, by }` in the campaign,
  `true` in links). A `Game` built with such a party has no unit for that slot.

- [ ] **Step 1: Write the failing tests** in `tests/grave.test.js`:
  - `a party record with dead builds no unit for that slot`: build a campaign with
    `newCampaign('normal')`, set `party.R.dead = { room: 'crypt', round: 2, by: 'goblin' }`,
    make `new Game(levelById('crypt'), { party, rng: seeded(1), rules: RULES })`, and expect
    `game.units.filter((u) => u.team === 'heroes').map((u) => u.slot)` to equal the other
    three codes.
  - `cleanParty keeps dead`: `cleanParty({ ...party, R: { ...party.R, dead: { room: 'x' } } }).R.dead`
    is `true`, and a record without it has no `dead` key.
- [ ] **Step 2: Run** `npx vitest run tests/grave.test.js`. Expected: both FAIL.
- [ ] **Step 3: Implement.** In the constructor, filter `this.grid.spawns` to drop a spawn whose
  `party?.[s.code]?.dead` is truthy, before `totals` is counted. In `cleanParty`, set
  `h.dead = true` when `r.dead` is truthy.
- [ ] **Step 4: Run** `npx vitest run tests/grave.test.js tests/rulesVersion.test.js`. Expected:
  PASS; the old fixtures still replay.
- [ ] **Step 5: Stage** `git add src/game/combat.js src/game/fightLink.js tests/grave.test.js`.

### Task 2: Deaths are recorded between fights

**Files:**
- Create: `src/game/grave.js`
- Modify: `src/game/campaign.js` (`newCampaign`, `newGamePlus`, `completeFight`, `parseSave`)
- Modify: `src/main.js` (the lost-fight path that offers a retry, and the new-run path)
- Test: `tests/grave.test.js`

**Interfaces:**
- Produces, in `src/game/grave.js`:
  - `deathsIn(game) -> string[]`: the hero codes whose unit died. That's
    `team === 'heroes' && !servant && !corpse && !alive && !dying`, and only when
    `game.rules >= 2` (under rules 1 every fall has no `dying`).
  - `recordDeaths(state, game, room) -> state`: for each code in `deathsIn`, sets
    `rec.dead = { room, round: game.round, by }` (`by`: the `code` of the last blow in
    `game.blows` to that hero's name, or null), `rec.alive = false`, `rec.hp = 0`. It moves
    their `items` into `state.pack` and their potions, flasks, caltrops and scrolls to living
    heroes the way `completeFight` shares chest loot (fewest first; scrolls only to a reader).
    It pushes `{ name, cls, level, room, round, by }` onto `state.fallen`. It does nothing
    unless `state.grave === true`.
  - `livingCodes(state) -> string[]`: `HERO_CODES` without a `dead` record.
  - `cleanGrave(s)`: `parseSave`'s check. It keeps `grave` only if `true`, `fallen` as an
    array of valid entries (at most 50), `raised` as an integer ≥ 0, and `rec.dead` only as
    an object with a string `room`. Without `grave`, it deletes all of these.
- `newCampaign(difficulty, names, classes, opts = {})`: `opts.grave === true` sets
  `state.grave = true, state.fallen = [], state.raised = 0`.
- `newGamePlus` keeps `grave`, starts `fallen` and `raised` fresh, and every hero is alive.

- [ ] **Step 1: Write the failing tests:**
  - `completeFight keeps a dead hero dead`: run a fight in the crypt with a seed, force
    `R`'s unit to `alive = false, dying = null`, win the fight (`game.units` monsters
    `alive = false`; follow how `tests/events.test.js` or `tests/town.test.js` finish a
    fight), then `completeFight`. Expect `party.R.dead.room === 'crypt'`, `alive === false`,
    `R`'s items in `state.pack`, `state.fallen.length === 1`, and `R` not levelled.
  - `a hero still dying when the fight is won gets up` (`dying` set): not dead.
  - `ordinary runs ignore deaths`: the same fight without `grave` gives nothing new.
  - `a lost fight keeps its deaths`: `recordDeaths` on a lost fight's game, then the retry's
    party leaves `R` out (Task 1's filter).
  - `no one left ends the run`: with every hero dead, `livingCodes(state)` is empty.
  - `parseSave` round-trips `grave`, `fallen`, `raised` and `rec.dead`, and drops them
    without `grave`.
- [ ] **Step 2: Run** `npx vitest run tests/grave.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `grave.js`. In `completeFight`, call `recordDeaths` first, then skip
  the get-up, HP share and level-up loops for codes with `dead`. In `parseSave`, call
  `cleanGrave(s)` after the party loop. In `main.js`, where a lost campaign fight is settled
  before its retry, apply `recordDeaths` to the saved campaign. If `livingCodes` is then
  empty, end the run as when it is abandoned (the same path that writes Past runs with
  `result: 'abandoned'`).
- [ ] **Step 4: Run** `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: Stage** the files.

### Task 3: Raising the dead and recruits

**Files:**
- Modify: `src/game/grave.js`
- Test: `tests/grave.test.js`

**Interfaces:**
- Produces:
  - `raiseCost(state) -> number`: `100 * ((state.raised ?? 0) + 1)`, times `3/4` floored when
    `state.town?.temple >= 1`.
  - `canRaise(state, code) -> string | null`: null if allowed, else the reason: not Grave,
    not dead, not a long-rest stop, or "Not enough gold".
  - `raiseHero(prev, code) -> state`: pays, deletes `dead`, `alive = true`,
    `hp = ceil(maxHp / 2)`, `slots` all 0, `raised + 1`.
  - `canRecruit(state, code, cls) -> string | null`: Grave, `code` dead, and `cls` in
    `CLASS_CHOICES[code]`.
  - `recruitHero(prev, code, cls, name) -> state`: a fresh record like `newCampaign`'s for
    that slot (its `cls`, `cleanName(name)` or the default, starter `items: []`, full HP and
    slots) at level `max(1, levelForXp(state.xp) - 2)`. It drops `picks`, `style` and `path`
    (settled later by `settlePicks` and the camp as for any hero).
  - `RECRUIT_NAMES`: a short list of SRD-safe default names a slot, chosen by
    `state.fallen.length` (no `Math.random`).

- [ ] **Step 1: Write the failing tests:** `raiseCost` is 100, then 200 after one raising, and
  75 then 150 with a temple; `raiseHero` at an `actBreak` node brings `R` back at half HP with
  empty slots and takes the gold; `canRaise` refuses away from a long rest and without gold;
  `recruitHero` makes a level-3 recruit when the party is level 5, and level 1 when the party
  is level 2; a recruit levels to the party level at the next `completeFight` level-up;
  `canRecruit` refuses a class not in that slot's choices.
- [ ] **Step 2: Run** `npx vitest run tests/grave.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `grave.js`, using `heroUnit` for the maximum HP and slots.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Stage.**

### Task 4: Co-op runs

**Files:**
- Modify: `src/game/coopRun.js` (the run spec, `step`'s cases, `rebuildRun`)
- Modify: `src/ui/coop.js` (the host's Grave switch in the run's setup)
- Test: `tests/coopRun.test.js`

**Interfaces:**
- Consumes: `raiseHero`, `recruitHero`, `canRaise`, `canRecruit`, and `newCampaign`'s `opts`.
- Produces: the run spec's `grave: true`. Camp steps `['raise', code]` (added to `GROUP_ACTS`,
  settled by vote, since it spends the party's gold) and `['recruit', code, cls, name]` (a
  player's own, through `coopOwn`, for the seat they hold). A step that no longer fits is
  skipped, as for every step.

- [ ] **Step 1: Write the failing tests:** a run built with `grave: true` and a log with a
  `raise` step gives the same state on rebuild; a `recruit` step for a seat's own code applies;
  an invalid `raise` (no gold) is skipped.
- [ ] **Step 2: Run** `npx vitest run tests/coopRun.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the cases in both switch blocks in `coopRun.js`, and the switch in the
  run setup in `ui/coop.js`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Stage.**

### Task 5: The camp, Past runs and the victory screen

**Files:**
- Modify: `index.html` (a Grave mode checkbox in `#title-setup` beside `#title-difficulty`)
- Modify: `src/ui/camp.js` (pass `grave` to `onNewCampaign`; a dead hero's card greyed with
  "Fell in [room]"; a **Fallen** line under the party; Raise and Recruit buttons on a dead
  hero's card)
- Create: `src/ui/grave.js` (the Recruit panel: class choice and name; loaded on open)
- Create: `src/styles/grave.css` (imported by `ui/grave.js`)
- Modify: `src/main.js` (`onNewCampaign` passes `{ grave }`; `onRaise`, `onRecruit` handlers
  save and redraw; in co-op they send the steps from Task 4)
- Modify: `src/game/history.js` and `renderHistory` in `src/ui/camp.js` (a run record's
  `grave: true` and `fallen` list; the card shows a small skull mark by the difficulty tag, and
  the fallen as greyed heroes with "fell in [room]")
- Modify: the victory screen in `src/main.js` (a "Remembered" list of the fallen)
- Modify: `src/stats.js` and `worker/src/index.js` `TALLY_EVENTS` (`startCampaign` and fight
  events carry `grave`; new `raise` and `recruit` events, no names)

**Interfaces:**
- Consumes: everything from Tasks 2–3.

- [ ] **Step 1: Write the failing test** in `tests/grave.test.js`: `history keeps grave and the
  fallen` (the record from `history.js`'s run summary function includes them for a Grave run,
  and omits them for an ordinary one).
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Implement** the UI. Copy: the switch reads "Grave mode: heroes who die stay
  dead", with a `data-hint` of "The temple can raise them at an act's end, for gold. Recruits
  fill empty places." The Raise button reads "Raise [name] · [cost] gold". Before a recruit
  replaces a dead hero, confirm with "[name] will be gone for good."
- [ ] **Step 4: Verify** `npm run lint`, `npx vitest run --testTimeout=120000`, `npm run build`,
  then `npm run size-check`. Expected: all pass, title within 80 kB. Then in headless Chrome
  (desktop 1440×900 and phone 390×844) on `?level=1&seed=3` with a Grave campaign: let a hero
  die (`__debug`), win, and screenshot the camp's Fallen line, Raise (at an act's end) and
  Recruit. Also run `npm run touch-check`.
- [ ] **Step 5: Stage.**

### Task 6: Docs

**Files:**
- Modify: `README.md` (a **Grave mode** bullet under The campaign; a House rules line about
  raising for gold and recruits two levels down)
- Modify: `CLAUDE.md` (a sentence on `game/grave.js`: `dead` in the party record leaves the
  slot out of a fight, `recordDeaths`, `raiseHero`, `recruitHero`, and the `raise` and
  `recruit` co-op steps)

- [ ] **Step 1: Write** both.
- [ ] **Step 2: Run** `npm run lint` and `npx vitest run --testTimeout=120000`. Expected: pass.
- [ ] **Step 3: Stage.** Commit and push only when the user asks.
