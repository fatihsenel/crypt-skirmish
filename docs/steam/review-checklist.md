# Steamworks Release & Valve Review Checklist — Crypt Skirmish

## 1. App ID & Config (Single Source of Truth)
1. Register your Steam Direct App Credit and record your **App ID**, **Demo App ID** (optional, for Next Fest), and **Win/Mac/Linux Depot IDs**.
2. Edit [`steam.config.json`](../../steam.config.json) with your real IDs.
3. Run:
   ```bash
   npm run steam:sync-config
   ```
   This updates `desktop/steam/app_build.vdf`, `depot_win.vdf`, `depot_mac.vdf`, and `depot_linux.vdf`, while Electron (`desktop/steamworks.mjs`) and the Next Fest Demo Wishlist CTA (`src/game/steamDemo.js`) automatically pick up your real App ID and `https://store.steampowered.com/app/<ID>/` URL (launching via the native Steam Overlay on desktop & Steam Deck).

## 2. Steam Cloud Auto-Cloud Paths
Enable **Steam Cloud** in Steamworks (`App Admin → Application → Steam Cloud`) and add one Auto-Cloud root per OS pointing to `steam-cloud/`:

| OS | Root Path | Subdirectory | Pattern |
|---|---|---|---|
| **Windows** | `WinAppDataRoaming` | `crypt-skirmish-desktop/steam-cloud` | `*.json` |
| **macOS** | `MacAppSupport` | `crypt-skirmish-desktop/steam-cloud` | `*.json` |
| **Linux / Steam Deck** | `LinuxXdgConfigHome` | `crypt-skirmish-desktop/steam-cloud` | `*.json` |

Crash logs are written locally (never uploaded to Steam Cloud) at `<userData>/logs/main.log`.

## 3. Storefront Asset Checklist
- **Capsules (`docs/steam/`)** — `npm run steam:capsules`:
  - `capsule-main-1232x706.png` (1232×706)
  - `capsule-header-920x430.png` (920×430)
  - `capsule-small-462x174.png` (462×174)
  - `capsule-vertical-748x896.png` (748×896)
  - `page-background-1438x810.png` (1438×810, text-free, optional)
  - `library-capsule-600x900.png` (600×900)
  - `library-header-920x430.png` (920×430)
  - `library-hero-3840x1240.png` (3840×1240, text-free)
  - `library-logo-1280x720.png` (1280×720, transparent RGBA)
  - The key art is AI-generated (`docs/steam/key-art/README.md`): say so in the Content Survey, with the spoken lines, the camp's narrator, the sounds of blows, spells and some monsters, the camp scenes' pictures and the models of the twelve heroes, Tharok, Nekhet, Grukk, Varek, Ysolde, the gargoyles, goblins, ghouls, ghasts, zombies, fallen knights, basilisk, mummies, wraiths, shadows, hobgoblins, kobolds, cult fanatics and ice mephits.
- **Icons (`desktop/icons/`)** — `npm run steam:assets`:
  - `icon-184.png` (184×184 Steam Community Icon)
  - `icon.ico` (Windows multi-size executable icon)
  - `icon.icns` (macOS executable icon)
- **Achievements (`docs/steam-achievements.vdf` + `docs/steam/achievements/`)** — `npm run steam:vdf && npm run steam:assets`:
  - 47 achievement definitions (`ACH_*`) + 94 unlocked/locked `256×256` PNG icons.
- **Screenshots (`docs/steam/screenshots/`)**:
  - 5 clean `1920×1080` 16:9 gameplay captures covering Combat & Tactical Previews, Camp & Warband, Relic Fusion Alchemy, Draft Gauntlet, and Steam Deck / Settings.

## 4. Recommended 60-Second Store Trailer Shot List (`1920×1080`, 60fps MP4)
1. **0:00–0:08** — Hook: 3D isometric dungeon opens with Fireball blast shattering a stone cover pillar into a smoking crater (`RULES 27` Destructible Arenas).
2. **0:08–0:18** — Tactical depth: Hovering an enemy reveals Into-the-Breach threat telegraphs + executing a Hero Bond **Duo Ultimate** with synchronized combat voice callouts.
3. **0:18–0:28** — Customization: Camp Hearth diorama, Relic Fusion Alchemy Table forging a Mythic Hybrid relic, and FFXII Tactical Gambits.
4. **0:28–0:42** — Replayability montage: Draft Gauntlet card picks, collapsing chasm bridge knockback, Boss Phase II arena transformation.
5. **0:42–0:52** — Modes & Steam Deck: Steam Deck Verified controller glyphs in combat (`1280×800`), Co-op & Dungeon Forge quick cuts.
6. **0:52–1:00** — End card: Golden **CRYPT SKIRMISH** lockup + **"Wishlist Now on Steam / Play the Free Next Fest Demo"**.

## 5. Valve Build Review & CI Secrets
- Add GitHub repository secrets for `.github/workflows/steam.yml`:
  - `STEAM_USERNAME`
  - `STEAM_CONFIG_VDF` (base64-encoded Steam Guard `config.vdf`)
  - `STEAM_APP_ID`
- Before submitting for Valve Build Review:
  - Run `npm run desktop:setup && npm run desktop:dev` locally to verify audio, WebGL, fullscreen (`F11` / `Alt+Enter`), Steam Overlay link opening, and `Quit to Desktop`.
  - Keep the **"Coming Soon"** Store Page live for at least **14 days** before launch.
