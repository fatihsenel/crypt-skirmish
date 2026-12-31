// Draws a monster's figure in pen and wash for the bestiary, in the page that
// scripts/bestiary-plates.mjs opens on the dev server. The figure is rendered twice, lit and by
// its normals: the lines come from the normals' jumps and the outline, the hatching from how dark
// the light leaves it, and the wash is its own colours thinned toward sepia. No paper: the
// drawing is see-through and lies on the page's parchment.

import * as THREE from 'three';
import { buildGltfModel, gltfSpec, loadModels } from '../src/render/gltfModels.js';
import { buildModel } from '../src/render/models.js';
import { preloadDungeon } from '../src/render/dungeonKit.js';
import { framing } from '../src/render/portraits.js';
import { createUnit } from '../src/game/units.js';

const N = 1280; // drawn at twice the size it's saved at
const INK = [43, 26, 16];
const SEPIA = [150, 104, 58];

const canvas = document.createElement('canvas');
canvas.width = canvas.height = N;
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setClearColor(0x000000, 0);
const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 60);

function pixels() {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0);
  return ctx.getImageData(0, 0, N, N).data;
}

/** The drawn part of the frame, in pixels. */
function bounds(d) {
  let [x0, y0, x1, y1] = [N, N, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (d[(y * N + x) * 4 + 3] < 20) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a))); // from a to b, either way round
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(0, 1, x - ix), fy = smooth(0, 1, y - iy);
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const low = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + low * fy;
}

/** Pen and wash from the lit picture `lit` and the normals `nor`; `k` is the pen's width. */
function draw(lit, nor, k) {
  const out = new ImageData(N, N);
  const at = (x, y) => (Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4;
  const o = Math.max(1, Math.round(k * 1.6));
  const gap = 8 * k;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = Math.round(x + (noise(x / 26, y / 26) - 0.5) * 5 * k); // the hand wanders a little
    const wy = Math.round(y + (noise(x / 26 + 40, y / 26) - 0.5) * 5 * k);
    const [l, r, u, b] = [at(wx - o, wy), at(wx + o, wy), at(wx, wy - o), at(wx, wy + o)];
    let e = 0, tone = 0;
    for (let c = 0; c < 3; c++) {
      e += Math.abs(nor[l + c] - nor[r + c]) + Math.abs(nor[u + c] - nor[b + c]);
      tone += Math.abs(lit[l + c] - lit[r + c]) + Math.abs(lit[u + c] - lit[b + c]);
    }
    const rim = Math.max(Math.abs(nor[l + 3] - nor[r + 3]), Math.abs(nor[u + 3] - nor[b + 3])) / 255;
    const press = 0.7 + 0.3 * noise(x / 60, y / 60); // heavier here, lighter there
    const line = Math.max(smooth(0.35, 0.8, rim), smooth(100, 280, e) * 0.95, smooth(110, 260, tone) * 0.75) * press;
    const i = at(x, y);
    const a = lit[i + 3] / 255;
    let [cr, cg, cb] = a > 0.02 ? [lit[i], lit[i + 1], lit[i + 2]] : [0, 0, 0];
    const lum = (cr * 0.3 + cg * 0.59 + cb * 0.11) / 255;
    const j = noise(x / 50, y / 50) * 4 * k;
    const wave = (v) => smooth(0.45, 0.8, Math.abs((((v + j) / gap) % 1 + 1) % 1 - 0.5) * 2);
    const hatch = a * Math.max(wave(x + y) * (1 - smooth(0.16, 0.36, lum)), wave(x - y) * (1 - smooth(0.06, 0.16, lum))) * 0.75;
    const ink = Math.min(1, Math.max(line, hatch));
    // The wash: the figure's own colour, thinned, pooling where it's dark.
    const grey = lum * 255;
    const mix = (c, s) => (grey + (c - grey) * 0.9) * 0.72 + s * 0.28;
    [cr, cg, cb] = [mix(cr, SEPIA[0]), mix(cg, SEPIA[1]), mix(cb, SEPIA[2])];
    const wash = a * (0.2 + 0.62 * smooth(0.95, 0.15, lum) + 0.2 * (noise(x / 90, y / 90) - 0.5));
    const alpha = ink + wash * (1 - ink);
    const part = alpha ? ink / alpha : 0;
    out.data[i] = INK[0] * part + cr * (1 - part);
    out.data[i + 1] = INK[1] * part + cg * (1 - part);
    out.data[i + 2] = INK[2] * part + cb * (1 - part);
    out.data[i + 3] = alpha * 255;
  }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  c.getContext('2d').putImageData(out, 0, 0);
  return c;
}

