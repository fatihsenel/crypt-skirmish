// What a hero carries, shown on their figure (drawn only): a run's relic hangs glowing at the
// belt in its own colour, an attuned item glints on the chest now and then, and from level 5 the
// cape is dyed in the hero's colour and pinned with a gold clasp. Used by the board's figures
// (`UnitView.regalia`) and the camp's hearth (`hearth.js`). Under `calm()` the charm doesn't sway
// or pulse and the glint stays a steady spark.

import * as THREE from 'three';
import { calm } from './tween.js';
import { SPECS } from './modelSpecs.js';
import { ITEMS } from '../game/items.js';
import { loadCosmetics, CLOAK_PALETTES } from '../game/cosmetics.js';

/** Each relic's colour (game/items.js RELICS). */
export const RELIC_COLOR = { phylactery: 0x30e070, horn: 0xffa020, veil: 0x8a60ff, jar: 0xff6a20, thread: 0xffc830, scale: 0x50b8ff };
const CAPE_LEVEL = 5;
// Where each piece sits on its bone, in the rig's units.
const SPOT = { clasp: [0, 0.55, 0.38], glint: [-0.2, 0.35, 0.42], charm: [0.42, 0.05, 0.28] };

/** A rig's node by name (the glTF loader drops the dots: `handslot.r` is `handslotr`). */
export const boneOf = (fig, name) => fig.getObjectByName(name.replace(/\./g, '')) ?? fig.getObjectByName(name) ?? null;

/** Hangs `obj` on `bone` at a world size of 1 (the bone's own scale undone). */
export function hang(bone, obj) {
  bone.updateWorldMatrix(true, false);
  const s = new THREE.Vector3();
  bone.getWorldScale(s);
  obj.scale.setScalar(1 / (s.x || 1));
  bone.add(obj);
  return obj;
}

let haloMap = null;
/** A soft round glow. */
export function halo() {
  if (haloMap) return haloMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  haloMap = new THREE.CanvasTexture(c);
  haloMap.colorSpace = THREE.SRGBColorSpace;
  return haloMap;
}

let starMap = null;
/** A four-pointed glint. */
function star() {
  if (starMap) return starMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 10);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,0.95)';
  for (const [w, h] of [[2.2, 30], [30, 2.2]]) {
    x.beginPath();
    x.ellipse(32, 32, w, h, 0, 0, Math.PI * 2);
    x.fill();
  }
  starMap = new THREE.CanvasTexture(c);
  starMap.colorSpace = THREE.SRGBColorSpace;
  return starMap;
}

/** A relic as a small gem on a cord, with a soft glow round it. `size` is its world size. */
export function relicGem(id, size = 0.11) {
  const color = RELIC_COLOR[id] ?? 0xffd27a;
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.3 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(size * 5.5);
  g.add(gem, glow);
  g.userData = { kind: 'relic', id, gem, halo: glow };
  return g;
}

/**
 * Dresses figure `fig` (a glTF hero) for `unit`: the cape and clasp from its level, the glint
 * from its attuned items. `relic(id)` hangs (or takes off) a relic; `tick(t)` moves them.
 * Returns null for a figure without a rig.
 */
export function regalia(fig, unit, { gem = 0.06 } = {}) {
  const hips = boneOf(fig, 'hips');
  const chest = boneOf(fig, 'chest');
  if (!hips || !chest) return null;
  const parts = { charm: null, glint: null, clasp: null };
  const seed = (unit.id ?? 0) * 1.7 + (unit.code?.charCodeAt(0) ?? 0);
  // Places are in the rig's own units (the packs stand about 2.4 tall); sizes are world sizes.

  // Level 5 and up (or custom Cloak Palette): the cape takes the hero's/palette's colour and a gold clasp pins it.
  const cloakHex = CLOAK_PALETTES[loadCosmetics().cloakPalette]?.hex ?? null;
  if ((unit.level ?? 1) >= CAPE_LEVEL || cloakHex) {
    const dye = cloakHex ?? unit.color ?? 0x8a2a2a;
    fig.traverse((o) => {
      if (!o.isMesh || !/_Cape$/.test(o.name)) return;
      if (!o.userData.capeBase) { // its own: the dye touches only this figure
        o.material = o.material.clone();
        o.userData.ownMat = true;
        o.userData.capeBase = o.material.color.clone();
      }
      o.material.color.copy(o.userData.capeBase).lerp(new THREE.Color(dye), cloakHex ? 0.68 : 0.55);
    });
    const clasp = new THREE.Group();
    const own = SPECS[unit.code]?.clasp; // a figure of our own says where, and wears a smaller one
    const size = own ? gem * 0.7 : gem;
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0b44a, metalness: 0.85, roughness: 0.3, emissive: 0x3a2506 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(size * 1.05, size * 1.05, size * 0.4, 16).rotateX(Math.PI / 2), gold);
    const stone = new THREE.Mesh(new THREE.SphereGeometry(size * 0.5, 10, 6), new THREE.MeshStandardMaterial({ color: dye, emissive: dye, emissiveIntensity: 0.35, roughness: 0.25 }));
    stone.position.z = size * 0.22;
    clasp.add(disc, stone);
    clasp.position.set(...(own ?? SPOT.clasp));
    parts.clasp = hang(chest, clasp);
  }

  // An attuned item: a glint on the chest every few seconds.
  const attuned = (unit.items ?? []).filter((id) => ITEMS[id]?.attune);
  if (attuned.length) {
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), color: 0xfff0c0, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    glint.renderOrder = 5;
    glint.position.set(...SPOT.glint);
    parts.glint = hang(chest, glint);
    parts.glint.userData.size = gem * 3.2 * (attuned.length > 1 ? 1.25 : 1);
  }

  return {
    relic(id) {
      if (parts.charm?.userData.id === (id ?? null)) return;
      parts.charm?.removeFromParent();
      parts.charm = null;
      if (!id) return;
      const charm = relicGem(id, gem);
      charm.position.set(...SPOT.charm); // at the belt, to one side
      parts.charm = hang(hips, charm);
    },
    tick(t) {
      const still = calm();
      if (parts.charm) {
        const { gem: g, halo: h } = parts.charm.userData;
        g.rotation.y = still ? 0.4 : t * 1.4 + seed;
        const p = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.6 + seed);
        g.material.emissiveIntensity = 0.45 + p * 0.5;
        h.material.opacity = 0.26 + p * 0.22;
        parts.charm.rotation.z = still ? 0 : Math.sin(t * 1.9 + seed) * 0.18;
      }
      if (parts.glint) {
        // A quick flash every 3.2 s (spread out between heroes).
        const u = ((t + seed) % 3.2) / 3.2;
        const f = still ? 0.45 : Math.max(0, 1 - Math.abs(u - 0.5) / 0.06);
        parts.glint.material.opacity = f;
        parts.glint.material.rotation = still ? 0.3 : u * 3;
        parts.glint.scale.setScalar(parts.glint.userData.size * (0.5 + f * 0.7));
      }
    },
    dispose() {
      for (const p of Object.values(parts)) p?.removeFromParent();
    },
  };
}
