// Portraits for the turn order: each kind of figure drawn once, head and shoulders (the whole
// body for the small and the four-legged), on a transparent ground, by a renderer of its own
// that is thrown away after each batch, so the board's renderer and lights never change. The
// HUD asks `portraits.get(unit)` and draws the class icon until the picture is ready; `onReady`
// redraws it then. Pictures are kept by kind for the visit (`keyOf`).

import * as THREE from 'three';
import { buildGltfModel, gltfSpec, modelsSettled } from './gltfModels.js';
import { buildModel } from './models.js';

const SIZE = 112; // drawn at about 2× the bar's 28-56 px circles
const done = new Map(); // key -> data URL
const queued = new Map(); // key -> unit
const failed = new Set(); // kinds that couldn't be drawn: the icon for good
let timer = 0;

/** A figure's kind: its code, and the Risen skeleton apart from the plain one. */
export const keyOf = (u) => `${u.code}${u.code === 's' && u.name?.startsWith('Risen') ? '+' : ''}`;

/** How a portrait frames the figure: the top part of its height for the tall, all of it else. */
export function framing(height, quadruped) {
  const whole = quadruped || height < 0.9;
  const from = whole ? 0 : height * 0.42;
  return { from, to: height * (whole ? 1.02 : 1.1), whole };
}

let session = null; // { R, canvas, scene, camera } kept open while draining queued portraits

function openSession() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  let R;
  try {
    R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.15;
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x30243a, 1.6));
  const key = new THREE.DirectionalLight(0xffd9a0, 2.6);
  key.position.set(1.6, 2.4, 2.2);
  const rim = new THREE.DirectionalLight(0x9db8ff, 2.2);
  rim.position.set(-2, 1.6, -1.8);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  return { R, canvas, scene, camera };
}

function closeSession() {
  if (!session) return;
  session.R.dispose();
  session.R.forceContextLoss();
  session = null;
}

/** Draws one queued portrait per frame so entering a room never stalls the main thread. */
function drainOne() {
  timer = 0;
  const next = queued.entries().next().value;
  if (!next) {
    closeSession();
    return;
  }
  const [k, u] = next;
  queued.delete(k);
  if (!session) {
    session = openSession();
    if (!session) {
      failed.add(k);
      for (const [rem] of queued) failed.add(rem);
      queued.clear();
      return;
    }
  }
  const { R, canvas, scene, camera } = session;
  try {
    const spec = gltfSpec(u);
    const model = buildGltfModel(u) ?? buildModel(u); // a .glb that failed: the built-in figure
    model.gltf?.update(0.6, false); // into its idle pose
    const holder = new THREE.Group();
    holder.add(model.root);
    holder.rotation.y = u.team === 'heroes' ? 0.42 : -0.42; // a three-quarter view
    scene.add(holder);
    holder.updateMatrixWorld(true);
    const { from, to, whole } = framing(model.height, spec?.quadruped);
    const mid = (from + to) / 2;
    const half = (to - from) / 2;
    const dist = (half / Math.tan(THREE.MathUtils.degToRad(13))) * (whole ? 1.05 : 1.08);
    camera.position.set(0, mid + half * 0.25, dist);
    camera.lookAt(0, mid, 0);
    R.clear();
    R.render(scene, camera);
    done.set(k, canvas.toDataURL('image/png'));
    scene.remove(holder);
    portraits.onReady?.();
  } catch (err) {
    failed.add(k);
    console.warn('No portrait for', k, err);
  }
  if (queued.size) timer = requestAnimationFrame(drainOne);
  else closeSession();
}

export const portraits = {
  onReady: null,
  /** The unit's picture as a data URL, or null for now (it's drawn soon after). */
  get(u) {
    if (!u?.code) return null;
    const k = keyOf(u);
    const url = done.get(k);
    if (url || failed.has(k)) return url ?? null;
    const spec = gltfSpec(u);
    if (spec && !modelsSettled([spec.file])) return null; // loading: the next redraw asks again
    if (!queued.has(k)) queued.set(k, u);
    if (!timer) timer = setTimeout(drainOne, 80);
    return null;
  },
};
