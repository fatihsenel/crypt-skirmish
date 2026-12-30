// Custom Dungeon Forge & Shareable CRYPT- Encounter Codes.
// Pure standalone module (no dice.js import to keep title bundle at 80 kB).

export const FORGE_W = 13;
export const FORGE_H = 9;
export const FORGE_LEVEL_ID = 'forge-custom';

const STORE_KEY = 'crypt-skirmish:forge-maps';

export const FORGE_PALETTE = [
  {
    group: 'Terrain',
    items: [
      { ch: '.', label: 'Floor', short: '·' },
      { ch: '#', label: 'Wall', short: '#' },
      { ch: '~', label: 'Water', short: '~' },
      { ch: '_', label: 'Chasm', short: '_' },
      { ch: '^', label: 'Trap', short: '^' },
      { ch: '+', label: 'Door', short: '+' },
      { ch: '>', label: 'Stairs', short: '>' },
    ],
  },
  {
    group: 'Props',
    items: [
      { ch: '&', label: 'Barrel', short: '&' },
      { ch: '=', label: 'Crate', short: '=' },
      { ch: '|', label: 'Column', short: '|' },
      { ch: '*', label: 'Brazier', short: '*' },
      { ch: '$', label: 'Chest', short: '$' },
    ],
  },
  {
    group: 'Heroes',
    items: [
      { ch: 'F', label: 'Fighter', short: 'F' },
      { ch: 'W', label: 'Wizard', short: 'W' },
      { ch: 'R', label: 'Rogue', short: 'R' },
      { ch: 'C', label: 'Cleric', short: 'C' },
    ],
  },
  {
    group: 'Monsters',
    items: [
      { ch: 'g', label: 'Goblin', short: 'g' },
      { ch: 's', label: 'Skeleton', short: 's' },
      { ch: 'o', label: 'Orc', short: 'o' },
      { ch: 'h', label: 'Hobgoblin', short: 'h' },
      { ch: 'f', label: 'Fanatic', short: 'f' },
      { ch: 'u', label: 'Ghoul', short: 'u' },
      { ch: 'G', label: 'Gargoyle', short: 'G' },
      { ch: 'n', label: 'Necromancer', short: 'n' },
    ],
  },
];

export const HERO_CHARS = new Set(['F', 'W', 'R', 'C']);
export const MONSTER_CHARS = new Set(['g', 's', 'o', 'h', 'f', 'u', 'G', 'n']);
export const ALLOWED_TILES = new Set(FORGE_PALETTE.flatMap((g) => g.items.map((i) => i.ch)));

const TEMPLATES = {
  skirmish: {
    name: 'Crypt Arena',
    partyLevel: 4,
    weather: 'none',
    rows: [
      '#############',
      '#....|...|..#',
      '#.F..&...g.$#',
      '#.W..*...o..#',
      '#.R.....g...#',
      '#.C..&...s..#',
      '#....|...|..#',
      '#..........>#',
      '#############',
    ],
  },
  flooded: {
    name: 'Flooded Cistern',
    partyLevel: 4,
    weather: 'rain',
    rows: [
      '#############',
      '#...~~~~~...#',
      '#.F.~~*~~.g.#',
      '#.W.~~~~~..f#',
      '#.R.~~.~~.g.#',
      '#.C.~~~~~..$#',
      '#...~~~~~...#',
      '#..&......&>#',
      '#############',
    ],
  },
  chasm: {
    name: 'Abyssal Span',
    partyLevel: 5,
    weather: 'ashfall',
    rows: [
      '#############',
      '#..__...__..#',
      '#.F__...__h.#',
      '#.W..*.*..h.#',
      '#.R.......o.#',
      '#.C__...__g.#',
      '#..__...__.$#',
      '#..........>#',
      '#############',
    ],
  },
  blank: {
    name: 'Blank Chamber',
    partyLevel: 4,
    weather: 'none',
    rows: [
      '#############',
      '#...........#',
      '#.F.........#',
      '#.W.......g.#',
      '#.R.........#',
      '#.C.........#',
      '#...........#',
      '#...........#',
      '#############',
    ],
  },
};

export function starterBlueprint(kind = 'skirmish') {
  const t = TEMPLATES[kind] ?? TEMPLATES.skirmish;
  return {
    id: `forge-${kind}`,
    name: t.name,
    partyLevel: t.partyLevel,
    weather: t.weather,
    rows: [...t.rows],
  };
}

/** Paint tile (x, z) with character `ch`. Perimeter walls stay sealed; heroes remain unique. */
export function paintTile(rows, x, z, ch) {
  if (!ALLOWED_TILES.has(ch)) return rows;
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  if (x <= 0 || z <= 0 || x >= w - 1 || z >= h - 1) return rows;
  return rows.map((row, rz) => {
    let chars = [...row];
    if (HERO_CHARS.has(ch)) chars = chars.map((c) => (c === ch ? '.' : c));
    if (rz === z) chars[x] = ch;
    return chars.join('');
  });
}

