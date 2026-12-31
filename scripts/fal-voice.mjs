// A line of speech from Eleven v4 on fal.ai, and the ffmpeg pass that trims and levels it.
// Shared by hero-voices.mjs and battle-lines.mjs. Needs ffmpeg and FAL_KEY; behind a proxy Node
// also needs NODE_USE_ENV_PROXY=1.
import { execFileSync, spawnSync } from 'node:child_process';

const MODEL = 'elevenlabs/tts/eleven-v4';
const PRICE = 0.08; // dollars per 1,000 characters, December 2026
const LEVEL = -15.5; // dB, the mean of the recorded clips beside them
const PEAK = 0.8; // the limiter's ceiling, about -2 dB

/** What `texts` cost to speak, as words. */
export function cost(texts) {
  const chars = texts.reduce((n, t) => n + t.length, 0);
  return `${chars} characters, about $${(chars / 1000 * PRICE).toFixed(2)}`;
}

/** The model's content checker turned a line down. */
export class Refused extends Error {}

/** One line from the model, as MP3 bytes. `text` may open with an audio tag, like [warm]. */
export async function speak({ text, voice, seed = 1 }) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('set FAL_KEY to a fal.ai API key');
  for (let go = 1; ; go++) {
    const res = await fetch(`https://fal.run/${MODEL}`, {
      method: 'POST',
      headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice, stability: 0.4, language_code: 'en', seed }),
    });
    if (res.ok) {
      const audio = await fetch((await res.json()).audio.url);
      if (!audio.ok) throw new Error(`${text}: the download answered ${audio.status}`);
      return Buffer.from(await audio.arrayBuffer());
    }
    const why = (await res.text()).slice(0, 300);
    if (why.includes('content_policy_violation')) throw new Refused(text);
    if (go === 4 || (res.status !== 429 && res.status < 500)) throw new Error(`${text}: ${res.status} ${why}`);
    await new Promise((ok) => setTimeout(ok, 2000 * go)); // too many at once, or a hiccup
  }
}

/**
 * Cut the silence off both ends, bring it to the clips' level and write a small mono MP3;
 * returns its seconds. `effect`: ffmpeg filters to run first (a deeper voice, an echo).
 */
export function master(from, to, { effect = '', bitrate = '64k' } = {}) {
  const cut = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02';
  const shape = `${effect ? `${effect},` : ''}${cut},areverse,${cut},areverse`;
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', from, '-af', `${shape},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(stderr)?.[1]);
  if (!Number.isFinite(mean)) throw new Error(`${from}: no sound in it`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from,
    '-af', `${shape},volume=${LEVEL - mean}dB,alimiter=limit=${PEAK}:level=false`,
    '-ac', '1', '-ar', '32000', '-b:a', bitrate, '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', to]);
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', to], { encoding: 'utf8' }));
}
