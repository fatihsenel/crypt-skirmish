// The fight's map, drawn as it ends in a win (drawn only): while the camera looks down on the
// room (camera.js `overview`), each hero's walk is inked across the floor in their class's
// colour, start to finish, and every foe felled is struck out with a red X. The ink stays
// until the next fight builds a new board. Under `calm()` it's all there at once.

import * as THREE from 'three';
import { tween, linear, calm, keepAwake, wait } from './tween.js';
import { sfx } from '../audio/sfx.js';

const INK = new THREE.Color(0x1a120c);
const Y = 0.13; // over the floor tiles' tops (about 0.1), their marks and the water

/** Splits a hero's walks into strokes: a jump (stairs, a push, a teleport) starts a new one. */
function strokes(walks) {
  const out = [];
  let cur = null;
  for (const path of walks) {
    for (const p of path) {
      const last = cur?.[cur.length - 1];
      if (last && last.x === p.x && last.z === p.z) continue;
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1.5) {
        cur = [p];
        out.push(cur);
      } else cur.push(p);
    }
  }
  return out.filter((s) => s.length > 1);
}

/** A wobble of the pen, the same for a tile each time. */
const wobble = (x, z, k) => (Math.sin(x * 12.9898 + z * 78.233 + k) * 43758.5453) % 1 * 0.07;

/** One stroke: a tube along it (and a darker one under it), revealed by draw range. */
function stroke(group, pts, color, lift, side) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(
    p.x + side.x + wobble(p.x, p.z, 1), lift(p.x, p.z) + Y, p.z + side.z + wobble(p.x, p.z, 2),
  )), false, 'centripetal');
  const segs = Math.min(600, pts.length * 10);
  const ink = color.clone().offsetHSL(0, 0.15, 0.08);
  const mat = new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
  const under = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.7, depthWrite: false });
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.055, 5), mat);
  const shade = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.1, 5), under);
  line.renderOrder = 4;
  shade.renderOrder = 3;
  // Where it began, a dot; where it ended, a ring.
  const a = curve.getPoint(0);
  const b = curve.getPoint(1);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16).rotateX(-Math.PI / 2), mat);
  dot.position.copy(a);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.21, 20).rotateX(-Math.PI / 2), mat);
  ring.position.copy(b);
  ring.visible = false;
  for (const m of [line, shade, dot, ring]) {
    m.raycast = () => {};
    group.add(m);
  }
  const total = line.geometry.index.count;
  const shadeTotal = shade.geometry.index.count;
  const show = (f) => {
    const n = Math.floor(f * segs) * 5 * 6; // a tube's index runs ring by ring along the curve
    line.geometry.setDrawRange(0, Math.min(total, n));
    shade.geometry.setDrawRange(0, Math.min(shadeTotal, n));
    ring.visible = f >= 1;
  };
  return { show, length: curve.getLength() };
}

/** A red X over a felled foe, stamped down. */
function cross(group, at, lift) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xc0281a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const x = new THREE.Group();
  for (const r of [Math.PI / 4, -Math.PI / 4]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.14).rotateX(-Math.PI / 2), mat);
    bar.rotation.y = r + (Math.random() - 0.5) * 0.15;
    bar.renderOrder = 5;
    bar.raycast = () => {};
    x.add(bar);
  }
  x.position.set(at.x, lift(at.x, at.z) + Y + 0.01, at.z);
  group.add(x);
  return { x, mat };
}

/**
 * Inks `trails` ([{ color, walks: [[{ x, z }, …], …] }]) and `kills` ([{ x, z }]) on `board`.
 * Resolves once it's drawn.
 */
export async function inkBattleMap(board, liftAt, { trails, kills }) {
  const group = new THREE.Group();
  group.name = 'battle-map';
  board.group.add(group);
  const still = calm();
  const lines = [];
  trails.forEach((t, i) => {
    const ang = (i / Math.max(1, trails.length)) * Math.PI * 2;
    const side = { x: Math.cos(ang) * 0.08, z: Math.sin(ang) * 0.08 }; // shared ground stays readable
    for (const s of strokes(t.walks)) lines.push(stroke(group, s, new THREE.Color(t.color), liftAt, side));
  });
  const xs = kills.map((k) => cross(group, k, liftAt));
  if (still) {
    for (const l of lines) l.show(1);
    for (const c of xs) c.mat.opacity = 0.9;
    keepAwake(100);
    return;
  }
  for (const l of lines) l.show(0);
  // Every stroke at once, each at the pen's pace, the longest given a little over a second.
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const ms = Math.min(1300, 450 + longest * 45);
  if (lines.length) {
    sfx.play((t) => sfx.noise(t, { dur: ms / 1000, filter: 'bandpass', freq: 2600, q: 0.7, gain: 0.05 })); // the pen's scratch
    await tween(ms, (f) => { for (const l of lines) l.show(Math.min(1, (f * longest) / l.length)); }, linear);
  }
  for (const [i, c] of xs.entries()) {
    await wait(i ? 80 : 60);
    sfx.play((t) => sfx.noise(t, { dur: 0.07, filter: 'lowpass', freq: 520, gain: 0.22 }));
    tween(200, (f) => {
      c.mat.opacity = 0.9 * Math.min(1, f * 2);
      c.x.scale.setScalar(1.7 - 0.7 * f);
    }, (t) => 1 - (1 - t) ** 3);
  }
  keepAwake(300);
  await wait(xs.length ? 260 : 0);
}
