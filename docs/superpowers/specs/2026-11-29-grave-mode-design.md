# Grave mode: heroes who die stay dead

## Why

Today a fall costs nothing past the fight it happens in: `completeFight` sets every hero
`alive` again. Grave mode is an optional way to play where a hero's death is real, so a hero
going down is something to worry about and a lost hero is someone you remember. The user
left the details to me; the calls below are mine unless marked as theirs.

## Goals

- An opt-in toggle when starting a campaign. Off by default, and old saves are off.
- Only a true death sticks: three failed death saves, or instant death from massive damage
  (both already exist under rules 2: `deathSave`'s `dead` result and `applyDamage`). A hero
  who was dying but got stabilised or healed, or who is still dying when the fight is won,
  gets up as now.
- A way back: at an act's long rest the village temple raises the dead for gold.
- A way forward: a recruit takes an empty place at camp, so one bad fight doesn't end a run.
- A memorial that remembers the fallen.

## Non-goals

- No change to the fight rules, so no `RULES` bump. Everything happens between fights, in
  `completeFight` and the camp.
- Dailies, weeklies, challenge links (`#play=`), replays (`#watch=`) and the Endless Crypt
  keep their parties as they are. The Endless Crypt may get Grave mode later.
- No lasting wounds or injury tables.

## Anti-goals

- A run must never get stuck: a party that can't pay to raise the dead and has an empty place
  always gets a recruit.
- Turning Grave mode on must not change anything in an ordinary run, its saves or links.
- A dead hero must never come back by itself, through a reload, an undo, a restored
  mid-fight save, or `completeFight`.

## Approaches considered

1. **Grave mode, optional (picked):** true death sticks, with the temple and recruits. It
   needs no rules change, players choose it, and old saves are untouched.
2. **Lasting wounds:** every fall leaves an injury until a long rest. It's gentler, but easy
   to forget, and it loses the "someone you remember" part.
3. **Always on:** too risky. It would change Story difficulty and runs already under way.

## The design

### Starting a run
- New campaign gets a **Grave mode** switch next to difficulty: "Heroes who die stay dead."
  It's stored as `state.grave: true` (none means off; `parseSave` keeps it only if it's `true`).
- New Game+ after a Grave run keeps it on. A co-op run takes the host's choice, stored in the
  run's first step, like difficulty.

### In a fight
- Nothing changes in the rules. When the fight is won, `completeFight` skips the get-up for a
  hero whose unit died (`dead`), not merely fell. It records
  `rec.dead = { room, round, by }` (by: the monster code or kind, if known), `rec.alive = false`
  and `rec.hp = 0`. A dead hero gets no XP and no level-ups.
- The next fight leaves out dead heroes: the party is three, two or one. If every hero is dead,
  the run is lost, as today when the whole party falls.
- The fight record and links already describe the party that entered. A party of fewer than
  four has to build and replay the same way. The builder checks this (`?party=5` shows sizes
  other than four are already handled).

### The dead hero's things
- Their items go into the pack, and their potions, supplies and scrolls are shared out the way
  chest loot is (whoever carries fewest). This happens when they die, so nothing is lost if
  they're never raised.

### Raising the dead
- At an act's long rest (`actBreak`) and the act-end village, the temple offers **Raise
  [name]**. Price: 100 gold × the number of raisings so far this run (100, 200, 300…), and a
  temple stage cuts it by a quarter (this rule is in `town.js` and `priceOf`).
- The raised hero comes back at their old level with half their maximum HP, and their spell
  slots start empty until the long rest. Their own items are still in the pack to equip.
- Each raising is counted in `state.raised`.

### Recruits
- At any camp stop with an empty place, the camp offers **Recruit**: pick any of that slot's
  three classes and a name (with a default from a short list). This also works during a run
  together, as the player's own choice for their own seat (`coopOwn`).
- A recruit starts **two levels below** the party (at least 1), with the class's starter kit.
  They catch up at the party's next level-up, since `completeFight` already raises every hero to
  the shared level.
- They choose their ability increases and style as usual (`settlePicks`, `chooseStyle`). Their
  path is from level 3 as now.
- Recruiting replaces the dead hero in the slot, so the old one can no longer be raised. The
  camp says so before you confirm.

### The memorial
- `state.fallen`: `[{ name, cls, level, room, round, by }]`, added to when a hero dies.
- The camp shows a small **Fallen** list under the party when it isn't empty.
- Past runs and the run summary show a Grave mark on the card and the fallen, each as a
  greyed hero with "fell in [room]". The victory screen lists them under "Remembered".

### Saving and replays
- `state.grave`, `state.fallen`, `state.raised` and `rec.dead` live in the campaign save.
  `parseSave` checks them (`cleanFallen`), and a save without them is an ordinary run.
- A mid-fight save is the fight's seed plus commands, so a reload replays the same deaths.

### Stats
- `startCampaign` and `settleFight` carry `grave` (a yes/no) in their events, with lines for
  it in `TALLY_EVENTS`. A new `raise` event and a `recruit` event, with no names.

## Left to the builder

- Exactly how `completeFight` tells "died" from "fell": through the unit's `dying` state or a
  `dead` flag set by `deathSave` and instant death. Read `combat.js` and use whatever is
  already there. Don't change the rules.
- The camp's markup and styles for the switch, the Fallen list, Raise and Recruit. Follow the
  camp's existing panels and `data-hint`, and stay within the title's 80 kB budget (the
  camp is on it, and it's at 79 kB, so new camp code may have to load with the panel).
- The recruits' default names.
- Tests: `completeFight` keeps a dead hero dead and puts their kit in the pack, a fight leaves
  out dead heroes, raising and its price, recruiting, `parseSave` with and without the new
  fields, an all-dead party losing, and a co-op run's steps.
- The README: Grave mode under The campaign, and a House rules line (raising for gold at the
  temple, recruits two levels down).
