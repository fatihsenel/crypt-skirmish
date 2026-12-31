// Generates a Steamworks Achievements VDF manifest (`docs/steam-achievements.vdf`) from
// `ACHIEVEMENTS` + `EXTRA_ACHIEVEMENTS` so every in-game achievement maps 1:1 on Steam.

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ACHIEVEMENTS } from '../src/game/achievements.js';
import '../src/game/extraAchievements.js';
import { toSteamAchievementId } from '../src/steam/bridge.js';

const esc = (s) => String(s ?? '').replace(/"/g, '\\"');
const lines = ['"lang"', '{', '  "english"', '  {', '    "Tokens"', '    {'];
for (const a of ACHIEVEMENTS) {
  const api = toSteamAchievementId(a.id);
  lines.push(`      "${api}_NAME" "${esc(a.name)}"`);
  lines.push(`      "${api}_DESC" "${esc(a.desc)}"`);
}
lines.push('    }', '  }', '}', '');

const out = resolve('docs/steam-achievements.vdf');
writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`steam-achievements-vdf: wrote ${ACHIEVEMENTS.length} achievements to docs/steam-achievements.vdf`);
