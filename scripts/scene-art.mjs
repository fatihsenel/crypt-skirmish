// Makes the pictures of the camp's scenes, stops and rests and of the ending, public/scenes/<id>.webp, with Nano Banana 2
// on fal.ai, then crops and shrinks them. Needs ffmpeg and a fal key (about $1.20 for the
// lot); behind a proxy Node also needs NODE_USE_ENV_PROXY=1.
//   FAL_KEY=… npm run scene-art                 every picture
//   FAL_KEY=… npm run scene-art -- lament hesk  only those
//   npm run scene-art -- --list                 the words sent for each, and the cost
// STYLE keeps them in one hand, and HESK the same man in both of his (sending his first picture
// along instead brought its crypt with it). A picture can't be repeated exactly: give it another
// seed in TAKES for a new one. The ids are SCENES (game/story.js), and EVENTS and the rests in
// NODES (game/campaign.js), and the ending; tests/sceneArt.test.js checks each has a picture. The full-size takes stay in the system's temp folder.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODEL = 'fal-ai/nano-banana-2';
const PRICE = 0.08; // dollars a picture at 1K, December 2026
const OUT = fileURLToPath(new URL('../public/scenes/', import.meta.url));
const [W, H] = [960, 400]; // twice the camp's column, for sharp screens

const STYLE = 'Hand-drawn illustration from an old fantasy storybook: sepia ink linework and cross-hatching with loose '
  + 'watercolour washes on dark, aged brown parchment. Muted umber, ochre and soft violet-grey, one warm golden light, '
  + 'deep shadows. The drawing fades unevenly into the bare dark parchment, which fills the whole picture to its edges, never torn. Solemn, a little eerie, no '
  + 'gore. Wide panoramic composition, the subject large and readable at thumbnail size, in the middle. '
  + 'No text, no letters, no border, no frame, no signature.';

const HESK = 'Hesk the gravedigger, a thin weathered old man with a grey stubbled beard, a shapeless medieval felt hood and a long muddy brown coat tied with rope';
const SCENES = {
  gravedigger: `${HESK}, hides behind a stone coffin in a crypt, holding his old wooden spade raised in both hands, wide-eyed with fear, lit by the light of a torch held by someone out of view.`,
  journal: 'A thick journal bound in wrinkled grey skin lies open on a necromancer’s stone table among bones and a guttering candle. On the left page, one inked drawing of a crowned skeleton king above one of a bandaged mummy; on the right page, one of a wailing ghost woman above one of a maze.',
  hesk: `${HESK}, kneels on the earth floor of an old burial mound of rough boulders and tree roots, seen from the side, head bowed over a broken iron crown held in both hands, his spade lying beside him, a warrior king’s great stone bier behind, hung with rusted shields. He is alone.`,
  lament: 'A small open silver locket lies in the dust of a ruined throne room, a boy’s painted face inside it. Behind it the pale, see-through ghost of a long-haired queen fades into drifting mist before an empty throne.',
  bargain: 'A closed journal bound in wrinkled grey skin lies on the sandy floor of an Egyptian-style tomb, a sickly green glow and curling smoke leaking from its pages, the smoke forming the faint hooded face of a necromancer. Old gold coins spill from it.',
  pilgrim: 'A wounded pilgrim in a hooded travelling cloak sits slumped against a dungeon wall, a short arrow in his leg, a walking staff beside him, a fat leather purse at his belt, one hand held out for help.',
  altar: 'A low black stone altar stands alone in a dark cavern hung with spider webs, its top cut with grooves stained dark red, a faint red warmth rising from it, burnt-down candles around its foot.',
  study: 'A necromancer’s hidden study behind a broken-open false wall: a heavy desk piled with silver plate, candlesticks and coins, and a tall open case of rolled scrolls, thick dust and cobwebs over everything, one shaft of light.',
  reliquary: 'A saint’s golden reliquary, a small ornate casket shaped like a chapel, glimpsed glowing through the bars of a heavy iron door, its big old lock thick with rust.',
  // The won campaign's banner (ui/ending.js): no heroes in it, since the party could be anyone.
  ending: 'A great white dragon lies still at rest on its side, eyes closed, across a vast hoard of gold coins, cups and chests in a cavern of ice, empty of people. The ice is melting: icicles drip and meltwater trickles, and a broad shaft of warm golden morning light falls from an opening high above onto the gold. Peaceful, the long cold over.',
  // The rests: safe, warm places with no one in them, since the party could be anyone.
  chapel: 'A small forgotten underground chapel, peaceful and empty of people: a plain stone altar with a few lit candles, a round stained-glass window glowing softly behind it, two worn wooden pews, bedrolls laid out on the flagstones.',
  well: 'A round old stone well full of clear, still water in a small vaulted cellar, empty of people, a wooden bucket and rope on its rim, a lit lantern beside it, behind it a stout wooden door barred shut by a heavy beam lying level across it in iron brackets.',
  shrine: 'A quiet wayside shrine in a ruined hall, empty of people: the weathered stone statue of a nameless hooded saint, hands open in blessing, its face worn smooth, a ring of small candles and dried flowers at its feet, a calm golden glow around it.',
  hearth: 'A great stone fireplace in an old abandoned guardroom, empty of people, glowing red embers in its grate and an iron kettle hanging over them, a rack of old spears and a shield on the wall, a rough table, a stool and blankets drawn up to the warmth.',
  grotto: 'A narrow dry rock ledge with bedrolls and a small campfire, empty of people, high above a slow dark stream in a dripping limestone cave, stalactites overhead, the fire reflected in the water.',
  springs: 'A steaming hot spring pool in a cave of ice, empty of people, warm golden light on the water and thick curling steam, the wet dark rock around it bare, icicles and frost beyond, packs and cloaks drying on a rock at its edge.',
};
/** The seed of the take kept for each (1 when it's not here). */
const TAKES = { hearth: 2, well: 2 };

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith('--'));
for (const id of wanted) if (!SCENES[id]) throw new Error(`no scene called ${id}`);
const ids = Object.keys(SCENES).filter((id) => !wanted.length || wanted.includes(id));
if (args.includes('--list')) {
  for (const id of ids) console.log(`${id}: ${SCENES[id]}\n`);
  console.log(`${ids.length} pictures, about $${(ids.length * PRICE).toFixed(2)}`);
  process.exit();
}
const key = process.env.FAL_KEY;
if (!key) throw new Error('set FAL_KEY to a fal.ai API key');

/** One picture from the model, as PNG bytes. */
async function draw(id) {
  const res = await fetch(`https://fal.run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: `${SCENES[id]}\n${STYLE}`, seed: TAKES[id] ?? 1, aspect_ratio: '21:9', resolution: '1K', output_format: 'png',
    }),
  });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const image = await fetch((await res.json()).images[0].url);
  if (!image.ok) throw new Error(`${id}: the download answered ${image.status}`);
  return Buffer.from(await image.arrayBuffer());
}

const raw = mkdtempSync(join(tmpdir(), 'scene-art-'));
mkdirSync(OUT, { recursive: true });
let failed = false;
/** Draw picture `id` and write its small copy. */
async function make(id) {
  try {
    const png = join(raw, `${id}.png`);
    writeFileSync(png, await draw(id));
    const to = join(OUT, `${id}.webp`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}`,
      '-c:v', 'libwebp', '-quality', '78', '-map_metadata', '-1', to]);
    console.log(`${id}: ${Math.round(readFileSync(to).length / 1024)} kB (${png})`);
  } catch (err) {
    failed = true;
    console.error(err.message);
  }
}
await Promise.all(ids.map(make));
process.exit(failed ? 1 : 0);
