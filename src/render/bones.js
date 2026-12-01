// A skeleton's remains: a heap of long bones, ribs and its skull, left where it fell for the rest
// of the fight (unitView.js `collapse`). Drawn only. The pieces fall into place one by one, then
// are joined into one mesh (merge.js), so a room of dead skeletons costs a draw call each.

import * as THREE from 'three';
import { tween, calm, linear } from './tween.js';
import { mergeMeshes } from './merge.js';

const BONE = new THREE.MeshStandardMaterial({ color: 0xd6ccb2, roughness: 0.85 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 1 });
BONE.userData.shared = DARK.userData.shared = true;
const shared = (g) => { g.userData.shared = true; return g; };
const SHAFT = shared(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).rotateZ(Math.PI / 2));
const KNOB = shared(new THREE.SphereGeometry(0.03, 6, 5));
const RIB = shared(new THREE.TorusGeometry(0.09, 0.012, 4, 10, Math.PI * 0.9).rotateX(Math.PI / 2));
const SKULL = shared(new THREE.SphereGeometry(0.075, 10, 8));
const JAW = shared(new THREE.BoxGeometry(0.08, 0.03, 0.06));
const EYE = shared(new THREE.SphereGeometry(0.018, 5, 4));

/** A long bone `len` long, lying along x. */
function longBone(len) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(SHAFT, BONE);
  s.scale.x = len;
  g.add(s);
  for (const x of [-len / 2, len / 2]) {
    const k = new THREE.Mesh(KNOB, BONE);
    k.position.x = x;
    k.scale.set(0.8, 0.7, 1.2);
    g.add(k);
  }
  return g;
}

function skull() {
  const g = new THREE.Group();
  const head = new THREE.Mesh(SKULL, BONE);
  head.scale.set(0.9, 0.85, 1.05);
  head.position.y = 0.06;
  const jaw = new THREE.Mesh(JAW, BONE);
  jaw.position.set(0, 0.012, 0.04);
  g.add(head, jaw);
  for (const x of [-0.028, 0.028]) {
    const e = new THREE.Mesh(EYE, DARK);
    e.position.set(x, 0.075, 0.06);
    g.add(e);
  }
  return g;
}

/**
 * A heap of bones, laid under `parent` (a figure's `raise` group) at `at` (x, z in its frame).
 * `fall`: the pieces drop into place (a collapse), else they are simply there (a restored fight).
 * Resolves once it's settled; the heap is `group`.
 */
export async function bonePile(parent, at, { fall = true, turn = Math.random() * Math.PI * 2 } = {}) {
  const group = new THREE.Group();
  group.position.set(at.x, 0.02, at.z);
  group.rotation.y = turn;
  group.scale.setScalar(1.6);
  parent.add(group);
  const pieces = [];
  const place = (obj, x, z, yaw, y = 0.02) => {
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    obj.userData.rest = obj.position.clone();
    group.add(obj);
    pieces.push(obj);
  };
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.random() * 0.6;
    const r = 0.05 + Math.random() * 0.16;
    place(longBone(0.22 + Math.random() * 0.14), Math.cos(a) * r, Math.sin(a) * r, Math.random() * Math.PI, 0.02 + (i % 2) * 0.03);
  }
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(RIB, BONE);
    place(rib, -0.05 + i * 0.05, 0.08 - i * 0.03, 0.4 + Math.random() * 0.5, 0.03);
    rib.rotation.z = 0.3;
  }
  const head = skull();
  place(head, 0.12 + Math.random() * 0.06, -0.1, Math.random() * 1.2 - 0.6, 0.0);
  head.rotation.z = 0.25;
  for (const o of pieces) o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  if (fall && !calm()) {
    // Each piece drops from where the body stood, a little apart in time, and bounces once.
    const drops = pieces.map((o, i) => ({ o, h: 0.35 + Math.random() * 0.5, d: i * 0.035 }));
    for (const { o, h } of drops) o.position.y += h;
    await tween(650, (t) => {
      for (const { o, h, d } of drops) {
        const p = Math.min(1, Math.max(0, (t - d) / (0.75 - d * 0.5)));
        const bounce = p < 0.8 ? 0 : Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.035;
        o.position.y = o.userData.rest.y + h * (1 - p * p) + bounce;
      }
    }, linear);
    for (const { o } of drops) o.position.y = o.userData.rest.y;
  }
  mergeMeshes(group);
  group.traverse((m) => { if (m.isMesh) { m.raycast = () => {}; m.userData.keep = true; } });
  return group;
}
