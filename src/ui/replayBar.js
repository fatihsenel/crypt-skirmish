// The replay bar while a finished fight plays back: pause, next turn, speed and the keys for
// them. `r` is the replay in progress (see startReplay in main.js), `round` the fight's round.

import { playback } from '../render/tween.js';
import { sfx } from '../audio/sfx.js';

export const REPLAY_SPEEDS = [1, 2, 4];

const el = (id) => document.getElementById(id);

/** How fast the replay plays: 1 when there is none. */
export const replayRate = (r) => (r ? REPLAY_SPEEDS[r.speed] : 1);

/** Resolves at once, or when a paused replay is played again. */
export function replayGate(r) {
  if (!r?.paused) return Promise.resolve();
  return new Promise((resolve) => { r.wake = resolve; });
}

export function replayLabel(r, round) {
  if (!r) return;
  el('replay-label').textContent = r.over ? `Replay · ${r.rec.result === 'victory' ? 'won' : 'lost'} in round ${round}` : `Replay · round ${Math.max(1, round)}`;
  const pause = el('replay-pause');
  pause.classList.toggle('paused', r.paused || r.over);
  pause.setAttribute('aria-label', r.paused ? 'Play' : 'Pause');
  pause.disabled = r.over;
  replayProgress(r);
  el('replay-step').disabled = !r.paused || r.over;
  el('replay-play').hidden = !r.link;
  el('replay-speed').textContent = `${REPLAY_SPEEDS[r.speed]}×`;
  const scrub = el('replay-scrub');
  if (scrub && r.log) {
    scrub.max = String(Math.max(0, r.log.length));
    scrub.value = String(Math.min(r.at ?? 0, r.log.length));
  }
  const fork = el('replay-fork');
  if (fork) fork.disabled = !!r.over;
}

/** Update the live WebM recording toggle button on #replay-bar. */
export function setReplayRecording(active, secs = 0) {
  const btn = el('replay-rec');
  if (!btn) return;
  btn.classList.toggle('recording', !!active);
  btn.textContent = active ? `⏹ Stop (${secs.toFixed(1)}s)` : '⏺ WebM';
  btn.setAttribute('aria-pressed', String(!!active));
}

/** Mount interactive Replay Theater controls (scrubber, Reel, WebM Export & Fork) onto #replay-bar. */
export function mountReplayTheater({ onSeek, onFork, onReel, onRecord } = {}) {
  const bar = el('replay-bar');
  if (!bar || el('replay-fork')) return;
  bar.classList.add('replay-theater');

  const scrubWrap = document.createElement('div');
  scrubWrap.className = 'replay-scrub-row';
  const scrub = document.createElement('input');
  scrub.id = 'replay-scrub';
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = '0';
  scrub.value = '0';
  scrub.title = 'Scrub to any command in this fight';
  scrub.setAttribute('aria-label', 'Replay timeline scrubber');
  scrub.addEventListener('change', () => onSeek?.(Number(scrub.value)));
  scrubWrap.append(scrub);

  const track = bar.querySelector('.replay-track');
  if (track) track.after(scrubWrap);
  else bar.append(scrubWrap);

  const tools = document.createElement('div');
  tools.className = 'replay-tools';

  const reel = document.createElement('button');
  reel.id = 'replay-reel';
  reel.type = 'button';
  reel.className = 'rt-pill rt-reel';
  reel.textContent = '🎬 Reel';
  reel.title = 'Open Auto-Director Highlight Reel Studio';
  reel.addEventListener('click', () => onReel?.(reel));

  const rec = document.createElement('button');
  rec.id = 'replay-rec';
  rec.type = 'button';
  rec.className = 'rt-pill rt-rec';
  rec.textContent = '⏺ WebM';
  rec.setAttribute('aria-pressed', 'false');
  rec.title = 'Record & download a 30fps WebM highlight clip of this replay';
  rec.addEventListener('click', () => onRecord?.(rec));

  const fork = document.createElement('button');
  fork.id = 'replay-fork';
  fork.type = 'button';
  fork.className = 'rt-pill rt-fork';
  fork.textContent = '⚡ Fork';
  fork.title = 'Take live control of the fight from this exact turn';
  fork.addEventListener('click', () => onFork?.());

  tools.append(reel, rec, fork);

  const controls = bar.querySelector('.replay-controls');
  const exitBtn = el('replay-exit');
  if (controls && exitBtn) {
    controls.after(tools);
    tools.append(exitBtn);
  } else {
    bar.append(tools);
  }
}

/** The line under the label: how much of the fight's record has played. */
export function replayProgress(r) {
  const fill = el('replay-fill');
  if (!r || !fill) return;
  const part = r.over ? 1 : r.log?.length ? Math.min(1, r.at / r.log.length) : 0;
  fill.style.transform = `scaleX(${part})`;
}

/** Pause or play on; with `stepTurn`, play to the start of the next turn and pause there. */
export function replayPlay(r, round, stepTurn = false) {
  if (!r || r.over) return;
  sfx.ui();
  r.paused = stepTurn ? false : !r.paused;
  r.stepTurn = stepTurn;
  if (!r.paused) {
    const wake = r.wake;
    r.wake = null;
    wake?.();
  }
  replayLabel(r, round);
}

/** The next speed up (`by` 1), down (-1), or round to the slowest again (`wrap`). */
export function replaySpeed(r, round, by = 1, wrap = false) {
  if (!r) return;
  const speed = wrap ? (r.speed + by) % REPLAY_SPEEDS.length : Math.min(REPLAY_SPEEDS.length - 1, Math.max(0, r.speed + by));
  if (speed === r.speed) return;
  sfx.ui();
  r.speed = speed;
  playback.rate = replayRate(r);
  replayLabel(r, round);
}

/** The replay's keys: Space pause, → next turn, + and − speed, Esc `exit`. True if handled. */
export function replayKey(r, ev, round, exit) {
  if (ev.code === 'Space' || ev.code === 'KeyK') {
    if (ev.target instanceof HTMLButtonElement) return true; // the focused button takes it
    ev.preventDefault();
    replayPlay(r, round);
  } else if (ev.code === 'ArrowRight') {
    ev.preventDefault();
    replayPlay(r, round, true);
  } else if (ev.key === '+' || ev.key === '=' || ev.key === '-' || ev.key === '_') {
    replaySpeed(r, round, ev.key === '+' || ev.key === '=' ? 1 : -1);
  } else if (ev.code === 'Escape') {
    sfx.ui();
    exit();
  } else return false;
  return true;
}
