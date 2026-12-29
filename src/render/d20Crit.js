// 3D Golden D20 Crit & Death-Save Tumbler (Item 5, lazy-loaded by src/main.js).
// Spins a stylized metallic-gold 3D icosahedron D20 in a lightweight floating overlay
// whenever a hero lands a Natural 20 Crit, Natural 1 Fumble, or rolls a Death Save.

import * as THREE from 'three';
import { calm } from './tween.js';

let wrap = null;
let canvas = null;
let badge = null;
let renderer = null;
let scene = null;
let camera = null;
let die = null;
let wire = null;
let rafId = 0;
let hideTimer = null;

function ensureD20() {
  if (wrap || typeof document === 'undefined') return;
  wrap = document.createElement('div');
  wrap.id = 'd20-tumbler';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.style.cssText = 'position:fixed;left:50%;top:116px;transform:translateX(-50%) scale(0.85);z-index:42;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:4px;opacity:0;transition:opacity 0.22s ease, transform 0.25s cubic-bezier(0.2,0.9,0.25,1.2)';

  canvas = document.createElement('canvas');
  canvas.width = 136;
  canvas.height = 136;
  canvas.style.cssText = 'width:112px;height:112px;filter:drop-shadow(0 0 18px rgba(240,207,123,0.65))';

  badge = document.createElement('div');
  badge.style.cssText = 'padding:3px 12px;border-radius:999px;background:rgba(16,13,24,0.92);border:1px solid rgba(240,207,123,0.75);color:#fff2cc;font-family:var(--display,Cinzel,serif);font-size:13px;font-weight:700;letter-spacing:0.08em;box-shadow:0 4px 16px rgba(0,0,0,0.5)';

  wrap.append(canvas, badge);
  document.body.append(wrap);

  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(112, 112, false);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.set(0, 0, 3.6);

  const keyLight = new THREE.DirectionalLight(0xfff1cc, 2.8);
  keyLight.position.set(2.5, 3, 4);
  const rimLight = new THREE.PointLight(0xff964f, 2.2, 10);
  rimLight.position.set(-2.5, -1.5, 2);
  scene.add(new THREE.AmbientLight(0x6b5b7b, 1.1), keyLight, rimLight);

  const geo = new THREE.IcosahedronGeometry(0.95, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    emissive: 0x5c3a09,
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.22,
  });
  die = new THREE.Mesh(geo, mat);
  wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0xfff3cc, transparent: true, opacity: 0.9 }),
  );
  die.add(wire);
  scene.add(die);
}

/** Tumble the 3D Golden D20 for a Natural 20 Crit, Fumble, or Death Save. */
export function showD20Roll({ value = 20, label = 'NAT 20 CRIT!', color = 0xd9a441, duration = 1650 } = {}) {
  if (calm() || typeof document === 'undefined') return;
  ensureD20();
  if (!wrap || !die) return;

  die.material.color.setHex(color);
  badge.textContent = `${label} (${value})`;
  badge.style.borderColor = value === 1 ? 'rgba(248,113,113,0.85)' : 'rgba(240,207,123,0.85)';
  canvas.style.filter = value === 1
    ? 'drop-shadow(0 0 18px rgba(248,113,113,0.7))'
    : 'drop-shadow(0 0 20px rgba(240,207,123,0.75))';

  wrap.style.opacity = '1';
  wrap.style.transform = 'translateX(-50%) scale(1)';

  cancelAnimationFrame(rafId);
  clearTimeout(hideTimer);

  const start = performance.now();
  const spin = () => {
    const t = Math.min(1, (performance.now() - start) / 720);
    const ease = 1 - Math.pow(1 - t, 3);
    die.rotation.x = ease * Math.PI * 3.2;
    die.rotation.y = ease * Math.PI * 4.4;
    die.rotation.z = Math.sin(ease * Math.PI) * 0.4;
    renderer.render(scene, camera);
    if (t < 1) rafId = requestAnimationFrame(spin);
  };
  spin();

  hideTimer = setTimeout(() => {
    if (!wrap) return;
    wrap.style.opacity = '0';
    wrap.style.transform = 'translateX(-50%) scale(0.85)';
  }, duration);
}
