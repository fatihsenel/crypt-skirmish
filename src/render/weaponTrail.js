// A melee weapon's trail: a ribbon that follows the blade through the attack clip, from the
// grip end to the tip, bright where it was a moment ago and gone a sixth of a second later.
// A fast cut leaves a long sweep and a slow wind-up hardly any. Gold on a critical hit.
// Figures without a weapon mesh (the beasts, the claws, the drawn fallbacks) keep slashFx.

import * as THREE from 'three';
import { keepAwake, playback } from './tween.js';

const LIFE = 170; // ms a sample lasts
const MAX = 24;   // samples kept
const SUB = 3;    // points drawn between two samples (a smooth curve, not a fan of flats)

const SHIELD = /shield|buckler/i;

/**
 * Where a weapon's grip end and tip are, in its hand slot's space: the far and near faces of
 * its box along the longest side. `obj` is a mesh or a group hanging off the hand slot.
 */
export function bladePoints(obj) {
  const holder = obj.parent;
  if (!holder) return null;
  holder.updateWorldMatrix(true, true);
  const toHolder = holder.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(toHolder.clone().multiply(o.matrixWorld)));
  });
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  const a = mid.clone();
  const b = mid.clone();
  a[axis] = box.min[axis];
  b[axis] = box.max[axis];
  const [near, tip] = a.lengthSq() < b.lengthSq() ? [a, b] : [b, a];
  return { base: near.lerp(tip, 0.3), tip };
}

/** The weapon a figure swings: the first shown melee mesh that isn't a shield, right hand first. */
export function bladeOf(scene, melee = []) {
  const right = (o) => /handslot\.?r/.test(o.parent?.name ?? '');
  const pick = [...melee].filter((o) => !SHIELD.test(o.name)).sort((p, q) => right(q) - right(p))[0]
    ?? scene.getObjectByName('handslotr')?.getObjectByName('skeleton-blade')
    ?? scene.getObjectByName('handslot.r')?.getObjectByName('skeleton-blade');
  if (!pick?.parent) return null;
  const pts = bladePoints(pick);
  return pts && { holder: pick.parent, ...pts };
}

function catmull(p0, p1, p2, p3, t, out) {
  const t2 = t * t;
  const t3 = t2 * t;
  return out.set(
    0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  );
}

/**
 * Start a trail on `blade` (from bladeOf). It follows the weapon until `stop()`, then fades
 * out and removes itself.
 */
export function weaponTrail(scene, blade, { crit = false, color = null } = {}) {
  const pts = MAX * SUB;
  const pos = new Float32Array(pts * 2 * 3);
  const col = new Float32Array(pts * 2 * 3);
  const idx = [];
  for (let i = 0; i < pts - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const tint = new THREE.Color(color ?? (crit ? 0xffd666 : 0xdce8ff));
  const samples = []; // { base, tip, at }
  const life = (crit ? 230 : LIFE) / playback.rate;
  let emitting = true;
  let done = false;
  let timer = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  const sample = (now) => {
    blade.holder.updateWorldMatrix(true, false);
    const m = blade.holder.matrixWorld;
    samples.push({ base: blade.base.clone().applyMatrix4(m), tip: blade.tip.clone().applyMatrix4(m), at: now });
    if (samples.length > MAX) samples.shift();
  };

  const draw = (now) => {
    while (samples.length && now - samples[0].at > life) samples.shift();
    let n = 0;
    const put = (base, tip, age) => {
      const k = Math.max(0, 1 - age / life) ** 1.5;
      pos.set([base.x, base.y, base.z, tip.x, tip.y, tip.z], n * 6);
      col.set([tint.r * k * 0.15, tint.g * k * 0.15, tint.b * k * 0.15, tint.r * k, tint.g * k, tint.b * k], n * 6);
      n++;
    };
    for (let i = 0; i < samples.length - 1; i++) {
      const s0 = samples[Math.max(0, i - 1)];
      const s1 = samples[i];
      const s2 = samples[i + 1];
      const s3 = samples[Math.min(samples.length - 1, i + 2)];
      for (let j = 0; j < SUB; j++) {
        const t = j / SUB;
        catmull(s0.base, s1.base, s2.base, s3.base, t, a);
        catmull(s0.tip, s1.tip, s2.tip, s3.tip, t, b);
        put(a, b, now - (s1.at + (s2.at - s1.at) * t));
      }
    }
    const last = samples[samples.length - 1];
    if (last) put(last.base, last.tip, now - last.at);
    geo.setDrawRange(0, Math.max(0, n - 1) * 6);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };

  const end = () => {
    done = true;
    clearTimeout(timer);
    scene.remove(mesh);
    geo.dispose();
    mesh.material.dispose();
  };

  const step = () => {
    if (done) return;
    clearTimeout(timer);
    const now = performance.now();
    if (emitting) sample(now);
    draw(now);
    if (!emitting && !samples.length) return end();
    keepAwake(200);
    requestAnimationFrame(step);
    timer = setTimeout(step, 100);
  };
  step();

  return { stop: () => { emitting = false; } };
}
