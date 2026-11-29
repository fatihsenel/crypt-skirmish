// The camp's hearth: a small window in the camp panel where the party sits round a fire in the
// dark. Its own renderer and scene (like portraits.js), loaded with the camp, drawn only while
// the camp is on screen, at most 30 frames a second. The fire's light is a plain PointLight:
// this scene is apart from the board's, whose light count stays fixed. Under calm() the flames
// hold still, no embers rise and it draws a frame now and then.

import * as THREE from 'three';
import { buildGltfModel, gltfSpec, loadModels } from './gltfModels.js';
import { buildModel } from './models.js';
import { FLAME_GEO, flameMaterial, flameShader } from './flame.js';
import { stoneTop } from './stone.js';
import { calm } from './tween.js';
import { classOf } from '../game/units.js';
import { heroName } from '../game/campaign.js';
import '../styles/hearth.css';

const CODES = ['F', 'W', 'R', 'C', 'P'];
const RING = 1.25; // how far from the fire the party sits
const SIT = 0.42; // how far into the get-up clip the seated pose is
const EMBERS = 26;

/** The party's figures as they sit: [{ code, cls, name }] for the living. */
function sitters(state) {
  if (!state?.party) return [];
  return CODES.filter((c) => state.party[c] && !state.party[c].dead)
    .map((c) => ({ code: c, cls: classOf(c, state.party[c]), name: heroName(c, state.party[c]) }));
}

function fire(time) {
  const g = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 0.95 });
  const geo = new THREE.DodecahedronGeometry(0.09, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.Mesh(geo, rock);
    s.position.set(Math.cos(a) * 0.34, 0.04, Math.sin(a) * 0.34);
    s.scale.set(1 + (i % 3) * 0.15, 0.7, 1.1 - (i % 2) * 0.2);
    s.rotation.set(i, i * 2, 0);
    g.add(s);
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9, emissive: 0x5a1c04, emissiveIntensity: 0.6 });
  const log = new THREE.CylinderGeometry(0.035, 0.045, 0.5, 7);
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Mesh(log, wood);
    l.rotation.set(Math.PI / 2 - 0.5, (i / 4) * Math.PI * 2, 0, 'YXZ');
    const a = (i / 4) * Math.PI * 2;
    l.position.set(Math.sin(a) * 0.1, 0.1, Math.cos(a) * 0.1);
    g.add(l);
  }
  const coals = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0xff6a20 }));
  coals.rotation.x = -Math.PI / 2;
  coals.position.y = 0.012;
  g.add(coals);
  const flames = [];
  for (const [x, z, s, c] of [[0, 0, 1.9, 0xffb066], [0.07, 0.04, 1.3, 0xff9050], [-0.06, -0.03, 1.4, 0xffc27a]]) {
    const f = new THREE.Mesh(FLAME_GEO, flameShader(flameMaterial(c), time));
    f.position.set(x, 0.06, z);
    f.userData.size = s;
    g.add(f);
    flames.push(f);
  }
  return { g, flames };
}

function embers() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(EMBERS * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa050, size: 0.035, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  const life = Array.from({ length: EMBERS }, () => ({ t: Math.random(), x: 0, z: 0, d: 0 }));
  const tick = (dt) => {
    life.forEach((e, i) => {
      e.t += dt / (1.6 + (i % 5) * 0.3);
      if (e.t >= 1) {
        e.t = 0;
        e.x = (Math.random() - 0.5) * 0.25;
        e.z = (Math.random() - 0.5) * 0.25;
        e.d = (Math.random() - 0.5) * 0.4;
      }
      pos[i * 3] = e.x + e.d * e.t + Math.sin(e.t * 9 + i) * 0.04;
      pos[i * 3 + 1] = 0.15 + e.t * 1.3;
      pos[i * 3 + 2] = e.z + Math.cos(e.t * 7 + i) * 0.04;
    });
    geo.attributes.position.needsUpdate = true;
  };
  return { pts, tick };
}

/** A seated figure, its back to the dark, facing the fire at `a` round the ring. */
function seated(who, a) {
  const unit = { code: who.cls, name: who.name, team: 'heroes', variant: 0 };
  const model = buildGltfModel(unit) ?? buildModel(unit);
  const holder = new THREE.Group();
  holder.add(model.root);
  const x = Math.sin(a) * RING;
  const z = -Math.cos(a) * RING;
  holder.position.set(x, 0, z);
  holder.rotation.y = Math.atan2(-x, -z);
  const rig = model.gltf;
  const clip = rig?.clips.get(rig.names.rise);
  if (clip) {
    const act = rig.mixer.clipAction(clip);
    act.play();
    act.paused = true;
    act.time = clip.duration * SIT;
    rig.mixer.update(0);
    holder.userData.breathe = (t) => { model.root.position.y = Math.sin(t * 1.3 + a * 3) * 0.006; };
  } else {
    rig?.update(0.6, false);
    holder.userData.breathe = () => {};
  }
  return holder;
}

