# Publishing on itch.io

The game is the same as the GitHub Pages one; only the build differs (`npm run build:itch`):

- relative paths (`base: './'`), since itch serves the game from a folder of its own on
  `html-classic.itch.zone`;
- no offline copy (`sw.js` is left out): itch's frame updates the game itself;
- replay, challenge and co-op links open the GitHub Pages site, since itch's frame can't be
  linked to;
- play stats, lost-fight uploads, leaderboards and Play together work once the Worker allows
  itch's origins (`ITCH` in `worker/src/index.js`; deploy it with `npx wrangler deploy` from
  `worker/`). Until then itch players can play alone, and those calls are refused quietly.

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

A later build can go up the same way, or with itch's `butler` tool
(`butler push crypt-skirmish-itch.zip <user>/crypt-skirmish:html`), from a GitHub Action with
the butler API key as a repository secret.

## The page

- **Title:** Crypt Skirmish
- **Short description:** Turn-based dungeon tactics: four heroes, one crypt, and something
  older than the necromancer at the bottom of it.
- **Genre:** Strategy. **Tags:** tactics, turn-based, roguelike, dungeon-crawler, isometric,
  fantasy, 3D, singleplayer, multiplayer, co-op.
- **Cover image:** 630 × 500 (a crop of `public/og-image.jpg` or a still from photo mode).
- **Screenshots:** 3 to 5, 1280 × 720: a fight, a spell, the camp map, the title, a phone.
- **Description:** what the README's opening says, the controls in short, and the credits
  below.
- **Saves:** they stay in the browser that played (localStorage). Safari may keep a frame's
  storage apart or clear it after a week without a visit; the page can say so, and point to the
  GitHub Pages site for an installable copy.

## Credits for the page

- Characters and dungeon: KayKit by Kay Lousberg, CC0. Monsters: Quaternius, CC0. Voices: CC0
  packs from OpenGameArt. Skull: "Human Skull" by CDmir, CC0. Fonts: Cinzel and Inter (OFL).
- The SRD 5.1 attribution, word for word, as in the README's Credits.