function save(c, size, box = { x: 0, y: 0, w: N, h: N }) {
  const s = document.createElement('canvas');
  const k = size / Math.max(box.w, box.h);
  s.width = Math.round(box.w * k);
  s.height = Math.round(box.h * k);
  const ctx = s.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, s.width, s.height);
  return s.toDataURL('image/webp', 0.78).split(',')[1];
}

/** `code`'s two drawings, as base64 WebP: { plate, small }. */
export async function plates(code) {
  await preloadDungeon(); // the mimic is the kit's chest
  const u = createUnit(code, 0, 0);
  const spec = gltfSpec(u);
  if (spec) await loadModels([spec.file]);
  const model = (spec && buildGltfModel(u)) ?? buildModel(u);
  if (spec && !model.gltf) throw new Error(`${spec.file}.glb didn't load`);
  model.gltf?.update(0.6, false);
  if (code === 'm') {
    model.head.rotation.x = 0.55; // mid bite, or it's only a chest
    model.idle?.(0);
  }
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff0d8, 3.2);
  key.position.set(-2.2, 3, 2.4);
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x4a3c34, 1.25), key);
  const holder = new THREE.Group();
  holder.add(model.root);
  holder.rotation.y = spec?.quadruped ? -0.75 : -0.5;
  scene.add(holder);
  scene.traverse((o) => { // solid, so a ghost has lines too
    for (const m of [o.material ?? []].flat()) Object.assign(m, { transparent: false, opacity: 1, depthWrite: true });
  });
  const normals = new THREE.MeshNormalMaterial();
  const shoot = (view, k) => {
    camera.clearViewOffset();
    if (view) camera.setViewOffset(N, N, view.x, view.y, view.s, view.s);
    R.render(scene, camera);
    const lit = pixels();
    if (!k) return lit;
    scene.overrideMaterial = normals;
    R.render(scene, camera);
    scene.overrideMaterial = null;
    return draw(lit, pixels(), k);
  };
  const look = (mid, tall) => {
    const dist = tall / 2 / Math.tan(THREE.MathUtils.degToRad(11));
    camera.position.set(0, mid + tall * 0.12, dist);
    camera.lookAt(0, mid, 0);
  };
  // The whole figure, found in a loose frame and then filling it.
  look(model.height / 2, model.height * 3.2);
  const b = bounds(shoot(null));
  const s = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 1.06;
  const drawn = shoot({ x: (b.x0 + b.x1 - s) / 2, y: (b.y0 + b.y1 - s) / 2, s }, 2.1);
  const w = Math.min(N, ((b.x1 - b.x0) / s) * N + N * 0.06), h = Math.min(N, ((b.y1 - b.y0) / s) * N + N * 0.06);
  const plate = save(drawn, 560, { x: (N - w) / 2, y: (N - h) / 2, w, h });
  // Head and shoulders for the index, or all of a small or four-legged one.
  const { from, to, whole } = framing(model.height, spec?.quadruped || code === 'i');
  if (!whole) look((from + to) / 2, (to - from) * 1.12);
  const small = save(shoot(whole ? { x: (b.x0 + b.x1 - s) / 2, y: (b.y0 + b.y1 - s) / 2, s } : null, 4), 160);
  return { plate, small };
}
window.plates = plates;
