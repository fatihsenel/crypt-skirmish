// Make a boss's own figure with fal.ai: paint it over a picture of a pack figure in its T-pose
// (so the two share a size and proportions), turn the picture into a mesh, then fit the mesh to
// that figure's KayKit skeleton. It keeps the pack's clips and weapons, so the game plays it like
// any other figure. The heroes' own figures are made the same way.
//
//   npm run boss-models -- tharok              fit the kept mesh again (free), after changing the fit
//   npm run boss-models -- tharok --mesh       make the mesh again from the kept picture (about $0.80)
//   npm run boss-models -- tharok --paint      only paint the picture again (about $0.08): look at it, then --mesh
//   npm run boss-models -- --list              show the words
//
// The picture is kept in docs/boss-models/. The raw mesh is too big for git (.boss-models/), so a
// fresh checkout has to make it again, and no two come out alike. --paint and --mesh need FAL_KEY;
// behind a proxy Node also needs NODE_USE_ENV_PROXY=1.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { SPECS, DEFAULT_CLIPS } from '../src/render/modelSpecs.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const PAINTER = 'fal-ai/nano-banana-2/edit';
const MESHER = 'meshy/t3-preview/image-to-3d';

const STYLE = 'Turn this low-poly 3D game figure into a different character, in exactly the same art style (chunky low-poly toy figure, big faceted flat-shaded shapes, plain flat colours, no fine texture, no fur strands). Keep exactly the same camera, the same straight-on front view, the same T-pose with both arms straight out sideways at the same height, the same size, body proportions and position in the frame, the same short legs and the same round mitten fists, and the same plain grey background. No weapon, nothing in the hands. One figure only.';

// For a beast, over the rat seen from its side.
const BEAST = 'Turn this low-poly 3D game creature into a different one, in exactly the same art style (chunky low-poly toy figure, big faceted flat-shaded shapes, plain flat colours, no fine texture). Keep exactly the same camera, size, body pose, position of the body, head, tail and all four legs, and the same plain grey background. One creature only.';

/**
 * code: the unit it's for. base: the pack file whose skeleton, clips and `keep` weapons it takes.
 * height: the mesh's height in the pack's units, so its fists meet the skeleton's hands. z: how far
 * it moves forward. shoulder, forearm, hip: how much wider or longer than the pack's they are.
 * neck: the height the head starts at; cowl: from this height on, everything is head; jaw: so is
 * what's this far forward by the neck; nape: and what hangs this far behind it (a headdress).
 * head: a loose part from this height up past 1.6 is all head (a helm). hair: a loose part that
 * reaches this far behind is long hair, held by the head and looser further down. rise: how much
 * higher the arms are. armpit: nothing below this height moves with an arm.
 * cuff: how far up the arm the sleeve already moves with the hand.
 * legs: the heights the legs start to move at and move fully from (lower under a kilt, below the floor for a gown).
 * eyes: [lowest y, highest y, least z, |x| up to] of what glows, and its colour: loose parts, or
 * with `painted` the pale triangles there, or with `like` only what has that colour (by a mask of its own).
 * tail: what's this far behind it, below the chest, swings with the hips. lift: how much the map's darks are raised.
 * brim: from this height up it's all head, out to the sides too (a hat's wide brim). tilt: how much
 * a brim that hangs down behind is lifted, by how far back it is. cape: how far the pack's cape is moved.
 * borrow: clips its pack figure's file lacks, each from another's.
 * tone: how much the map's lights are brought down (0.4).
 * drop: loose parts that end below this height are left out (feet under a cloak).
 * beast: made from a side view onto the rat's skeleton, this long and moved this far forward.
 * wings: loose parts behind the back, made `size` as big about `at`, which get bones and a beat (`flies`: a steady one, at rest too).
 */
