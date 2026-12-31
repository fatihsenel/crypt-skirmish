// The spoken speech bubbles: one file a speaker, public/sounds/lines/<id>.bin, holding every
// line as its own small MP3. A fight fetches only the packs of who's in it, and each line is
// decoded when it's said, so a phone never holds minutes of sound. Made by
// scripts/battle-lines.mjs. Layout: the index's length (4 bytes, little-endian), the index
// (JSON: [line, bytes, seconds] each), then the MP3s in the same order.

/** Every speaker: its pack's name, and its team and code in speech.js. */
export const SPEAKERS = {
  'h-fighter': ['HEROES', 'F'], 'h-barbarian': ['HEROES', 'Z'], 'h-paladin': ['HEROES', 'P'], 'h-ranger': ['HEROES', 'A'],
  'h-monk': ['HEROES', 'M'], 'h-warlock': ['HEROES', 'K'], 'h-wizard': ['HEROES', 'W'], 'h-sorcerer': ['HEROES', 'S'],
  'h-rogue': ['HEROES', 'R'], 'h-cleric': ['HEROES', 'C'], 'h-bard': ['HEROES', 'B'], 'h-druid': ['HEROES', 'D'],
  'm-goblin': ['MONSTERS', 'g'], 'm-orc': ['MONSTERS', 'o'], 'm-hobgoblin': ['MONSTERS', 'H'], 'm-kobold': ['MONSTERS', 'Y'],
  'm-grukk': ['MONSTERS', 'b'], 'm-morvath': ['MONSTERS', 'n'], 'm-ghoul': ['MONSTERS', 'u'], 'm-ghast': ['MONSTERS', 'h'],
  'm-varek': ['MONSTERS', 'w'], 'm-ysolde': ['MONSTERS', 'q'], 'm-wraith': ['MONSTERS', 't'], 'm-knight': ['MONSTERS', 'x'],
  'm-nekhet': ['MONSTERS', 'l'], 'm-gargoyle': ['MONSTERS', 'a'], 'm-tharok': ['MONSTERS', 'v'], 'm-mephit': ['MONSTERS', 'E'],
  'm-wolf': ['MONSTERS', 'O'], 'm-skarnvald': ['MONSTERS', 'V'],
};
const BY_CODE = new Map(Object.entries(SPEAKERS).map(([id, [team, code]]) => [`${team}:${code}`, id]));

/** The pack a unit speaks from, or null (it has no words; the risen dead are skeletons). */
export function packOf(unit) {
  if (unit.name?.startsWith('Risen')) return null;
  return BY_CODE.get(`${unit.team === 'heroes' ? 'HEROES' : 'MONSTERS'}:${unit.code}`) ?? null;
}

/** A pack's bytes → Map of line → { seconds, data }. */
export function readPack(bytes) {
  const all = new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength);
  const size = new DataView(all.buffer, all.byteOffset).getUint32(0, true);
  let at = 4 + size;
  return new Map(JSON.parse(new TextDecoder().decode(all.subarray(4, at))).map(([line, length, seconds]) => {
    const data = all.subarray(at, at += length);
    if (at > all.length) throw new Error('a line pack is cut short');
    return [line, { seconds, data }];
  }));
}

/** [[line, { seconds, data }]] → a pack's bytes. */
export function writePack(lines) {
  const index = new TextEncoder().encode(JSON.stringify(lines.map(([line, c]) => [line, c.data.length, Math.round(c.seconds * 100) / 100])));
  const out = new Uint8Array(4 + index.length + lines.reduce((n, [, c]) => n + c.data.length, 0));
  new DataView(out.buffer).setUint32(0, index.length, true);
  out.set(index, 4);
  let at = 4 + index.length;
  for (const [, c] of lines) {
    out.set(c.data, at);
    at += c.data.length;
  }
  return out;
}
