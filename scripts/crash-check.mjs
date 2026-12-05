// The daily crash check: did the game crash for anyone yesterday (UTC)? It reads the loss-replay
// Worker's tallies for that one day and fails (exit 1) on any crash, so the GitHub Actions run
// (.github/workflows/crash-check.yml) fails and GitHub emails about it. The log says only how
// many, since the repository is public: where they happened is on ?losses › Play stats.
// Keys: LOSS_READ_KEY, from the environment, and ITCH_READ_KEY for the itch.io build's Worker
// (checked too when it's set).

import { fileURLToPath } from 'node:url';
import { readTallies, WORKERS } from '../src/tallies.js';

const DAY = 86_400_000;

/** One Worker's crashes on `day`, or { error }. */
async function crashesOn({ fetch, api, key, day }) {
  const res = await fetch(`${api}/tallies?day=${day}`, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  if (!res?.ok) return { error: res ? `the Worker refused the read key (${res.status}).` : 'couldn’t reach the Worker.' };
  return { crashes: readTallies((await res.json()).tallies).count('error') };
}

/**
 * { day, crashes } for the UTC day before `now` (and `itch`, the itch.io build's, with
 * `itchKey`), or { day, error } when a Worker can't be read.
 */
export async function crashCheck({ fetch, key, itchKey = null, now = Date.now() }) {
  const day = new Date(now - DAY).toISOString().slice(0, 10);
  if (!key) return { day, error: 'No read key (LOSS_READ_KEY).' };
  const pages = await crashesOn({ fetch, api: WORKERS.pages, key, day });
  if (pages.error) return { day, error: pages.error[0].toUpperCase() + pages.error.slice(1) };
  if (!itchKey) return { day, crashes: pages.crashes };
  const itch = await crashesOn({ fetch, api: WORKERS.itch, key: itchKey, day });
  if (itch.error) return { day, error: `itch.io: ${itch.error}` };
  return { day, crashes: pages.crashes, itch: itch.crashes };
}

// node scripts/crash-check.mjs
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { day, crashes, itch, error } = await crashCheck({ fetch, key: process.env.LOSS_READ_KEY || null, itchKey: process.env.ITCH_READ_KEY || null });
  if (error) {
    console.log(error);
    process.exit(1);
  }
  const many = (n) => `${n} crash${n === 1 ? '' : 'es'}`;
  if (crashes) console.log(`${many(crashes)} on ${day}: see https://fatihsenel.github.io/crypt-skirmish/?losses (Play stats).`);
  if (itch) console.log(`${many(itch)} on ${day} in the itch.io build.`);
  if (crashes || itch) process.exit(1);
  console.log(`No crashes on ${day}${itch == null ? '' : ', on either site'}.`);
}
