// A backup of this browser's saves as a file (the settings' Saves, `ui/saveBackup.js`): every
// `crypt-skirmish:*` key and the campaign's `crypt-skirmish.save`, but never the loss-replay
// read keys. Loading one replaces the game's keys here, so a run moves between browsers,
// devices and sites (itch.io and GitHub Pages keep their storage apart).

const OURS = /^crypt-skirmish[:.]/;
const KEPT = new Set(['crypt-skirmish:loss-key', 'crypt-skirmish:loss-key-itch']); // secrets: never written out, never replaced
export const MAX_BYTES = 5 * 1024 * 1024;

const mine = (key) => OURS.test(key) && !KEPT.has(key);

function keysOf(storage) {
  const out = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k != null && mine(k)) out.push(k);
  }
  return out;
}

/** This browser's saves, as an object to write to a file. */
export function makeBackup(storage, now = new Date()) {
  const keys = {};
  for (const k of keysOf(storage).sort()) keys[k] = storage.getItem(k);
  return { game: 'crypt-skirmish', v: 1, made: now.toISOString(), keys };
}

/** The file's name: crypt-skirmish-saves-YYYY-MM-DD.json, by the local day. */
export function backupName(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `crypt-skirmish-saves-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/**
 * Checks a file's text: { ok: true, backup, count, campaign, made } or { ok: false, why }.
 * Only the game's own keys with string values pass, so a file can't write anything else here.
 */
export function readBackup(text) {
  const no = (why) => ({ ok: false, why });
  if (typeof text !== 'string' || text.length > MAX_BYTES) return no('That file is too big to be a backup.');
  let b;
  try { b = JSON.parse(text); } catch { return no('That file isn’t a Crypt Skirmish backup.'); }
  if (!b || b.game !== 'crypt-skirmish' || !b.keys || typeof b.keys !== 'object' || Array.isArray(b.keys)) {
    return no('That file isn’t a Crypt Skirmish backup.');
  }
  const entries = Object.entries(b.keys);
  if (!entries.length) return no('That backup is empty.');
  if (entries.some(([k, v]) => !mine(k) || typeof v !== 'string')) return no('That backup has been changed and can’t be loaded.');
  const made = new Date(b.made);
  return {
    ok: true,
    backup: { game: b.game, v: b.v, made: b.made, keys: b.keys },
    count: entries.length,
    campaign: 'crypt-skirmish.save' in b.keys || 'crypt-skirmish:endless' in b.keys,
    made: Number.isNaN(made.getTime()) ? null : made,
  };
}

/** Replaces the game's keys in `storage` with the backup's (the read key and other sites' data stay). */
export function restoreBackup(storage, backup) {
  for (const k of keysOf(storage)) storage.removeItem(k);
  for (const [k, v] of Object.entries(backup.keys)) storage.setItem(k, v);
}
