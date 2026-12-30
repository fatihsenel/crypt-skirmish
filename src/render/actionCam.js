// Dynamic 3D Action Cam & Slow-Mo Kill-Cam Director (lazy-loaded by src/main.js).
// Swoops into a dramatic close-up with subtle slow-motion on Nat 20 Crits, Stagger Breaks,
// Overkill Cleaves, Synchro Bursts, Phylactery Shatters, and Final Blows.

import '../styles/actionCam.css';
import { calm, playback, keepAwake } from './tween.js';

const KEY = 'crypt-skirmish:action-cam';

export function isActionCamOn() {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setActionCamOn(on) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, on ? '1' : '0');
  } catch { /* private mode */ }
  return Boolean(on);
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

export function createActionCam({ stage, photo = () => false } = {}) {
  let active = null;
  let bars = null;
  let callout = null;

  function ensureBars() {
    if (bars || typeof document === 'undefined') return;
    bars = document.createElement('div');
    bars.id = 'action-cam-bars';
    bars.className = 'ac-bars';
    bars.setAttribute('aria-hidden', 'true');
    bars.innerHTML = '<div class="ac-bar top"></div><div class="ac-callout"></div><div class="ac-bar bottom"></div>';
    callout = bars.querySelector('.ac-callout');
    document.body.append(bars);
  }

  function cancel() {
    if (!active) return;
    const a = active;
    active = null;
    if (a.raf) cancelAnimationFrame(a.raf);
    playback.rate = a.savedRate;
    if (bars) bars.classList.remove('active');
    stage.controls.target.set(a.baseTarget.x, a.baseTarget.y, a.baseTarget.z);
    stage.camera.position.set(a.basePos.x, a.basePos.y, a.basePos.z);
    stage.camera.zoom = a.baseZoom;
    stage.camera.updateProjectionMatrix();
    stage.camera.lookAt(stage.controls.target);
    keepAwake(120);
  }

  function trigger({ x, z, label = 'CRITICAL HIT!', accent = '#f0cf7b', slowMo = 0.4, holdMs = 480, zoomBoost = 1.45 } = {}) {
    if (!stage?.camera || !stage?.controls) return false;
    if (!isActionCamOn() || calm() || photo() || active) return false;
    if (typeof x !== 'number' || typeof z !== 'number') return false;

    ensureBars();
    if (callout) {
      callout.textContent = label;
      callout.style.borderColor = accent;
      callout.style.color = '#fff4d8';
    }
    if (bars) bars.classList.add('active');

    const baseTarget = { x: stage.controls.target.x, y: stage.controls.target.y, z: stage.controls.target.z };
    const basePos = { x: stage.camera.position.x, y: stage.camera.position.y, z: stage.camera.position.z };
    const offset = { x: basePos.x - baseTarget.x, y: basePos.y - baseTarget.y, z: basePos.z - baseTarget.z };
    const baseZoom = stage.camera.zoom;
    const goalZoom = Math.min(stage.controls.maxZoom ?? 2.5, Math.max(baseZoom * zoomBoost, 1.55));
    const savedRate = playback.rate;

    const inMs = 230;
    const outMs = 260;
    const totalMs = inMs + holdMs + outMs;
    const start = performance.now();

    const state = { baseTarget, basePos, baseZoom, savedRate, raf: 0 };
    active = state;
    playback.rate = Math.min(savedRate, slowMo);
    keepAwake(totalMs + 200);

    const abortOnUser = () => cancel();
    stage.dom?.addEventListener('pointerdown', abortOnUser, { once: true });
    stage.dom?.addEventListener('wheel', abortOnUser, { once: true, passive: true });

    const step = (now) => {
      if (active !== state) return;
      const elapsed = now - start;
      let k;
      if (elapsed < inMs) {
        k = easeInOut(elapsed / inMs);
      } else if (elapsed < inMs + holdMs) {
        k = 1;
      } else if (elapsed < totalMs) {
        k = 1 - easeInOut((elapsed - inMs - holdMs) / outMs);
        playback.rate = savedRate;
      } else {
        stage.dom?.removeEventListener('pointerdown', abortOnUser);
        stage.dom?.removeEventListener('wheel', abortOnUser);
        cancel();
        return;
      }

      // Slight dramatic orbital swing (+0.22 rad) during the close-up
      const yaw = 0.22 * k;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const rx = offset.x * cos - offset.z * sin;
      const rz = offset.x * sin + offset.z * cos;

      const tx = baseTarget.x + (x - baseTarget.x) * k;
      const tz = baseTarget.z + (z - baseTarget.z) * k;
      stage.controls.target.set(tx, baseTarget.y, tz);
      stage.camera.position.set(tx + rx, baseTarget.y + offset.y * (1 - 0.12 * k), tz + rz);
      stage.camera.zoom = baseZoom + (goalZoom - baseZoom) * k;
      stage.camera.updateProjectionMatrix();
      stage.camera.lookAt(stage.controls.target);
      keepAwake(100);
      state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
    return true;
  }

  return { trigger, cancel, isActive: () => !!active };
}
