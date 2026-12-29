// Animated GLSL Elemental Ground Shader Overlay (Item 2).
// Renders animated flickering cyan arcs, pulsing molten magma veins, or glittering frost
// on active elemental tiles with zero texture assets.

import * as THREE from 'three';

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uMode; // 0 = fire/magma, 1 = lightning, 2 = frost
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float edge = smoothstep(1.0, 0.55, max(abs(p.x), abs(p.y)));
    float pat = 0.0;
    if (uMode < 0.5) {
      // Pulsing molten magma veins
      float w = sin(vUv.x * 12.0 + uTime * 2.4) * cos(vUv.y * 12.0 - uTime * 1.9);
      pat = smoothstep(0.15, 0.85, w * 0.5 + 0.5);
    } else if (uMode < 1.5) {
      // Crackling lightning arcs
      float arc = abs(sin((vUv.x + vUv.y) * 14.0 + uTime * 7.5 + sin(vUv.y * 9.0)));
      pat = pow(1.0 - arc, 4.0);
    } else {
      // Glittering crystalline frost sheen
      float spark = pow(max(0.0, sin(vUv.x * 18.0 + uTime * 1.4) * cos(vUv.y * 18.0 - uTime * 1.1)), 5.0);
      pat = 0.35 + spark * 0.65;
    }
    vec3 col = mix(uColorA, uColorB, pat);
    gl_FragColor = vec4(col, edge * (0.28 + pat * 0.48));
  }
`;

const PALETTES = {
  fire:      { a: 0x991b1b, b: 0xff964f, mode: 0 },
  lightning: { a: 0x0284c7, b: 0x7fd4ff, mode: 1 },
  frost:     { a: 0x38bdf8, b: 0xe0f2fe, mode: 2 },
};

/** Spawn a temporary or persistent GLSL elemental tile glow at (x, z). */
export function spawnElementalTileShader(stage, { x, z, y = 0.042, kind = 'fire', duration = 2600 } = {}) {
  if (!stage?.scene) return null;
  const pal = PALETTES[kind] ?? PALETTES.fire;
  const geo = new THREE.PlaneGeometry(0.92, 0.92);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(pal.a) },
      uColorB: { value: new THREE.Color(pal.b) },
      uMode: { value: pal.mode },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  stage.scene.add(mesh);

  const start = performance.now();
  const tick = (dt) => {
    mat.uniforms.uTime.value += Math.min(0.05, dt || 0.016);
    if (duration > 0 && performance.now() - start >= duration) {
      stage.tickers.delete(tick);
      stage.scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    }
  };
  stage.tickers.add(tick);
  return { mesh, tick };
}
