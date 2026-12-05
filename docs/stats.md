# Reading the play stats

The deployed game sends anonymous events to Umami Cloud (`src/stats.js`), and counts each one,
with its properties, by day in the loss-replay Worker (`/event`, the `tallies` table; one more,
`visit`, once a page). This page lists them
and how to answer balance questions with them. Look after a week or so: a few dozen runs per
room before trusting a rate, and compare against `npm run sim -- 300`, which assumes a careful
player.

## The events

| Event | When | Properties |
|---|---|---|
| `run-start` | New campaign or New Game+ | `kind` (new, ngplus), `difficulty`, `tier`, `party` |
| `run-continue` | Continue from the title | `room`, `cleared`, `difficulty`, `tier`, `midFight` |
| `run-abandon` | A new campaign replaces an unfinished one | `room`, `cleared`, `difficulty`, `tier` |
| `fight-won` / `fight-lost` | A real fight ends (not `?level=`) | `room`, `mode`, `difficulty`, `tier`, `party`, `rounds`, `standing`, `downed`, `input`, `heroesFell`, `foesFell`, `heroesTumbled`, `foesTumbled`, `attempt` (campaign only: the run's go at the room, `1`-`3` or `4+`; easing the difficulty starts it again) |
| `campaign-won` | The Tomb won | `difficulty`, `tier`, `party`, `relics` |
| `visit` | Once a page, when stats are on (counted by the Worker only) | `returning` (true when this browser has saved anything from the game before) |
| `ease-offered` | The Defeat banner offers a lower difficulty (a third loss in the same room) | `room`, `difficulty` |
| `ease-taken` | Try again on Normal or Story pressed | `room`, `from`, `to` |
| `stop` | A choice at a stop | `stop` (pilgrim, altar, reliquary, study, or a story scene: gravedigger, journal, hesk, lament, bargain), `choice`, `difficulty` |
| `daily-start` | Play today's or this week's crypt | `mode` (daily, weekly), `room` |
| `replay-watched` | Watch replay | `from` (banner, title, link), `room` |
| `challenge-played` | A `#play=` link opened | `room` |
| `shared` | A share that went through | `what` (replay, challenge, result, run-card, photo), `how` (share, copy, save) |
| `fight-left` | The page closed or reloaded mid-fight (not `?level=` or replays) | `room`, `mode`, `difficulty`, `tier`, `party`, `round`, `standing`, `downed`, `input`, `heroesFell`, `foesFell`, `heroesTumbled`, `foesTumbled` |
| `perf` | Once a visit, after about 300 frames of movement on the board | `fps` (50+, 30-50, under 30), `dpr` (the pixel ratio drawn at, to a half) |
| `hero-build` | A hero's build chosen in camp (alone, not in a run together) | `what` (pick, style, path), `cls`, `choice` (the ability, style or path id; none) |
| `trade` | A buy or sale at the pedlar | `act` (buy, sell), `item` |
| `town-built` | A village building raised | `building` (smith, temple, library), `stage` |
| `scouted` | A room scouted from camp | `room`, `result` (ambush, alert) |
| `bounty` | A won room that has a bounty | `room`, `met` |
| `achievement` | An achievement unlocked | `id` |
| `endless-floor` | An Endless Crypt floor cleared | `floor` (the next one), `gen` |
| `dive-end` | An Endless dive over | `floor`, `how` (fallen, ended) |
| `coop-start` | Play together begins a fight or a run | `kind` (fight, run, versus), `players` |
| `versus-end` | A Versus match over, from the host's device | `room`, `winner` (party, dungeon), `rounds` |
| `guild` | A guild hall step | `what` (hire, swap, send, expand), `choice` (the class, the job or the hall's stage) |
| `lesson` | The training yard before the first room, and its class drills from camp | `step` (offer, move, attack, end, spell, potion, win, again; a drill's `drill-<class>` and its steps as `<class>-<step>`), `how` (train, skip or camp for the offer; done, skip, won, lost; again for a drill tried again) |
| `mission` | A guild hero home from a job | `mission`, `result` (pass, miss, died) |
| `settings` | Once a visit, a minute in | `speed`, `motion`, `glow`, `text`, `sound` (off, low, full), `music`, `rolls`, `throwDice`, `colorblind`, `bubbles`, `standalone` (played as an installed app) |
| `level-up` | A hero reaches a new level (one event a level) | `cls`, `level` |
| `relic` | A boss's relic won | `relic`, `room` |
| `long-rest` | A long rest at a camp on the map | `room` |
| `hero-died` | Grave mode: a hero dead for good | `cls`, `room` |
| `dive-start` | A new Endless dive | `gen` |
| `installed` | The game installed as an app | none |
| `used` | A tool's first press in a visit (a click or tap, not its key) | `what` (undo, threats, log, log-filter, floor, turn, photo, photo-blur, photo-save, settings, runs, achievements, bestiary, leaderboard, town, pedlar, guild, copy-log, replay-step) |
| `error` | A crash in the game's own code, up to 3 a visit, each place once | `type` (TypeError, …), `file`, `line`, `col`, `browser` (chrome, safari, firefox, edge, samsung, other) |

`party` is the class letters in hero order: F W R C, with P (Paladin), K (Warlock),
A (Ranger) and B (Bard) in place of their slot's usual class. `mode` is campaign, daily, weekly or challenge.
`standing` counts heroes on their feet at the end; `downed` counts how often any hero dropped.
`heroesFell` and `foesFell` count who went into a chasm (sent only when someone did); the digest
and `?losses` add them up as Chasms. `heroesTumbled` and `foesTumbled` count tumbles down a
flight of stairs (rules 5) the same way, added up as Stairs.
`input` is what the player pressed most in that fight: touch, mouse, keys (or none).

## Where to look in Umami

- **Realtime:** who is playing now and the events of the last half hour.
- **Events** (the website's page, Events tab): counts per event; open one to break it down by a
  property, e.g. `fight-lost` by `room`.
- **Reports › Insights:** filter and group events by their properties; save the ones below.
- **Reports › Funnel:** steps through events in order.

## Questions and how to answer them

**Which rooms end runs?** Events › `fight-lost` by `room`, filtered to `mode` = campaign. Set it
beside `fight-won` by `room`: a room's loss rate is lost ÷ (won + lost). The sim's per-room
losses (the "lost at" line) are the baseline; a room well above it is harder for people than for
the sim's AI, usually a positioning or targeting trap the sim plays around.

**Is a difficulty tuned right?** The same split, filtered by `difficulty`. Targets: Story nearly
always won, Normal most runs won, Hard about half.

**Do close calls happen, or only stomps and wipes?** `fight-won` by `standing` and `downed`.
Mostly 4 standing with 0 downed means a room is too easy; mostly 1 or 2 standing means it bites.

**How long do fights take?** `fight-won` by `rounds`, per room. Long fights feel slow on a phone.

**Where do people give up?** `run-abandon` by `room`, and runs that never come back: compare
`run-start` with `run-continue` and `campaign-won`. A Funnel of `run-start` → `fight-won`
(room = sanctum) → `fight-won` (room = throne) → `campaign-won` shows the drop between acts.

**Do the stops work?** `stop` by `stop` and `choice`. If nearly everyone robs the pilgrim, tending
him pays too little; if nobody offers at the altar, the blessing isn't worth the blood.

**Are classes balanced?** `fight-lost` by `party` against `run-start` by `party`. A swap that
loses more often than the base party (FWRC) is weaker in people's hands.

**Do they come back after a loss?** `fight-won` and `fight-lost` by `attempt` (the Worker also
counts `room/attempt`): second goes against first goes lost is how often a lost room is tried
again, and later goes won against first goes won is whether a retry goes better. Play stats on
`?losses` and the digest put it in a sentence (Comebacks).

**Where do people give up mid-fight?** `fight-left` by `room`, beside `fight-lost`. A room
left far more often than it's lost frustrates people before it beats them: look at `round` (left
at round 1 is a bad start or a slow load; late is a slog) and `standing`. A reload of a campaign
fight picks it up again: `run-continue` with `midFight` counts those who came back.

**Does it break somewhere?** `error` by `browser`, then by `file`, `line` and `col`. One
browser alone means a compatibility bug; every browser, a plain bug. The built file's name
(`index-Dk6rnk2i.js`) names its deploy: the deploy's log prints it (`gh run view <id> --log | grep
index-`). Build that commit with `npx vite build --sourcemap` and look the line and column up in
the `.map` (DevTools or any source-map tool) to find the code. On the dev server the file and
line are the source's own.

**Do phone players have a harder time?** `fight-lost` by `input` against `fight-won` by
`input`: a much higher loss rate on touch points at the touch controls, not the rooms. `perf`
by `fps`: if a real share draws under 30, the board needs to get cheaper (shadows, pixel ratio).

**Is a room too hard?** `ease-offered` by `room` says where players lose three times running;
`ease-taken` against it, how many would rather go on one step easier.

**Do players come back and share?** `visit` by `returning`; `run-continue` and `daily-start` per day; `shared` by `what`.

## The weekly digest

`npm run digest` prints the last 7 days as a short report from the Worker's tallies (Umami
Cloud's API is for paid plans): visits, runs, each room's won, lost and left fights with its
loss rate (the worst room named once it has 5 fights), crashes by browser and place in the code,
input and frame-rate shares, and the losses stored by the Worker. Each count shows its change from
the week before in brackets, and visits say how many came from players who had played before. It needs the Worker's read key
in the environment, `LOSS_READ_KEY`; without it, or if the Worker refuses it, the report says so.
`npm run digest -- --out week.md` saves it too.

With `UMAMI_API_KEY` (Umami Cloud › Settings › API keys) too, it adds Umami's visitors, visits,
page views, top 5 referrers and visitors by site (GitHub Pages, itch.io), from both sites' Umami
websites added together.

With `ITCH_READ_KEY` (the itch.io build's Worker, docs/itch.md) its tallies and stored losses are
added in, and a By site table shows each site's visits, runs, fights, campaigns won and crashes.
If that Worker refuses the key, the report says so and counts GitHub Pages alone.

GitHub Actions runs it every Monday at 07:00 UTC (`.github/workflows/digest.yml`; Actions › Weekly
digest › Run workflow runs it now). The keys are repository secrets, set once from the repo (each
asks for the value without showing it):

```
gh secret set LOSS_READ_KEY
gh secret set ITCH_READ_KEY
gh secret set UMAMI_API_KEY
```

The report is the run's `digest` artifact (kept 30 days), never printed in the log, since the
repository is public; a missing read key, or either key refused, fails the run, and GitHub emails about it. The
tallies are kept 400 days, at most 20,000 events a day and 30 a minute from one address, and
never store an address.

The same numbers, for the last 7 or 30 days (each with its change from the period before), are at the top of
https://fatihsenel.github.io/crypt-skirmish/?losses (Play stats), with the read key that page
keeps; a room's name there filters the lost fights to it.

## Crash alert

Every day at 05:30 UTC GitHub Actions runs `scripts/crash-check.mjs`
(`.github/workflows/crash-check.yml`): it reads yesterday's tallies (`/tallies?day=`) and fails
the run, so GitHub emails, if anyone's game crashed, or if the read key is missing or refused.
With `ITCH_READ_KEY` set it reads the itch.io build's Worker too.
The log only says how many; Play stats on `?losses` says in which browser and where in the code.

## Spike alert

Every day at 05:40 UTC `scripts/spike-check.mjs` (`.github/workflows/spike-check.yml`) reads the
last 30 days of `/days` from both Workers and fails the run, so GitHub emails, when a room (or
every room together) was lost far more often yesterday than in the 28 days before: at least 10
fights yesterday and 20 before, 20 points above that month's loss rate, with the low end of its
90% Wilson interval above it too. The log names the room and the two rates. It is how a change
that made a room too hard shows the next morning.

## Watching the losses

The rates say which room; the replays say why. Open the game with `?losses`
(https://fatihsenel.github.io/crypt-skirmish/?losses) and give each site's read key once
(Keys: GitHub Pages' Worker's, and the itch.io Worker's, the `ITCH_READ_KEY` secret's value).
Rooms to tune, at the top of Play stats (and as "To tune" lines in the digest), names a room
lost at least 15 points more often than all the other rooms together, or left half-way that much
more often, once it and the rest have 20 fights, and only when the gap holds at 90% confidence
(a Wilson interval), so a bad evening doesn't flag it. Bosses will show up there by design:
compare them with each other. Losses over time shows whether a change helped: a bar a day of fights lost and won, and the loss
rate as a line (pick a room to see that room alone, 90 days for the long view). Where they fall
counts each room's losses in the last 7 and 30 days by difficulty, the most
first (set Mode to Campaign for runs only). Each loss's card already says who fell in which
round and to what, and how many foes were left: click the room that stands out and watch a few
for where the party stood and whether they used what they had. Autopsy adds up the cards below
it (so it follows the site and the filters): a foe high on Deadliest foes, a class that falls
first again and again, or dots bunched on one spot of a room's map (a door, a choke, a trap)
say what to tune. Under it, Unused when they fell counts the parties that went down with potions,
supplies, scrolls, spell slots, Second Wind or Lay on Hands left (a tutorial problem more than a
balance one), and How they came in gives the party's HP on arrival, their level and their d20s
against the monsters' (a party that came in hurt, or rolled badly, needn't mean the room is
wrong); each card says the same for its own fight. A balance change is a dashed line on Losses
over time (`TUNINGS` in `src/ui/tunings.js`: its day, its room or every room, and a line; add one
with each change). Each card has Seen and a note, kept in this browser
(`crypt-skirmish:losses-seen`, 90 days), and Hide seen leaves only the new ones. A fight recorded before a rules
change says it no longer replays.

## Acting on it

Change one thing at a time (a monster's HP, a room's map, a stop's price), run
`npm run sim -- 300` to see that the sim agrees, say what changed in the commit message and add
it to `TUNINGS` (`src/ui/tunings.js`), so the chart's line shows where the next weeks' numbers
should move. Fight records from old saves and links stop
replaying when the dice order changes (see CLAUDE.md).

The itch.io build (docs/itch.md) has an Umami website of its own, Crypt Skirmish (itch.io)
(`ITCH_WEBSITE` in `stats.js`), since December 2026; its visits before that are in the GitHub
Pages website, under the Hostname `html-classic.itch.zone`. Its tallies go to the
itch Worker (`crypt-skirmish-itch`), which the digest and the crash check read with
`ITCH_READ_KEY`. The scripts take both Workers' addresses from `WORKERS` in `src/tallies.js`.
