# Publishing on itch.io

The game is the same as the GitHub Pages one; only the build differs (`npm run build:itch`):

- relative paths (`base: './'`), since itch serves the game from a folder of its own on
  `html-classic.itch.zone`;
- no offline copy (`sw.js` is left out): itch's frame updates the game itself;
- replay and challenge links open the GitHub Pages site, since itch's frame can't be linked to
  (they carry the whole fight, so no server is involved);
- it has a Worker of its own, `crypt-skirmish-itch` (`[env.itch]` in `worker/wrangler.toml`):
  its own D1 database (tallies, losses, leaderboards, echoes), its own co-op rooms (Durable
  Objects) and rate limits, taking calls only from itch's frame (its `PLAYERS` var). The GitHub
  Pages Worker still takes calls only from GitHub Pages. So itch players play together with
  each other, by room code (an invite copies the code; there's no watch link), and their
  leaderboards are their own. Its `READERS` var lets the `?losses` page on GitHub Pages read it
  with its read key (never upload), so that page shows both sites' losses and stats.

## The itch Worker

It is deployed (December 2026) at `crypt-skirmish-itch.fatih-senel.workers.dev`, its database
`crypt-skirmish-itch` made and loaded. To set it up again from `worker/`:

1. `npx wrangler d1 create crypt-skirmish-itch`, and put the id it prints in
   `[[env.itch.d1_databases]]` in place of `REPLACE_WITH_ID_FROM_D1_CREATE`.
2. `npx wrangler d1 execute crypt-skirmish-itch --env itch --remote --file schema.sql`
3. `npx wrangler deploy --env itch` (it answers at `crypt-skirmish-itch.fatih-senel.workers.dev`,
   the address the itch build calls).
4. `npx wrangler secret put READ_KEY --env itch` if its losses and tallies are to be read.

Until it's deployed, itch players can play alone, and those calls fail quietly.

## Umami

The itch build sends to an Umami website of its own, Crypt Skirmish (itch.io), domain
`html-classic.itch.zone` (`ITCH_WEBSITE` in `stats.js`; `ITCH_HOSTS` lets its frame's hosts
send). Its pages are the frame's `/html/<upload>/index.html`, a new number each upload, so read
its events, not its pages; the referrer is the itch page. Visits before December 2026 are in the
GitHub Pages website under that hostname. The
itch Worker keeps its own tallies: with the repository secret `ITCH_READ_KEY` (the itch Worker's
READ_KEY, `gh secret set ITCH_READ_KEY`) the weekly digest adds them in with a table by site, and
the daily crash check counts its crashes too.

## Upload

1. `npm run build:itch` → `crypt-skirmish-itch.zip` (about 3 MB, index.html at its top).
2. itch.io → Dashboard → Create new project.
3. **Kind of project:** HTML. Upload the zip and tick *This file will be played in the browser*.
4. **Embed options:** *Embed in page*, viewport 1280 × 720, *Mobile friendly* (any
   orientation), *Fullscreen button* on, *Automatically start on page load* on, *Enable
   scrollbars* off.
5. **Pricing:** No payments, or Donate / Name your price. Payouts need the tax interview and a
   PayPal or Stripe account (Settings → Payouts), only if money is taken.
6. Save as Draft, play it on the draft page (desktop and phone), then set *Visibility* to Public.

## Later builds: butler

itch's `butler` uploads only what changed. On this Mac: `butler login` once, then
`npm run build:itch` and `butler push dist-itch <user>/crypt-skirmish:html --userversion "$(git rev-parse --short HEAD)"`.
After the first push, tick *This file will be played in the browser* on the new upload (and
delete a zip uploaded by hand).

GitHub does it on its own: `.github/workflows/itch.yml` runs after each successful GitHub Pages
deploy (or by hand, Run workflow) and pushes the same way. It needs, in the repository's
Settings → Secrets and variables → Actions:

- the secret `BUTLER_API_KEY`: a key from itch.io → Settings → API keys;
- the variable `ITCH_GAME`: the project, like `<user>/crypt-skirmish`.

Without them it skips with a notice.

## The page

- **Title:** Crypt Skirmish
- **Short description:** Turn-based dungeon tactics: four heroes, one crypt, and something
  older than the necromancer at the bottom of it.
- **Genre:** Strategy. **Tags:** tactics, turn-based, roguelike, dungeon-crawler, isometric,
  fantasy, 3D, singleplayer, multiplayer, co-op.
- **Cover image:** `docs/itch/cover-630x500.png` (and its 1260 × 1000 double), made with
  the banner from `docs/steam/key-art/` by `npm run steam:capsules -- cover banner`.
- **Screenshots:** `docs/itch/screenshot-*.png`, 1920 × 1080, in page order: a fight with its odds, a
  Fireball's saves, the minotaur in photo mode, the camp map, the phone, the title.
- **GIF:** `docs/itch/fight-480x270.gif`, 8 s of Varek's barrow, a Fireball and then a ghoul's
  turn (frames stepped in headless Chrome, cropped and cut by ffmpeg), at the top of the description and the
  launch devlog (`docs/itch-devlog-launch.md`).
- **Theme (Edit theme):** banner `docs/itch/banner-960x300.png` with Hide title ticked;
  background `#0d0b10`, background 2 `#16121a`, text `#ece4d4`, links and buttons `#d9b45a`,
  border `#3a2f1f`; Cinzel headers, Inter body. The embed's background is `#0d0b10` too.
- **Description:** what the README's opening says, the controls in short, and the credits
  below.
- **Saves:** they stay in the browser that played (localStorage); Settings › Saves backs them
  up to a file and loads one back, on either site. The itch build's title points to the GitHub
  Pages copy, and to the page's discussion board (`COMMUNITY` in `links.js`: set the page's
  Community to **Discussion board**, at `/community`). Safari may keep a frame's
  storage apart or clear it after a week without a visit; the page can say so, and point to the
  GitHub Pages site for an installable copy.

## Credits for the page

- Characters and dungeon: KayKit by Kay Lousberg, CC0. Monsters: Quaternius, CC0. Voices: CC0
  packs from OpenGameArt. Skull: "Human Skull" by CDmir, CC0. Fonts: Cinzel and Inter (OFL). The
  spoken lines, the narrator and the sounds of blows, spells and some monsters (ElevenLabs), the camp scenes' pictures and the cover and
  banner's art (Nano Banana 2) and the models of the twelve heroes, Tharok, Nekhet, Grukk, Varek, Ysolde, the gargoyles, goblins, ghouls, ghasts, zombies, fallen knights, basilisk, mummies, wraiths, shadows, hobgoblins, kobolds, cult fanatics and ice mephits (Meshy) are AI-generated: tick the page's AI Disclosure.
- The SRD 5.1 attribution, word for word, as in the README's Credits.
