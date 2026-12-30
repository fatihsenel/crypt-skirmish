// Cinematic 3D VFX 2.0 (lazy-loaded by src/main.js, 0 bytes on title):
// - Expanding 3D Shockwave Rings on crits, explosions, shatters, and Synchro Bursts
// - Rotating Arcane Casting Sigils beneath casters' feet
// - Persistent Battlefield Aftermath Decals (scorch rings, frost rime, rubble)
// - Glowing 3D Parabolic Trajectory Arc when aiming ranged attacks/spells/flasks
// - Procedural Volumetric Torch Halo sprites

import * as THREE from 'three';
import { calm, keepAwake } from './tween.js';

let haloTex = null;
function getHaloTexture() {
  if (haloTex || typeof document === 'undefined') return haloTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,244,214,0.95)');
  g.addColorStop(0.35, 'rgba(255,176,84,0.42)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

/** Create a soft additive volumetric torchlight halo sprite. */
export function createTorchHaloSprite(color = 0xffa84c, scale = 1.25) {
  const tex = getHaloTexture();
  if (!tex) return null;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

/** Spawn an expanding glowing 3D Shockwave Ring at (x, z). */
export function spawnShockwave(stage, { x, z, y = 0.08, color = 0xf0cf7b, maxRadius = 2.6, duration = 480 } = {}) {
  if (!stage?.scene || calm()) return;
  const geo = new THREE.RingGeometry(0.18, 0.34, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  stage.scene.add(mesh);

  const start = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / duration);
    const ease = 1 - Math.pow(1 - p, 3);
    const s = 0.4 + ease * maxRadius;
    mesh.scale.set(s, 1, s);
    mat.opacity = (1 - p) * 0.9;
    if (p >= 1) {
      stage.tickers.delete(tick);
      stage.scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    }
  };
  stage.tickers.add(tick);
  keepAwake(duration + 120);
}

/** Spawn a rotating double-ring Arcane Casting Sigil beneath a caster's feet. */
export function spawnCastingSigil(stage, { x, z, y = 0.06, color = 0x60c8ff, radius = 0.72, duration = 720 } = {}) {
  if (!stage?.scene || calm()) return;
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const outerGeo = new THREE.RingGeometry(radius * 0.84, radius, 24);
  outerGeo.rotateX(-Math.PI / 2);
  const innerGeo = new THREE.RingGeometry(radius * 0.45, radius * 0.56, 6);
  innerGeo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(outerGeo, mat);
  const inner = new THREE.Mesh(innerGeo, mat);
  group.add(outer, inner);
  stage.scene.add(group);

  const start = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / duration);
    outer.rotation.y = p * Math.PI * 1.5;
    inner.rotation.y = -p * Math.PI * 2.5;
    const s = p < 0.2 ? 0.5 + (p / 0.2) * 0.5 : 1 + p * 0.15;
    group.scale.set(s, 1, s);
    mat.opacity = p > 0.65 ? ((1 - p) / 0.35) * 0.88 : 0.88;
    if (p >= 1) {
      stage.tickers.delete(tick);
      stage.scene.remove(group);
      outerGeo.dispose();
      innerGeo.dispose();
      mat.dispose();
    }
  };
  stage.tickers.add(tick);
  keepAwake(duration + 120);
}

/** Place a persistent battlefield aftermath decal (scorch, frost, rubble) onto board.group. */
export function spawnAftermathDecal(board, { x, z, y = 0.032, kind = 'scorch' } = {}) {
  if (!board?.group) return;
  const color = kind === 'frost' ? 0x7fd4ff : kind === 'rubble' ? 0x6b645c : 0x1e1310;
  const opacity = kind === 'scorch' ? 0.58 : kind === 'frost' ? 0.45 : 0.62;
  const radius = kind === 'rubble' ? 0.44 : 0.52;
  const geo = new THREE.CircleGeometry(radius, kind === 'rubble' ? 7 : 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  board.group.add(mesh);
}

/** Reusable glowing 3D parabolic trajectory arc for ranged/spell/flask aiming. */
export function createTrajectoryArc(stage) {
  const POINTS = 22;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(POINTS * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xf0cf7b, transparent: true, opacity: 0.85, depthWrite: false });
  const line = new THREE.Line(geo, mat);
  line.visible = false;
  stage.scene.add(line);

  const show = (from, to, color = 0xf0cf7b) => {
    if (!from || !to) { line.visible = false; return; }
    mat.color.setHex(color);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    const peak = Math.min(2.8, Math.max(0.75, dist * 0.32));
    const arr = geo.attributes.position.array;
    for (let i = 0; i < POINTS; i++) {
      const t = i / (POINTS - 1);
      arr[i * 3]     = from.x + dx * t;
      arr[i * 3 + 1] = 0.65 + (1 - t) * 0.15 + Math.sin(t * Math.PI) * peak;
      arr[i * 3 + 2] = from.z + dz * t;
    }
    geo.attributes.position.needsUpdate = true;
    line.visible = true;
  };
  const hide = () => { line.visible = false; };
  const dispose = () => { stage.scene.remove(line); geo.dispose(); mat.dispose(); };
  return { show, hide, dispose };
}

