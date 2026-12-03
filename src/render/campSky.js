// The sky over the camp's fire (render/hearth.js), by the act the party has reached: stars over
// the crypt, a grave-green mist over the catacombs, a violet haze round the nest, a low moon in a
// sandy dusk over the sunken halls, red smoke over the bridge, and an aurora over the Frozen
// Deep. One backdrop quad behind the fire, its own shader; it fades into the camp's dark at its
// foot and sides. Under `calm()` the hearth stops its clock, so the sky holds still.

import * as THREE from 'three';
import { NODES } from '../game/campaign.js';
import { actFor } from './mood.js';

const v3 = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

// Each act: the horizon and the top, how many stars, an aurora, a haze and its colour, a moon.
export const SKIES = [
  { horizon: 0x131c30, zenith: 0x05070f, stars: 0.3, aurora: 0, haze: 0, hazeColor: 0x000000, moon: 0 }, // I: the crypt
  { horizon: 0x10221a, zenith: 0x040906, stars: 0.16, aurora: 0, haze: 0.55, hazeColor: 0x1e3424, moon: 0 }, // II: grave-green mist
  { horizon: 0x1d1230, zenith: 0x07040e, stars: 0.26, aurora: 0, haze: 0.35, hazeColor: 0x2c1a44, moon: 0 }, // III: violet haze
  { horizon: 0x3c2614, zenith: 0x0b0705, stars: 0.08, aurora: 0, haze: 0.6, hazeColor: 0x4c3219, moon: 1 }, // IV: a sandy dusk, a low moon
  { horizon: 0x3a1008, zenith: 0x090303, stars: 0.04, aurora: 0, haze: 0.55, hazeColor: 0x42140a, moon: 0 }, // V: red smoke
  { horizon: 0x0e1a2a, zenith: 0x03060c, stars: 0.34, aurora: 0.9, haze: 0, hazeColor: 0x000000, moon: 0 }, // VI: the aurora
];

/** The act whose sky the camp shows: the last room the party fought in (an Endless floor's own). */
export function skyAct(state) {
  if (!state) return 0;
  if (state.endless) return actFor(`deep:${state.endless.seed}:${state.endless.floor}`);
  const last = [...(state.cleared ?? [])].reverse().find((id) => NODES[id]?.kind === 'fight');
  return last ? actFor(last) : 0;
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uHorizon, uZenith, uHazeColor, uBg;
  uniform float uStars, uAurora, uHaze, uMoon;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float stars(vec2 uv) {
    vec2 g = uv * vec2(110.0, 28.0);
    vec2 id = floor(g);
    float h = hash(id);
    if (h > uStars) return 0.0;
    vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
    float d = length(fract(g) - 0.5 - o * 0.6);
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + h * 3.0) + h * 40.0);
    return smoothstep(0.08, 0.0, d) * twinkle * (0.35 + h / max(uStars, 0.01));
  }

  void main() {
    float y = vUv.y;
    vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.85, y));
    c += stars(vUv) * vec3(1.0, 0.94, 0.84) * smoothstep(0.12, 0.45, y);
    if (uAurora > 0.0) {
      float x = vUv.x * 5.0;
      float wave = 0.42 + 0.1 * sin(x * 1.3 + uTime * 0.17) + 0.12 * noise(vec2(x * 0.8 + uTime * 0.05, uTime * 0.07));
      float band = smoothstep(wave - 0.04, wave + 0.06, y) * (1.0 - smoothstep(wave + 0.06, wave + 0.42, y));
      float streaks = 0.45 + 0.55 * noise(vec2(vUv.x * 70.0, uTime * 0.25));
      vec3 hue = mix(vec3(0.12, 0.85, 0.55), vec3(0.42, 0.3, 0.85), smoothstep(wave, wave + 0.4, y));
      c += uAurora * band * streaks * hue * 0.55;
    }
    if (uMoon > 0.0) {
      vec2 p = (vUv - vec2(0.74, 0.5)) * vec2(4.2, 1.0);
      float d = length(p);
      c += uMoon * (smoothstep(0.075, 0.065, d) * vec3(0.95, 0.82, 0.62) * 0.7 + smoothstep(0.3, 0.0, d) * vec3(0.4, 0.26, 0.12) * 0.25);
    }
    if (uHaze > 0.0) {
      float n = noise(vec2(vUv.x * 3.0 + uTime * 0.03, y * 3.5 - uTime * 0.01));
      c = mix(c, uHazeColor, uHaze * n * (1.0 - smoothstep(0.0, 0.75, y)));
    }
    // Into the camp's dark at its foot (behind the floor's edge) and at the sides.
    float keep = smoothstep(0.0, 0.2, y) * smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    gl_FragColor = vec4(mix(uBg, c, keep), 1.0);
  }
`;

/** The sky's quad, for `scene`; `set(state)` picks its act, `tick(t)` moves it. */
export function campSky(scene, bg = 0x07060a) {
  const uniforms = {
    uTime: { value: 0 },
    uHorizon: { value: new THREE.Vector3() },
    uZenith: { value: new THREE.Vector3() },
    uHazeColor: { value: new THREE.Vector3() },
    uBg: { value: v3(bg) },
    uStars: { value: 0 },
    uAurora: { value: 0 },
    uHaze: { value: 0 },
    uMoon: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4.4),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false }),
  );
  mesh.position.set(0, 1.5, -5.2);
  mesh.renderOrder = -1;
  scene.add(mesh);
  let act = -1;
  return {
    mesh,
    /** Shows the sky of the act `state` has reached. Returns true if it changed. */
    set(state) {
      const a = skyAct(state);
      if (a === act) return false;
      act = a;
      const s = SKIES[a] ?? SKIES[0];
      uniforms.uHorizon.value.copy(v3(s.horizon));
      uniforms.uZenith.value.copy(v3(s.zenith));
      uniforms.uHazeColor.value.copy(v3(s.hazeColor));
      uniforms.uStars.value = s.stars;
      uniforms.uAurora.value = s.aurora;
      uniforms.uHaze.value = s.haze;
      uniforms.uMoon.value = s.moon;
      return true;
    },
    tick(t) { uniforms.uTime.value = t; },
  };
}
