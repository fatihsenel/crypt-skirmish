// Carved tabletop miniature base pedestals by hero archetype and monster tier.
// Procedurally drawn once per archetype onto 128×128 canvases and cached.

import * as THREE from 'three';

const FRONTLINE = new Set(['Fighter', 'Paladin', 'Barbarian', 'Monk']);
const SKIRMISH = new Set(['Rogue', 'Ranger']);
const DIVINE = new Set(['Cleric', 'Bard']);

const cache = new Map();

function paint(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const cx = 64, cy = 64;

  // Base stone / iron fill with subtle radial bevel
  const bg = g.createRadialGradient(cx, cy, 8, cx, cy, 62);
  if (kind === 'boss') {
    bg.addColorStop(0, '#1d1418');
    bg.addColorStop(1, '#0d090c');
  } else if (kind === 'front') {
    bg.addColorStop(0, '#363230');
    bg.addColorStop(1, '#201c1a');
  } else if (kind === 'skirmish') {
    bg.addColorStop(0, '#2a2f36');
    bg.addColorStop(1, '#181c22');
  } else if (kind === 'caster') {
    bg.addColorStop(0, '#2c2734');
    bg.addColorStop(1, '#191520');
  } else {
    bg.addColorStop(0, '#332b26');
    bg.addColorStop(1, '#1f1916');
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);

  // Subtle carved stone ring
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, 54, 0, Math.PI * 2);
  g.stroke();

  let emTex = null;

  if (kind === 'front') {
    // 8 forged brass rivets + subtle cross-bracing
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, 46, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = cx + Math.cos(a) * 50, y = cy + Math.sin(a) * 50;
      g.fillStyle = '#0e0b09';
      g.beginPath(); g.arc(x + 1, y + 1, 3.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d9b45a';
      g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'skirmish') {
    // Carved slate chevrons / dagger notches around the bevel
    g.strokeStyle = 'rgba(180,196,216,0.34)';
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.save();
      g.translate(cx + Math.cos(a) * 49, cy + Math.sin(a) * 49);
      g.rotate(a);
      g.beginPath();
      g.moveTo(-4, -3); g.lineTo(3, 0); g.lineTo(-4, 3);
      g.stroke();
      g.restore();
    }
  } else if (kind === 'caster' || kind === 'boss') {
    // Glowing etched runes (caster) or glowing cracked obsidian fissures (boss)
    const ec = document.createElement('canvas');
    ec.width = ec.height = 128;
    const eg = ec.getContext('2d');
    eg.strokeStyle = '#ffffff';
    eg.lineCap = 'round';
    if (kind === 'caster') {
      eg.lineWidth = 2.2;
      eg.beginPath(); eg.arc(cx, cy, 49, 0, Math.PI * 2); eg.stroke();
      eg.lineWidth = 1.4;
      eg.beginPath(); eg.arc(cx, cy, 37, 0, Math.PI * 2); eg.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        eg.beginPath();
        eg.moveTo(cx + Math.cos(a) * 39, cy + Math.sin(a) * 39);
        eg.lineTo(cx + Math.cos(a) * 47, cy + Math.sin(a) * 47);
        eg.stroke();
      }
      g.drawImage(ec, 0, 0);
    } else {
      // Jagged radiating obsidian fissures
      eg.lineWidth = 2.4;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        eg.beginPath();
        eg.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
        eg.lineTo(cx + Math.cos(a + 0.14) * 34, cy + Math.sin(a + 0.14) * 34);
        eg.lineTo(cx + Math.cos(a - 0.08) * 55, cy + Math.sin(a - 0.08) * 55);
        eg.stroke();
      }
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.lineWidth = 4;
      g.drawImage(ec, 0, 0);
    }
    emTex = new THREE.CanvasTexture(ec);
  } else {
    // Weathered crypt flagstone cracks for regular monsters
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.4;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      g.lineTo(cx + Math.cos(a + 0.2) * 36, cy + Math.sin(a + 0.2) * 36);
      g.lineTo(cx + Math.cos(a - 0.1) * 54, cy + Math.sin(a - 0.1) * 54);
      g.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const out = { map, emTex };
  cache.set(kind, out);
  return out;
}

/** Return the tabletop base styling for `unit`. */
export function baseSpec(unit) {
  if (unit.team === 'heroes') {
    if (FRONTLINE.has(unit.cls)) {
      return { rimColor: 0xd4ab55, metalness: 0.62, roughness: 0.34, ...paint('front'), emissive: 0x000000, emissiveIntensity: 0, scale: 1 };
    }
    if (SKIRMISH.has(unit.cls)) {
      return { rimColor: 0x9aa6b8, metalness: 0.58, roughness: 0.38, ...paint('skirmish'), emissive: 0x000000, emissiveIntensity: 0, scale: 1 };
    }
    const runeColor = unit.cls === 'Druid' ? 0x6ee698 : DIVINE.has(unit.cls) ? 0xffd76a : 0x9cb8ff;
    return { rimColor: 0xdcb862, metalness: 0.58, roughness: 0.36, ...paint('caster'), emissive: runeColor, emissiveIntensity: 0.75, scale: 1 };
  }
  if (unit.lair || unit.rises) {
    return { rimColor: 0x6a2222, metalness: 0.65, roughness: 0.35, ...paint('boss'), emissive: 0xff5a30, emissiveIntensity: 1.05, scale: 1.08 };
  }
  return { rimColor: 0x8f2b2b, metalness: 0.45, roughness: 0.5, ...paint('monster'), emissive: 0x000000, emissiveIntensity: 0, scale: 1 };
}
