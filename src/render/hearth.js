// The camp's hearth: a small window in the camp panel where the party sits round a fire in the
// dark. Its own renderer and scene (like portraits.js), loaded with the camp, drawn only while
// the camp is on screen, at most 30 frames a second. The fire's light is a plain PointLight:
// this scene is apart from the board's, whose light count stays fixed. Under calm() the flames
// hold still, no embers rise and it draws a frame now and then. What the party has been through
// shows on them (`dress`): a hero under half their hit points wears a bandage round the head, each
// relic glows in a hero's hand, and after a defeat (`mood('defeat')`) they sit slumped over a
// fire burned low.

import * as THREE from 'three';
import { buildGltfModel, gltfSpec, loadModels } from './gltfModels.js';
import { buildModel } from './models.js';
import { FLAME_GEO, flameMaterial, flameShader } from './flame.js';
import { stoneTop } from './stone.js';
import { campSky } from './campSky.js';
import { calm } from './tween.js';
import { regalia } from './regalia.js';
import { classOf } from '../game/units.js';
import { heroName, heroUnit } from '../game/campaign.js';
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

const bandageMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.95 });
const stainMat = new THREE.MeshStandardMaterial({ color: 0x8a2018, roughness: 0.9 });
const RELIC_COLOR = { phylactery: 0x30e070, horn: 0xffa020, veil: 0x8a60ff, jar: 0xff6a20, thread: 0xffc830, scale: 0x50b8ff };

/** A bone of a seated figure's rig by name, or null (the fallback models have none). */
/** The rig's node `name` (the glTF loader drops the dots from names: `handslot.r` is `handslotr`). */
const boneOf = (fig, name) => fig.getObjectByName(name.replace(/\./g, '')) ?? fig.getObjectByName(name) ?? null;

/** Hangs `obj` on `bone` at a world size of 1 (the bone's own scale undone). */
function hang(bone, obj) {
  bone.updateWorldMatrix(true, false);
  const s = new THREE.Vector3();
  bone.getWorldScale(s);
  obj.scale.setScalar(1 / (s.x || 1));
  bone.add(obj);
  return obj;
}

/** A strip of cloth round the head, a stain where the wound is. */
function bandage() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 6, 24), bandageMat);
  band.rotation.x = Math.PI / 2;
  const stain = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), stainMat);
  stain.position.set(0.2, 0, 0.26);
  stain.scale.set(1, 0.7, 0.4);
  g.add(band, stain);
  g.rotation.z = 0.28;
  g.position.y = 0.62; // the head bone is at the neck: round the brow
  g.userData.kind = 'bandage';
  return g;
}

/** A relic held in the hand: a small gem with a soft glow round it. */
function relicGem(id) {
  const color = RELIC_COLOR[id] ?? 0xffd27a;
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.3 }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(0.6);
  g.add(gem, halo);
  g.position.y = 0.16;
  g.userData = { kind: 'relic', id, gem, halo };
  return g;
}

let halo = null;
function haloMap() {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  halo = new THREE.CanvasTexture(c);
  return halo;
}