const BOSSES = {
  // The heroes go in models/heroes/. `plain`: nothing of theirs glows. They keep the pack's cape,
  // which the game dyes (render/regalia.js), so they're painted without one.
  fighter: {
    code: 'F', hero: true, plain: true, base: 'Knight', keep: ['1H_Sword', 'Round_Shield', 'Knight_Cape'], seed: 2, faces: 6500,
    height: 2.58, z: -0.15, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.5, 0.35],
    words: 'He is a brave veteran knight, the hero of the story. The whole head changes: a friendly, determined human face with warm tan skin, thick brown eyebrows, round dark eyes, a strong nose and a short neat brown beard, under an open-faced polished steel helmet with a raised visor, a brass rim round the face opening and a short upright royal blue plume on top. Polished steel plate armour with brass edges, neat rounded layered shoulder guards, a royal blue surcoat over the chest with one simple white castle tower on it, its front panel hanging a little below the belt, a wide brown leather belt with a square brass buckle and a small pouch, steel gauntlets as round fists, and steel boots with brass knee guards. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  paladin: {
    code: 'P', hero: true, plain: true, base: 'Knight', keep: ['1H_Sword', 'Badge_Shield', 'Knight_Cape'], seed: 1, faces: 6500,
    height: 2.51, z: -0.02, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, cape: [0, 0.14, -0.05], legs: [0.42, 0.28],
    words: 'He is a holy paladin, a shining champion. The whole head changes: a noble, calm human face with fair skin, thick golden blond eyebrows, round dark eyes and a short golden blond beard, under an open-faced white and gold helmet with a pair of small upright golden wings on its sides and a gold sun disc on the brow. Ornate ivory-white enamelled plate armour with broad gold edges, big rounded white and gold shoulder guards, a cream white tabard over the chest with one simple big golden sun on it, its front panel hanging below the belt, a gold belt with a round sun buckle, white and gold gauntlets as round fists, and white and gold boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  barbarian: {
    code: 'Z', hero: true, plain: true, base: 'Barbarian', keep: ['2H_Axe', '1H_Axe_Offhand', 'Barbarian_Cape'], seed: 1, faces: 6500,
    height: 2.39, z: -0.04, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.5, 0.35],
    words: 'He is a wild barbarian warrior. The head keeps its brown bear-head hood with ears, now with two small fangs over the brow, and under it a fierce human face with weathered tan skin, a stripe of blue war paint across the cheeks and nose, bushy red-brown eyebrows, round dark eyes and a big red-brown beard in two thick braids with iron rings. Bare muscular tan chest and arms with a few simple blue war paint swirls, a short dark fur collar on top of the shoulders only, no cloak and no fur behind the back, one leather strap across the chest with a small bone charm, a wide studded leather belt with a big iron buckle, leather bracers, round tan fists, a short fur and rust-red cloth kilt, and heavy fur boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  wizard: {
    code: 'W', hero: true, plain: true, base: 'Mage', keep: ['2H_Staff', 'Mage_Cape'], seed: 1, faces: 6500,
    height: 2.27, z: 0.01, tone: 0.32, lift: 0.04, shoulder: 0, forearm: -0.06, hip: 0, neck: 1.2, cowl: 1.2, head: 1.15, brim: 1.27, tilt: 0.38, legs: [0.42, 0.28],
    words: 'She is a clever young wizard. The head keeps its big wide-brimmed purple wizard hat with an orange band and a square silver buckle, now with its pointed tip bent over to one side and a few small silver stars on it, and under it a young woman\'s face with light skin, thin dark eyebrows, round dark eyes, a small smile and a dark brown chin-length bob. Deep violet robes with a high collar, silver buttons and silver star embroidery along the hem, a lilac sash, an orange leather belt with a square silver buckle, a small spell book and two little potion bottles hanging from it, wide violet sleeves with silver cuffs, round bare fists, and brown boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  sorcerer: {
    code: 'S', hero: true, plain: true, base: 'Mage', pose: 'Mage-bare', keep: ['1H_Wand', 'Spellbook', 'Mage_Cape'], seed: 1, faces: 6500,
    height: 2.58, z: -0.19, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, borrow: { '1H_Melee_Attack_Stab': 'Rogue_Hooded' }, cape: [0, 0, -0.1], legs: [0.42, 0.28],
    words: 'She is a fiery sorcerer with dragon fire in her blood. The whole head changes: a bold young woman\'s face with warm brown skin, sharp dark red eyebrows, round dark eyes, a confident grin, and big wild swept-back hair shaped like flames, deep red at the roots and bright orange at the tips, with a thin gold circlet that holds one red gem on the brow. No hat. Ember orange and dark crimson robes with a high flared collar, gold trim shaped like flames along the hem, a row of gold buttons, a dark leather belt with a round gold buckle and a red gem, orange sleeves with gold cuffs, round bare fists, and dark red boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  warlock: {
    code: 'K', hero: true, plain: true, base: 'Mage', keep: ['2H_Staff', 'Mage_Cape'], seed: 1, faces: 6500,
    height: 2.41, z: -0.04, tone: 0.32, lift: 0.04, shoulder: 0, forearm: -0.04, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, brim: 1.27, legs: [0.42, 0.28],
    words: 'He is a mysterious, charming warlock, a scholar of old secrets. The head keeps the wide-brimmed pointed hat but it is now dark crimson with a black band and two small curved black horns rising from the band, and under it a lean man\'s face with pale skin, sharp black eyebrows, round dark eyes, a thin smirk and a pointed black goatee. Dark crimson and black robes with a tall black collar, a long black stole with simple gold runes hanging down the front, a black belt with a gold buckle shaped like an eye, a small chained black book on the belt, crimson sleeves with black cuffs, round bare fists, and black boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  rogue: {
    code: 'R', hero: true, plain: true, base: 'Rogue_Hooded', keep: ['Knife', 'Knife_Offhand', '1H_Crossbow', 'Rogue_Cape'], seed: 1, faces: 6500,
    height: 2.26, z: -0.02, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.5, 0.35],
    words: 'She is a quick and cunning rogue. The head keeps its pointed green hood, a little darker with a stitched leather edge, and under it a young woman\'s face with light skin, one lock of auburn hair falling over the brow, thin auburn eyebrows, round dark eyes, a sly half smile and a few freckles. A fitted dark green leather tunic with a lighter green collar, two crossed brown leather straps on the chest that hold three small throwing knives, a brown belt with a square silver buckle, a coin pouch and a ring of lock picks, dark brown leather bracers and gloves as round fists, dark trousers and soft brown boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  ranger: {
    code: 'A', hero: true, plain: true, base: 'Rogue_Hooded', keep: ['Knife', '2H_Crossbow', 'Rogue_Cape'], seed: 1, faces: 6500,
    height: 2.53, z: -0.07, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.5, 0.35],
    words: 'He is a weathered ranger of the wild. The head keeps a hood, now made of worn brown cloth with a grey wolf fur edge and one long grey-and-white feather on its side, and under it a rugged man\'s face with tan skin, thick dark brown eyebrows, round dark eyes, a scar over one cheek and dark stubble. A sand brown leather jerkin over a muted olive shirt, a broad leather strap across the chest with a small quiver of bolts showing over one shoulder, a silver leaf brooch at the collar, a belt with a square bronze buckle, a pouch and a coil of rope, leather bracers, brown gloves as round fists, olive trousers and tall laced brown boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  monk: {
    code: 'M', hero: true, plain: true, base: 'Rogue_Hooded', keep: ['Throwable', 'Rogue_Cape'], seed: 1, faces: 6500,
    height: 2.08, z: 0, tone: 0.32, lift: 0.04, shoulder: 0, forearm: -0.04, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.5, 0.35],
    words: 'He is a calm wandering monk. The whole head changes: no hood, a completely shaved bald human head with light brown skin, visible round ears, thin black eyebrows, round dark eyes, a gentle serene smile, and three small dots on the forehead. Saffron yellow robes wrapped across the chest from one shoulder with a darker orange inner robe, a big necklace of round dark wooden prayer beads, a wide maroon cloth sash tied round the waist with its ends hanging down in front, bare light brown upper arms, forearms and fists wrapped in white cloth bands, short loose saffron trousers, white leg wraps and simple sandals. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  cleric: {
    code: 'C', hero: true, plain: true, base: 'Barbarian', keep: ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Cape'], seed: 1, faces: 6500,
    height: 2.4, z: -0.07, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, cape: [0, 0, -0.1], legs: [0.5, 0.35],
    words: 'He is a kind but stern old cleric. The whole head changes: no bear hat, a completely bald human head with fair skin, visible ears, bushy grey eyebrows, round dark eyes, a big nose and a full neat grey beard with a thick moustache. A blue tunic with white trim under a polished steel breastplate that has one simple golden sun on it, a brown leather strap across the chest, a golden holy medallion on a chain, small steel shoulder guards, a wide brown leather belt with a big round silver buckle and a small scroll case, brown leather bracers and gloves as round fists, a white cloth panel with a gold edge hanging in front below the belt, dark trousers and brown boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  bard: {
    code: 'B', hero: true, plain: true, base: 'Mage', pose: 'Mage-bare', keep: ['1H_Wand', 'Spellbook_open', 'Mage_Cape'], seed: 1, faces: 6500,
    height: 2.55, z: -0.06, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, borrow: { '1H_Melee_Attack_Stab': 'Rogue_Hooded' }, legs: [0.42, 0.28],
    words: 'She is a cheerful travelling bard. The whole head changes: a bright young woman\'s face with warm light brown skin, lively dark eyebrows, round dark eyes, a big happy smile, long dark brown hair tied in a thick braid that falls over one shoulder, and a soft sea blue beret tilted to one side with one big white feather. A fancy sea blue doublet with puffed shoulders and cream stripes, a white ruffled collar, gold buttons, a mustard yellow sash, a belt with a small wooden flute and rolled sheets of music, cream sleeves with blue cuffs, round bare fists, cream trousers and tall brown boots with turned-down tops. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  druid: {
    code: 'D', hero: true, plain: true, base: 'Mage', pose: 'Mage-bare', keep: ['2H_Staff', 'Mage_Cape'], seed: 1, faces: 6500,
    height: 2.45, z: -0.09, tone: 0.32, lift: 0.04, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.15, legs: [0.42, 0.28],
    words: 'She is a gentle druid of the deep forest. The whole head changes: a calm woman\'s face with natural warm tan human skin (not green), soft brown eyebrows, round dark eyes, a gentle smile, long thick auburn hair in two braids over the shoulders, and a wooden circlet of green leaves from which two small branching brown antlers rise. Moss green robes made of big layered leaf shapes, a short collar of green leaves on the shoulders, no cloak and nothing behind the back, a necklace with a wooden charm, a rope belt with herb bundles and a small red mushroom, brown bark-like bracers over green sleeves, round bare fists, and soft brown leather boots. No cape. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  tharok: {
    code: 'v', base: 'Barbarian', keep: ['2H_Axe'], seed: 2, faces: 6000,
    height: 2.6, z: 0.21, shoulder: 0.19, forearm: 0.06, hip: 0.03, neck: 1.33, jaw: 0.42,
    eyes: { box: [1.7, 2, 0.3, 0.32], color: [1, 0.5, 0.1] },
    words: 'He is a fearsome minotaur. The head is a big bull head replacing the whole bear hat and human face: dark brown hide, a broad lighter muzzle with a heavy iron nose ring, angry glowing amber eyes under a heavy brow, small ears, and two big thick curved ivory horns that sweep out and up from the sides of the head, one horn tip broken off. Bare muscular dark brown hide chest and arms, a shaggy darker mane round the neck made of big faceted tufts, iron-studded leather bracers on the wrists, a wide leather belt with a big round iron buckle, a short ragged rust-red loincloth, dark hooves instead of boots. A frayed red thread is tied round one bracer.',
  },
  nekhet: {
    code: 'l', base: 'Skeleton_Mage', keep: [], seed: 1, faces: 7000,
    height: 2.42, z: 0, shoulder: 0.07, forearm: 0, hip: 0, neck: 1.42, cowl: 1.36, nape: -0.17, legs: [0.42, 0.28],
    eyes: { box: [1.6, 2, 0.3, 0.32], color: [1, 0.75, 0.2] },
    words: 'He is an ancient mummy lord, a dead king risen from his tomb. The head is a gaunt mummy face wrapped in old linen bandages, with a few dark gaps between the wraps and two glowing golden eyes in dark sockets, under a tall striped royal burial headdress of tarnished gold and deep lapis blue whose flat lappets hang to the shoulders, with a small golden cobra on the brow, and a short braided golden false beard on the chin. A wide golden collar set with big lapis and carnelian stones covers the shoulders and chest. The whole body, arms, fists and legs are wrapped in thick old cream-tan linen bandages with a few loose torn ends. Golden bands round the wrists. A golden belt with a big scarab buckle, and a stiff pleated linen kilt with a lapis and gold panel hanging in front. Wrapped feet.',
  },
  gargoyle: {
    code: 'a', base: 'Skeleton_Minion', keep: [], seed: 1, faces: 6000,
    height: 2.4, z: -0.25, shoulder: 0.17, forearm: 0.04, hip: 0.02, neck: 1.36, jaw: 0.24, lift: 0.13,
    eyes: { box: [1.56, 1.74, 0.2, 0.26], color: [1, 0.6, 0.25], painted: true },
    wings: { size: 0.78, at: [0.12, 1.25, -0.28] },
    words: 'It is a gargoyle, a living statue carved from weathered grey stone. The head is a snarling horned demon head all of the same grey stone: heavy brow, flat bat-like nose, a wide mouth with two big fangs, pointed ears, two short thick curved horns, and small glowing pale amber eyes. A stocky muscular grey stone body, thick stone arms ending in chunky stone fists with short blunt claws, thick legs with clawed stone feet, a carved stone loincloth. A few big cracks and chipped edges, and a few patches of dull green moss on the shoulders and head. Two big stone bat wings rise from the back, half folded, standing up and out behind the shoulders and above the arms, clearly separate from the arms, with grey stone wing fingers and darker grey stone membranes.',
  },
  ghoul: {
    code: 'u', base: 'Skeleton_Minion', keep: [], seed: 1, faces: 5000,
    height: 2.3, z: 0.07, shoulder: 0.07, forearm: 0.04, hip: 0, neck: 1.33, cowl: 1.4, jaw: 0.24, legs: [0.45, 0.3],
    eyes: { box: [1.75, 1.95, 0.15, 0.25], color: [1, 0.9, 0.35] },
    words: 'It is a ghoul, a starved undead corpse-eater. The head is a bald, gaunt, hunched corpse head with sunken cheeks, small glowing pale yellow eyes in dark sockets, long pointed ears, no nose, and a wide open jaw full of jagged teeth with a long dark tongue. Sickly grey-green dead skin stretched over a thin body with visible ribs, a sunken belly, bony arms, and big round fists with short dark claws. Ragged torn dark brown burial rags hang round the hips and over one shoulder. Bare clawed feet.',
  },
  zombie: {
    code: 'd', base: 'Skeleton_Minion', keep: [], seed: 2, faces: 5000,
    height: 2.35, z: -0.1, shoulder: 0, forearm: 0, hip: 0, neck: 1.34, jaw: 0.25,
    eyes: { box: [1.72, 1.94, 0.14, 0.27], color: [0.55, 0.62, 0.55] },
    words: 'He is a zombie, a dead villager who still walks. The head is a heavy, slack human head with rotten dull grey-green skin, a few clumps of dark matted hair, a torn cheek that shows the teeth, a crooked hanging jaw, a missing ear, and two round clouded pale white eyes in dark sockets. A stout, slumped body in a dirty torn off-white peasant shirt with big dark stains and a rip that shows two ribs, sleeves torn off at the elbows, bare rotten forearms and round fists, a rope belt, patched brown trousers torn at the knees, one old boot and one bare foot. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  goblin: {
    code: 'g', base: 'Rogue_Hooded', keep: ['Knife', '1H_Crossbow'], seed: 1, faces: 5500,
    height: 2.4, z: 0.15, shoulder: 0, forearm: -0.02, hip: 0, neck: 1.33, cowl: 1.35, head: 1.1, legs: [0.42, 0.28],
    eyes: { box: [1.6, 2.0, 0.2, 0.35], wide: 0.3, color: [0.6, 0.45, 0.1] },
    words: 'He is a goblin raider. The whole head changes: no hood, a big wide bright green goblin head with a very long pointed nose, two very long pointed ears sticking straight out sideways, big round yellow eyes, a wide mischievous grin with crooked sharp teeth, and a small battered dented iron pot worn as a helmet. Bright green skin. A patched brown leather jerkin with crude stitches, a ragged dark red scarf round the neck, a rope belt with a small pouch and a small animal skull, green arms with ragged cloth wraps on the wrists, round green fists, short ragged trousers and big bare green feet.',
  },
  grukk: {
    code: 'b', base: 'Barbarian', keep: ['1H_Axe', 'Barbarian_Round_Shield'], seed: 1, faces: 6500,
    height: 2.5, z: -0.04, shoulder: 0.04, forearm: -0.05, hip: 0, neck: 1.35, head: 1.25, legs: [0.42, 0.28], armpit: 0.95,
    eyes: { box: [1.7, 2.0, 0.2, 0.35], color: [1, 0.55, 0.15] },
    words: 'He is a goblin king, a burly goblin warlord. The whole head changes: no bear hat and no beard, a big broad dark olive green goblin head with a heavy scowling brow, a big crooked hooked nose, small fierce orange eyes, one of them with a scar across it, long pointed ears with thick gold rings, a big underbite with two tusks, and a crude crown of rough hammered gold with uneven spikes. Dark olive green skin. A fat strong belly, a thick grey wolf fur mantle over the shoulders, a leather harness with a big round iron plate on the chest, a wide belt hung with trophies, spiked iron bracers, a purple ragged loincloth and heavy fur boots.',
  },
  varek: {
    code: 'w', base: 'Skeleton_Warrior', keep: [], seed: 2, faces: 7000,
    height: 2.57, z: 0, shoulder: 0.03, forearm: -0.04, hip: 0, neck: 1.34, jaw: 0.28, legs: [0.5, 0.35], lift: 0.08,
    eyes: { box: [1.6, 1.85, 0.2, 0.26], color: [0.35, 0.75, 1] },
    words: 'He is a wight, an ancient barrow king risen in his war gear. The whole head changes: a gaunt pale blue-grey dead face with a grim lipless mouth, hollow cheeks, two glowing icy blue eyes in dark sockets, long straight white hair and a long white beard, under a tall dark iron helm shaped into a crown with sharp upright spikes and no horns. Dark blackened iron plate armour with tarnished silver edges and faintly blue engraved runes, big layered pauldrons, a tattered midnight blue tabard hanging from the belt in front, dark iron gauntlets as round fists, and dark iron boots. Both arms are held perfectly level, straight out sideways, not drooping.',
  },
  ysolde: {
    code: 'q', base: 'Skeleton_Mage', keep: [], seed: 1, faces: 7000,
    height: 2.35, z: -0.08, shoulder: 0, forearm: -0.03, rise: 0.11, cuff: 0.14, hip: 0, neck: 1.42, cowl: 1.42, hair: -0.6, legs: [-2, -3],
    eyes: { box: [1.66, 1.82, 0.1, 0.17], color: [0.6, 0.95, 1] },
    words: 'She is a banshee queen, the ghost of a drowned queen. The whole head changes: a pale gaunt woman\'s face with high cheekbones, two glowing pale cyan eyes in dark hollow sockets, a dark mouth wide open in a wail, very long flowing pale silver-white hair that falls down the back and over the shoulders in big faceted locks, and a tall delicate silver crown with thin points and one teal gem. A long tattered pale blue-white royal gown with a high collar and a dark teal bodice, a silver belt, long sleeves with torn cuffs, pale round fists, and a full floor-length skirt with a ragged torn hem that hides both feet completely.',
  },
  fallen: {
    code: 'x', base: 'Knight', keep: ['1H_Sword', 'Round_Shield'], seed: 1, faces: 6500,
    height: 2.55, z: -0.05, shoulder: 0.03, forearm: -0.04, hip: 0, neck: 1.3, cowl: 1.32, head: 1.15, legs: [0.5, 0.35], lift: 0.08,
    eyes: { box: [1.6, 1.95, 0.1, 0.3], color: [1, 0.25, 0.12] },
    words: 'He is a fallen knight, a cursed suit of black armour with nobody inside. The whole head changes: a closed black iron great helm with a narrow dark visor slit in which two small red eyes glow, a dented cheek, a broken crest, and no face visible. Heavy black iron plate armour with dull bronze edges, scratches and dents, big angular pauldrons, a torn dark crimson surcoat with a faded split crest on the chest hanging down in front below the belt, a rusted chain across the chest, black iron gauntlets as round fists, and pointed black iron boots.',
  },
  mummy: {
    code: 'y', base: 'Skeleton_Minion', keep: [], seed: 1, faces: 5500,
    height: 2.27, z: 0.02, shoulder: 0.03, forearm: 0, hip: 0, neck: 1.34, jaw: 0.28,
    eyes: { box: [1.55, 1.95, 0.1, 0.3], color: [0.45, 1, 0.55] },
    words: 'It is a mummy, a nameless tomb guard. The whole head changes: a round head completely wrapped in dirty old linen bandages that cross over the face, with one dark gap between two wraps where two small round glowing green eyes look out, no mouth, no crown, no gold, no headdress. The broad heavy body, arms, round fists, legs and feet are all wrapped in thick uneven layers of dirty tan and brown-stained linen bandages, some wraps loose with short torn ends hanging from the forearms and the waist, and one gap on the chest that shows dark dried ribs. A plain frayed rope round the waist with a small cracked blue clay amulet.',
  },
  hobgoblin: {
    code: 'H', base: 'Knight', keep: ['1H_Sword', 'Round_Shield'], seed: 1, faces: 6000,
    height: 2.62, z: -0.24, shoulder: 0.03, forearm: -0.03, hip: 0, neck: 1.33, head: 1.2, legs: [0.5, 0.35],
    eyes: { box: [1.48, 1.68, 0.1, 0.32], like: [235, 190, 30], color: [1, 0.7, 0.15] },
    words: 'He is a hobgoblin soldier, a disciplined sellsword. The whole head changes: a stern red-orange skinned hobgoblin face with a flat broad nose, heavy dark brow, small glowing yellow eyes, two short tusks in the lower jaw and long pointed ears that stick out sideways, under an open-faced polished iron helmet with cheek guards and a stiff upright crest of black horsehair. Neat lacquered banded armour of dark red plates with iron rims, square layered shoulder guards, a black sash tied round the waist, a short skirt of hanging dark red armour plates, iron bracers, round red-orange fists, and black boots with iron shin guards.',
  },
  kobold: {
    code: 'Y', base: 'Rogue_Hooded', keep: ['Knife'], seed: 1, faces: 5000,
    height: 2.27, z: -0.22, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, head: 1.1, jaw: 0.3, tail: -0.24, legs: [0.42, 0.28],
    eyes: { box: [1.65, 2.1, -0.12, 0.4], wide: 0.35, color: [0.8, 0.55, 0.1] },
    words: 'It is a kobold, a small scrawny dragon-like lizard creature. The whole head changes: no hood, a big lizard head with a short blunt dragon snout, rusty orange-brown scales, a cream coloured lower jaw with small teeth, two big round amber eyes, two short straight backward-pointing cream horns and no ears. Thin body with rusty orange-brown scales and a cream scaly belly, a crude leather harness with a strap across the chest, a pouch of sling stones, a ragged mustard yellow loincloth, thin scaly arms with round scaly fists, short scaly legs and clawed lizard feet, and a short thick pointed tail.',
  },
  fanatic: {
    code: 'f', base: 'Rogue_Hooded', keep: ['Knife', 'Knife_Offhand'], seed: 1, faces: 5500,
    height: 2.25, z: -0.07, shoulder: 0, forearm: 0, hip: 0, neck: 1.33, cowl: 1.35, legs: [0.45, -0.35],
    eyes: { box: [1.45, 1.75, 0.1, 0.3], like: [225, 25, 20], color: [1, 0.35, 0.2] },
    words: 'He is a cult fanatic, a mad priest of the dead. The whole head changes: a tall pointed blood-red hood, and under it a smooth bone-white skull mask that covers the whole face, with two small glowing red eyes in its dark eye holes and a black rune painted on its forehead. A long heavy blood-red robe with black trim and ragged hem that falls straight to the floor and hides both feet, a black stole with bone-white runes hanging down the front, a thick rope belt with two small bones and a little black book, a necklace of finger bones, red sleeves that end in black wrapped cuffs, and round pale fists.',
  },
  shadow: {
    code: 'p', base: 'Skeleton_Minion', keep: [], seed: 1, faces: 5000,
    height: 2.5, z: -0.1, shoulder: 0, forearm: 0.04, hip: 0, neck: 1.34, cowl: 1.4, legs: [-2, -3],
    eyes: { box: [1.4, 1.75, 0.05, 0.35], like: [235, 215, 250], color: [0.75, 0.6, 1] },
    words: 'It is a shadow, a living silhouette of darkness with no clothes and no armour. The whole head changes: a smooth featureless dark head stretched up into two or three flickering pointed wisps like a dark flame, with no mouth and only two narrow slanted glowing pale violet eyes. The thin body, the arms and the hands are solid very dark indigo shadow with jagged torn edges, long thin arms that end in big hooked claws, a hollow narrow waist. There are no legs and no feet: below the waist the body tapers into ragged twisting tails of dark indigo smoke that reach down to the floor.',
  },
  wraith: {
    code: 't', base: 'Skeleton_Minion', keep: [], seed: 2, faces: 6000,
    height: 2.46, z: -0.22, shoulder: 0, forearm: 0, hip: 0, cuff: 0.14, neck: 1.38, cowl: 1.4, legs: [-2, -3], drop: 0.45,
    eyes: { box: [1.45, 2.0, -0.05, 0.3], color: [0.55, 1, 0.75] },
    words: 'It is a wraith, a lord of the restless dead. The whole head changes: a deep wide tattered dark violet hood, and inside it a gaunt pale grey skull face half in darkness with two glowing pale green eyes, and a thin broken iron crown worn over the hood. A heavy long tattered dark violet and black burial cloak with torn ragged edges, a collar of dark iron shoulder plates, a rusted chain with a big old lock hanging across the chest, wide torn sleeves, and pale grey bony hands as solid round closed fists. Both arms are held perfectly level, straight out sideways, not drooping. There are no legs and no feet: the cloak falls to the floor and ends in long ragged torn strips.',
  },
  mephit: {
    code: 'E', base: 'Skeleton_Minion', keep: [], seed: 1, faces: 5500,
    height: 2.53, z: -0.35, shoulder: 0.05, forearm: 0, hip: 0, neck: 1.34, jaw: 0.3, head: 1.3,
    eyes: { box: [1.45, 1.85, 0.1, 0.36], like: [10, 225, 235], color: [0.5, 0.95, 1] },
    wings: { size: 0.8, at: [0.12, 1.25, -0.28], flies: true },
    words: 'It is an ice mephit, a small spiteful imp made of ice. The whole head changes: a big mischievous pale blue imp head with a long sharp icicle nose, a wide grin with jagged icy teeth, big glowing cyan eyes, long pointed ears, and a crown of sharp upright clear blue ice crystals growing from the top of the head. A small round-bellied body of faceted pale blue ice with a frosty white belly, white frost and little icicles hanging from the arms, big icy claws on round fists, short legs with clawed feet. Two small jagged bat wings of thin blue ice rise from the back, half folded, standing up and out behind the shoulders and above the arms, clearly separate from the arms, with darker blue ice wing fingers.',
  },
  basilisk: {
    code: 'z', base: 'monsters/Rat', keep: [], seed: 1, faces: 5500,
    beast: { length: 9.1, z: -0.5 },
    eyes: { box: [1.2, 2.4, 1.2, 1.2], wide: 0.5, color: [0.75, 1, 0.3], painted: true },
    words: 'It is a basilisk, a heavy reptile whose gaze turns people to stone. A broad crocodile-like lizard head with a blunt snout, jagged teeth, a bony brow and big glowing pale yellow-green eyes, a crest of dull bone spikes running from the head along the back to the tail, thick mossy dark green scales with a pale tan belly, four thick strong clawed lizard legs, and a thick strong tapering lizard tail in place of the thin one.',
  },
};

