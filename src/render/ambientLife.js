// Act-Themed Ambient Life, Spectral Abyss Wisps, Brazier Embers & Shimmering Chest Glints (Item 6).
// Lazy-loaded by src/main.js with 0 bytes on title.

import * as THREE from 'three';
import { calm } from './tween.js';

let starTex = null;
function getStarTexture() {
  if (starTex || typeof document === 'undefined') return starTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,250,220,1)');
  g.addColorStop(0.25, 'rgba(240,207,123,0.65)');
  g.addColorStop(1, 'rgba(240,207,123,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  // 4-point crisp star flare
  ctx.fillStyle = 'rgba(255,252,235,0.95)';
  ctx.fillRect(30, 6, 4, 52);
  ctx.fillRect(6, 30, 52, 4);
  starTex = new THREE.CanvasTexture(c);
  return starTex;
}

export function createAmbientLife(stage, game, { width = 14, height = 12 } = {}) {
  if (!stage?.scene || !game) return null;
  const group = new THREE.Group();
  group.name = 'ambient-life';
  group.userData.noAO = true;
  group.userData.noReflect = true;
  stage.scene.add(group);

  // 1. Spectral Abyss Wisps drifting beyond the dungeon rim (single InstancedMesh = 1 draw call)
  const wispCount = 8;
  const wisps = [];
  const wispGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wispMesh = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);
  wispMesh.frustumCulled = false;
  wispMesh.raycast = () => {};
  wispMesh.userData.noAO = true;
  wispMesh.userData.noReflect = true;
  group.add(wispMesh);
  const wispM4 = new THREE.Matrix4();
  const cx = width * 0.5;
  const cz = height * 0.5;
  const radX = width * 0.5 + 2.4;
  const radZ = height * 0.5 + 2.4;
  for (let i = 0; i < wispCount; i++) {
    const angle = (i / wispCount) * Math.PI * 2;
    wisps.push({ angle, speed: 0.16 + (i % 3) * 0.05, bob: 0.4 + (i % 4) * 0.35, phase: i * 1.3 });
    wispM4.makeTranslation(cx + Math.cos(angle) * radX, 0.6, cz + Math.sin(angle) * radZ);
    wispMesh.setMatrixAt(i, wispM4);
  }
  wispMesh.instanceMatrix.needsUpdate = true;

  // 2. Shimmering golden star-glints over every unopened chest
  const tex = getStarTexture();
  const chestGlints = [];
  if (tex && game.grid?.chests) {
    for (const [k, ch] of game.grid.chests.entries()) {
      if (ch.opened) continue;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: 0xffe9a8,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(ch.x, 0.72, ch.z);
      sp.scale.set(0.7, 0.7, 1);
      sp.userData.noAO = true;
      sp.userData.noReflect = true;
      group.add(sp);
      chestGlints.push({ key: k, chest: ch, sprite: sp, mat, phase: ch.x * 1.7 + ch.z });
    }
  }

  // 3. Rising warm ember sparks over braziers & shrines
  const sources = [];
  for (const p of game.grid?.props?.values?.() ?? []) {
    if (p.kind === 'brazier' || p.kind === 'shrine' || p.kind === 'keg') {
      sources.push({ x: p.x, z: p.z });
    }
  }
  let emberPts = null;
  let emberGeo = null;
  let emberMat = null;
  const emberCount = sources.length * 10;
  const emberHome = [];
  if (emberCount > 0) {
    const pos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const s = sources[i % sources.length];
      emberHome.push(s);
      pos[i * 3]     = s.x + (Math.random() - 0.5) * 0.35;
      pos[i * 3 + 1] = 0.3 + Math.random() * 1.8;
      pos[i * 3 + 2] = s.z + (Math.random() - 0.5) * 0.35;
    }
    emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    emberMat = new THREE.PointsMaterial({
      color: 0xff964f,
      size: 0.1,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    emberPts = new THREE.Points(emberGeo, emberMat);
    emberPts.userData.noAO = true;
    emberPts.userData.noReflect = true;
    group.add(emberPts);
  }

  let t = 0;
  const tick = (dt) => {
    const step = Math.min(0.05, dt || 0.016);
    t += step;
    if (calm()) return;
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i];
      w.angle += w.speed * step;
      wispM4.makeTranslation(
        cx + Math.cos(w.angle) * radX,
        0.6 + Math.sin(t * 1.2 + w.phase) * w.bob,
        cz + Math.sin(w.angle) * radZ,
      );
      wispMesh.setMatrixAt(i, wispM4);
    }
    wispMesh.instanceMatrix.needsUpdate = true;
    for (const g of chestGlints) {
      if (g.chest.opened) { g.sprite.visible = false; continue; }
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + g.phase));
      g.sprite.scale.setScalar(0.45 + pulse * 0.38);
      g.mat.opacity = 0.35 + pulse * 0.6;
    }
    if (emberGeo) {
      const arr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        arr[i * 3 + 1] += step * 0.65;
        if (arr[i * 3 + 1] > 2.2) {
          const s = emberHome[i];
          arr[i * 3]     = s.x + (Math.random() - 0.5) * 0.35;
          arr[i * 3 + 1] = 0.35;
          arr[i * 3 + 2] = s.z + (Math.random() - 0.5) * 0.35;
        }
      }
      emberGeo.attributes.position.needsUpdate = true;
    }
  };

  const dispose = () => {
    stage.scene.remove(group);
    wispMesh.dispose();
    wispGeo.dispose();
    wispMat.dispose();
    for (const g of chestGlints) g.mat.dispose();
    emberGeo?.dispose();
    emberMat?.dispose();
  };

  return { tick, dispose };
}
