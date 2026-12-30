// Dynamic 3D Weather particle renderer (lazy-loaded by src/main.js).
// Renders falling rain (storm), drifting snow (blizzard), rising embers (ashfall), or
// crimson motes (bloodmoon) over the 3D dungeon board with zero impact on title bundle.

import * as THREE from 'three';

const CONFIGS = {
  storm:     { count: 420, color: 0x7fd4ff, size: 0.11, vx: 1.4, vy: -9.5, vz: 0.8, opacity: 0.65, fogTint: 0x102033 },
  blizzard:  { count: 380, color: 0xdff6ff, size: 0.16, vx: 2.2, vy: -2.4, vz: 1.1, opacity: 0.78, fogTint: 0x182534 },
  ashfall:   { count: 320, color: 0xff8a3d, size: 0.15, vx: 0.6, vy: 1.3,  vz: -0.5, opacity: 0.8,  fogTint: 0x26140e },
  bloodmoon: { count: 260, color: 0xff3b64, size: 0.16, vx: 0.3, vy: 0.75, vz: 0.3, opacity: 0.72, fogTint: 0x280d16 },
};

export function createWeatherVfx(stage, weatherId, width = 16, height = 14) {
  const cfg = CONFIGS[weatherId];
  if (!cfg || !stage?.scene) return null;

  const spanX = Math.max(14, width + 4);
  const spanZ = Math.max(14, height + 4);
  const spanY = 12;
  const positions = new Float32Array(cfg.count * 3);
  for (let i = 0; i < cfg.count; i++) {
    positions[i * 3]     = (Math.random() - 0.5) * spanX + width * 0.5;
    positions[i * 3 + 1] = Math.random() * spanY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spanZ + height * 0.5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: cfg.color,
    size: cfg.size,
    transparent: true,
    opacity: cfg.opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = `weather-${weatherId}`;
  points.userData.noAO = true;
  points.userData.noReflect = true;
  stage.scene.add(points);

  const prevFog = stage.scene.fog?.color?.getHex?.() ?? null;
  if (stage.scene.fog?.color) stage.scene.fog.color.setHex(cfg.fogTint);

  const minX = width * 0.5 - spanX * 0.5;
  const minZ = height * 0.5 - spanZ * 0.5;

  const tick = (dt) => {
    const step = Math.min(0.05, dt || 0.016);
    const pos = geo.attributes.position.array;
    for (let i = 0; i < cfg.count; i++) {
      const ix = i * 3;
      pos[ix]     += cfg.vx * step;
      pos[ix + 1] += cfg.vy * step;
      pos[ix + 2] += cfg.vz * step;
      if (pos[ix + 1] < 0) pos[ix + 1] += spanY;
      if (pos[ix + 1] > spanY) pos[ix + 1] -= spanY;
      if (pos[ix] < minX) pos[ix] += spanX;
      if (pos[ix] > minX + spanX) pos[ix] -= spanX;
      if (pos[ix + 2] < minZ) pos[ix + 2] += spanZ;
      if (pos[ix + 2] > minZ + spanZ) pos[ix + 2] -= spanZ;
    }
    geo.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    stage.scene.remove(points);
    geo.dispose();
    mat.dispose();
    if (prevFog !== null && stage.scene.fog?.color) stage.scene.fog.color.setHex(prevFog);
  };

  return { weatherId, points, tick, dispose };
}