async function fal(model, body) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('set FAL_KEY to a fal.ai API key');
  const res = await fetch(`https://fal.run/${model}`, {
    method: 'POST',
    headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${model}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`the download answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const jpegUri = (buf) => `data:image/jpeg;base64,${buf.toString('base64')}`;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Which loose part each vertex is in (vertices in one place count as joined), with its box. */
function looseParts(points, index) {
  const ids = new Map();
  const up = [];
  const root = (a) => {
    while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; }
    return a;
  };
  const id = points.map((p) => {
    const key = p.map((v) => Math.round(v * 2e3)).join();
    if (!ids.has(key)) { ids.set(key, up.length); up.push(up.length); }
    return ids.get(key);
  });
  for (let i = 0; i < index.length; i += 3) {
    for (const j of [1, 2]) up[root(id[index[i]])] = root(id[index[i + j]]);
  }
  const parts = new Map();
  return points.map((p, i) => {
    const r = root(id[i]);
    if (!parts.has(r)) parts.set(r, { lo: [...p], hi: [...p] });
    const box = parts.get(r);
    for (let k = 0; k < 3; k++) {
      box.lo[k] = Math.min(box.lo[k], p[k]);
      box.hi[k] = Math.max(box.hi[k], p[k]);
    }
    return box;
  });
}

/** A loose part that reaches out behind the back. */
const isWing = (part) => part.lo[2] < -0.6 && part.hi[1] > 1.8;

/**
 * How far the wings beat (radians, up) at `t` (0..1) of a clip: slowly at rest, twice a stride,
 * down with a blow, and folded low as it dies.
 */
function beat(clip, t, { flies, long }) {
  const wave = (n) => Math.sin(t * n * 2 * Math.PI);
  if (flies && /Idle|Walking/.test(clip)) return 0.15 + 0.4 * wave(Math.round(long * 2));
  if (/Death_A_Pose/.test(clip)) return -0.7;
  if (/Death/.test(clip)) return 0.5 * smooth(0, 0.2, t) - 1.2 * smooth(0.2, 0.7, t);
  if (/Idle/.test(clip)) return 0.07 * wave(1);
  if (/Walking/.test(clip)) return 0.05 + 0.32 * wave(2);
  if (/StandUp/.test(clip)) return -0.7 * (1 - smooth(0.3, 0.9, t));
  return 0.4 * Math.sin(t * Math.PI) * Math.cos(t * 2 * Math.PI);
}

/** The bones that move the point `p` of the loose part `part`, as { bone: weight }. */
function bonesFor(p, part, joints, boss) {
  const mid = part.lo.map((v, k) => (v + part.hi[k]) / 2);
  if (boss.wings && isWing(part)) return { [mid[0] < 0 ? 'wing.r' : 'wing.l']: 1 };
  const small = part.hi[1] - part.lo[1] < 0.5 && part.hi[0] - part.lo[0] < 1;
  if (part.lo[1] > boss.neck || (part.lo[1] > boss.head && part.hi[1] > 1.6)) return { head: 1 }; // horns, eyes, ears, a nose ring
  if (p[1] > (boss.brim ?? Infinity)) return { head: 1 };
  const q = small && Math.abs(mid[0]) > joints.elbow ? mid : p; // studs and bracers stay stiff
  const side = q[0] < 0 ? '.r' : '.l';
  const x = Math.abs(q[0]);
  const y = q[1];
  const out = {};
  const add = (bone, w) => { if (w > 0.001) out[bone] = (out[bone] ?? 0) + w; };

  const cowl = boss.cowl ?? 1.5;
  const headward = smooth(boss.neck - 0.14, boss.neck + 0.1, y) * (1 - smooth(0.42, 0.55, x) * smooth(cowl + 0.15, cowl, y));
  const muzzle = p[2] > (boss.jaw ?? Infinity) && y > boss.neck - 0.2;
  const nape = p[2] < (boss.nape ?? -Infinity) && y > boss.neck - 0.35;
  if (part.lo[2] < (boss.hair ?? -Infinity) && y > 0.4) { // long hair: loose at its ends
    const held = smooth(boss.neck - 0.8, boss.neck + 0.1, y);
    return { head: held, chest: 1 - held };
  }
  const head = muzzle || nape ? 1 : headward;
  add('head', head);
  let rest = 1 - head;

  const arm = y > (boss.armpit ?? 0.8) ? smooth(joints.shoulder - 0.12, joints.shoulder + 0.1, x) : 0;
  const lower = smooth(joints.elbow - 0.08, joints.elbow + 0.08, x);
  const cuff = boss.cuff ?? 0;
  const hand = smooth(joints.wrist - 0.02 - cuff, joints.wrist + 0.02 - cuff, x);
  add(`upperarm${side}`, rest * arm * (1 - lower));
  add(`lowerarm${side}`, rest * arm * lower * (1 - hand));
  add(`hand${side}`, rest * arm * hand);
  rest *= 1 - arm;

  // A belt or a loincloth hangs from the hips; a leg only takes the body's own skin.
  const cloth = part.hi[1] - part.lo[1] < 0.6 && part.hi[1] > 0.5;
  const [top, full] = boss.legs ?? [0.6, 0.42];
  const tail = boss.tail != null && y < 1 ? smooth(boss.tail, boss.tail - 0.2, p[2]) : 0;
  const leg = cloth ? 0 : smooth(top, full, y) * smooth(0.0, 0.05, x) * (1 - tail);
  const shin = smooth(0.35, 0.24, y);
  const foot = smooth(0.17, 0.1, y);
  add(`upperleg${side}`, rest * leg * (1 - shin));
  add(`lowerleg${side}`, rest * leg * shin * (1 - foot));
  add(`foot${side}`, rest * leg * shin * foot);
  rest *= 1 - leg;

  const chest = smooth(0.82, 1.05, y);
  const spine = smooth(0.6, 0.8, y);
  add('chest', rest * chest);
  add('spine', rest * (1 - chest) * spine);
  add('hips', rest * (1 - chest) * (1 - spine));
  return out;
}

/** The rat's bones from its tail to its nose, and where along it each one holds the body. */
const SPINE = [
  [-4.5, 'Tail7'], [-4.1, 'Tail6'], [-3.6, 'Tail5'], [-3, 'Tail4'], [-2.5, 'Tail3'], [-2, 'Tail2'],
  [-1.6, 'Back'], [-1.1, 'Hips'], [-0.3, 'Torso'], [0.5, 'Shoulders'], [1.1, 'Neck'], [1.7, 'Head'],
];

/** The rat's bones that move the point `p` of a beast's mesh, as { bone: weight }. */
function beastBonesFor([x, y, z]) {
  const out = {};
  const add = (bone, w) => { if (w > 0.001) out[bone] = (out[bone] ?? 0) + w; };
  const side = x < 0 ? '.R' : '.L';
  const front = z > -0.25;
  const wide = Math.abs(x);
  const near = front ? smooth(1.6, 1.3, z) : smooth(-2.2, -1.9, z);
  const toes = wide > 0.45 && y < 0.5 ? 1 : 0; // they reach out in front of the leg
  const leg = Math.max(toes, near * smooth(1.7, 1.1, y) * smooth(0.5, 0.8, wide));
  const name = front ? 'Front' : 'Back';
  const low = front ? smooth(0.75, 0.45, y) : smooth(1.1, 0.8, y);
  const foot = smooth(0.35, 0.2, y);
  add(`${name}UpLeg${side}`, leg * (1 - low));
  add(`${name}LowLeg${side}`, leg * low * (1 - foot));
  add(`${name}Foot${side}`, leg * low * foot);
  const next = SPINE.findIndex(([at]) => at > z);
  if (next < 1) add(next ? 'Head' : 'Tail7', 1 - leg);
  else {
    const t = smooth(SPINE[next - 1][0], SPINE[next][0], z);
    add(SPINE[next - 1][1], (1 - leg) * (1 - t));
    add(SPINE[next][1], (1 - leg) * t);
  }
  return out;
}

/** The accessor's values as plain floats, so moved joints and new vertices don't get clipped. */
function toFloats(accessor) {
  const n = accessor.getElementSize();
  const out = new Float32Array(accessor.getCount() * n);
  const el = [];
  for (let i = 0; i < accessor.getCount(); i++) out.set(accessor.getElement(i, el).slice(0, n), i * n);
  accessor.setNormalized(false).setArray(out);
}

/** The pack figure's file: the ones no unit wears any more are kept in docs/boss-models/rigs/. */
function rig(base) {
  const kept = at(`docs/boss-models/rigs/${base}.glb`);
  return (existsSync(kept) ? kept : at(`public/models/${base}.glb`)).pathname;
}

/** Copy `clip` from another pack figure with the same skeleton (`file`), joint by joint. */
async function borrowClip(doc, clip, file, accessor) {
  const from = (await io.read(rig(file))).getRoot().listAnimations().find((a) => a.getName() === clip);
  const nodes = new Map(doc.getRoot().listNodes().map((n) => [n.getName(), n]));
  const made = doc.createAnimation(clip);
  for (const c of from.listChannels()) {
    const node = nodes.get(c.getTargetNode().getName());
    if (!node) continue;
    const s = c.getSampler();
    const copy = (a) => accessor(a.getType(), a.getArray().slice()).setNormalized(a.getNormalized());
    const sampler = doc.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
    made.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(c.getTargetPath()).setSampler(sampler));
  }
}

/** Put the raw mesh on the pack figure's skeleton and write it to public/models/bosses/ (a hero's to heroes/). */
async function fit(name, boss) {
  const doc = await io.read(rig(boss.base));
  const raw = await io.read(at(`.boss-models/${name}.glb`).pathname);
  const root = doc.getRoot();
  const nodes = new Map(root.listNodes().map((n) => [n.getName(), n]));

  const buffer = root.listBuffers()[0];
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

  // The clips the unit plays, and the joints moved out to the new body's.
  const wanted = new Set(Object.values({ ...DEFAULT_CLIPS, ...SPECS[boss.code].clips }));
  for (const [clip, file] of Object.entries(boss.borrow ?? {})) await borrowClip(doc, clip, file, accessor);
  for (const a of root.listAnimations()) if (!wanted.has(a.getName().split('|').pop())) a.dispose();
  const moves = new Map();
  for (const [side, s] of boss.beast ? [] : [['l', 1], ['r', -1]]) {
    moves.set(`upperarm.${side}`, [s * boss.shoulder, boss.rise ?? 0, 0]);
    moves.set(`wrist.${side}`, [0, boss.forearm, 0]);
    moves.set(`upperleg.${side}`, [s * boss.hip, 0, 0]);
  }
  const done = new Set();
  for (const a of root.listAnimations()) {
    for (const c of a.listChannels()) {
      const move = c.getTargetPath() === 'translation' && moves.get(c.getTargetNode().getName());
      if (!move) continue;
      const own = c.getSampler().getOutput().clone(); // tracks may share their numbers
      toFloats(own);
      const v = own.getArray();
      for (let i = 0; i < v.length; i++) v[i] += move[i % 3];
      c.getSampler().setOutput(own);
      done.add(c.getTargetNode().getName());
    }
  }
  if (root.listAnimations().length && done.size !== moves.size) throw new Error('some joints have no track to move');
  for (const [bone, move] of moves) {
    const node = nodes.get(bone);
    node.setTranslation(node.getTranslation().map((v, k) => v + move[k]));
  }

  const packJoints = root.listSkins()[0].listJoints(); // read before the old body goes

  // The old body and the weapons it doesn't use.
  for (const n of nodes.values()) if (n.getMesh() && !boss.keep.includes(n.getName())) n.dispose();

  const cape = boss.cape && [...nodes.values()].find((n) => /_Cape$/.test(n.getName()));
  if (cape) cape.setTranslation(cape.getTranslation().map((v, k) => v + boss.cape[k]));

  // The new body, in the pack's units.
  const from = raw.getRoot().listMeshes()[0].listPrimitives()[0];
  const pos = from.getAttribute('POSITION');
  const [lo, hi] = [pos.getMin([]), pos.getMax([])];
  const s = boss.beast ? boss.beast.length / (hi[0] - lo[0]) : boss.height / (hi[1] - lo[1]);
  const points = Array.from({ length: pos.getCount() }, (_, i) => {
    const p = pos.getElement(i, []);
    if (boss.beast) return [-p[2] * s, (p[1] - lo[1]) * s, (p[0] - (lo[0] + hi[0]) / 2) * s + boss.beast.z];
    return [(p[0] - (lo[0] + hi[0]) / 2) * s, (p[1] - lo[1]) * s, p[2] * s + boss.z];
  });
  if (boss.tilt) {
    for (const p of points) {
      const r = Math.hypot(p[0], p[2]);
      if (p[1] > 1.24 || (p[1] > 0.95 && p[2] < -0.22)) p[1] += boss.tilt * Math.max(0, -p[2]) * smooth(0.36, 0.5, r);
    }
  }
  const index = [...from.getIndices().getArray()];
  const parts = looseParts(points, index);

  if (boss.wings) {
    const { size, at: [x, y, z] } = boss.wings;
    points.forEach((p, i) => {
      if (!isWing(parts[i])) return;
      const base = [Math.sign(parts[i].lo[0] + parts[i].hi[0]) * x, y, z];
      for (let k = 0; k < 3; k++) p[k] = base[k] + (p[k] - base[k]) * size;
    });
    const chest = nodes.get('chest');
    const from = chest.getWorldTranslation();
    for (const [side, s] of [['l', 1], ['r', -1]]) {
      const wing = doc.createNode(`wing.${side}`).setTranslation([s * x - from[0], y - from[1], z - from[2]]);
      chest.addChild(wing);
      nodes.set(`wing.${side}`, wing);
      for (const a of root.listAnimations()) {
        const clip = a.getName().split('|').pop();
        const long = Math.max(...a.listSamplers().map((c) => c.getInput().getMax([])[0]));
        const steps = boss.wings.flies ? Math.max(24, Math.round(long * 16)) : 24;
        const times = Float32Array.from({ length: steps + 1 }, (_, i) => (i / steps) * long);
        const turns = Float32Array.from([...times.keys()].flatMap((i) => {
          const half = (s * beat(clip, i / steps, { flies: boss.wings.flies, long })) / 2;
          return [0, 0, Math.sin(half), Math.cos(half)];
        }));
        const sampler = doc.createAnimationSampler().setInput(accessor('SCALAR', times)).setOutput(accessor('VEC4', turns));
        a.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(wing).setTargetPath('rotation').setSampler(sampler));
      }
    }
  }

  const bones = boss.beast ? packJoints : [...nodes.values()].filter((n) => /^(hips|spine|chest|head|(upper|lower)(arm|leg)\.[lr]|hand\.[lr]|foot\.[lr]|wing\.[lr])$/.test(n.getName()));
  const slot = new Map(bones.map((b, i) => [b.getName(), i]));
  const where = (bone) => nodes.get(bone).getWorldTranslation();
  const joints = !boss.beast && { shoulder: where('upperarm.l')[0], elbow: where('lowerarm.l')[0], wrist: where('hand.l')[0] };
  const J = new Uint8Array(points.length * 4);
  const W = new Float32Array(points.length * 4);
  points.forEach((p, i) => {
    const top = Object.entries(boss.beast ? beastBonesFor(p) : bonesFor(p, parts[i], joints, boss)).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((n, [, w]) => n + w, 0);
    top.forEach(([bone, w], k) => { J[i * 4 + k] = slot.get(bone); W[i * 4 + k] = w / sum; });
  });

  const binds = new Float32Array(bones.length * 16);
  bones.forEach((b, i) => binds.set(invert(b.getWorldMatrix()), i * 16));
  const skin = doc.createSkin(name).setSkeleton(nodes.get('root')).setInverseBindMatrices(accessor('MAT4', binds));
  for (const b of bones) skin.addJoint(b);

  const art = raw.getRoot().listTextures()[0].getImage();
  // Its lights are brought down (ivory to a mid tan): the game's lamps and glow burn out a pale map.
  const { data, info } = await sharp(Buffer.from(art)).resize(1024, 1024).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let mask = null;
  if (boss.eyes?.like) { // white where the map has the eyes' colour
    mask = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const off = Math.hypot(...boss.eyes.like.map((c, k) => data[i + k] - c));
      mask.fill(Math.round(255 * smooth(95, 60, off)), i, i + 3);
    }
    mask = await sharp(mask, { raw: info }).resize(512, 512).jpeg({ quality: 85 }).toBuffer();
  }
  for (let i = 0; i < data.length; i++) {
    const v = data[i] / 255;
    data[i] = 255 * ((boss.lift ?? 0) * (1 - v) + v * (1 - (boss.tone ?? 0.4) * v));
  }
  const small = await sharp(data, { raw: info }).jpeg({ quality: 88, chromaSubsampling: '4:4:4' }).toBuffer();
  const map = doc.createTexture(name).setImage(small).setMimeType('image/jpeg');
  const hide = doc.createMaterial(name).setBaseColorTexture(map).setMetallicFactor(0).setRoughnessFactor(0.85);
  const glow = !boss.plain && doc.createMaterial('Glow').setBaseColorTexture(map).setMetallicFactor(0).setRoughnessFactor(mask ? 0.85 : 0.5)
    .setEmissiveFactor(boss.eyes.color).setEmissiveTexture(mask ? doc.createTexture(`${name}-eyes`).setImage(mask).setMimeType('image/jpeg') : map);

  const [y0, y1, z0, x1] = boss.eyes?.box ?? [];
  const inBox = ({ lo: a, hi: b }) => a[1] > y0 && b[1] < y1 && a[2] > z0 && Math.max(-a[0], b[0]) < x1 && b[0] - a[0] < (boss.eyes.wide ?? 0.25);
  const uv = from.getAttribute('TEXCOORD_0');
  const pale = (vs) => { // the map's colour in the triangle's middle
    const at3 = vs.map((v) => uv.getElement(v, []));
    const [u, w] = [0, 1].map((k) => Math.min(1023, Math.floor(((at3[0][k] + at3[1][k] + at3[2][k]) / 3) * 1024)));
    return data[(w * 1024 + u) * 3] > 142;
  };
  const isEye = (vs) => {
    if (boss.plain) return false;
    if (boss.eyes.like) { // round its middle: the mask finds the eye itself
      const [x, y, z] = [0, 1, 2].map((k) => (points[vs[0]][k] + points[vs[1]][k] + points[vs[2]][k]) / 3);
      return y > y0 && y < y1 && z > z0 && Math.abs(x) < x1;
    }
    if (!boss.eyes.painted) return inBox(parts[vs[0]]);
    const box = { lo: [0, 1, 2].map((k) => Math.min(...vs.map((v) => points[v][k]))), hi: [0, 1, 2].map((k) => Math.max(...vs.map((v) => points[v][k]))) };
    return inBox(box) && pale(vs);
  };
  const turned = (n) => (boss.beast ? [-n[2], n[1], n[0]] : n);
  const holder = nodes.get('Rig') ?? root.listScenes()[0];
  for (const [part, material, mine] of [['Body', hide, (vs) => !isEye(vs)], ...(boss.plain ? [] : [['Eyes', glow, isEye]])]) {
    const tris = [];
    for (let i = 0; i < index.length; i += 3) {
      const vs = index.slice(i, i + 3);
      if (mine(vs) && parts[vs[0]].hi[1] > (boss.drop ?? 0)) tris.push(...vs);
    }
    if (!tris.length) throw new Error(`no ${part} found`);
    const old = [...new Set(tris)];
    const now = new Map(old.map((v, i) => [v, i]));
    const pick = (size, get) => Float32Array.from(old.flatMap((v) => Array.from(get(v)).slice(0, size)));
    const prim = doc.createPrimitive().setMaterial(material)
      .setIndices(accessor('SCALAR', Uint16Array.from(tris, (v) => now.get(v))))
      .setAttribute('POSITION', accessor('VEC3', pick(3, (v) => points[v])))
      .setAttribute('NORMAL', accessor('VEC3', pick(3, (v) => turned(from.getAttribute('NORMAL').getElement(v, [])))))
      .setAttribute('TEXCOORD_0', accessor('VEC2', pick(2, (v) => from.getAttribute('TEXCOORD_0').getElement(v, []))))
      .setAttribute('JOINTS_0', accessor('VEC4', Uint8Array.from(old.flatMap((v) => [...J.subarray(v * 4, v * 4 + 4)]))))
      .setAttribute('WEIGHTS_0', accessor('VEC4', pick(4, (v) => W.subarray(v * 4, v * 4 + 4))));
    const title = `${name[0].toUpperCase()}${name.slice(1)}_${part}`;
    holder.addChild(doc.createNode(title).setMesh(doc.createMesh(title).addPrimitive(prim)).setSkin(skin));
    console.log(`${title}: ${tris.length / 3} triangles`);
  }

  await doc.transform(prune({ keepLeaves: true }));
  for (const ext of root.listExtensionsUsed()) if (/meshopt|quantization/.test(ext.extensionName)) ext.dispose();
  const dir = boss.hero ? 'heroes' : 'bosses';
  mkdirSync(at(`public/models/${dir}/`), { recursive: true });
  const to = at(`public/models/${dir}/${name}.glb`).pathname;
  await io.write(to, doc);
  // As scripts/compress-models.js does, for this one file.
  const cli = at('node_modules/.bin/gltf-transform').pathname;
  execFileSync(cli, ['resample', to, to], { stdio: 'ignore' });
  execFileSync(cli, ['meshopt', to, to], { stdio: 'ignore' });
  console.log(`${dir}/${name}.glb: ${Math.round(readFileSync(to).length / 1024)} kB`);
}

/** The inverse of a bone's matrix (column-major; the skeleton turns, moves and scales evenly). */
function invert(m) {
  const out = new Array(16).fill(0);
  const size = m[0] ** 2 + m[1] ** 2 + m[2] ** 2;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) out[c * 4 + r] = m[r * 4 + c] / size;
    out[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]) / size;
  }
  out[15] = 1;
  return out;
}

const args = process.argv.slice(2);
const names = args.filter((a) => !a.startsWith('--'));
for (const n of names) if (!BOSSES[n]) throw new Error(`no boss called ${n}`);
if (args.includes('--list') || !names.length) {
  for (const [n, b] of Object.entries(BOSSES)) console.log(`${n}: ${b.words}\n`);
  process.exit();
}
for (const name of names) {
  const boss = BOSSES[name];
  const picture = at(`docs/boss-models/${name}.jpg`);
  mkdirSync(at('docs/boss-models/'), { recursive: true });
  mkdirSync(at('.boss-models/'), { recursive: true });
  if (args.includes('--paint') || !existsSync(picture)) {
    const pose = readFileSync(at(`docs/boss-models/pose-${boss.pose ?? boss.base.split('/').pop()}.jpg`));
    const made = await fal(PAINTER, {
      prompt: `${boss.beast ? BEAST : STYLE}\n${boss.words}`, seed: boss.seed, image_urls: [jpegUri(pose)], aspect_ratio: '1:1', resolution: '1K', output_format: 'png',
    });
    writeFileSync(picture, await sharp(await download(made.images[0].url)).jpeg({ quality: 92 }).toBuffer());
    console.log(`painted docs/boss-models/${name}.jpg`);
    if (!args.includes('--mesh')) continue; // look at it first
  }
  const mesh = at(`.boss-models/${name}.glb`);
  if (args.includes('--mesh') || !existsSync(mesh)) {
    // No pose_mode: 't-pose' redraws the fists as open hands.
    const made = await fal(MESHER, {
      image_url: jpegUri(readFileSync(picture)), topology: 'triangle', target_polycount: boss.faces, target_formats: ['glb'],
    });
    writeFileSync(mesh, await download(made.model_glb.url));
  }
  await fit(name, boss);
}
