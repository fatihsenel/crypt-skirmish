// Elemental Terrain 3D VFX (Item 1): crackling electric arcs on water, rising steam puffs
// on melted ice, frost crystal bursts on frozen water, fiery ignition rings on grease,
// web-burn embers, and a brief non-blocking combo banner.

import * as THREE from 'three';
import { tween, easeOut, calm } from './tween.js';

/** Brief non-blocking floating combo banner near top of screen. */
let bannerEl = null;
let bannerTimer = 0;

export function showComboBanner(text, kind = 'ignite') {
  if (typeof document === 'undefined') return;
  if (!bannerEl) {
    bannerEl = document.createElement('div');
    bannerEl.id = 'combo-banner';
    bannerEl.setAttribute('aria-live', 'polite');
    bannerEl.style.cssText = [
      'position:fixed', 'top:68px', 'left:50%', 'transform:translateX(-50%) translateY(-8px)',
      'z-index:24', 'pointer-events:none', 'padding:7px 16px', 'border-radius:999px',
      'font:700 13px var(--display, Cinzel, serif)', 'letter-spacing:0.1em', 'text-transform:uppercase',
      'box-shadow:0 8px 28px rgba(0,0,0,0.65)', 'opacity:0', 'transition:opacity 0.2s ease, transform 0.2s ease',
      'white-space:nowrap',
    ].join(';');
    document.body.append(bannerEl);
  }
  const palette = {
    electrify: { bg: 'rgba(14, 34, 58, 0.92)', border: '#60d5ff', color: '#d8f6ff' },
    ignite: { bg: 'rgba(54, 18, 10, 0.92)', border: '#ff8a3d', color: '#ffe3c4' },
    freeze: { bg: 'rgba(14, 36, 52, 0.92)', border: '#8ee5ff', color: '#e6f9ff' },
    melt: { bg: 'rgba(34, 38, 46, 0.9)', border: '#c4d8e8', color: '#eef5fb' },
    burnWeb: { bg: 'rgba(52, 22, 12, 0.92)', border: '#ffaa44', color: '#ffecd0' },
  }[kind] ?? { bg: 'rgba(28, 22, 32, 0.92)', border: '#e6c15c', color: '#f7ebd2' };

  bannerEl.style.background = palette.bg;
  bannerEl.style.border = `1px solid ${palette.border}`;
  bannerEl.style.color = palette.color;
  bannerEl.textContent = text;
  bannerEl.style.opacity = '1';
  bannerEl.style.transform = 'translateX(-50%) translateY(0)';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    if (!bannerEl) return;
    bannerEl.style.opacity = '0';
    bannerEl.style.transform = 'translateX(-50%) translateY(-8px)';
  }, 1500);
}

/** Crackling blue electric arcs jumping across electrified water tiles. */
export function playElectrifyVfx(scene, tiles, liftAt = () => 0) {
  if (!scene || !tiles?.length || calm()) return;
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: 1 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.9 });
  const ringGeo = new THREE.RingGeometry(0.12, 0.42, 16);
  ringGeo.rotateX(-Math.PI / 2);

  const sample = tiles.slice(0, 14);
  const arcs = [];
  for (let i = 0; i < sample.length; i++) {
    const a = sample[i];
    const ay = liftAt(a.x, a.z) + 0.14;
    const ring = new THREE.Mesh(ringGeo, coreMat);
    ring.position.set(a.x, ay, a.z);
    group.add(ring);

    const b = sample[(i + 1) % sample.length];
    if (b && b !== a && Math.hypot(b.x - a.x, b.z - a.z) <= 2.5) {
      const by = liftAt(b.x, b.z) + 0.14;
      const pts = [];
      const steps = 5;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const j = s === 0 || s === steps ? 0 : 0.16;
        pts.push(new THREE.Vector3(
          a.x + (b.x - a.x) * f + (Math.random() - 0.5) * j,
          ay + (by - ay) * f + Math.sin(f * Math.PI) * 0.25 + (Math.random() - 0.5) * 0.1,
          a.z + (b.z - a.z) * f + (Math.random() - 0.5) * j,
        ));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, mat);
      group.add(line);
      arcs.push(geo);
    }
  }
  scene.add(group);
  tween(520, (t) => {
    const flicker = 0.65 + 0.35 * Math.sin(t * 42);
    mat.opacity = (1 - t) * flicker;
    coreMat.opacity = (1 - easeOut(t)) * 0.85;
  }).then(() => {
    scene.remove(group);
    ringGeo.dispose();
    for (const g of arcs) g.dispose();
    mat.dispose();
    coreMat.dispose();
  });
}