let beamMap = null;
/** A beam's light: bright at the foot, gone at the top, soft at its edges as it wraps the figure. */
function beamTexture() {
  if (beamMap) return beamMap;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const up = g.createLinearGradient(0, 128, 0, 0);
  up.addColorStop(0, 'rgba(255,240,190,1)');
  up.addColorStop(0.35, 'rgba(255,214,120,0.7)');
  up.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = up;
  g.fillRect(0, 0, 64, 128);
  // streaks of light running up it
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + (i % 3) * 0.15})`;
    g.fillRect((i * 7.3) % 64, 0, 2 + (i % 2) * 2, 128);
  }
  beamMap = new THREE.CanvasTexture(c);
  beamMap.colorSpace = THREE.SRGBColorSpace;
  beamMap.wrapS = THREE.RepeatWrapping;
  return beamMap;
}

/**
 * A pillar of light over a seated figure (`fig`): it rises from the ground, holds, and fades,
 * with motes climbing it and a ring on the floor. Returns its tick(t: seconds since it began),
 * false once it's over.
 */
function pillar(scene, fig, still) {
  const g = new THREE.Group();
  g.position.copy(fig.position);
  scene.add(g);
  const add = (geo, opacity) => {
    const mat = new THREE.MeshBasicMaterial({
      map: beamTexture(), color: 0xffd98a, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    g.add(m);
    return m;
  };
  const H = 2.4;
  const inner = add(new THREE.CylinderGeometry(0.17, 0.2, H, 24, 1, true).translate(0, H / 2, 0), 0.9);
  const outer = add(new THREE.CylinderGeometry(0.3, 0.36, H, 24, 1, true).translate(0, H / 2, 0), 0.4);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.42, 40).rotateX(-Math.PI / 2), ringMat);
  ring.position.y = 0.01;
  g.add(ring);
  const N = 22;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff0c0, size: 0.04, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  motes.visible = !still;
  g.add(motes);
  const LIFE = still ? 3.2 : 4.2;
  return (t) => {
    if (t >= LIFE) {
      scene.remove(g);
      g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      return false;
    }
    const rise = still ? 1 : Math.min(1, t / 0.6) ** 0.6;
    const fade = still ? Math.min(1, t / 0.4, (LIFE - t) / 0.8) : Math.min(1, (LIFE - t) / 1.1);
    inner.scale.set(1, rise, 1);
    outer.scale.set(1 + (1 - rise) * 0.8, rise, 1 + (1 - rise) * 0.8);
    inner.material.opacity = 0.9 * fade;
    outer.material.opacity = 0.4 * fade * (0.85 + Math.sin(t * 7) * 0.15 * (still ? 0 : 1));
    inner.material.map.offset.x = still ? 0 : t * 0.15;
    ringMat.opacity = 0.45 * fade * (still ? 1 : Math.min(1, t * 3));
    ring.scale.setScalar(still ? 1 : 1 + Math.min(1, t * 1.5) * 0.25);
    if (!still) {
      motes.material.opacity = fade;
      for (let i = 0; i < N; i++) {
        const k = (t * 0.45 + i / N) % 1;
        const a = i * 2.4 + t * 1.6;
        const r = 0.12 + (i % 4) * 0.05;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = k * H * 0.9 * rise;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      geo.attributes.position.needsUpdate = true;
    }
    return true;
  };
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
  R.shadowMap.autoUpdate = false;
  R.shadowMap.needsUpdate = true;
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
  const sky = campSky(scene); // the act's sky behind the fire (campSky.js)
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
        fig.userData.code = w.code;
        fig.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        party.add(fig);
      });
      building = null;
      dress(state());
      dirty = true;
    });
  };

  // What the party has been through, put on (or taken off) the seated figures.
  let low = false; // after a defeat: slumped, the fire burned low
  const dress = (st) => {
    const relics = [...(st?.relics ?? [])];
    const figs = party.children;
    figs.forEach((fig, i) => {
      const rec = st?.party?.[fig.userData.code];
      let hurt = false;
      try {
        const u = rec && heroUnit(fig.userData.code, rec);
        hurt = !!u && u.hp < u.maxHp * 0.75; // missing over a quarter of their HP after the camp's rest
      } catch { /* a record the camp can't read: no bandage */ }
      // The cape, clasp and glint of their level and attuned gear (regalia.js); the relic stays in the hand.
      try {
        const u = rec && heroUnit(fig.userData.code, rec);
        const key = u ? `${u.level}|${(u.items ?? []).join()}` : '';
        if (u && fig.userData.regKey !== key) {
          fig.userData.regalia?.dispose();
          fig.userData.regalia = regalia(fig, u, { gem: 0.1 });
          fig.userData.regKey = key;
        }
      } catch { /* a record the camp can't read: as they are */ }
      const head = fig.userData.head ??= boneOf(fig, 'head') ?? false;
      if (head) {
        const has = head.children.find((o) => o.userData.kind === 'bandage');
        if (hurt && !has) hang(head, bandage());
        if (!hurt && has) has.removeFromParent();
      }
      // Relics go round the party from the middle out, one a hero.
      const order = [...figs.keys()].sort((a, b) => Math.abs(a - (figs.length - 1) / 2) - Math.abs(b - (figs.length - 1) / 2));
      const mine = relics[order.indexOf(i)] ?? null;
      const hand = fig.userData.hand ??= boneOf(fig, 'handslot.r') ?? false;
      if (hand) {
        const has = hand.children.find((o) => o.userData.kind === 'relic');
        if (has && has.userData.id !== mine) has.removeFromParent();
        if (mine && (!has || has.userData.id !== mine)) hang(hand, relicGem(mine));
      }
      // Slumped after a defeat: leaning toward the fire, heads down.
      const root = fig.children[0];
      if (root) root.rotation.x = low ? 0.3 : 0;
    });
    dirty = true;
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
  const waiting = new Map(); // hero code -> when its pillar was asked for
  const beams = [];
  let last = 0;
  let checked = 0;
  let dirty = true;
  let shadowFrame = 0;
  const camp = document.getElementById('camp');
  const shown = () => !camp.hidden && !document.hidden && el.isConnected && !el.hidden;
  const frame = (now) => {
    if (!shown()) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    // Pause Hearth GPU rendering while an opaque modal overlay covers Camp.
    if (document.querySelector('.overlay:not([hidden])')) return;
    const still = calm();
    if (now - last < (still ? 500 : 33) && !dirty) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const wasDirty = dirty;
    dirty = false;
    if (now - checked > 1000) {
      checked = now;
      rebuild();
      fit();
      sky.set(state());
      dress(state());
    }
    R.shadowMap.needsUpdate = wasDirty || (++shadowFrame % 6 === 0);
    const t = now / 1000;
    time.value = still ? 0 : t;
    sky.tick(still ? 0 : t);
    const a = Math.sin(t * 9) * 0.6 + Math.sin(t * 23) * 0.4;
    light.intensity = (low ? 3.6 : 7) + (still ? 0 : a * (low ? 0.6 : 1.2));
    light.position.x = still ? 0 : Math.sin(t * 5.3) * 0.04;
    for (const f of hearth.flames) {
      const s = f.userData.size;
      const k = low ? 0.62 : 1;
      f.scale.set(s * k, s * k * (1.5 + (still ? 0 : a * 0.2)), s * k);
      f.quaternion.copy(camera.quaternion);
    }
    sparks.pts.visible = !still && !low;
    for (const fig of party.children) {
      fig.userData.regalia?.tick(t);
      const r = fig.userData.hand?.children?.find((o) => o.userData.kind === 'relic');
      if (r) {
        r.userData.gem.rotation.y = still ? 0 : t * 1.4;
        r.userData.halo.material.opacity = 0.3 + (still ? 0 : 0.1 * Math.sin(t * 2.3));
      }
    }
    if (!still) sparks.tick(dt);
    for (const fig of party.children) fig.userData.breathe?.(still ? 0 : t);
    // A hero who levelled up: a pillar of light once their figure sits there (`celebrate`).
    for (const [code, at] of [...waiting]) {
      const fig = party.children.find((f) => f.userData.code === code);
      if (fig) {
        waiting.delete(code);
        beams.push({ tick: pillar(scene, fig, still), from: now });
      } else if (now - at > 8000) waiting.delete(code);
    }
    for (const b of [...beams]) if (!b.tick((now - b.from) / 1000)) beams.splice(beams.indexOf(b), 1);
    if (beams.length || waiting.size) dirty = true;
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
  return {
    refresh: () => { checked = 0; start(); },
    /** 'defeat': the party sits slumped over a low fire until the next mood; anything else lifts it. */
    mood: (m) => {
      low = m === 'defeat';
      dress(state());
      checked = 0;
      start();
    },
    /** The heroes `codes` just levelled up: each gets a pillar of light where they sit. */
    celebrate: (codes) => {
      const now = performance.now();
      for (const c of codes) waiting.set(c, now);
      dirty = true;
      checked = 0;
      start();
    },
  };
}