/**
 * Puts the hearth at the end of `box` (the camp's left column, never redrawn) and keeps its
 * party in step with `state()`. Returns null without WebGL.
 */
export function mountHearth(box, state) {
  const el = document.createElement('figure');
  el.className = 'camp-hearth';
  el.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const caption = document.createElement('figcaption');
  caption.textContent = 'By the fire';
  el.append(canvas, caption);
  let R;
  try {
    R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  box.append(el);
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.1;
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060a);
  scene.fog = new THREE.Fog(0x07060a, 3.4, 6.2);
  scene.add(new THREE.HemisphereLight(0x5a6a9a, 0x0a0806, 0.6));
  const light = new THREE.PointLight(0xff8a3d, 7, 5, 1.6);
  light.position.set(0, 0.45, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 3;
  scene.add(light);
  const floorTex = stoneTop().clone();
  floorTex.repeat.set(3, 3);
  floorTex.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.MeshStandardMaterial({ map: floorTex, color: 0x6a6259, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const time = { value: 0 };
  const hearth = fire(time);
  scene.add(hearth.g);
  const sparks = embers();
  scene.add(sparks.pts);
  const camera = new THREE.PerspectiveCamera(30, 2.4, 0.1, 20);
  camera.position.set(0, 1.2, 3.55);
  camera.lookAt(0, 0.42, -0.4);
  const party = new THREE.Group();
  scene.add(party);

  let key = '';
  let building = null;
  const rebuild = () => {
    const who = sitters(state());
    const k = who.map((w) => w.code + w.cls).join();
    if (k === key || building) return;
    key = k;
    el.hidden = !who.length;
    const files = [...new Set(who.map((w) => gltfSpec({ code: w.cls, name: w.name })?.file).filter(Boolean))];
    building = loadModels(files).then(() => {
      party.clear();
      const n = who.length;
      who.forEach((w, i) => {
        const a = n === 1 ? 0 : -1.3 + (2.6 * i) / (n - 1); // across the far side of the fire
        const fig = seated(w, a);
        fig.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        party.add(fig);
      });
      building = null;
      dirty = true;
    });
  };

  let w = 0;
  let h = 0;
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height || (r.width === w && r.height === h)) return;
    w = r.width;
    h = r.height;
    R.setPixelRatio(Math.min(2, devicePixelRatio));
    R.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1.8 ? 36 : 30; // a narrow phone: a little wider
    camera.updateProjectionMatrix();
    dirty = true;
  };

  let running = false;
  let last = 0;
  let checked = 0;
  let dirty = true;
  const camp = document.getElementById('camp');
  const shown = () => !camp.hidden && !document.hidden && el.isConnected && !el.hidden;
  const frame = (now) => {
    if (!shown()) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    const still = calm();
    if (now - last < (still ? 500 : 33) && !dirty) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    dirty = false;
    if (now - checked > 1000) {
      checked = now;
      rebuild();
      fit();
    }
    const t = now / 1000;
    time.value = still ? 0 : t;
    const a = Math.sin(t * 9) * 0.6 + Math.sin(t * 23) * 0.4;
    light.intensity = 7 + (still ? 0 : a * 1.2);
    light.position.x = still ? 0 : Math.sin(t * 5.3) * 0.04;
    for (const f of hearth.flames) {
      const s = f.userData.size;
      f.scale.set(s, s * (1.5 + (still ? 0 : a * 0.2)), s);
      f.quaternion.copy(camera.quaternion);
    }
    sparks.pts.visible = !still;
    if (!still) sparks.tick(dt);
    for (const fig of party.children) fig.userData.breathe?.(still ? 0 : t);
    R.render(scene, camera);
  };
  const start = () => {
    if (running || !shown()) return;
    running = true;
    checked = 0;
    requestAnimationFrame(frame);
  };
  new MutationObserver(start).observe(camp, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', start);
  addEventListener('resize', () => { checked = 0; start(); });
  start();
  return { refresh: () => { checked = 0; start(); } };
}