/** Validate blueprint dimensions, outer wall perimeter, allowed symbols, heroes & monsters. */
export function validateBlueprint(bp) {
  const errors = [];
  const rows = bp?.rows;
  if (!Array.isArray(rows) || rows.length !== FORGE_H) {
    return { ok: false, errors: [`Map must have ${FORGE_H} rows.`], heroCount: 0, monsterCount: 0 };
  }
  let heroCount = 0;
  let monsterCount = 0;
  for (let z = 0; z < rows.length; z++) {
    const row = rows[z];
    if (typeof row !== 'string' || row.length !== FORGE_W) {
      errors.push(`Row ${z + 1} must be ${FORGE_W} tiles wide.`);
      continue;
    }
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (!ALLOWED_TILES.has(ch)) errors.push(`Invalid tile "${ch}" at (${x},${z}).`);
      if ((z === 0 || z === FORGE_H - 1 || x === 0 || x === FORGE_W - 1) && ch !== '#') {
        errors.push('Outer border must remain walls (#).');
      }
      if (HERO_CHARS.has(ch)) heroCount++;
      if (MONSTER_CHARS.has(ch)) monsterCount++;
    }
  }
  if (heroCount < 1) errors.push('Place at least 1 hero (F, W, R, or C).');
  if (monsterCount < 1) errors.push('Place at least 1 monster.');
  return { ok: errors.length === 0, errors: [...new Set(errors)], heroCount, monsterCount };
}

/** Convert a validated blueprint into a Game-compatible level object. */
export function blueprintToLevel(bp) {
  const chestCount = bp.rows.join('').split('').filter((c) => c === '$').length;
  return {
    id: FORGE_LEVEL_ID,
    name: String(bp.name || 'Custom Crypt').slice(0, 28),
    intro: 'A forged chamber of your own making.',
    rows: [...bp.rows],
    loot: Array.from({ length: Math.max(1, chestCount) }, () => ['potion']),
    forgeMeta: {
      partyLevel: Math.max(3, Math.min(8, Number(bp.partyLevel) || 4)),
      weather: bp.weather || 'none',
    },
  };
}

function rleEncode(str) {
  let out = '';
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    let n = 1;
    while (i + n < str.length && str[i + n] === ch) n++;
    out += n > 2 ? `${n}${ch}` : ch.repeat(n);
    i += n;
  }
  return out;
}

function rleDecode(str) {
  let out = '';
  let num = '';
  for (const ch of str) {
    if (ch >= '0' && ch <= '9') {
      num += ch;
    } else {
      const count = num ? Math.min(200, Number(num)) : 1;
      out += ch.repeat(count);
      num = '';
    }
  }
  return out;
}

/** Encode a blueprint into a compact shareable CRYPT-... code. */
export function encodeCryptCode(bp) {
  const inner = bp.rows.slice(1, FORGE_H - 1).map((r) => r.slice(1, FORGE_W - 1)).join('');
  const payload = {
    v: 1,
    n: String(bp.name || 'Custom Crypt').slice(0, 28),
    l: Math.max(3, Math.min(8, Number(bp.partyLevel) || 4)),
    w: bp.weather || 'none',
    r: rleEncode(inner),
  };
  const json = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `CRYPT-${b64}`;
}

/** Decode and strictly validate a CRYPT-... encounter code, or return null. */
export function decodeCryptCode(code = '') {
  const clean = String(code).trim();
  if (!clean.startsWith('CRYPT-')) return null;
  try {
    const raw = clean.slice(6).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const json = decodeURIComponent(escape(atob(pad)));
    const obj = JSON.parse(json);
    if (!obj || obj.v !== 1 || typeof obj.r !== 'string') return null;
    const inner = rleDecode(obj.r);
    const iw = FORGE_W - 2;
    const ih = FORGE_H - 2;
    if (inner.length !== iw * ih) return null;
    const wall = '#'.repeat(FORGE_W);
    const rows = [wall];
    for (let z = 0; z < ih; z++) {
      rows.push(`#${inner.slice(z * iw, (z + 1) * iw)}#`);
    }
    rows.push(wall);
    const bp = {
      id: `imp-${Date.now().toString(36)}`,
      name: String(obj.n || 'Shared Crypt').slice(0, 28),
      partyLevel: Math.max(3, Math.min(8, Number(obj.l) || 4)),
      weather: typeof obj.w === 'string' ? obj.w : 'none',
      rows,
    };
    return validateBlueprint(bp).ok ? bp : null;
  } catch {
    return null;
  }
}

export function loadBlueprints() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveBlueprint(bp) {
  const name = String(bp.name || 'Custom Crypt').slice(0, 28);
  const next = loadBlueprints().filter((m) => m.name !== name);
  next.unshift({
    id: `map-${Date.now().toString(36)}`,
    name,
    partyLevel: Math.max(3, Math.min(8, Number(bp.partyLevel) || 4)),
    weather: bp.weather || 'none',
    rows: [...bp.rows],
    at: Date.now(),
  });
  const trimmed = next.slice(0, 8);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(trimmed));
  } catch { /* private mode */ }
  return trimmed;
}

export function deleteBlueprint(id) {
  const next = loadBlueprints().filter((m) => m.id !== id);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
  return next;
}
