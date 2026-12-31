# Crypt Skirmish — Steam Storefront Copy & Launch Kit

Ready-to-paste copy, metadata, and asset checklist for the **Steamworks Store Page Editor**.

---

## Short Description (< 300 characters)

> Lead a party of four miniature heroes through a tactical 3D dungeon crawl. Chain elemental terrain combos, shatter enemy poise, fuse cursed tarot relics, collapse bridges into chasms, and master 6 handcrafted acts, Draft Gauntlet, Mythic Raids, Dungeon Forge, and Co-op.

*(277 characters)*

---

## About This Game (Steam BBCode)

```bbcode
[h2]Four Miniatures. One Living Crypt. Zero Mercy.[/h2]
[b]Crypt Skirmish[/b] is a tactile, turn-based 3D dungeon tactics RPG inspired by tabletop miniatures, classic d20 combat, [i]Into the Breach[/i], and [i]Fire Emblem[/i]. Command a four-hero warband through six escalating acts — from damp goblin tunnels and flooded cisterns to boss vaults and the Frozen Deep.

[h2]Key Features[/h2]

[img]{STEAM_APP_IMAGE}/extras/01-tactical-combat.gif[/img]

[list]
[*][b]Elemental Terrain & Destructible Arenas[/b] — Electrify puddles with lightning, ignite spilled grease into blazing coals, shatter cover pillars into difficult-terrain rubble, carve scorched blast craters, and collapse rigged bridges to send foes plunging into the abyss.
[*][b]Poise / Stagger Breaks & Into-the-Breach Previews[/b] — Break enemy poise to trigger a +50% burst window and skip their turn. Hover previews call out guaranteed lethals, stagger breaks, chasm drops, and 3D knockback arcs before you commit — plus a 1-per-fight [b]Chrono Hourglass[/b] turn rewind.
[/list]

[img]{STEAM_APP_IMAGE}/extras/02-relic-alchemy.gif[/img]

[list]
[*][b]Relic Fusion & Cursed Tarot Alchemy[/b] — Combine relic essences and cursed tarot cards at camp into 12 Mythic Hybrid Artifacts with game-changing passives and high-stakes cursed tradeoffs.
[*][b]FFXII-Style Tactical Gambits[/b] — Program per-hero IF → THEN priority rules and trigger Smart Auto-Turn whenever you want your warband to execute your strategy automatically.
[/list]

[img]{STEAM_APP_IMAGE}/extras/03-bonds-gauntlet.gif[/img]

[list]
[*][b]Hero Bonds, Campfire Skits & Duo Ultimates[/b] — Build pair bonds (C → S) across all 6 hero pairings, unlock campfire dialogue skits, and unleash once-per-fight [b]Duo Ultimates[/b] when bonded allies stand shoulder to shoulder.
[*][b]Massive Replayability[/b] — 6 Campaign Acts, [b]Draft Gauntlet & Boss Rush[/b], [b]Mythic Raids[/b], [b]Endless Abyssal Spire[/b], [b]8 Tactical Chess Puzzles[/b], [b]Dungeon Forge (.cryptmap Workshop Packs) & Community Gallery[/b], [b]Auto-Director Highlight Reel + 30fps WebM Exporter[/b], and [b]2-Player Co-op / Versus[/b].
[*][b]Spatial 3D Audio & Steam Deck Verified Controls[/b] — Camera-panned stereo combat audio, per-biome room acoustics, 6 adaptive musical themes, spoken hero battle callouts, native controller glyphs, Steam Cloud Saves, Native Steam Leaderboards, and 47 Steam Achievements.
[/list]

[h2]Play the Free Steam Next Fest Demo![/h2]
Experience the complete [b]Act I Campaign[/b] through the Sanctum Boss, Training Yard, Hero Bonds, Gambits, and Relic Alchemy — then wishlist [b]Crypt Skirmish[/b] to carry your saves into the full 6-Act adventure via Steam Cloud!
```

---

## Steam Store Tags (Recommended Order)

1. Turn-Based Tactics
2. Tactical RPG
3. Dungeon Crawler
4. Roguelite
5. Isometric
6. Tabletop
7. Fantasy
8. Party-Based RPG
9. Co-op
10. Level Editor

---

## Steamworks Graphical Assets Checklist (`docs/steam/`)

| Asset | Exact Dimensions | File |
| --- | --- | --- |
| Main Capsule | `1232 × 706` | `docs/steam/capsule-main-1232x706.png` |
| Header Capsule | `920 × 430` | `docs/steam/capsule-header-920x430.png` |
| Small Capsule | `462 × 174` | `docs/steam/capsule-small-462x174.png` |
| Vertical Capsule | `748 × 896` | `docs/steam/capsule-vertical-748x896.png` |
| Page Background (Text-Free) | `1438 × 810` | `docs/steam/page-background-1438x810.png` |
| Library Capsule | `600 × 900` | `docs/steam/library-capsule-600x900.png` |
| Library Header | `920 × 430` | `docs/steam/library-header-920x430.png` |
| Library Hero (Text-Free) | `3840 × 1240` | `docs/steam/library-hero-3840x1240.png` |
| Library Logo (Transparent) | `1280 × 720` | `docs/steam/library-logo-1280x720.png` |
| Achievements Manifest | 47 Achievements | `docs/steam-achievements.vdf` |

Lay the title over the key art (`docs/steam/key-art/`) again at every size, itch.io's too, with
(needs Chrome and ffmpeg):
```bash
npm run steam:capsules
```

---

## Minimum System Requirements

- **OS**: Windows 10 (64-bit) / macOS 12+ / Ubuntu 20.04+ / SteamOS 3.0+ (Steam Deck)
- **Processor**: Dual-core 2.0 GHz+
- **Memory**: 4 GB RAM
- **Graphics**: WebGL2-capable GPU (Intel UHD 620 / Apple Silicon / AMD RDNA 2)
- **Storage**: 350 MB available space
