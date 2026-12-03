// How a struck figure takes a blow, by the weapon (drawn only; the rules have no damage types,
// so animate.js reads the kind from the attack's name, `blowOf`): a blunt one squashes it for a
// moment, an edge leaves a bright cut across it, and an arrow, bolt, javelin or dart stays stuck
// in it until its next turn (`unstick` from main.js's turnStart, and when it burns away).

import * as THREE from 'three';
import { tween, linear, calm, keepAwake } from './tween.js';

let streakMap = null;
function streakTexture() {
  if (streakMap) return streakMap;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const g = c.getContext('2d');
  const along = g.createLinearGradient(0, 0, 128, 0);
  along.addColorStop(0, 'rgba(255,255,255,0)');
  along.addColorStop(0.35, 'rgba(255,255,255,0.9)');
  along.addColorStop(0.6, 'rgba(255,255,255,1)');
  along.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = along;
  g.beginPath(); // a thin crescent: fat in the middle, sharp at the ends
  g.moveTo(0, 8);
  g.quadraticCurveTo(64, 1, 128, 8);
  g.quadraticCurveTo(64, 12, 0, 8);
  g.fill();
  streakMap = new THREE.CanvasTexture(c);
  return streakMap;
}

/** A blunt blow: the figure squashes down and springs back. */
export function squash(view, crit) {
  if (calm()) return;
  const s = view.tilt.scale;
  const amount = crit ? 0.22 : 0.14;
  tween(300, (t) => {
    const k = Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * (1 - t) ** 2 * amount;
    const wobble = t > 0.35 ? Math.sin((t - 0.35) * 22) * 0.03 * (1 - t) : 0;
    s.set(1 + k * 0.6, 1 - k + wobble, 1 + k * 0.6);
  }, linear).then(() => s.set(1, 1, 1));
}

/** An edge: a bright cut-streak across the figure, slanted the way the blow fell. */
export function cutStreak(view, attacker, color = 0xfff4e0) {
  const h = view.model.height ?? 1;
  const mat = new THREE.SpriteMaterial({
    map: streakTexture(), color, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const fromLeft = (attacker?.group.position.x ?? 0) < view.group.position.x;
  mat.rotation = (fromLeft ? -1 : 1) * (0.5 + Math.random() * 0.5);
  const sp = new THREE.Sprite(mat);
  sp.position.set(0, h * 0.55, 0);
  sp.renderOrder = 6;
  sp.raycast = () => {};
  view.group.add(sp);
  const still = calm();
  keepAwake(420);
  tween(380, (t) => {
    const grow = still ? 1 : Math.min(1, t * 5);
    sp.scale.set(0.75 * grow * h, 0.1 * h, 1);
    mat.opacity = t < 0.2 ? 1 : 1 - (t - 0.2) / 0.8;
  }, linear).then(() => {
    view.group.remove(sp);
    mat.dispose();
  });
}

const SHAFT = new THREE.CylinderGeometry(0.011, 0.011, 0.44, 5).rotateX(Math.PI / 2).translate(0, 0, -0.16);
const FLETCH = new THREE.PlaneGeometry(0.05, 0.09).rotateX(Math.PI / 2).translate(0, 0, -0.33);
SHAFT.userData.shared = true; // kept when a figure's view is disposed
FLETCH.userData.shared = true;
const WOOD = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8 });
const FEATHER = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.9, side: THREE.DoubleSide });

/** An arrow, bolt or dart that stays in the figure, its shaft pointing back the way it came. */
export function stickShaft(view, attacker, { heavy = false } = {}) {
  const h = view.model.height ?? 1;
  const at = view.group.position.clone();
  const from = attacker?.group.position.clone() ?? at.clone().add(new THREE.Vector3(1, 0, 1));
  const back = from.sub(at).setY(0).normalize();
  const side = new THREE.Vector3(-back.z, 0, back.x);
  const hit = at.clone().addScaledVector(back, 0.2 + Math.random() * 0.05)
    .addScaledVector(side, (Math.random() - 0.5) * 0.14).setY(at.y + h * (0.4 + Math.random() * 0.25));
  const shaft = new THREE.Group();
  // Its own materials: the figure fades, greys or disposes what hangs from it.
  const wood = new THREE.Mesh(SHAFT, WOOD.clone());
  shaft.add(wood);
  if (!heavy) {
    const feather = FEATHER.clone();
    const f1 = new THREE.Mesh(FLETCH, feather);
    const f2 = new THREE.Mesh(FLETCH, feather);
    f2.rotation.z = Math.PI / 2;
    shaft.add(f1, f2);
  } else shaft.scale.setScalar(1.6);
  for (const m of shaft.children) {
    m.raycast = () => {};
    m.userData.ownMat = true;
    if (view.fadeList) { // the figure is already faded (out of sight, laid down): the shaft fades with it
      m.material.transparent = true;
      m.material.opacity = view.fadeList[0]?.material.opacity ?? 1;
      view.fadeList.push(m);
    }
  }
  shaft.position.copy(hit);
  // Tilted a little up, as if it struck from a touch above.
  shaft.lookAt(hit.clone().sub(back).add(new THREE.Vector3(0, -0.25 + Math.random() * 0.15, 0)));
  view.group.parent?.add(shaft);
  shaft.updateMatrixWorld();
  view.lean.attach(shaft); // it rides with the figure, turning and stooping with it
  (view.stuck ??= []).push(shaft);
  if (view.stuck.length > 4) unstick(view, 1);
  keepAwake(200);
}

/** Pulls the stuck shafts (the oldest `n`, or all). */
export function unstick(view, n = Infinity) {
  if (!view.stuck?.length) return;
  for (const s of view.stuck.splice(0, n)) {
    s.parent?.remove(s);
    s.traverse((o) => {
      if (!o.isMesh) return;
      o.material.dispose();
      if (view.fadeList) view.fadeList = view.fadeList.filter((m) => m !== o);
    });
  }
  keepAwake(200);
}
