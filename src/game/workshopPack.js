// Steam Workshop & Shareable `.cryptmap` Pack format for Dungeon Forge arenas.
// Pure JSON pack serializer/validator so players can share arenas via files or Steam Workshop UGC.

import { encodeCryptCode, decodeCryptCode, validateBlueprint } from './dungeonForge.js';

export const CRYPTMAP_FORMAT = 'crypt-skirmish-map-pack';
export const CRYPTMAP_VERSION = 1;

/** Serialize a validated Dungeon Forge blueprint into a portable `.cryptmap` JSON pack. */
export function serializeCryptMapPack(bp, { author = 'Wanderer', tags = ['Tactical', 'Arena'] } = {}) {
  const check = validateBlueprint(bp);
  if (!check.ok) throw new Error(check.errors[0] || 'Invalid arena blueprint');
  return JSON.stringify(
    {
      format: CRYPTMAP_FORMAT,
      version: CRYPTMAP_VERSION,
      name: String(bp.name || 'Custom Crypt').slice(0, 48),
      author: String(author || 'Wanderer').slice(0, 24),
      partyLevel: Number(bp.partyLevel || 3),
      weather: bp.weather || 'none',
      tags: Array.isArray(tags) ? tags.slice(0, 5) : ['Tactical'],
      code: encodeCryptCode(bp),
      exportedAt: new Date().toISOString(),
    },
    null,
    2,
  );
}

/** Parse and validate a `.cryptmap` JSON string back into a runnable blueprint + pack metadata. */
export function parseCryptMapPack(raw) {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || obj.format !== CRYPTMAP_FORMAT || typeof obj.code !== 'string') {
      return { ok: false, error: 'Not a valid .cryptmap file.' };
    }
    const bp = decodeCryptCode(obj.code);
    if (!bp) return { ok: false, error: 'Corrupted arena code inside .cryptmap pack.' };
    const check = validateBlueprint(bp);
    if (!check.ok) return { ok: false, error: check.errors[0] || 'Invalid arena layout.' };
    return {
      ok: true,
      bp,
      meta: {
        name: String(obj.name || bp.name || 'Custom Crypt'),
        author: String(obj.author || 'Wanderer'),
        tags: Array.isArray(obj.tags) ? obj.tags : [],
        version: Number(obj.version || 1),
      },
    };
  } catch {
    return { ok: false, error: 'Could not read .cryptmap JSON.' };
  }
}

/** Safe lowercase filename slug for downloading `.cryptmap` packs. */
export function cryptMapFilename(name) {
  const slug = String(name || 'custom-crypt')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'custom-crypt';
  return `${slug}.cryptmap`;
}
