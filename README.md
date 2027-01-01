# Crypt Skirmish

Turn-based, isometric dungeon tactics in the browser, built with three.js and SRD 5e-style rules.

**Play it: https://fatihsenel.github.io/crypt-skirmish/**

![The party fighting a mummy, a wraith, a cult fanatic and skeletons in the Sunken Halls](docs/screenshots/battle.jpg)

| | |
| --- | --- |
| ![Hovering Burning Hands shows what the spell does](docs/screenshots/tooltip.jpg) | ![Nekhet's character card in the Hollow Tomb: HP, AC, his Rotting Fist and what happens at half HP](docs/screenshots/card.jpg) |
| ![The camp after the Sunken Halls: the party at level 8 with its gear, and the map offers the Black Armory or the Ember Hearth before the Tomb](docs/screenshots/camp.jpg) | ![The title screen: the logo, a skeleton necromancer over the game's name, the ways to play, and the daily and weekly elite crypts](docs/screenshots/title.jpg) |
| ![The bestiary: Grukk's page, drawn in ink and wash on parchment with his lore beside him, his stats and how to counter him below, and the index of monsters met](docs/screenshots/bestiary.jpg) | ![A won campaign: the skull over the ending's picture, Skarnvald asleep on her hoard for good, and the words that close the story](docs/screenshots/victory.jpg) |
| ![The party closes in on Nekhet, bloodied, in the Hollow Tomb, a mummy and his skeletons round them](docs/screenshots/tomb.jpg) | ![Wren's sneak attack on a Fallen Knight in the Black Armory, a wraith close behind](docs/screenshots/armory.jpg) |
| ![Gargoyles crowd Ilsa at the chasm's edge on the Broken Bridge, a Fallen Knight waiting across the span](docs/screenshots/bridge.jpg) | ![Brannoc toe to toe with Tharok the minotaur, Reckless, in the Labyrinth](docs/screenshots/labyrinth.jpg) |
| <img src="docs/screenshots/phone.jpg" alt="The boss room on a phone, with the specters' reach striped red" width="240"> | <img src="docs/screenshots/phone-card.jpg" alt="Holding Nekhet on a phone opens his character card" width="240"> |

A party of four fights its way down a crypt on a 5-ft grid, room by room, across six acts.
It runs on desktop and on phones, and once it has loaded it plays offline too.

**Contents:** [The party](#the-party) · [Rules](#rules) · [Monsters](#monsters) ·
[The dungeon](#the-dungeon) · [The campaign](#the-campaign) · [Modes and extras](#modes-and-extras) ·
[Interface](#interface) · [Accessibility](#accessibility) · [Sound](#sound) ·
[Controls](#controls) · [House rules](#house-rules) · [For developers](#for-developers) ·
[Credits](#credits)

## The party

| Hero | Class | Highlights |
| --- | --- | --- |
| Brannoc | Fighter | A fighting style, Second Wind, Extra Attack at level 5 |
| | *or* Paladin | A fighting style, Divine Smite, Lay on Hands, Shield of Faith, Aura of Protection |
| | *or* Barbarian | Rage, Reckless Attack, Danger Sense, a bonus Frenzy attack |
| Ilsa | Wizard | Magic Missile, Burning Hands, Grease, Fog Cloud, Misty Step, Shield, then Fireball, Lightning Bolt and Counterspell |
| | *or* Warlock | Eldritch Blast, Hex, Scorching Ray, Hellish Rebuke, temp HP on kills, Counterspell at 5 |
| | *or* Sorcerer | Fire Bolt, Burning Hands, Fog Cloud, Scorching Ray, Quickened Spell, Elemental Affinity, Counterspell at 5 |
| Wren | Rogue | Sneak Attack, Cunning Action, hides as a bonus action, spots traps |
| | *or* Ranger | Longbow with Archery, Hunter's Mark, Colossus Slayer |
| | *or* Monk | Martial Arts, Flurry of Blows, Deflect Missiles, Stunning Strike |
| Maela | Cleric | Healing, Sacred Flame, Turn Undead, Spiritual Weapon |
| | *or* Bard | Bardic Inspiration, Cutting Words, Vicious Mockery, Shatter, Healing Word, Fear |
| | *or* Druid | Entangle, Thunderwave, Fog Cloud, Shillelagh, healing, Call Lightning |

- **Choosing:** each hero has three classes. Pick one and rename the heroes under New campaign
  on the title screen.
- **Levels:** the party starts at level 3 and reaches level 8. Each level brings new spells,
  more attacks or more spell slots, up to 4th-level spells like Ice Storm and Death Ward.
- **Ability increases:** at levels 4 and 8 (the Fighter at 6 too) each hero raises an ability
  by 2 in camp. The class's usual pick comes first; Constitution, Dexterity or Wisdom can take
  its place, and each button says what changes. A pick left open takes the usual one when the
  next fight starts.
- **Fighting styles:** the Fighter and the Paladin each pick one in camp (Change, on the
  hero's card), and can change it between rooms:
  - Defense: +1 AC (the Fighter starts with it).
  - Dueling: +2 damage with a one-handed melee weapon (the Paladin starts with it).
  - Great Weapon Fighting: the longsword in two hands, 1d10, rerolling 1s and 2s; a Paladin
    sets down the shield.
  - Protection: a reaction that gives a foe disadvantage on its attack against an ally next to
    you.
- **Paths:** each class plays its SRD path (Champion, Life Domain, Thief…) unless you pick its
  second, this game's own, under Change on the hero's card in camp. It can change between rooms; Snare and
  Bone Servant come with their own buttons.

  | Class | Second path | What it does |
  |---|---|---|
  | Fighter | Warden | an opportunity attack that hits stops the foe; from 7, allies beside you +1 AC |
  | Paladin | Oath of the Lantern | Lantern Burst (5 Lay on Hands): 2d6 radiant on undead and shadows within 10 ft, blinded on a failed WIS save; from 7, allies within 10 ft can't be frightened and undead attack them at disadvantage |
  | Barbarian | Path of the Breaker | a raging Push is a bonus action; from 6, a push into something deals 1d6, and blows break barrels at once |
  | Wizard | Gravecaller | a levelled spell that kills heals you; from 6, once a fight a slain foe rises as a skeleton on your side |
  | Warlock | Pact of the Deep | Eldritch Blast pulls a foe 5 ft once a turn; from 6, once a room you slip 30 ft away when dropped below half HP |
  | Sorcerer | Thunderborn | Thunderwave for Burning Hands; a levelled spell gives +10 ft and no opportunity attacks; from 6 it jolts foes beside you |
  | Rogue | Nightblade | Sneak Attack with no one beside you; from 6, Hide while seen when no foe is within 10 ft |
  | Ranger | Trapper | from 5, two hidden snares a fight; from 6, a net (15 ft) that restrains |
  | Monk | Way of the Iron Bell | a Flurry hit drives a foe back 10 ft; from 6, can't be pushed or knocked prone, and the first weapon hit each fight is halved |
  | Cleric | Vigil Domain | once a fight an ally dropping to 0 HP stays at 1; from 6, heals end frightened and poisoned |
  | Bard | College of Dirges | Vicious Mockery also frightens; from 6, a foe dying near you can make its allies run |
  | Druid | Circle of Roots | Entangle's roots bite (1d6) and hold a turn longer; from 6, AC never below 16 |
- **Class notes:**
  - The Ranger is weaker than the SRD version, so it doesn't outclass the Rogue.
  - The Warlock has two pact slots that come back after every room.
  - The Bard's Bardic Inspiration is a die given to an ally. It's used by itself on the first
    attack that misses, or save that fails, by no more than the die. Cutting Words spends a use
    and the Bard's reaction to take the die off a foe's hit, when that could turn it into a miss.
  - The Barbarian's Rage and Reckless Attack are on the action bar; Frenzy is a bonus attack
    after the Attack action while raging.
  - The Monk's unarmed strike after the Attack action is free and ki pays for the rest. An
    armed Stunning Strike spends its ki on the next melee hit.
  - The Sorcerer's Quickened Spell is armed the same way, and gives its points back if it
    isn't used that turn.

## Rules

### The basics

- **Turns:** initiative, d20 attacks against AC, critical hits, 30 ft of movement, and one
  action, one bonus action and one reaction a round.
- **Advantage and disadvantage:** flanking, attacking from hiding or attacking an unaware foe
  gives advantage. Shooting with an enemy next to you, or at someone Dodging, gives
  disadvantage.
- **Opportunity attacks** when you leave an enemy's reach. Disengage avoids them.
- **Cover:** barrels, crates, a lowered portcullis and other creatures give +2 AC against
  attacks that pass over or through them (not one right next to the attacker).
- **Long range:** bows and javelins shoot up to four times their range, at disadvantage past
  it.
- **Conditions:** prone, poisoned, frightened, restrained, rotting (a mummy's fist: no healing
  takes for two turns), mocked (Vicious Mockery: disadvantage on the next attack) and
  paralysed (a ghoul's claws: no move, action or reaction, and hits from next to you are
  critical). Each shows as a tag on the figure.
- **Death saves:** a hero at 0 HP is dying and rolls a d20 as each of their turns comes round.
  10 or more is a success: three successes and they're stable, three failures and they're out
  for the fight. A 1 counts twice; a 20 brings them back with 1 HP. Any healing (a spell, Lay
  on Hands, a potion from an ally) gets them back up, prone. The pips on their initiative chip
  count the saves.
- **Concentration:** Hex, Hunter's Mark, Shield of Faith, Fear, Greater Invisibility and Fog
  Cloud last while the caster concentrates. Taking damage calls for a CON save (DC 10, or half
  the damage); a failure, dropping, being paralysed or casting another of them ends it.
- **Stealth:** a hidden hero is only found by a monster whose Perception beats their roll.
  Attacking gives you away.
- **Undo:** a move can be taken back until the hero does something else, as long as it rolled
  no dice and showed nothing new (no door, trap, monster or unexplored tile).

### Actions

Attack, Dash, Dodge, Disengage, Hide, Search, Shove, Push, Grapple, Help and Ready, and:

- drinking a potion, or giving one to an ally (next to you, or tossed up to 15 ft to one you
  can see);
- throwing alchemist's fire and scattering caltrops;
- throwing your torch into the dark (a bonus action, once a fight; Wizards, Clerics, Sorcerers
  and Bards can cast **Light** instead);
- smashing a barrel or crate next to you, barring a door, disarming a trap you've found,
  freeing a prisoner, and sending the owl.

The moves few turns need wait behind **More** on the action bar, so the common ones fit in
one row. Push stays out in a room with a chasm, burning coals or stairs.

- **Push:** Shove's other choice. Instead of one attack, Athletics against the foe's STR or
  DEX; win and it's pushed 5 ft straight away from you. Choosing a foe marks the tile it would
  land on. A wall, a door or someone behind it stops the push, and fliers and Tharok don't go
  over an edge. Where it lands:
  - over a chasm's edge: it falls and is gone (no save, no body left to raise);
  - onto burning coals: it burns;
  - into a stairwell (or off the top stair): it tumbles to the floor below, 1d6 and prone;
  - off a ledge: 1d6 a step it drops, and prone. Higher ground behind it stops the push.
- **Grapple:** instead of one attack, Athletics against the foe's STR or DEX. Win and it can't
  move while you stay next to it; it tries to break free at the start of each of its turns.
- **Help:** a hero distracts a foe next to them; the next ally to attack it before the
  helper's next turn has advantage.
- **Ready:** pick Ready, then the attack to hold until your next turn; it's made with your
  reaction. A melee weapon strikes the first foe to step into reach, and a bow, javelin or
  Fire Bolt the first to step into view. Good for holding a doorway. A spell cast at one foe
  (Magic Missile, Sacred Flame, Scorching Ray, Dread, Vicious Mockery) can be readied too: its
  slot is spent when you ready it, and it goes off at the first foe to step into view.

### Spells

- **Counterspell:** a Wizard, Sorcerer or Warlock of level 5 casts it by itself, like Shield,
  when a monster within 60 ft they can see casts a spell. It costs their reaction and a
  3rd-level slot, and stops a spell of 3rd level or lower; a higher one takes a spellcasting
  check (DC 10 + its level).
- **Fog Cloud** (Wizard, Sorcerer, Druid) fills a 10-ft radius: no one sees into, out of or
  through it past 5 ft.
- **Grease** (Wizard) slicks a 15-ft square: difficult terrain, and anyone in it or stepping
  onto it makes a DEX save or falls prone.
- **Ice Storm** leaves its area icy: difficult terrain (each tile costs 10 ft) until the end of
  the caster's next turn. Specters, wraiths and Ysolde fly over it.
- **Spell scrolls:** some chests hold one, and the pedlar sells one. A scroll casts its spell
  once, without a slot, and only a hero with that spell on their class's list can read it (it
  goes to one). It waits on the action bar beside the spells.

## Monsters

- **Act one and two:** goblins, kobolds, skeletons, zombies, an orc, a hobgoblin, giant rats, a
  swarm of rats, ghouls, a ghast, a shadow, a mimic and an ochre jelly.
- **Act three:** giant spiders, specters, a gelatinous cube and a cult fanatic.
- **Act four:** mummies, wraiths and fallen knights.
- **Act five:** gargoyles, which stand as statues until you come close and whose claws can
  throw a hero back, and basilisks, whose bite can turn a hero to stone for a turn.

Some have tricks of their own:

- **Kobolds** guard the Crypt Door's ledge: weak alone, but they attack with advantage beside
  an ally.
- **The hobgoblin** (AC 18), a sellsword in the Necromancer's Sanctum, hits 2d6 harder when an
  ally stands by its target (once a turn).
- **Zombies** (the Crypt Door, the Sanctum and the Sealed Vault): cut one down and it may get
  back up on 1 HP (Undead Fortitude), unless the blow was a critical hit or radiant (Divine
  Smite, Divine Strike, Sacred Flame).
- **The swarm of rats** (the Flooded Ossuary): weapons deal it half damage (spells don't), it
  pours through heroes, it can't be grappled, tripped or frightened, and its bites weaken at
  half HP.
- **Shadows** (the dark of the Sealed Vault and the Catacombs): hidden while one stands in the
  dark with no hero beside it. Its touch drains 1d4 Strength (back after the fight); it shrugs
  off half of any weapon's damage but takes double from radiant.
- **The ochre jelly** (the Cistern's flooded hall): a weapon hit splits it in two, each half
  the size with half its HP, until the pieces are Small or under 10 HP.
- **The gelatinous cube** (the Sunken Halls) is all but invisible until you're next to it. It
  engulfs a hero, who burns in its acid each turn until a STR save gets them out.
- **The cult fanatic** (by the stair in the Sunken Halls) calls up a skeleton beside it as its
  turn starts, up to two at once, and they fall to dust when it does.

**Bosses:** **Grukk** the goblin chief, **Morvath** the necromancer (raises the dead),
**Varek** the wight, **Ysolde** the banshee, **Nekhet** the mummy lord (at half HP his dead rise
again and his glare frightens heroes near him), **Tharok** the minotaur, who charges down
the labyrinth's corridors and can knock a hero flat and throw them back, and **Skarnvald** the
white dragon, at the bottom of the Frozen Deep.

**The Frozen Deep (act six):** ice mephits (they fly), winter wolves (pack tactics; a bite can
knock a hero prone) and white dragon wyrmlings. Each has a breath weapon: a cone of cold in
place of its whole attack, a save for half, then it must recharge (a 5 or 6 on a d6 as its turn
starts; the mephit's only on a 6). A breath can bring a cracked ceiling down.

**Lair actions:** as each round begins, once they know you're there:

- Morvath's lair claws at the nearest hero with grasping hands (STR save DC 13 or restrained).
- Every other round a sandstorm blows through Nekhet's tomb (ranged attacks past 5 ft at
  disadvantage that round).
- Every other round Tharok's labyrinth shakes (DEX save DC 12 or prone).
- Every other round ice breaks from Skarnvald's roof over up to three heroes she can see,
  nearest first: 3d6, a DEX save (DC 13) for half.

**How they behave:**

- Monsters start unaware. They notice heroes they can see, hear fighting nearby and shout to
  wake their allies. Some sleep, and some patrol.
- Goblins hide after shooting. Monsters that lose sight of a hidden hero go to where they last
  saw them and search.
- **Morale:** goblins, kobolds, hobgoblins, the orc and giant rats may break and run when
  brought under a quarter of their HP, or when Grukk falls (a WIS save, once a fight). Undead
  never do.

## The dungeon

- **Doors, traps and chests:** doors block sight, spike traps hide in the floor, and chests
  hold potions, scrolls and magic items. Walls in front of a figure turn see-through.
- **Fog of war:** you only see what your heroes see. A foe that moves or strikes out of sight
  leaves dashed rings where it was last heard, until it's seen, its tile is seen empty, or it
  dies, and a pair of eyes glows in the dark over them (pale blue for the undead, amber for
  beasts, red for the rest).
- **Dark rooms:** the Catacombs' two side rooms are unlit. Your torches show 10 ft around each
  hero; past that a foe is unseen, and attacks at one have disadvantage. Monsters see your
  torches from anywhere. Throw your torch, or cast Light, to light a spot for the rest of the
  fight; a burning foe lights the tiles around it.
- **High ground:** ground stands one to three steps up: a ledge in the Crypt Door, the archer's
  tower in the Goblin Warren, the upper gallery in the Haunted Gallery and the far lip of the
  Broken Bridge. Each step climbed costs an extra 5 ft, and shooting down at a foe on lower
  ground has advantage. A rise of two steps or more is a cliff: no one walks up or down it but
  by a ladder, no one strikes across it in melee unless one of them flies, and it hides what
  lies beyond it from anyone below. A foe pushed (or a hero thrown) off it takes 1d6 for each
  step it drops and lands prone.
- **Shallow water** costs double to wade through (fliers skip it).
- **Braziers:** a hero next to a lit brazier can tip it over with their action. Its coals land
  on the tiles past it, and whoever stands there makes a DC 12 DEX save against 2d6 fire (half
  on a success). The coals burn for 3 of the tipper's turns, 1d6 to anyone who steps on them.
- **Levers and portcullises:** a hero next to a lever pulls it for free (once a turn, like
  opening a chest), and every portcullis in the room crashes down, or rises again. Down, its
  bars stop anyone walking through, but not seeing or shooting, and the clang wakes the room.
  The Black Armory has one, between its upper and lower halls.
- **Barrels and crates** give half cover, and a hero can smash one next to them (a barrel takes
  5, a crate 8; every blow lands). Broken, it's open floor.
- **Barred doors:** a hero next to a door can shut it and drop its bar (an action). A monster
  has to break it down: a STR check against DC 15 that takes the rest of its move when it
  fails, each failure 2 easier. Heroes lift the bar by walking through.
- **Disarming traps:** a hero next to a trap they've found can work at it (an action): a DEX
  check against DC 13 (Wren, the Monk and the Ranger add their proficiency). Succeed and it's
  rigged against the monsters: heroes walk over it, and the next monster to step on it sets it
  off. Fail by 5 or more and it goes off on you.
- **Secret doors** in the Sealed Vault and the Armory: Search finds one within 10 ft (WIS
  Perception against DC 15), a hero standing next to one notices it with passive Perception
  15, and Wren's Keen Eyes spot one within 10 ft. Found, it's a door like any other.
- **Pit traps** in the Flooded Ossuary and the Broken Bridge: rotten planks over a hole. Step
  on one unawares and a DEX save (DC 12) catches the edge; fail and you fall in for 1d6, prone.
  In a pit you shoot at disadvantage and are hard to hit from afar. As your turn starts a STR
  check (DC 10) climbs out with half your movement. An open pit is difficult terrain.
- **Cracked ceilings** (the dark lines on the floor) in the Spider Nest, the Sunken Halls and
  the Labyrinth, and icicles over the Icefall and the Frozen Hoard: a charge under one, Shatter,
  Thunderwave or a breath weapon brings it down, 2d6 to everyone
  within 5 ft (DEX save DC 13 for half, prone on a failure). Its rubble is difficult terrain.
- **Black ice** in the Frozen Deep (the pale blue sheen): difficult terrain, and stepping onto it
  takes a DEX save (DC 10) or you fall prone and stop. Fliers pass over it, and the wolves and
  dragons walk it like plain floor.
- **Chasms** in the fifth act: no one crosses one, not even a flier, but you can see and shoot
  over it. Push a foe over the edge and it's gone. Gargoyles and Tharok can throw a hero back
  too: a hero thrown toward the edge gets a DEX save to catch it.
- **Rooms on two floors:** the Cistern Stair (act two) has a hall above and a flooded hall
  below, each with its own monsters, and so does the Undercroft (act five), whose two stairs
  cross to opposite ends below.
  - Stepping onto a flight of steps takes you to the stair at its other end, 5 ft like any
    step.
  - The walls hide each floor from the other: from the top or foot of a stair you can look
    down or up it, but not shoot.
  - A fight is heard on both floors, and monsters use the stairs too, except ghouls and
    basilisks: they keep to their own floor, at the foot of the stairs at most, until a hero
    comes down or they're hurt.
  - **Cracked floor** over the hall below holds a walker, but a foe pushed (or a hero thrown)
    onto it crashes through to the floor below, 1d6 and prone, and leaves a hole no one can
    cross.

**Rooms with a story of their own:**

- **The alarm gong:** in the Goblin Warren Grukk strikes his gong once he knows you're there.
  Every goblin hears it, and two more come running in from the side room three rounds later.
  A pending wave keeps the fight going after the last monster falls.
- **Holding out:** in the Catacombs two more dead climb out of their niches on round 3, and the
  room is won when round 6 ends, whoever is still standing.
- **The prisoner:** someone is chained up in the Ghoul Larder. Stand next to them and free them
  (an action) before round 8, and they press two potions and a ring of protection into your
  hands; wait too long and the ghouls drag them off.

## The campaign

- **Five acts**, each a map with forks: choose which room to clear next, and whether to rest
  or push on for more XP and loot.
- **Camp:** between rooms the party takes a short rest, shares XP and hands out magic items.
  The map scrolls sideways (the arrows at its edges, or a drag) and starts where the party is;
  each hero's path and style fold to one line until you press Change.
- **Magic items:** Runed Weapons +1 and +2, Rings and Cloaks of Protection, Bracers of Defense
  (only for a hero in no armor), Gauntlets of Ogre Power, an Amulet of Health, a Periapt of
  Proof against Poison and, from the Saint's Reliquary, a Periapt of Wound Closure. Each hero's
  button in the pack shows what the item would change for them, such as "AC 15 → 17".
  Every item but a runed weapon needs attunement, and a hero can be attuned to three at most
  (the pips on their card).
- **Bounties:** each room offers one, shown under its name: win by a round, keep every hero
  standing, open every chest, free the prisoner or keep the gong silent. Met, it pays about
  half the room's gold again.
- **Scouting:** before going in, send the stealthiest hero ahead (Send … ahead, a Stealth check
  against DC 13, 15 for a boss). Unseen, they count what waits there and the whole party acts
  before the monsters in the first round; seen, no one in the room is caught unaware. Not in
  a run together or the Endless Crypt.
- **Pressing on:** from the third room in a row without a long rest, every hero gains a level of
  exhaustion after each room, up to 3: ability checks at disadvantage, then half speed, then
  attacks and saves at disadvantage. Each level a room is fought through adds a quarter to its
  gold; a long rest clears it all.
- **Rooms that change:** in the Black Armory spilled oil catches fire on rounds 3 and 5 and
  burns on, and in the Spider Nest and the Icefall cracked ceilings creak a round before they
  come down by themselves. The oil lies on the floor as a glossy slick until the flames race
  across it, a creaking ceiling sheds grit until it falls, exhausted heroes droop, and a scout
  who went unseen points out where the monsters wait as the fight begins.
- **Relics:** each boss leaves one behind. A relic isn't worn: it works for the whole party for
  the rest of the run, and the camp lists them.
  - Morvath's Phylactery: the first hero who would drop to 0 HP stays on 1 HP. Once used, it
    sleeps until the next long rest.
  - Varek's Barrow Horn: the heroes go first in every fight.
  - Ysolde's Veil: the party starts every fight hidden, even in plate. Each hero stays hidden
    until they attack or cast, get hurt, or a sharp-eyed monster spots them.
  - Nekhet's Embalming Jar: the rest after each room gives back three-quarters of the missing
    HP, not half.
  - Tharok's Red Thread: every hero moves one tile further each turn.
  - Skarnvald's Frost Scale: every hero has +1 AC (New Game+ and the Endless Crypt only, since
    she is the last boss).
- **Gold and the pedlar:** every room cleared pays gold, more the deeper it is and twice for a
  boss. A pedlar follows the party down and trades at the rest stops, and in camp after each
  act's boss (Visit the pedlar). He sells potions (30 gold), alchemist's fire (40) and caltrops
  (15), each to whoever carries fewest; a spell scroll (60 to 180) for a hero who can read it;
  and two pieces of gear that change from stop to stop, better in later acts. He buys spare
  gear from the pack at half price.
- **The village:** in camp after each act's boss (The village), gold rebuilds the village above
  the crypt: the smith, the temple and the library, three stages each at 120, 220 and 340 gold.
  The smith gives the pedlar a third piece of gear, then buys gear at three quarters, then
  brings the next act's gear an act early. The temple gives every hero 3 HP more after each
  room, then a potion each at each act's end, then a caster's spent 1st-level slot back after
  each room. The library gives the pedlar a second scroll, then copies scrolls for a third less,
  then sends each hero who can read one a free scroll at each act's end. Not in the Endless
  Crypt; a New Game+ run starts with the village in ruins. In a run together it's a vote.
- **The guild hall:** in camp (Guild hall), heroes beyond the party's four wait on a bench.
  - Hire one for 60 gold: a place's class, two levels below the party (level 3 at least), with
    no gear. Swap a benched hero for the one in their place between rooms; the place's bonds
    go with the one leaving. A hero joining under the party's level catches up after the next won room.
  - Send a benched hero on a job off the map: clear the old road (gold), gather moonwort
    (potions), guard a salt caravan (more gold), rob a barrow and burn the cult's tower (gold and
    a piece of gear). A job takes one to three won rooms; then the hero rolls a d20 plus an
    ability and proficiency against its DC. A pass pays in full; a miss pays half and the hero
    comes home hurt, out of work until a long rest (a rebuilt temple mends them after a room).
  - The hall starts with room for two, one out at a time; 150 gold makes it four on the bench and
    two out with the barrow on the board, 300 more three out and the tower.
  - In Grave mode a benched hero can take a dead hero's place, and the barrow and the tower are
    deadly: missing by 5 or more, the hero doesn't come back and goes on the memorial.
  - Not in the Endless Crypt or a run together.
- **Stops with no fight:** three side trips on the map, each one choice and no dice. Visit one
  on the way, or walk past it; the fork after it is still there.
  - The Wounded Pilgrim (after the Crypt): give up a potion and he finds you after the Sanctum
    with one for every hero, or take his purse for two potions now.
  - The Blood Altar (after the Nest): every hero loses a quarter of their HP maximum, and the
    party fights its next fight blessed, +1 to hit and +1 AC. The Shrine's rest keeps it.
  - The Saint's Reliquary (after the Halls): sealed unless the party carries the Iron Key from
    the Sealed Vault's chest. Inside: a Periapt of Wound Closure.
  - Morvath's Study (after the Vault or the Cistern): hidden until the party reads Morvath's
    journal. Take the scroll case (Fireball and Misty Step) or 60 gold.
- **The story between fights:** after some rooms a scene waits in camp, and the way on opens
  once you choose. Each scene, stop with a choice and rest has a picture in ink and wash over
  its words. The run remembers each choice, and the last room's ending tells how each
  thread turned out.
  - The Gravedigger (after the Crypt): bring Hesk along, and he tends the party for 4 HP more
    after every room, or send him home for 25 gold. After the Barrow he may stay, or take
    Varek's crown home and leave a potion for every hero.
  - Morvath's Journal (after the Sanctum): read on, and the hidden study shows on the map; or
    burn it for two potions. Read, it speaks again after the Tomb: throw it away, or take its
    100 gold.
  - Ysolde's Lament (after the Throne): keep her locket for the end, or sell it for 40 gold.
- **Defeat:** a lost fight can be retried, or skipped by taking another route. The Defeat
  screen leads with the turning point (the first hero down, to what, whether it was an
  opportunity attack or a crit, and how the fight stood before it), then tells how each hero fell, which foe hit hardest and who was still standing, with a tip
  for next time (a trap, unused potions, the healer falling first, a hero cut off alone, spell
  slots left unspent, …). A won room says who led the way, the closest call, who fell and how
  many potions were drunk. Won or lost, it sums the HP the party dealt and took.
- **Difficulty:** Story, Normal or Hard. It changes the monsters only; Hard also leaves one
  ghoul out of the Barrow. After a third defeat in the same room, the Defeat banner offers Try
  again one step down (Hard to Normal, Normal to Story) for the rest of the run, and the run's
  record and achievements count it at that difficulty.
- **Saving:** the run saves after every room and in the middle of a fight. Continue picks up on
  the same turn. Saves stay in the browser that played; Settings › Saves backs them all up to a
  file and loads one back, to keep a run safe or carry it to another browser, device or site.
- **Victory:** beating Skarnvald shows a tally of the run and each hero's stats. Save image
  downloads it as a picture with the party's gear and the way down (on a phone, the share
  sheet). A run that ended at an act's boss before the next act existed carries on into it.
- **New Game+:** after beating Skarnvald, go back down with the same heroes from the first room,
  from the end screen or the title (until you start a new campaign). Each hero keeps a magic
  item of your choice from the run, or nothing, and the relics come along. Every win adds a
  tier (Hard NG+1, NG+2, …): monsters get 10% more hit points per tier, and +1 to hit and
  damage.
- **Grave mode:** a switch in New campaign. A hero who truly dies (three failed death saves,
  or a blow that would leave them at minus their HP maximum) stays dead: their gear goes to
  the pack, their potions, supplies and scrolls to the living, and the party fights on
  without them.
  - At a long rest (a rest stop or an act's end) the temple raises a fallen hero for gold, at
    half HP with no spell slots: 100 gold, 100 more each time (a rebuilt temple takes a
    quarter off).
  - Or a recruit takes their place for good, any time between fights: one of that place's
    three classes, two levels below the party (level 3 at least), with no gear.
  - A hero who dies for good turns to stone where they fell, a pale soul rises from them, and
    a candle stays burning by the body for the rest of the fight.
  - The camp shows the fallen on tombstone cards and the memorial under the party; the end
    banner and Past runs remember them. When the last hero dies, the run is over.
  - New Game+ keeps the mode. In a run together, raising is a vote and a recruit is the seat's
    player's own choice.
- **Elites:** from NG+2, the strongest monster in each room is an elite, with a gold band on
  its base, a gold edge on its portrait and one trait: Regenerating, Relentless, Frenzied,
  Swift, Warded or Barbed.
  - The camp map marks each room ahead with a gold pip, and picking it names the trait.
  - When you first see the elite, a horn sounds, its band flares, a toast and the log name the
    trait, and on a phone the camera brings it into view.
  - Aiming at a Barbed elite, the hint says what its barbs would cut you for, in red when that
    would drop you.
  - Once you have won a campaign, the bestiary lists what each trait does and how many you've
    slain. The run summary, its image and Past runs count the elites slain.

## Modes and extras

- **Endless Crypt:** after beating Skarnvald, the title also offers a dive below her hoard
  with the same heroes, their gear, relics and gold. Each floor is a room made from the dive's
  seed: six chambers joined by doors and gaps, with barrels, crates, columns, water, traps,
  chests and more monsters the deeper it goes.
  - Every third floor ends in a long rest and the pedlar. Monsters get tougher every three
    floors (as New Game+), elites come from floor 7, and a named foe waits on every fifth.
  - Floors pay gold (40, plus 15 a floor). The dive is saved between floors and ends when the
    party falls; the title keeps the deepest floor cleared. A floor's fight can be watched
    again, but has no replay or challenge link.
  - New monsters and hazards reach the dives started after they were added; a dive already
    under way keeps its floors. Newer dives meet gargoyles (from floor 4), basilisks (from 5)
    and Tharok after the mummy lord; about half their floors are cut by a chasm with a
    one-tile span, and about a quarter have the way down in a sunken chamber, reached only by a
    stair (a floor's opening line says so). Now and then an ochre jelly (from floor 3) or a
    gelatinous cube (from floor 5) takes a monster's place, on about a third of floors a zombie
    replaces a skeleton and a swarm a giant rat, and on some floors from 3 a cult fanatic
    replaces a skeleton. Kobolds take giant rats' places, hobgoblins the orc's, and from floor
    3 a shadow a ghoul's, its chamber gone dark.
- **Play together:** two to four players, each on their own device, share one fight or a
  whole run. Play together on the title makes a room with a six-letter code; Copy invite link
  (or the code) brings the others in. The host picks One fight (a room from the daily's list,
  at its party level) or A whole run, the difficulty and the classes, and hands each hero to a
  player; then everyone starts at once.
  - Each player moves their own heroes; a friend's turn plays out on your screen as they act.
    The line over the board says whose turn it is and how long is left: a hero's turn ends on
    its own after 90 seconds (if that player's device has stalled, a friend's ends it a little
    later). Press it to open the room (who plays which hero, or leave).
  - A player who drops out for 15 seconds hands their heroes to the host until they're back. A dropped connection comes back on its own, and someone joining
    mid-fight catches up from the start.
  - At the end of one fight the host plays again (fresh dice) or takes everyone back to the
    room. Nothing is saved and no achievements are unlocked. There is no taking a move back.
  - A whole run goes from the crypt's gate to the end with the camp between fights. Where to
    go, story scenes and stops, and what follows a fight (Continue, Try again, an easier
    difficulty, back to camp) are put to a vote: a badge on the button says how many chose it.
    Most of the players here decide; once everyone has voted, the most votes win, a tie going
    the host's way. Each player hands out gear, picks and styles for their own heroes; anyone
    may trade with the pedlar from the shared gold; rebuilding the village is a vote. The relay keeps the run for a month: Play
    together's Back to the run, under the same name, takes up your old place and heroes.
  - **Versus:** one player is the dungeon and the rest lead the heroes, in one fight. The
    dungeon's player sees the whole room and commands every monster that knows the party is
    there, with the same buttons a hero has; sleeping, routed, turned and called monsters act on
    their own. Dungeon plays hands the rest of a monster's turn to the usual monster AI, and so
    does a monster's turn left past 45 seconds. Each side's banner tells the result its own way.
- **Daily crypt:** one room a day, the same for everyone. Your best result and win streak are
  kept. Win it and Copy result puts a short summary on the clipboard (on a phone, the share
  sheet); a won campaign has the same button. Watch your best replays the day's fastest win
  from the title, and its Copy replay and Copy challenge share it. Over time it has drawn
  from more rooms and classes, each from a date on, so past days keep their room:
  - from 20 November 2026, the Throne, the Halls and the Armory;
  - from 23 November, the Bard in its party (and the weekly's);
  - from 30 November, the Barbarian, Sorcerer, Monk and Druid, and the Tomb, the Bridge and the
    Den (the weekly too);
  - from 7 December, the rooms on two floors, the Cistern Stair and the Undercroft (the weekly
    too).
- **Weekly elite crypt:** one room a week at New Game+ 3, the same for everyone, with that
  week's elite trait: a way to meet elites without a won campaign. Like the daily it keeps your
  best result and a streak of weeks won, with Copy result and Watch your best. If an update
  moves the week to another room, its best starts again there.
- **Watch replay:** after any fight you played yourself, the end screen can play it again from
  the start, move by move with the same dice. Pause, step to the next turn, speed it up to 4×,
  or exit back to the end screen (Space, →, + and −, Esc). Copy replay link puts the whole
  fight in a link (on a phone, the share sheet): whoever opens it watches the same fight, with
  nothing sent to a server. A link from before a rules change says it can't be shown.
- **Play it yourself:** a replay opened from a link has a Play it yourself button: the same
  room, party, difficulty and starting dice. The end screen compares your rounds with the
  link's, Try again starts from the same dice, and Copy replay link sends your fight back.
  Nothing is saved and no achievements are unlocked.
- **Challenge links:** Copy challenge link (under Share on the end screen) makes a link that opens straight
  into the same fight, without showing yours first. The end screen then compares the rounds,
  and Watch yours and Watch theirs play both fights.
- **Achievements:** 40 goals that carry across runs. Open them from the title screen: a bar
  shows how many are earned, and the earned ones come first, newest on top. Every panel closes
  with its ✕, Escape or a tap outside it.
- **Bestiary:** a book with a page for every monster you've met: its drawing in ink and wash,
  a line of lore, its last words to you, its character card, how many you've slain, and how much
  damage it has dealt your heroes and how many it dropped (the three deadliest at the foot).
  Turn to a page from the index of heads, or leaf through it with ← and →. A note and a soft chime say when a
  new one joins, and a gold dot on its button waits until you look. Open it from the title or
  camp.
- **Past runs:** your last 20 runs, from the title screen, each a card: victory or abandoned,
  the party with their class icons, its stats and the hero who dealt the most damage. Each keeps
  its last fight to watch again or copy as a link. Your deepest win (such as Hard NG+2) is shown above them.
- **The end banner's skull** laughs on the won-campaign screen and chatters at you after a
  defeat, and the embers in its eyes follow the pointer (on a phone, your taps). Click or tap
  it (or press K) to play its moves in turn, each with its own sound: gape, chatter, cocked
  head, laugh, lunge and the torch guttering. With Data Saver on or on a 2G connection it's a still.
- **Tips for new players:** short hints the first time something matters, such as a brazier
  to tip, foes hunting out of sight (Ready), a hurt ally next to you, a dying hero, a chasm's
  edge to Push a foe over, or stairs to another floor. They can be turned off.
- **Training yard:** before a new run's first room, a short fight (a fighter and a cleric
  against two rats and a goblin) teaches by doing: a card names each step (move, attack, end
  the turn, cast, drink a potion, win), lights the button it needs, points on the board at
  the tile to walk to or the foe to strike, and ticks it off when done. No hero falls there
  (they stay on 1 HP), nothing in it counts, and it can be skipped at any time. Offered once
  while tips are on (turning tips back on offers it again), and any time from camp's
  Training yard button, which also offers a drill for each class in the party: a small fight
  that teaches that class its own two moves (the fighter's Shove and Second Wind, the
  warlock's Hex and Eldritch Blast, the cleric's Healing Word and Turn Undead, …). A dot on
  the button means a drill not yet won.
- **Offline and on your Home Screen:** once everything has loaded, the foot of the title says
  "Saved for offline play", and the game then opens without a signal. On an iPhone it says how
  to add it to the Home Screen (Share, then Add to Home Screen); in Chrome or Edge it has an
  Install button. × hides that tip. When a new version is out, the title offers to reload into
  it.
- **Easy on phone batteries:** the board is drawn at full speed only while something moves or
  you touch the screen; the rest of the time a few frames a second keep the torches
  flickering, and shadows are redrawn less often. Phones start at 1.5 pixels per point with a
  smaller shadow map; the sharpness then follows how smoothly the board draws (sharper on a
  fast phone, softer on a struggling device), and the end banner's skull slows down when left alone for 15 seconds.

## Interface

- **Dice on the board:** on your heroes' turns you throw the d20 yourself by clicking, tapping
  or pressing Space. Monsters' rolls and saving throws show too.
- **Enemy reach** (T) marks the tiles monsters could reach and hit next turn: a red crosshatch
  for melee, amber dots for ranged, fainter dots for a long shot at disadvantage. Settings can
  switch them to purple and yellow for colour-blind players. Even with the zones off, hovering
  a tile to move to warns when Tharok could charge you there, a basilisk's bite could reach
  you, or a gargoyle or Tharok could throw you over a chasm's edge.
- **Odds:** hovering (or first tapping) a foe says the chance to hit, with advantage,
  disadvantage and cover counted, and the damage a hit does. Its HP bar shades what the hit
  would take off: dark for the lowest roll, striped up to the highest, and a ☠ by its name when
  even the lowest roll drops it. Spells with a save say the chance it fails. Reactions like
  Shield or Bardic Inspiration can still change the outcome.
- **Tooltips:** hover or long-press any attack, spell or tag to see what it does. Small labels
  (spell slots, potions, Action / Bonus / Reaction, the replay buttons' keys) show a short note
  on hover, focus or a tap.
- **Phones:** the action bar is one row that scrolls sideways; gold arrows at its ends say
  there's more that way and slide it along. In camp, once the Enter button scrolls out of sight,
  a copy of it waits at the bottom of the screen.
- **Combat log:** the same line again right after itself counts up on that line (×9) instead
  of filling the log. The round hangs as a ribbon under the turn order, and its number shows
  under it for a moment as each round begins.
- **Character cards:** hover a figure or a portrait (on a phone, tap a portrait or hold a
  figure) for its HP, AC, speed, attacks with to-hit and damage, conditions and traits, and a
  monster's charge, Reckless or petrifying bite.
- **Turn order:** the round, then portraits along the top, each with its initiative number.
  Long names shrink to fit, like "G. Spider 2", and the bar stops short of the buttons beside
  it, scrolling if it must. On an upright phone the whole party fits
  across; when more portraits are scrolled out of sight, that edge fades. Swipe it to see them.
- **Combat log:** scrolled up to read, new lines don't pull it back down; a button counts them
  and goes back. Each earlier round folds under a heading with who fell and the HP the party
  dealt and took. Double-click a name (or hold it on a phone) to see only the lines naming that
  figure; "Only Wren ✕" above the log, or the same name again, shows every line. The end
  banner's Copy log puts the whole fight's log on the clipboard as plain text.
- **Copying:** where a browser won't let the game copy, Copy log, Copy result and the link
  buttons open the text selected in a panel, to copy by hand (or Save as file).
- **Turning the view** (Q and E, the Turn button, a two-finger twist or a pad's LT and RT):
  the room turns a quarter round the spot in the middle of the screen, so a fight behind a rise
  or a wall can be seen from another side. Walls in the way fade from whichever side you look;
  each fight starts from the usual corner.
- **Photo mode** (P, or the camera button): the HUD goes and the monsters wait. Drag to turn
  the view around the hero whose turn it is, right-drag to pan and scroll to zoom (on a phone,
  one finger turns, two pan and pinch). Save image keeps the picture (on a phone, the share
  sheet); Blur (or B) softens what's far from the middle of the view; Look (or L) goes through
  an old print (sepia, grain and scratches), torchlight only, a miniature (a strong
  tilt-shift and richer colour) and Ink (pen-and-ink outlines and hatching on paper with a thin
  wash of colour); Done or Esc puts the camera back.
- **The look:** a room builds itself as the fight starts, its tiles rising in a wave out from
  the party. Torch flames are licking tongues of fire with a white-hot heart; torches flicker and sway and throw embers and dust into their light, walls
  darken where they meet the floor, flags and walls are worn stone with pits that catch the
  light, the floor by a torch or brazier throws a warm glow back onto the walls and figures (a
  pool a cool one), a struck figure flashes white and freezes for a blink, specters and the
  banshee are thin in the middle with a glowing outline, wraiths, shadows and ice mephits hang
  in the air, all but the mephits leaving a faint trail as they move, a felled figure turns
  to its killer, goes over backwards and slides on with the blow, and
  a slain monster burns away (in embers, an undead pale blue, an ooze green), leaving blood,
  bone dust or a puddle behind. Fire leaves soot, a Fireball a molten ring that cools from orange
  to a black crust over two rounds, lightning glassy streaks and frost rime that cracks underfoot
  (for the fight only: a restored fight starts clean). Bolts and blasts light the walls and figures
  around them, a cold haze curls where the explored map meets the dark and lies over a lower
  hall, water ripples and throws a wavering web of light over itself and the stones beside it,
  a figure wading through leaves rings and a splash at each step, and chasms drop away into
  mist with dust falling in. A Fireball, Shatter, Thunderwave or a quake blows the mist, haze
  and dust aside and they drift back, and a door opening onto a room not yet seen spills a
  wedge of light and dust through the doorway. A blunt blow squashes its target for a moment, an edge leaves a
  bright cut across it, and an arrow, bolt or javelin stays stuck in it until its next turn. Damage
  numbers show their kind: fire flickers, cold cracks like ice, necrotic drips, radiant glows,
  thunder shakes, lightning jolts, force pulses and psychic wobbles. A named foe's first sight
  sweeps a brushed ink banner in the act's colour across the screen with its portrait, name and
  title. Spells meet water: lightning runs crackling across a whole pool, fire boils it off in
  steam, and cold glazes it with ice until the next round. The turn order shows each figure's own model,
  alive: a portrait flinches red when hit, darkens and bleeds at the rim as its hit points go,
  cracks when it falls and breathes a gold glow on its turn. A slain monster spills a few coins
  that bounce and ring on the floor (none from beasts, oozes or spirits); when the fight is won
  they leap to the nearest hero, the camera rises to look down on the room, and each hero's path
  is inked across it in their colour, every foe felled struck out with a red X. A hero who
  levelled up stands in a pillar of light by the camp's fire, and their camp card is gilded.
  A monster that spots the party gets a comic "!" over its head, one that only hears something a
  "?". A miss shows how it missed: heavy armour (AC 17 and up) takes the blow in a spray of
  sparks, a blade parries it with a ring of steel, and anyone else sidesteps. A felled foe's last
  light drifts into the hero who felled it, and closed chests and coins in sight glint now and then.
  A parchment page turns between camp and fight; the sky over the camp's fire is its act's
  (stars, a green mist, a violet haze, a low moon, red smoke, an aurora over the Frozen Deep), and
  a newly reached act's stretch of the camp map inks itself in. A caster gathers the spell's light
  at their hands before it goes off, a spark for a cantrip and a bright ball for a 3rd-level spell.
  Shield of Faith, Bardic Inspiration, Death Ward and a blessing circle their figure with a ring of
  runes until they end. By the fire a badly hurt hero sits bandaged and each relic glows in a
  hero's hand; after a defeat the party sits hunched over a low fire. A won room's finds (gold,
  potions, items, a relic) drop one by one onto a cloth on the banner. A caster holding a spell
  stands on a slowly turning sigil in its school's colour, which flickers when they're hit and
  shatters if they lose it. Entering a room brushes its name in ink across the top with a small
  sketch of its act. An opened chest sends up a beam coloured by its best find: white, blue for
  a scroll, purple for gear, gold for a boon or an attuned item. Each round deals the turn
  order's portraits in like a hand of cards, and a slain foe's card burns away. A hero's gear
  shows on their figure, on the board and by the fire: the run's relic hangs glowing at the belt,
  an attuned item glints on the chest, and from level 5 the cape takes the hero's colour with a
  gold clasp. Pale mushrooms glow along the Barrow's walls and ice crystals along the Frozen
  Deep's, brightening as someone walks past. Snow sifts down through the Frozen Deep, glowing
  spores drift up through the Nest, and water seeps from the Sunken Halls' ceiling along the walls
  in thin curtains of drops; a blast blows them aside. A critical hit cuts for a moment to an inked comic
  panel of the attacker and the target with a brushed CRIT!, and damage is painted in ink (blood
  red, or the damage's colour) that dries and flakes away, with a splatter round a big blow. A sword, axe or knife leaves a pale
  trail along the path of its swing (gold on a critical hit). A blow knocks off what the target is made of: bone chips, rot,
  ooze, stone dust, linen, splinters, ichor, or sparks off heavy armour, and a heavy blow
  splashes the wall behind with it. A critical hit or a kill lands with a heartbeat thump and,
  with Glow, a moment of split colour at the screen's edges. A monster first seen
  where it began makes an entrance, as do those arriving mid-fight: the buried dead claw up out
  of the floor, a spider lowers on its thread, a gargoyle swoops down, ghosts gather out of a
  pale haze, and the rest step out of the dark. A killing blow throws a foe back off its feet
  (further on a critical hit); a skeleton falls apart into a heap of bones that stays, and a
  zombie that shrugs off a blow slumps and drags itself back up. An opened chest sprays coins
  over to the hero and its finds float up with a glint before flying to them. Now and then as a
  round begins, bats burst out of a corner, dust sifts from the ceiling or a spider scuttles
  across a wall. The hovered figure
  gets a warm outline and each foe in reach a red one. Blades leave a trail as they swing (gold
  on a critical hit), and a shove or a fall raises dust. An area spell's rune circle turns on
  the floor while you aim it, and flashes under a monster's before it lands. A hero below half
  their hit points stoops, and below a quarter sways with a red pulse at their feet. In a dark
  room each hero carries a torch that lights what's around them. Banners and cobwebs stir as
  someone passes, water drips into pools, and now and then a rat runs along a wall out of
  sight. Doors swing open in a puff of dust, a chest with gold glints, and a smashed barrel or
  crate leaves its pieces behind. Conditions show on the figure: bubbles off a poisoned one,
  flames on a burning one, frost on a paralysed one (its pose held), stars round a stunned
  one's head, a ring at a concentrating caster's feet and a shimmer when Shield goes up. Shafts
  of dusty light fall through the ceiling, figures waiting their turn look about and turn toward
  a blow nearby, and each act has its own light (cold blue, grave-green, violet, amber, ember;
  the Endless Crypt takes them in turn). A named foe gets a camera sweep when first seen, a lair
  action makes the torches gutter and dust fall, and the blow that wins a fight plays slowly,
  close up. Then the winners throw up their arms (a sword-fighter raises the blade), and a hero beside a fallen friend kneels by
  them. Each act has its own stone too: moss in the catacombs, violet veins in the nest, warm
  sandstone in the sunken halls, soot on the bridge and rime in the Frozen Deep. A hero's
  plain blows trail in their class's colour, and with Glow on a computer the torch nearest the
  hero whose turn it is throws the figures' shadows across the floor. Feet leave prints in
  each act's ground (crushed moss, sand, ash, frost), and sand and snow puff up underfoot. The
  camp is drawn in sepia ink on old parchment: the map, the room's card and the heroes' cards. Each act's stretch of the map wears its ground along the edges (moss, roots, cobwebs, sand, embers, frost), and a cleared room gets an inked stamp: a skull, a chest, a flame or a crown. The party's token stands on the map at the room you're in, leans toward the room you choose and walks the path to it after the fight. The screen's edges darken red while a hero is near death. A figure that waded
  through water leaves wet footprints, and one that walked through blood red ones; they dry
  over a few rounds. Pools mirror the figures and flames above them (with Glow on), new ground
  comes into sight in a wave out from the hero who sees it, and pebbles, bones and pot shards
  lying about are kicked aside by passing feet and thrown out by a blast, which also swings
  the chains, chandeliers, banners and cobwebs near it. Runes spin up round
  a caster, coloured by the spell's school (fire orange, healing gold, warding blue, the dead
  green). Fire and lightning blacken and crack the walls beside them, and Shatter and
  Thunderwave crack them; an arrow or javelin that misses flies on and sticks in a wall, a
  door, a barrel or the floor for the rest of the fight. When a figure takes the stairs, the
  floor it leaves fades to a cold ghost and the camera tips to follow it. Raised ground is cut
  stone, damp and mossy at its foot and worn pale at the lip; mist drifts down the chasms and
  over a lower hall. The room stands on rough rock that falls away into the dark below its
  edge, with old foundation stones under the lip, roots hanging down and a cold mist banked
  round it, and stones lie lodged down the chasms' sides. The walls carry cracks, holes where
  bricks fell out, alcoves with a skull, a candle or an urn, chains and moss (most by water),
  and chains, a broken chandelier, roots and torn webs hang down out of the dark above, fading
  away when they'd hide someone. Each act lights its walls its own way: torches in the crypt,
  caged lanterns in the catacombs, skulls with a candle in their crown in the nest and the
  throne room, bronze oil lamps in the sunken halls and fire baskets on the bridge. Moths
  circle the flames, and thin steam curls up off the water. A door's latch rattles before it
  swings, and a slammed one shivers in its frame as the bar drops; a chest jolts, its lid flies
  back and light rises out of it, golden over treasure; a portcullis winds up in jerks and
  crashes down in a cloud of dust. Fireball leaves smoke rolling up and embers drifting, a
  Lightning Bolt forks as it flickers, Ice Storm's frost springs up in crystals that shatter,
  and healing wells up from the floor in a column of light. Stone beside water is dark and
  wet, Ice Storm's frost creeps out round its ground and melts back, spilled coals glow through the cracks between flags, and blood soaks
  in and dries brown over a few rounds. Figures hop up a step, climb ladders rung by rung and
  stagger back from a blow. Smoke, dust, steam and a fireball fade out where they meet the
  floor rather than cutting off in a line. Each figure has a thin rim of light (cool for heroes, warm for
  foes) and a soft shadow at its feet; a wall in the way fades out in a fine screen-door
  pattern rather than turning to glass. Pools darken toward their middle, show the floor
  through their shallows and lap at a pale shore. With Glow on, torches and braziers throw soft
  shafts of light, corners and feet get a soft ambient shade (not on phones), each act has its
  own colour grade, the board's near and far edges soften like a model under a lens, a
  Fireball or Shatter sends a ripple through the air and fire makes it shimmer, and sparks
  bounce off the floor.
- **Speech bubbles:** at the big moments a figure shouts a line over its head, typed out and
  gone in under two seconds: a hero's first blow of a fight, a critical hit, a kill, a friend
  falling ("Hold on, Maela!"), a big spell, healing a friend, getting back up ("I owe you
  one."), a named foe's first sight of the party ("You trespass in my barrow."), and now and
  then a monster's attack or spell, with a minion sometimes answering its boss ("Yes, boss!").
  A figure under a quarter of its HP says so once a fight ("Not the face!"), the turned dead
  cry out as they flee, and a fight ends with a last word: the hero who won it, or the boss
  gloating over a defeat. Beasts, skeletons and spirits stay silent. One bubble at a time, and
  they never hold up a turn. Between rooms two heroes trade a line in camp, teasing whoever
  dropped, and the bestiary quotes the last thing each monster said.
- **Settings:** volume for music, effects and voices, monster turn speed, the dice options,
  motion (System, Reduced or Full), glow (Auto, On or Off: flames, coals and spells shine
  and pools reflect; Auto leaves it off on phones), text size (Normal, Large or Larger, for the panels, log,
  cards and the names and numbers over the figures), speech bubbles, colour-blind friendly
  enemy reach, saves (a backup file) and play stats.
- **Full screen:** the button beside Settings fills the screen (not on an iPhone, which can't).
- **Play stats:** the deployed game sends anonymous events to Umami, and a count of each to the
  loss Worker, to see where runs end and what breaks in which browser. They cover runs, rooms
  and dailies started, won, lost or left (with rounds, classes, falls and the input used),
  choices at the stops, difficulty changes, replays watched, sharing, heroes' builds, the
  pedlar's trades, the village, scouting, bounties, achievements, level-ups, relics, rests,
  Grave mode's deaths, Endless dives, co-op, installs, which tools get pressed, the settings
  and a frame-rate band once a visit, and crashes by where they happened in the code (never the message). A lost run or
  daily also sends its fight, without the heroes' names, so it can be watched (see Loss
  replays). No cookies, names or saves, and links' fights stay out of the address it sends.
  Off with Settings › Share anonymous play stats, or Do Not Track; test links and the dev
  server send nothing. [docs/stats.md](docs/stats.md) lists the events.

## Accessibility

- **Screen readers** hear the combat log as it happens (even with the log panel closed), whose
  turn it is, and what the keyboard cursor rests on with what Enter would do there. R reads out
  the board around the hero (a chasm's edge beside it; in a room on two floors, which floor
  everyone is on and how far each foe is on foot), and the number keys say what they picked.
  Every small label's note is read with it. At camp they hear how the last room went, which
  room is next, each room on the map, and the items handed out.
- **Keyboard only:** the title, camp and New Game+ work from the keyboard: Tab to a room on the
  map, Enter to choose it, and focus stays where it was when the camp redraws. On the board,
  the arrow keys move a cursor (see Controls). Tab to the combat log, and the arrow keys step
  from name to name in it (each read out with its line); Enter looks at that figure, and F
  shows only the lines naming it.
- **Gamepads** play the whole game (see Controls).
- **Reduced motion** (the Motion setting, or the system's when it's on System): the screen
  doesn't shake, the camera jumps instead of panning, floating numbers fade in place, the dice
  don't wobble, the end banner's skull holds still, torches burn steady without embers or dust,
  the haze at the edge of the dark holds still, a room appears at once instead of rising,
  a struck figure doesn't freeze for its hit-stop, a wounded one doesn't sway, and banners,
  cobwebs, drips and rats keep still, figures don't look about, the camera neither sweeps to a
  named foe nor closes in on the last blow, the edges' red doesn't beat, new ground fades in
  all at once, the floor's loose bits stay put, a caster's runes and a stuck arrow hold still
  and the camera doesn't tip on the stairs.
- **Text size** and **colour-blind friendly enemy reach** are in Settings.

## Sound

The music and effects are generated in the browser; only the voices are recordings:

- Music that grows from a quiet drone while exploring to drums and strings in a fight, with
  darker layers in boss rooms.
- Sound effects and dungeon ambience.
- Voices: heroes grunt as they strike, cry out when hurt and when they fall, a man's or a
  woman's voice pitched to each class. Orcs and goblins growl and yap, the wolves bark and
  howl, the dragons roar and the undead rasp; ghosts, spiders and skeletons keep their
  generated moans, chitters and rattles. The heroes also call out a line as their turn starts,
  as they cast and on a critical hit, and every speech bubble is spoken aloud, each class and
  talking monster in a voice of its own; that speech is AI-generated. Turn it off with Spoken
  Lines under Settings › Spatial Audio Studio. With Data Saver on, the bubbles stay silent.
- A narrator reads each camp scene, stop and rest aloud as its picture opens, once a run, then
  what your choice led to, and the ending on a won campaign's banner (AI-generated too). The
  button beside the words stops it or reads it again; Camp Narrator, in
  the same place in Settings, keeps it from starting by itself.
- Sound starts with your first tap or key press, with a low toll. On an iPhone it plays in
  silent mode too, like a video does (iOS 17 and later); the Sound button mutes it.
- It goes quiet while the game is in the background (another tab or app, a locked screen) and
  picks up when you come back. The monsters wait for you too: their turn plays out once you're
  back, so you see what they do.

## Controls

| Mouse and keyboard | Action |
| --- | --- |
| Click a tile | Move (blue = reachable, red dots = provokes an opportunity attack); a party member standing in front of a reachable tile doesn't block the click |
| Click an enemy | Attack with the best weapon in range |
| Attack / spell / action buttons | Pick a specific attack, spell or action |
| Click a chest | Open it when standing next to it |
| Right-drag / wheel | Pan / zoom |
| A name in the combat log | Hover marks that figure's tile, click looks at it, double-click shows only its lines; a monster's turn is one line, click it for the rolls |
| Hover a figure | Its last line in the combat log lights up; earlier rounds fold under their heading (click to open) |
| Arrow keys | Move a cursor over the board, starting at your hero |
| Enter on the cursor | Pick the tile (the hint shows what happens), Enter again to do it |
| 1–9, 0 | Pick the action bar's first ten buttons in order (attacks, spells, actions); the number shows on each |
| R | Read out the hero, enemies in sight (distance, HP, in range) and who's down |
| V | In a room on two floors, look down (or up) the stair nearest your hero; V again looks back (or the Floor button) |
| Q / E | Turn the view a quarter round the room, one way or the other (or the Turn button) |
| Space or Enter | End turn (or throw the die when it's waiting); the button glows once a hero has nothing left to do, and a tag over it says when a foe is still in reach of an attack |
| Esc | Un-pick the tile, cancel the selected attack or spell, then put the cursor away |
| Z | Undo the last move |
| T | Show or hide enemy reach |
| P | Photo mode: drag turns, right-drag pans, B blurs the distance, L changes the look, S saves the image, P or Esc leaves |
| M / N | Sound / music on or off |
| H or ? | Show or hide the controls panel (or click its header) |
| L | Fold or open the combat log (or click its header); remembered, and a folded log counts new lines |
| Tab to the combat log, then arrows / Enter / F | Step through the names in it / look at that figure / only its lines |
| K | On a defeat or the won campaign: the skull plays its next move |
| Tab / Esc in a panel | Tab stays inside the panel; Esc closes it |

| Touch | Action |
| --- | --- |
| Tap a tile, enemy or chest | Preview what would happen |
| Tap the same spot again | Do it |
| Drag / pinch | Pan / zoom |
| Undo button | Take back the last move |
| Hold a button, or tap a tag or label | Show its tooltip or note |
| Swipe the row of attacks and spells | See the rest; a faded edge means there are more |
| Tap a portrait or hold a figure | Show the character card |
| Log button (top right) | Open the combat log (its number counts new lines); tap a name in it to see that figure, hold it for only its lines |
| Camera button (top right) | Photo mode: one finger turns, two pan and pinch |
| Turn button (top right), or twist two fingers | Turn the view a quarter round the room |
| Floor button (top right, rooms on two floors) | Look down (or up) the stairs nearest the hero; tap again to look back |

| Gamepad | Action |
| --- | --- |
| Left stick or D-pad | Move the board's cursor; on the title, in camp, on the end banner and in panels, go to the nearest button that way (left and right turn a volume slider) |
| A | Put the cursor on your hero, pick its tile, then do it (like Enter); press the focused button |
| B | Cancel or close (like Esc); back from the new campaign's setup |
| X | End turn (or throw the die) |
| Y | Undo the last move |
| LB / RB | Pick the previous / next action bar button |
| Right stick press | Look at the other floor (like V) |
| LT / RT | Turn the view (like Q / E) |
| Start | Settings |
| Back / View | Show or hide the controls panel, which then lists the pad's buttons |

## House rules

A few things differ from the SRD to keep the game simple.

### Classes and spells

- An Ability Score Improvement is always +2 to one ability (no feats, no +1 and +1).
- Fighting styles change in camp, between rooms. Protection needs no shield, and Great Weapon
  Fighting is the Fighter's longsword in two hands (a Paladin drops the shield, 2 AC).
- The Fighter's Improved Critical comes at level 7. Sculpt Spells and Sneak Attack 4d6 arrive
  at level 6, and Sculpt spares every ally.
- The second paths are this game's own, not the SRD's. Each takes the place of the SRD path's
  features at the same levels; the Oath of the Lantern and the Circle of Roots replace nothing
  the game had. Snares spring only on foes and are escaped with a STR save at the end of each
  turn, like a net. Blinded is the SRD condition's attack part only.
- Hex has no ability-check part. Hellish Rebuke is armed ahead of time and only answers
  attacks.
- Every Scorching Ray aims at one foe. Rays left when it falls go to the nearest other foe.
- Bardic Inspiration uses come back every fight, and the die is rolled after the attack or
  save misses (only when it could turn it). Cutting Words only answers attack rolls.
- Fear spares the Bard's allies and doesn't make foes drop anything. Greater Invisibility only
  changes attack rolls.
- Rage lasts the whole fight and needs no attacks to keep it going. Ki and sorcery points come
  back every fight, like Bardic Inspiration.
- The Druid has no Wild Shape. Thunderwave knocks its targets prone instead of pushing them.
  Entangle needs no concentration, covers a 15-ft square and holds for one turn. Call
  Lightning's free bolts need no new slot while its concentration lasts.
- Step of the Wind gives both Dash and Disengage for its one ki. Deflect Missiles only cuts
  the damage, and the Monk doesn't throw it back.
- The owl familiar comes with every Wizard and Warlock (no casting needed) and is no figure in
  the initiative. Once a turn, free, it flies up to 60 ft and takes the Help action against the
  weakest foe next to it, until its master's next turn. A monster that starts its turn beside
  it swats at it (its first melee attack against AC 11), and one hit sends it away until the
  next fight. It sees in the dark, for the fog only.
- Counterspell is automatic, against monsters only, always with a 3rd-level slot. Fog Cloud's
  radius is 10 ft (not 20), and Grease covers a 15-ft square around the spot (not 10 ft).
- A thrown torch lights 10 ft and the Light cantrip 20 ft, both on a tile, not an object held
  (Light reaches 30 ft rather than touch). A hero who throws theirs still sees 10 ft.
- A spell scroll can be read at any level, with no check.

### Actions and combat

- Ready has two fixed triggers instead of one you name: a foe stepping into reach (a melee
  attack) or into view (a ranged one, or a spell). A readied spell needs no concentration.
- A grappled monster tries to break free at the start of its turn without spending its action,
  and a grappler who moves away lets go instead of dragging it. Only heroes grapple.
- A Push sends a foe over a chasm's edge with no saving throw; it simply falls. Tharok knows his
  labyrinth too well to be pushed off.
- A foe pushed into a stairwell, or off the top stair, tumbles to the stair at the foot (1d6
  bludgeoning, prone), unless it flies or someone stands there.
- High ground: ranged attacks down onto lower ground have advantage, each step climbed costs
  5 ft more, a rise of two steps is a cliff climbed only by a ladder and out of melee reach
  (except for fliers), and a fall is 1d6 a step and prone.
- A creature gives half cover like a barrel: not one right next to the attacker.
- Death saves: monsters leave a dying hero alone, and a hero who fails three is out until the
  fight ends (back afterwards). Monsters die at 0 HP.
- A potion can be tossed to an ally up to 15 ft away in sight; it heals where it lands, even a
  dying ally, with no attack roll.
- Alchemist's fire is a ranged attack (DEX and proficiency, 20 ft) that sets the target
  burning: 1d4 fire at the end of each of its turns, then a DEX save (DC 10) puts it out, with
  no action spent.
- Caltrops cover one tile within 10 ft. A creature stepping in makes a DEX save (DC 15) or
  takes 1 piercing and stops there for the turn, with no lasting speed loss. Heroes walk around
  them.
- Morale (from the DMG's optional rule): a WIS save (DC 10), and a monster that breaks runs as
  if turned for two of its turns, whether or not it's hit.

### Monsters

- Goblin arrows and rat bites poison (DC 10 CON), and ghoul claws paralyse (DC 10 CON). The
  save to end it comes at the start of each turn rather than the end, so a hero who makes it
  still acts (10 turns at most). The ghast's claws only poison, and its stench lasts until the
  end of the victim's turn.
- The mimic knocks you prone instead of grappling. Only Grukk's second attack has
  disadvantage.
- A giant spider's bite poisons instead of dealing poison damage, and its web wears off on its
  own.
- A specter's Life Drain frightens instead of lowering maximum HP. The banshee has no Wail.
- Mummy rot is a short curse instead of a lasting one: on a failed CON save (DC 12, Nekhet's DC
  16) the target can't regain HP for two of its turns. The wraith's Life Drain doesn't lower
  maximum HP, and it raises no specters.
- Nekhet has no legendary actions or cleric spells. Instead, once a fight at half HP, two
  skeletons rise for him and heroes within 10 ft make a WIS save or are frightened.
- Lair actions come as a round begins, before anyone's turn, rather than on initiative 20, and
  each lair has one action.
- Gargoyles have no resistance to plain weapons, and their bite is folded into two claw
  attacks.
- The basilisk's Petrifying Gaze rides on its bite instead: a hero it hits makes a CON save (DC
  12) or is petrified until the end of their next turn. They can't move, act or react, fail STR
  and DEX saves, and attacks against them have advantage. No one is turned to stone for good.
- Tharok is a minotaur built up as a boss: two greataxe swings, Reckless every turn, and a
  Charge on the first hit after a run of 2 tiles or more (+2d8, and a STR save, DC 14, or
  prone). Chasms stop fliers too.
- Monsters throw heroes back: once a turn a gargoyle's claw hit makes the hero save (STR, DC
  11) or be thrown 5 ft away, and a hero Tharok's charge knocks down is thrown too. Thrown
  toward a chasm, the hero makes a DEX save (DC 10): success catches the edge (prone at the
  lip), failure is a fall.
- Breath weapons spare the breather's own side: a white dragon's cone of cold only catches its
  foes. A breath is used in place of the whole Attack action, at a foe within its reach.
- Skarnvald is a young white dragon built up as a boss (more hit points, a bigger breath), with
  a lair action of falling ice. The winter wolf's and wyrmling's breaths follow the SRD; the ice
  mephit's Frost Breath recharges on a 6.
- Ghouls and basilisks keep to their own floor of a two-floor room until a hero sets foot there
  or they're hurt.
- The ochre jelly splits on any melee weapon hit, whatever the damage type, and has no
  resistances or Pseudopod acid. The Cistern's is a young one: Medium, half the hit points.
- The gelatinous cube's Engulf is an attack (3d6, then a DEX save, DC 12, or engulfed), not a
  move into the target's space. The acid is 2d6 (not 6d6), the STR save to get out comes at the
  start of the engulfed hero's turn without spending an action, and it lets go if it moves
  away. It starts hidden, and only a hero next to it or with passive Perception 15 spots it.
- The zombie's Undead Fortitude and the swarm's resistances work without damage types: a crit,
  Divine Smite, Divine Strike or Sacred Flame keeps a zombie down, and a swarm takes half from
  every weapon. A swarm can't end its move in a hero's space.
- The cult fanatic calls skeletons instead of casting spells, and they give no XP.
- The shadow's Strength Drain never takes Strength below 1 and kills no one. It resists only
  weapon damage that isn't magic, takes double from radiant spells, Divine Smite and Divine
  Strike, and hides only in the dark.

### The dungeon

- Heroes always carry torches (10 ft of light) and monsters have no need of darkvision; there
  is no dim light.
- Tipping a brazier is not from the SRD: the spill is a DC 12 DEX save against 2d6 fire, and
  the coals deal 1d6 to whoever enters them (once a turn) until the end of the tipper's third
  turn.
- Levers and portcullises are not from the SRD: pulling a lever is a free object interaction,
  it works every portcullis in the room, and it won't drop one on anyone.
- Cracked floor gives way only under a creature pushed or thrown onto it, and only when the
  tile below is free. Fliers don't fall.
- A smash always hits a barrel or crate, and its damage is the weapon's, with no damage types.
- Breaking a barred door is a plain STR check (DC 15, 2 easier after each failure) made by
  stepping into it, and costs the rest of the monster's move; heroes lift a bar from either
  side.
- Disarming is a DEX check with thieves' tools' proficiency for the Rogue's slot, the Monk and
  the Ranger. A disarmed trap is reset against the monsters rather than taken apart, and fliers
  pass over it.
- A pit is 10 ft deep for 1d6, and climbing out is a STR check as the turn starts. A falling
  ceiling is a house trap, and some come down by themselves on a set round, after a round of
  creaking. A room's spreading fire is the brazier's coals, lasting the rest of the fight.
- A gong's wave and a hold-out's dead arrive at the start of a round, at the end of the
  initiative order.

### Items and the campaign

- A hero can use one runed weapon at a time. Attunement takes no short rest: a hero attunes
  to an item in camp by wearing it, up to three, and a runed weapon needs none.
- Exhaustion goes to level 3 at most and comes only from pressing on: three or more rooms in a
  row without a long rest. A long rest clears every level (the SRD's clears one).
- Scouting is a camp step, not the SRD's surprise: its d20 comes from the run (the room, the
  rooms cleared, the XP), so reloading doesn't reroll it. Success puts every hero first in the
  initiative order; failure wakes every monster in the room.
- Bounties are not from the SRD.
- Gauntlets of Ogre Power also add +1 damage with Strength weapons, so they still help a hero
  whose Strength is already 19 or more.
- The Periapt of Wound Closure doubles all healing its wearer receives (the SRD's doubles Hit
  Dice and stabilizes; there are no Hit Dice here).
- Relics are not from the SRD. The Phylactery works like Death Ward on the first hero to drop,
  once between long rests. The Veil hides the party at 15 + Stealth bonus, with no roll and no
  penalty for noisy armor.
- New Game+ is not from the SRD: each tier adds 10% to monster hit points (on top of the
  difficulty's), and from the first tier their weapon attack and damage rolls get +1.
- Grave mode is not from the SRD: there are no Revivify or Raise Dead spells; the temple
  raises the dead at a long rest for gold, at half HP with no spell slots, and recruits join
  two levels below the party.
- Elites (NG+2 and deeper) are not from the SRD: the room's monster worth the most XP gets a
  trait (regains 5 HP a turn; stays on 1 HP once; one more attack; +10 ft speed; +2 AC and no
  frightened, prone or poisoned; or 3 piercing damage, no roll, to a foe that hits it with a
  melee weapon).

### Older fights

Saves, replays and links carry the rules they were played under (`RULES` in `combat.js`), and
are rebuilt with them. A fight begun before a rule was added plays without it, so old saves and
links still replay the same.

## For developers

### Run

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # rules unit tests (Vitest)
npm run lint         # ESLint: undefined names and unused code
npm run sim          # balance check: plays whole campaigns headlessly
npm run touch-check  # headless Chrome on a phone: first tap previews, second acts; the layout fits
npm run logo         # makes the title's logo and the app icons from docs/logo/ (needs ffmpeg)
npm run stills       # re-renders the 3D emblem's still and the README's title and victory shots
npm run build        # production bundle in dist/
npm run build:itch   # the itch.io build in dist-itch/, zipped as crypt-skirmish-itch.zip
npm run size-check   # the first screen's download stays within its budget (after a build)
npm run digest       # the week's play stats and stored losses as a short report (LOSS_READ_KEY set)
npm run preview      # http://localhost:4173/crypt-skirmish/
npm run coop-relay   # the co-op relay on ws://localhost:8788, for Play together on the dev server
```

Every push to `main` runs lint and the tests, builds, checks the first screen's size, runs the
touch check on three fixed fights against the build (and once with each finger lifted late, as
a busy phone sees it) and deploys to GitHub Pages (`.github/workflows/pages.yml`). Once that
deploy succeeds, `.github/workflows/itch.yml` builds the itch.io copy and uploads it with butler
(the `BUTLER_API_KEY` secret and the `ITCH_GAME` variable, `user/crypt-skirmish`). Every Monday
`.github/workflows/digest.yml` runs the digest with the repository secrets `LOSS_READ_KEY`,
`ITCH_READ_KEY` (the itch.io build's Worker, counted in with a table by site) and
`UMAMI_API_KEY` and keeps the report as the run's `digest` artifact, out of the public log.
Every day `.github/workflows/crash-check.yml` fails, so GitHub emails, if the game crashed for
anyone the day before on either site (`scripts/crash-check.mjs`), and
`.github/workflows/spike-check.yml` if a room was lost far more often the day before than in the
28 days before that (`scripts/spike-check.mjs`).

**Jump into a room:** `http://localhost:5173/?level=4` (1 Crypt, 2 Warren, 3 Ossuary,
4 Sanctum, 5 Catacombs, 6 Vault, 7 Barrow, 8 Larder, 9 Nest, 10 Gallery, 11 Throne, 12 Halls,
13 Armory, 14 Tomb, 15 Bridge, 16 Den, 17 Labyrinth, 18 Cistern, 19 Undercroft, 20 Rime Gate,
21 Icefall, 22 Frozen Hoard). This doesn't
touch the save. Add:

- `&difficulty=hard` or `story`, `&party=5` for another level (3 to 8), `&tier=1` for New Game+
  (elites from 2), `&seed=7` for the same dice every time;
- `&paladin`, `&barbarian`, `&warlock`, `&sorcerer`, `&ranger`, `&monk`, `&bard` or `&druid`
  for another class;
- `&relics=veil,horn` for boss relics (`phylactery`, `horn`, `veil`, `jar`, `thread`, `scale`).

**See the ending:** `http://localhost:5173/?victory` shows the won-campaign screen for a
made-up run, to try Copy result and Save image. Add `&tier=2` for a New Game+ run with elites
slain. Nothing is saved.

**Console:** `__debug.autoplay()` lets the AI play the heroes too, `__debug.win()` and
`__debug.lose()` end the fight, `__debug.reveal()` lifts the fog, and `__debug.level(n)` jumps
to a room (or an Endless floor, `level('deep:3:4:3')`).

### Balance

`scripts/sim.js` plays the campaign without graphics and prints win rates.

- `npm run sim -- 300` plays 300 campaigns down each route.
- `npm run sim -- 300 act2`, `act3`, `act4`, `act5` or `act6` plays just that act, starting from real parties
  that finished the act before.
- `npm run sim -- 300 full` plays whole runs, first room to the Frozen Hoard, and says where they end.
- `npm run sim -- 100 endless` dives into the Endless Crypt with parties that won the Labyrinth, and
  shows each floor's win rate and where the dives end.
- Runs are split over one worker thread per core; `JOBS=1` plays them on one thread (the same
  numbers as before threads, for a given `SEED`).
- `SEED=n`, `DIFFICULTY=story|hard`, `TIER=n` (New Game+), `RULES=n` (an older rules version) and a class (`PALADIN=1`, `BARBARIAN=1`, `WARLOCK=1`, `SORCERER=1`, `RANGER=1`, `MONK=1`, `BARD=1`, `DRUID=1`) change the run.
- `RELICS=horn,veil` gives the party exactly those relics in every fight (`RELICS=` for none);
  without it they're earned from the bosses as in a real run.
- `EVENTS=1` takes the stops with no fight on the way (tends the pilgrim, bleeds at the altar,
  opens the reliquary with the key). On Normal it changes little; on Hard it costs about 5
  points, mostly the altar's blood before the Gallery.

Each act's boss is won almost every time by a rested party and noticeably less often by a
party that skipped the rest. On Normal the Throne is won about 98% of the time after a rest
and about 80% without one. The Tomb is the same: about 95% after the Hearth and 75% after the
Armory. The Labyrinth is about 100% after the Grotto and 85% after the Den. On Hard the Throne
drops to about 95% and 60%, the Tomb to about 80% and 35%, and the Labyrinth to about 96% and
50%. The Frozen Hoard is about 96% after the Warm Springs and 85% after the Icefall. A whole run
(300 simulated, relics earned from the bosses along the way) now ends at the Frozen Hoard and wins
about 50% of the time on Normal; the Barrow ends the most runs (about 17%), Skarnvald about 7%.
On Hard monsters get +20% HP and +1 to hit and damage. Samples
of 300 runs swing by about 5 points either way.

[docs/stats.md](docs/stats.md) lists the play stats' events and how to read real players' win
and loss rates in Umami against these numbers.

### Loss replays

Lost fights go to a Cloudflare Worker (`worker/`, with a D1 database) and are kept for 60 days.
The unlisted page `?losses` shows them from both sites (GitHub Pages and itch.io, or one), newest
first, as cards: the room, difficulty, mode and rounds, the party with the round each hero fell,
what felled them, what they fell with unused, the foes still standing, and Watch for the game's
replay; Seen and a note on each (kept in this browser) and Hide seen sort the new from the read. At the top, Play
stats shows the last 7, 30 or 90 days as tiles (visits, runs, fights won and lost, loss rate,
campaigns, crashes), each with its change from the days before, a line a site, each room's
loss rate, and crashes, input, frame rate and comebacks (how often a lost room is tried again,
and how the retries go). Rooms to tune flags a room lost clearly more often
than the rest (too hard) or left half-way much more often (often left), from 20 fights up; the
weekly digest names them too. Losses over time draws those days a bar a day
(lost under won) with the loss rate as a line, for every room or the one chosen, and a dashed
line on each day a balance change went out (`src/ui/tunings.js`). Where they fall draws each room's losses in the
last 7 and 30 days as a bar by difficulty; a room's name anywhere filters the cards to it.
Autopsy adds up the cards shown: the foes that felled the most heroes, how often each class
fell, fell first and in which round on average, what the fallen parties left unused, how they came in
(HP, level, their d20s against the monsters'), and each room's map with a dot where heroes
fell. It
asks once for each Worker's read key. The Worker takes uploads
only from the game's page, about 3 a minute from one address (Cloudflare's rate limiter,
approximate, and the address is never stored), only a lost fight in the room it names, and at
most 1000 a day. It also counts the play-stats events by day (`/event`, at most 30 a minute from
one address and 20,000 a day, kept 400 days), which `npm run digest` reads with the same key
(`/tallies`, and `/days` for the chart). From `worker/`:
`npx wrangler deploy` deploys it, `npx wrangler secret put READ_KEY` sets the key, and
`npx wrangler d1 execute crypt-skirmish-losses --remote --file=schema.sql` makes the tables.

### Co-op relay

Play together's rooms live in the same Worker: one Durable Object per room code
(`worker/src/room.js`, `/coop/<CODE>`, a WebSocket from the game's page only, about 20 rooms a
minute from one address). It never runs the game: a fight is its seed plus the heroes'
commands, so the relay only puts the commands in one order and every device plays them. A
command names its place in the log, and one meant for a place already taken is refused; that
device rebuilds the fight from the log. A whole run keeps camp steps in the same log, and its
votes beside it; its log is stored in chunks of 250. A room nobody has touched for 12 hours
is forgotten, one holding a run after 30 days.
On the dev server the game talks to `npm run coop-relay` instead, the same room code on this
machine.

### Layout

```
src/
  game/              pure rules, no three.js (unit-testable)
    dice.js          dice rolling and ability modifiers
    grid.js          map grid, movement, line of sight, fog of war
    units.js         stat blocks, XP values and level-ups
    items.js         magic items and the bosses' relics
    abilities.js     actions and spells
    campaign.js      the dungeon map, XP, the pack, rests, New Game+, save data
    settle.js        a won room settled for the run: XP, gold, loot, relics, gifts, exhaustion
    roomGoals.js     each room's bounty, and exhaustion from pressing on
    scouting.js      scouting a room from camp
    story.js         the scenes between fights, their choices and the ending they make
    shop.js          gold for each room, and what the pedlar sells and pays
    town.js          the village rebuilt between acts: its stages, costs and gifts
    grave.js         Grave mode: deaths kept between fights, the temple's raising, recruits
    endless.js       the Endless Crypt: floors made from a seed, the dive's state and its save
    training.js      the training yard's room (lesson.js: its steps, each done by doing it,
                     and the class drills)
    maps.js          the rooms as ASCII maps
    combat.js        Game: turns, movement, attacks, events
    spells.js        spell slots, targeting, saves and casting (Game builds on it)
    ai.js            monster brains
    replay.js        fight saves: commands replayed from a seed
    recap.js         a fight told back: the turning point, who fell to what and a tip, or who led a win; HP totals
    history.js       past runs and the last fight of each
    fightLink.js     a fight as a #watch= link, checked by replaying it; #play= challenges and their end text
    achievements.js  achievements and their checks
    bestiary.js      which monsters you've met and slain, and what they did to you
    daily.js         the daily crypt
    weekly.js        the weekly elite crypt
    settings.js      settings kept in the browser
  render/            three.js only
    stage.js         renderer, camera, lights, screen shake, labels kept apart
    board.js         dungeon meshes, wall shading, flickering torches, highlights, fog of war, wall
                     fading, water (deeper in the middle, a shore) and chasms, the room rising
    stone.js         cut stone for raised ground: block courses, worn flags, a damp foot
    bedrock.js       the rock under the room's edge: cliff, foundations, roots, mist; chasm rubble
    wallDecor.js     cracks, fallen bricks, alcoves, chains and moss on the walls
    hangings.js      chains, a broken chandelier, roots and webs hanging from above, swung by blasts
    hearth.js        the camp's hearth: the party sitting round a fire (bandages, relics, a low fire after a defeat), in its own small renderer
    sconces.js       each act's wall lights: lantern, skull lamp, oil lamp, fire basket
    moths.js         moths round the wall lights, steam off the water
    merge.js         joins a piece's small parts into one mesh a material
    haze.js          mist in chasms and the lower hall; torch and brazier light shafts (with Glow);
                     light through a door opened onto an unseen room
    gust.js          a blast's shockwave, pushing the mist, haze and dust aside for a while
    portraits.js     the figures' models drawn small for the turn order
    weaponTrail.js   a melee weapon's trail through its swing
    floors.js        damp stone by water, frost round Ice Storm, glowing seams under coals, spilled oil
    dither.js        walls fading out of the way in a screen-door pattern
    rim.js           each figure's rim of light and the soft shadow at its feet
    grain.js         stone grain on the floors and walls: mottling, pits and bumps, no texture;
                     each act's stone (moss, veins, sandstone, soot, rime)
    bounce.js        warm and cool light thrown back off the floor by torches, braziers and pools
    soft.js          smoke, dust and blasts fading out where they meet the floor
    flame.js         the torches' flames, drawn by a shader on a card facing the camera
    ghostly.js       ghosts thin in the middle and glowing at the edge
    marks.js         soot, scorch, molten rings, glassy streaks, rime and remains on the floor; blood drying and molten stone cooling over the rounds
    tracks.js        wet and bloody footprints, and prints in each act's ground
    reflect.js       reflections in the water (with Glow)
    water.js         light off the pools (caustics), rings and splashes as a figure wades
    waterSpells.js   spells meeting water: lightning arcs over the pool, steam off fire, a glaze of ice for a round
    coins.js         gold a slain monster spills, gathered to the heroes when the fight is won
    battleMap.js     a won fight's map: each hero's path inked in their colour, a red X where each foe fell
    evade.js         how a miss looks: a block with sparks, a parry, a sidestep
    sparkle.js       treasure glinting in sight, and a felled foe's light drifting into the hero who felled it
    campSky.js       the sky over the camp's fire, by act
    blows.js         how a blow lands by weapon: a squash, a cut-streak, a shaft left stuck in the figure
    entrance.js      how a monster comes on: up from the floor, on a thread, out of mist or the dark
    bones.js         the heap of bones a slain skeleton leaves
    loot.js          coins and finds flying out of an opened chest to the hero, and its rarity beam
    regalia.js       a hero's gear on the figure: the relic at the belt, an attuned glint, the level-5 cape and clasp
    glowcaps.js      glowing mushrooms (the Barrow) and ice crystals (the Frozen Deep) along the walls
    weather.js       snow (the Frozen Deep), spores (the Nest) and seeping drips (the Sunken Halls)
    critters.js      bats, falling dust and a wall spider as a round begins
    clutter.js       pebbles, bones and shards that roll aside
    glyphs.js        runes round a caster, by school
    windup.js        a spell's light gathering at the caster's hands before it goes off
    scars.js         soot, cracks and splashes on the walls
    eyes.js          glowing eyes in the fog where a foe was heard
    arrows.js        missed arrows stuck where they struck
    lights.js        spell light: a few kept point lights lent to bolts and blasts
    view.js          which side the view is turned to: walls in the way, compass names, twists
    wisps.js         haze at the edge of the explored map and over a lower hall
    outline.js       the outlines on the hovered figure and the foes in reach
    life.js          banners and cobwebs stirring, drips into pools, a rat out of sight, light shafts
    auras.js         conditions drawn on a figure (bubbles, flames, frost, stars, rings, Shield, buff runes,
                     the concentration sigil)
    mood.js          each act's light colours and colour grade
    motes.js         embers rising from fires and dust in their light
    post.js          glow (bloom), ambient occlusion, the act's colour grade, the lens blur at
                     the edges and spell ripples (with Glow), and photo mode's blur and looks,
                     loaded only when one is on
    dissolve.js      a slain monster burning away, with an ember, blue or green rim
    dungeonKit.js    loads the dungeon tiles
    gltfModels.js    loads the character models and plays their animations
    modelSpecs.js    which model and clips each unit uses
    models.js        procedural figures (the mimic and fallbacks)
    unitView.js      a unit's base, label and animations, the hit flash and hit-stop
    speechBubble.js  the speech bubble over a figure's label: typed, held, faded
    owl.js           the Wizard's and Warlock's owl familiar
    effects.js       spell effects (smoke, embers, forks, frost crystals, healing light), hit
                     particles by what the target is made of
    rollBadge.js     the d20 badge over attacks and saves
    tween.js         promise-based tweening and playback speed
    titleLogo.js     the end banner's 3D emblem (a defeat and the won campaign): the skull, its jaw, the mist and wisps
  audio/             sfx.js, music.js (procedural), voices.js (recorded and generated clips), linePack.js (the bubbles' spoken lines)
  ui/
    hud.js           initiative, action bar, combat log
    announce.js      what a screen reader hears: log lines, turns, the keyboard cursor, camp news
    replayBar.js     the replay bar: pause, next turn, speed and their keys
    runCard.js       the won campaign drawn as a picture to save
    camp.js          title screen and camp
    heirlooms.js     New Game+: the item each hero keeps
    settings.js      the settings panel
    abilityTip.js    tooltip cards for attacks, spells and actions
    unitTip.js       the character card over figures and portraits
    unitCard.js      the character card's text
    bestiary.js      the bestiary screen and its lore (loaded with the game)
    plateId.js       the name of a monster's drawing in public/bestiary/
    bestiaryLabel.js the bestiary buttons' label: how many met, and the new-entry dot
    shop.js          the pedlar's panel: buy and sell (loaded with the game, with styles/shop.css)
    town.js          the village's panel: rebuild the smith, temple and library (with styles/town.css)
    grave.js         Grave mode's switch, fallen cards, memorial and Past runs marks (with styles/grave.css)
    banner.js        the end-of-fight banner: result, room, fight tiles, recap, run summary, Copy result, Save image, Copy log
    overlay.js       panels over the screen (bestiary, past runs, achievements, New Game+)
    icons.js         portrait icons for the turn order
    tips.js          tips for new players (their words in tipList.js, loaded with the game)
    hints.js         the short notes on small labels (data-hint), on hover, focus or a tap
    copyBox.js       copying text: the clipboard, else a panel with it selected
    appStatus.js     the title's line about offline play, installing and a new version
    screenTools.js   Settings › Saves, the Full screen button, the itch.io build's title line (styles/screenTools.css)
  boot.js            the entry: the title and the saves, before three.js and main.js load
  backup.js          a backup file of this browser's saves: made, checked and loaded
  main.js            controller: game → animations → HUD
  camera.js          the camera: framing round the HUD, glides, close-ups, the stairs, the Floor
                     peek, turning the view
  controls.js        mouse, touch and keyboard: the arrow-key cursor and the shortcut keys
  gamepad.js         gamepads: the keyboard's keys on the board, focus moves in the menus
  preview.js         what a click on the hovered tile would do: the path, the odds, a spell's blast
  fightEnd.js        a finished fight's records: runs, achievements, dailies, the end banner's facts
  animate.js         plays back resolved attacks, moves, chests, actions and spells
  speech.js          the speech bubbles' lines and when each figure speaks
  links.js           copying and opening #watch= and #play= links
  coop.js            Play together: the connection to a room on the relay, its log of commands
  ui/campExtras.js   the camp's bounty, scouting, exhaustion and attunement, added after each redraw
  ui/mapToken.js     the party's token on the camp's map: leans toward the chosen room, walks the path after a fight
  ui/mapDress.js     the camp's map dressed by act along its edges, a stamp by each cleared room, a new act inked in
  ui/pageTurn.js     a parchment page turning between camp and fight
  ui/roomCard.js     a room's name brushed in ink with its act's sketch as the fight begins (styles/flourish.css)
  ui/critPanel.js    a critical hit as a moment's comic panel (styles/flourish.css)
  ui/bossCard.js     a named foe's title card: an ink banner with its portrait, name and title (with styles/flourish.css,
                     which also styles damage numbers by kind and in brushed ink)
  game/guild.js      the guild hall: the bench, hiring and swapping, jobs off the map
  ui/guild.js        the guild hall's panel, opened from camp (styles/guild.css)
  ui/coach.js        the training yard's offer, drill chooser and lesson card (styles/coach.css)
  ui/coop.js         Play together's lobby: the room, the players, the fight or run and who plays which hero
  game/coopRun.js    Play together's whole run: camp steps and fights from one log, rebuilt on joining
  threats.js         threat zones: the T toggle and a monster's reach from its portrait
  photo.js           photo mode: no HUD, a free camera, blur and looks, Save image
  input.js           picking a tile, the long press, what a click does, the cursor's step and words
  debug.js           window.__debug and the ?victory sample run
  stats.js           anonymous play stats (Umami): the setting, the events, the script loaded after the title,
                     and the event counts and lost fights sent to the loss-replay Worker
  statsEvents.js     the later events (builds, trades, village, scouting, bounties, achievements, level-ups,
                     relics, rests, deaths, Endless, co-op, installs, tools used, settings), off the title's budget
  tallies.js         the Worker's event counts read into numbers (the digest, ?losses, the crash check)
  ui/losses.js       the unlisted ?losses page: both sites' play stats and lost fights to watch (with styles/losses.css)
  game/lossStory.js  a lost fight replayed for that page: the party, who fell when, where and to what, the foes left; the autopsy of many
  style.css          the game's styles: imports styles/*.css in cascade order, one file per part of the screen (shop, town, coop,
                     speechBubble, campMap and losses load with their own scripts)
  offline.js         registers the offline copy (public/sw.js), hands it the files already loaded, looks for a new deploy
  staleFiles.js      a page left open across a deploy reloads once when a file it asks for is gone
tests/               Vitest rules, replay and input tests, and a check that every spell animates
scripts/
  sim.js             headless balance simulator
  touch-check.mjs    real touch taps and a phone layout check in headless Chrome (URL= for another server, SIDEWAYS=1 on its side)
  logo.mjs           the title's logo and the app icons from docs/logo/ (npm run logo)
  stills.mjs         the 3D emblem's still, and the README's title and victory shots (npm run stills)
  trim-models.js     strips unused animation clips from the models
  compress-models.js meshopt-compresses every .glb (npm run models)
  skull-glb.mjs      converts the banner skull's OBJ scan to public/models/skull/skull.glb
  size-check.mjs     gzipped size of the title's code and of the banner's skull against a budget
  boss-models.mjs    makes the bosses', some monsters' and the heroes' own figures (npm run boss-models)
  scene-art.mjs      makes the pictures of the camp's scenes, stops and rests and of the ending (npm run scene-art)
  bestiary-plates.mjs  draws every monster for the bestiary from its 3D figure (npm run bestiary-plates)
  itch-zip.mjs       checks the itch.io build and zips it for upload
  digest.mjs         the weekly digest: the Worker's event tallies and stored losses (npm run digest)
  crash-check.mjs    the daily crash check: yesterday's crashes from the tallies (GitHub Actions)
  spike-check.mjs    the daily spike check: a room lost far more often yesterday (GitHub Actions)
  coop-relay.mjs     the co-op relay on this machine, for the dev server (npm run coop-relay)
  narrator.mjs       speaks the camp's narrator (npm run narrator)
public/scenes/       a picture for each camp scene, stop and rest, <id>.webp, and the ending
public/bestiary/     a drawing of each monster, <id>.webp, and its head for the index, <id>-s.webp
public/sw.js         the offline copy: pages from the network first, everything else saved
worker/              the Cloudflare Worker: loss replays and tallies (src/index.js, schema.sql), co-op rooms (src/room.js), wrangler.toml (its itch.io twin is `--env itch`)
docs/stats.md        the play stats' events, and reading them in Umami
docs/itch.md         publishing on itch.io: the upload and the page's settings
docs/itch-page.md    the itch.io page's words, ready to paste
```

The rules engine resolves everything instantly and emits events (`attack`, `move`, `spell`,
`death`, …). The controller plays them back as animations, so the visuals can change without
touching the rules.

Models load room by room, so a fight only waits for its own figures. They are trimmed to the
clips the game uses and meshopt-compressed (about 1.1 MB of characters). To add a clip, bring
back the original file from git history, then trim and compress again.

The title is plain HTML, and `boot.js` puts it up before three.js and the rest of the game
arrive: about 65 kB gzipped. A press on it waits for `main.js`. Next come three.js
and the game, the dungeon tiles and the figures. Once a production
build has loaded, a service worker keeps a copy of everything it fetched, the Google fonts
too, so the game opens without a signal; a new deploy shows up on the next visit online, and
an open title offers it.

## Credits

- **Characters** (the skeletons, and the heroes' weapons, capes and animations): KayKit
  Adventurers and KayKit Skeletons by Kay Lousberg (www.kaylousberg.com), CC0.
- **Monsters:** the orc, specters, giant rats, spiders, the winter wolf and the white dragons by
  Quaternius (quaternius.com), CC0, via Poly Pizza.
- **Dungeon tiles and props:** KayKit Dungeon Remastered by Kay Lousberg, CC0.
- **Voices:** "Hurt / Death sound effect for character" (Badre-Eddine), "Female Hurt Grunts & Groans"
  (Nocturnal_Vanguard), "80 CC0 creature SFX" (rubberduck) and "Monster Sound Pack, Volume 1"
  (Ogrebane), all on OpenGameArt, CC0; cut and recompressed in `public/sounds/voices`. The
  heroes' spoken lines are AI-generated with ElevenLabs through fal.ai (`npm run hero-voices`),
  and so are the speech bubbles', monsters' too (`npm run battle-lines`), the camp's narrator
  (`npm run narrator`), and the sounds of blows, spells and some monsters (`npm run sound-effects`).
- **The twelve heroes, Tharok, Nekhet, Grukk, Varek, Ysolde, the gargoyles, goblins, ghouls, ghasts, zombies, fallen
  knights, basilisk, mummies, wraiths, shadows, hobgoblins, kobolds, cult fanatics and ice mephits:** AI-generated with Google's Nano Banana 2 and Meshy through fal.ai
  (`npm run boss-models`), on KayKit's (the basilisk Quaternius's) skeletons and animations.
- **Camp scene and ending pictures:** AI-generated with Google's Nano Banana 2 through fal.ai
  (`npm run scene-art`).
- **Logo and icons:** painted with GPT Image 2 on fal.ai, so AI-generated (`docs/logo/`). The game's
  headings use Cinzel from Google Fonts. The end banner's 3D skull is "Human Skull" by CDmir on
  OpenGameArt, CC0, converted to glTF; the doorway, sword and staff around it are built in code.
- License files are in `public/models`. If a model fails to load, the game falls back to a
  simple procedural figure.

Rules content follows the SRD 5.1, and only its names are used. This work includes material
taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and
available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is
licensed under the Creative Commons Attribution 4.0 International License available at
https://creativecommons.org/licenses/by/4.0/legalcode.