/** Physics-driven directional hit-spark shower (armor deflect, melee crit, spell burst). */
export function spawnHitSparks(stage, { x, z, y = 0.72, color = 0xffd27d, count = 18, duration = 420 } = {}) {
  if (!stage?.scene || calm()) return;
  const positions = new Float32Array(count * 3);
  const vels = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    const a = Math.random() * Math.PI * 2;
    const spd = 1.4 + Math.random() * 2.8;
    vels.push([Math.cos(a) * spd, 1.8 + Math.random() * 2.6, Math.sin(a) * spd]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: 0.14,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  stage.scene.add(pts);

  const start = performance.now();
  const tick = (dt) => {
    const step = Math.min(0.05, dt || 0.016);
    const p = Math.min(1, (performance.now() - start) / duration);
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      vels[i][1] -= 9.2 * step;
      arr[i * 3]     += vels[i][0] * step;
      arr[i * 3 + 1] = Math.max(0.05, arr[i * 3 + 1] + vels[i][1] * step);
      arr[i * 3 + 2] += vels[i][2] * step;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = (1 - p) * 0.95;
    if (p >= 1) {
      stage.tickers.delete(tick);
      stage.scene.remove(pts);
      geo.dispose();
      mat.dispose();
    }
  };
  stage.tickers.add(tick);
  keepAwake(duration + 100);
}

/** Dramatic golden vertical treasure beam bursting upward when a chest opens. */
export function spawnChestBeam(stage, { x, z, y = 0.1, duration = 900 } = {}) {
  if (!stage?.scene || calm()) return;
  const geo = new THREE.CylinderGeometry(0.14, 0.36, 3.2, 14, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf0cf7b,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.position.set(x, y + 1.6, z);
  stage.scene.add(beam);
  spawnHitSparks(stage, { x, z, y: y + 0.55, color: 0xffe9a8, count: 22, duration: 650 });

  const start = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / duration);
    beam.scale.set(1 + p * 0.45, 1 + p * 0.25, 1 + p * 0.45);
    mat.opacity = (1 - p) * 0.7;
    if (p >= 1) {
      stage.tickers.delete(tick);
      stage.scene.remove(beam);
      geo.dispose();
      mat.dispose();
    }
  };
  stage.tickers.add(tick);
  keepAwake(duration + 100);
}

/** Reusable translucent 3D AoE Blast Dome shown when hovering Fireball, flasks, or kegs. */
export function createAoEDome(stage) {
  const group = new THREE.Group();
  group.visible = false;
  const domeGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  const ringGeo = new THREE.RingGeometry(0.92, 1.0, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff964f,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.04;
  group.add(dome, ring);
  stage.scene.add(group);

  const show = ({ x, z, radius = 1.6, color = 0xff7b29 }) => {
    domeMat.color.setHex(color);
    ringMat.color.setHex(color);
    group.position.set(x, 0.03, z);
    group.scale.set(radius, radius * 0.75, radius);
    group.visible = true;
  };
  const hide = () => { group.visible = false; };
  const dispose = () => {
    stage.scene.remove(group);
    domeGeo.dispose(); domeMat.dispose();
    ringGeo.dispose(); ringMat.dispose();
  };
  return { show, hide, dispose };
}

/** Animated 3D Soul-Wisp orbs spiraling from a slain foe into the slaying hero (feeding Momentum). */
export function spawnSoulWisp(stage, { from, to, color = 0x60c8ff, duration = 760 } = {}) {
  if (!stage?.scene || !from || !to || calm()) return;
  const count = 3;
  const meshes = [];
  const geo = new THREE.SphereGeometry(0.085, 8, 8);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(from.x, 0.6, from.z);
    stage.scene.add(m);
    meshes.push(m);
  }

  const start = performance.now();
  const tick = () => {
    const raw = (performance.now() - start) / duration;
    if (raw >= 1) {
      stage.tickers.delete(tick);
      for (const m of meshes) stage.scene.remove(m);
      geo.dispose();
      mat.dispose();
      return;
    }
    for (let i = 0; i < count; i++) {
      const t = Math.max(0, Math.min(1, raw * 1.15 - i * 0.08));
      const e = t * t * (3 - 2 * t);
      const angle = t * Math.PI * 3 + i * 2.1;
      const swirl = (1 - e) * 0.35;
      meshes[i].position.set(
        from.x + (to.x - from.x) * e + Math.cos(angle) * swirl,
        0.55 + Math.sin(e * Math.PI) * 1.45,
        from.z + (to.z - from.z) * e + Math.sin(angle) * swirl,
      );
      meshes[i].scale.setScalar(1 - e * 0.45);
    }
    mat.opacity = (1 - raw * 0.7) * 0.92;
  };
  stage.tickers.add(tick);
  keepAwake(duration + 120);
}

/**
 * Rules 24: render/update glowing violet-gold 3D Ritual Tether lines linking each active monster
 * spellcaster to its empowered ally. Pass an empty array to remove and dispose all lines.
 */
export function syncRitualTethers(stage, tethers = [], liftAt = () => 0) {
  if (!stage?.scene) return;
  const prev = stage._ritualTethers;
  if (prev) {
    prev.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    stage.scene.remove(prev);
    stage._ritualTethers = null;
  }
  if (!tethers.length) return;
  const group = new THREE.Group();
  for (const { caster, target } of tethers) {
    const y0 = 0.92 + liftAt(caster.x, caster.z);
    const y1 = 0.92 + liftAt(target.x, target.z);
    const midY = Math.max(y0, y1) + 0.48;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(caster.x, y0, caster.z),
      new THREE.Vector3((caster.x + target.x) * 0.5, midY, (caster.z + target.z) * 0.5),
      new THREE.Vector3(target.x, y1, target.z),
    );
    const pts = curve.getPoints(18);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.Line(geo, mat));
  }
  stage._ritualTethers = group;
  stage.scene.add(group);
}