/** Fiery flash rings & rising sparks when a grease slick ignites. */
export function playIgniteVfx(scene, tiles, liftAt = () => 0) {
  if (!scene || !tiles?.length || calm()) return;
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.11, 6, 5);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.95 });
  const sparks = [];
  for (const t of tiles.slice(0, 12)) {
    const y = liftAt(t.x, t.z) + 0.12;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geo, mat);
      const ox = (Math.random() - 0.5) * 0.55;
      const oz = (Math.random() - 0.5) * 0.55;
      m.position.set(t.x + ox, y, t.z + oz);
      group.add(m);
      sparks.push({ m, x: t.x + ox, y, z: t.z + oz, rise: 0.7 + Math.random() * 0.8 });
    }
  }
  scene.add(group);
  tween(600, (t) => {
    const e = easeOut(t);
    mat.opacity = 1 - t;
    for (const s of sparks) {
      s.m.position.y = s.y + s.rise * e;
      s.m.scale.setScalar(Math.max(0.05, 1.2 - t * 0.9));
    }
  }).then(() => {
    scene.remove(group);
    geo.dispose();
    mat.dispose();
  });
}

/** Rising translucent steam clouds when fire melts ice. */
export function playMeltVfx(scene, tiles, liftAt = () => 0) {
  if (!scene || !tiles?.length || calm()) return;
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.2, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: 0xdcebf7, transparent: true, opacity: 0.55 });
  const puffs = [];
  for (const t of tiles.slice(0, 12)) {
    const y = liftAt(t.x, t.z) + 0.15;
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(geo, mat);
      const ox = (Math.random() - 0.5) * 0.45;
      const oz = (Math.random() - 0.5) * 0.45;
      m.position.set(t.x + ox, y, t.z + oz);
      group.add(m);
      puffs.push({ m, y, rise: 0.9 + Math.random() * 0.6 });
    }
  }
  scene.add(group);
  tween(760, (t) => {
    const e = easeOut(t);
    mat.opacity = 0.55 * (1 - t);
    for (const p of puffs) {
      p.m.position.y = p.y + p.rise * e;
      p.m.scale.setScalar(0.6 + e * 1.15);
    }
  }).then(() => {
    scene.remove(group);
    geo.dispose();
    mat.dispose();
  });
}

/** Crisp frost crystal snap when cold magic freezes water tiles. */
export function playFreezeVfx(scene, tiles, liftAt = () => 0) {
  if (!scene || !tiles?.length || calm()) return;
  const group = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.14, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0x9beeff, transparent: true, opacity: 0.9 });
  const shards = [];
  for (const t of tiles.slice(0, 14)) {
    const y = liftAt(t.x, t.z) + 0.12;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(t.x, y, t.z);
    group.add(m);
    shards.push({ m, y });
  }
  scene.add(group);
  tween(520, (t) => {
    const e = easeOut(t);
    mat.opacity = 0.9 * (1 - t);
    for (const s of shards) {
      s.m.position.y = s.y + 0.32 * e;
      s.m.rotation.y = t * 4;
      s.m.scale.setScalar(0.5 + e * 0.9);
    }
  }).then(() => {
    scene.remove(group);
    geo.dispose();
    mat.dispose();
  });
}

/** Glowing ember burst when fire burns away webs on a restrained creature. */
export function playWebBurnVfx(scene, unit, liftAt = () => 0) {
  if (!scene || !unit || calm()) return;
  playIgniteVfx(scene, [{ x: unit.x, z: unit.z }], liftAt);
}
