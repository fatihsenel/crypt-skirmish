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

/** Mount interactive Replay Theater controls (timeline scrubber + Fork From Here button) onto #replay-bar. */
export function mountReplayTheater({ onSeek, onFork } = {}) {
  const bar = el('replay-bar');
  if (!bar || el('replay-fork')) return;
  const scrub = document.createElement('input');
  scrub.id = 'replay-scrub';
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = '0';
  scrub.value = '0';
  scrub.title = 'Scrub to any command in this fight';
  scrub.setAttribute('aria-label', 'Replay timeline scrubber');
  scrub.style.cssText = 'width:110px;accent-color:#f0cf7b;cursor:pointer;margin:0 4px';
  scrub.addEventListener('change', () => onSeek?.(Number(scrub.value)));

  const fork = document.createElement('button');
  fork.id = 'replay-fork';
  fork.type = 'button';
  fork.textContent = '⚡ Fork here';
  fork.title = 'Take live control of the fight from this exact turn';
  fork.style.cssText = 'border:1px solid rgba(240,207,123,0.55);background:rgba(240,207,123,0.16);color:#f7e4b2;border-radius:6px;padding:3px 9px;font-size:12px;font-weight:600;cursor:pointer';
  fork.addEventListener('click', () => onFork?.());

  const exitBtn = el('replay-exit');
  if (exitBtn) exitBtn.before(scrub, fork);
  else bar.append(scrub, fork);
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
