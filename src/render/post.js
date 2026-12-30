// Post-processing, loaded only when it's wanted (stage.js imports this file on demand): a bloom
// that makes what burns bright glow (the Glow setting), and photo mode's depth of field. The
// scene is drawn into a multisampled half-float target, so edges stay smooth and light above
// white survives until OutputPass tone-maps it as the plain render would.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

// Bloom: selective HDR glow on flames, coals, spells, shrines, phylacteries, and 3D companions.
const BLOOM = { strength: 0.92, radius: 0.56, threshold: 0.65 };

// The plain render clears to the background colour as it is; here it is drawn into the target
// and tone-mapped with everything else, which would darken it to black. So the background is
// swapped for the colour that ACES (as three.js applies it, ShaderChunk tonemapping_pars) maps
// back onto the plain one.
const ACES_IN = [[0.59719, 0.076, 0.0284], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]];
const ACES_OUT = [[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]];
const mul = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
const rrt = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081);
const aces = (c) => mul(ACES_OUT, mul(ACES_IN, c.map((x) => x / 0.6)).map(rrt)).map((x) => Math.min(1, Math.max(0, x)));
function untoned(color) {
  const want = color.toArray();
  let c = [...want];
  for (let i = 0; i < 80; i++) {
    const got = aces(c);
    c = c.map((x, k) => Math.max(0, x + (want[k] - got[k]) * 4));
  }
  return new THREE.Color().fromArray(c);
}

// An act's colour grade (mood.js `grade`), on the finished image: a tint, saturation and
// contrast about mid-grey, with the shadows leaning toward the tint a little more than the lights.
// `punch` (0..1, a crit or a kill for a moment) splits the colours toward the screen's edges and
// drains them a little.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tint: { value: new THREE.Vector3(1, 1, 1) },
    sat: { value: 1 },
    contrast: { value: 1 },
    punch: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 tint; uniform float sat; uniform float contrast; uniform float punch; varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = t.rgb;
      if (punch > 0.001) {
        vec2 d = vUv - 0.5;
        vec2 off = d * dot(d, d) * 0.24 * punch; // nothing in the middle, most at the corners
        c.r = texture2D(tDiffuse, vUv + off).r;
        c.b = texture2D(tDiffuse, vUv - off).b;
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat * (1.0 - 0.55 * punch));
      c = (c - 0.5) * contrast + 0.5;
      c *= mix(tint * tint, tint, clamp(l * 2.0, 0.0, 1.0)); // the shadows take more of it
      // Subtle gothic corner vignette so the lit dungeon diorama pops at center stage
      float vig = 1.0 - smoothstep(0.42, 0.98, length(vUv - 0.5) * 1.25) * 0.28;
      c *= vig;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
    }`,
};
const NO_GRADE = { tint: [1, 1, 1], sat: 1, contrast: 1 };

// A tilt-shift: the top and bottom of the screen blur a little, so the board reads as a tabletop
// miniature. Two passes (across, then down), the blur growing past a sharp band round FOCUS.
const TILT = { focus: 0.52, band: 0.2, px: 2.2 };
const TiltShader = {
  uniforms: { tDiffuse: { value: null }, step: { value: new THREE.Vector2() }, focus: { value: TILT.focus }, band: { value: TILT.band } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 step; uniform float focus; uniform float band; varying vec2 vUv;
    void main() {
      float amount = smoothstep(band, 0.5, abs(vUv.y - focus));
      if (amount < 0.002) { gl_FragColor = texture2D(tDiffuse, vUv); return; } // the sharp middle: one tap, not nine
      vec2 d = step * amount;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.1633;
      sum += (texture2D(tDiffuse, vUv - d) + texture2D(tDiffuse, vUv + d)) * 0.1531;
      sum += (texture2D(tDiffuse, vUv - 2.0 * d) + texture2D(tDiffuse, vUv + 2.0 * d)) * 0.12245;
      sum += (texture2D(tDiffuse, vUv - 3.0 * d) + texture2D(tDiffuse, vUv + 3.0 * d)) * 0.0918;
      sum += (texture2D(tDiffuse, vUv - 4.0 * d) + texture2D(tDiffuse, vUv + 4.0 * d)) * 0.051;
      gl_FragColor = sum;
    }`,
};

// Photo mode's looks, on the finished picture: 1 an old print (sepia, grain that moves, a burnt
// vignette and the odd scratch), 2 a miniature (with the tilt-shift strong: richer colour and a
// little more contrast, like a painted model under a lamp), 3 pen and ink (`ink`: outlines where
// the picture's tone or colour jumps, wobbled a hair like a drawn line, hatching by how dark it is,
// crossed in the shadows, on warm paper with a thin wash of the scene's colour).
const LookShader = {
  uniforms: { tDiffuse: { value: null }, look: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, texel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) }, px: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float look; uniform float time; uniform float aspect; uniform vec2 texel; uniform float px; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float lum(vec2 uv) { return dot(texture2D(tDiffuse, uv).rgb, vec3(0.2126, 0.7152, 0.0722)); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    vec3 ink(vec3 c, float l) {
      vec2 fc = gl_FragCoord.xy / px; // in CSS pixels, so the lines are the same on any screen
      // A drawn line wanders a little.
      vec2 wob = (vec2(noise(fc * 0.06), noise(fc * 0.06 + 17.0)) - 0.5) * texel * px * 1.4;
      vec2 uv = vUv + wob, o = texel * max(1.3, px * 0.85); // a line about as thick on any screen
      float tl = lum(uv + vec2(-o.x, o.y)), tc = lum(uv + vec2(0.0, o.y)), tr = lum(uv + o);
      float ml = lum(uv - vec2(o.x, 0.0)), mr = lum(uv + vec2(o.x, 0.0));
      float bl = lum(uv - o), bc = lum(uv - vec2(0.0, o.y)), br = lum(uv + vec2(o.x, -o.y));
      float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
      vec3 cx = texture2D(tDiffuse, uv + vec2(o.x, 0.0)).rgb - texture2D(tDiffuse, uv - vec2(o.x, 0.0)).rgb;
      vec3 cy = texture2D(tDiffuse, uv + vec2(0.0, o.y)).rgb - texture2D(tDiffuse, uv - vec2(0.0, o.y)).rgb;
      float edge = max(length(vec2(gx, gy)) * 1.1, (length(cx) + length(cy)) * 0.45);
      float line = smoothstep(0.16, 0.42, edge) * (0.75 + 0.25 * noise(fc * 0.3));
      // Hatching: one way in the half-tones, crossed in the shadows, dense in the darkest.
      float t = clamp(pow(max(l, 0.0), 0.75) * 1.25, 0.0, 1.0);
      float jit = noise(fc * 0.02) * 2.0;
      float h1 = smoothstep(0.62, 0.38, abs(fract((fc.x + fc.y + jit) / 6.0) - 0.5) * 2.0);
      float h2 = smoothstep(0.62, 0.38, abs(fract((fc.x - fc.y - jit) / 6.0) - 0.5) * 2.0);
      float h3 = smoothstep(0.7, 0.4, abs(fract((fc.y + jit) / 3.5) - 0.5) * 2.0);
      float hatch = h1 * (1.0 - smoothstep(0.42, 0.62, t)) + h2 * (1.0 - smoothstep(0.22, 0.38, t)) + h3 * (1.0 - smoothstep(0.06, 0.16, t)) * 0.7;
      hatch = clamp(hatch, 0.0, 1.0) * 0.8;
      // The empty dark round the room stays paper, a little aged, with a few strokes.
      float empty = (1.0 - smoothstep(0.05, 0.14, l)) * (1.0 - smoothstep(0.08, 0.24, edge));
      hatch *= 1.0 - empty;
      // Warm paper with fibres, and a thin wash of the scene's own colour.
      float fib = noise(fc * vec2(0.9, 0.12)) * 0.05 + noise(fc * 0.04) * 0.06;
      vec3 paper = vec3(0.95, 0.9, 0.79) - fib;
      vec3 hue = c / max(max(c.r, max(c.g, c.b)), 0.04);
      vec3 wash = mix(vec3(1.0), hue, 0.38 * smoothstep(0.03, 0.25, l));
      vec3 inkCol = vec3(0.16, 0.1, 0.07);
      vec3 col = paper * wash * (1.0 - empty * 0.12);
      col = mix(col, inkCol, hatch * 0.75);
      col = mix(col, inkCol, clamp(line, 0.0, 1.0) * 0.92);
      vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
      col *= mix(0.82, 1.0, smoothstep(0.9, 0.4, length(d) / max(aspect, 1.0) * 1.3));
      return col;
    }
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = t.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      if (look < 1.5) {
        vec3 sep = vec3(l * 1.07 + 0.06, l * 0.92 + 0.04, l * 0.7 + 0.02);
        sep = (sep - 0.5) * 1.12 + 0.5;
        float g = hash(floor(vUv * vec2(aspect, 1.0) * 520.0) + floor(time * 18.0)) - 0.5;
        sep += g * 0.09;
        float f = floor(time * 6.0); // a scratch or two, somewhere new a few times a second
        for (int i = 0; i < 2; i++) {
          float at = hash(vec2(f, float(i) + 3.0));
          float on = step(0.55, hash(vec2(f, float(i) + 7.0)));
          sep -= smoothstep(0.0012, 0.0, abs(vUv.x - at + sin(vUv.y * 9.0 + at * 20.0) * 0.002)) * on * 0.16;
        }
        vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
        float v = smoothstep(0.95, 0.35, length(d) / max(aspect, 1.0) * 1.35);
        sep *= mix(vec3(0.42, 0.3, 0.2), vec3(1.0), v);
        c = sep;
      } else if (look < 2.5) {
        c = mix(vec3(l), c, 1.35);
        c = (c - 0.5) * 1.08 + 0.5;
      } else {
        c = ink(c, l);
      }
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
    }`,
};
const LOOKS = { print: 1, miniature: 2, ink: 3 };
const MINI = { band: 0.1, px: 5 };

// Spells that shake the air: a shockwave ring bending the picture as it spreads (Thunderwave,
// Shatter, a fireball's blast) and a heat shimmer wobbling over flames. Up to WARPS at once, each
// (x, y in uv, age 0-1, kind 0 ring / 1 heat) with its radius in screen heights.
const WARPS = 4;
const WarpShader = {
  uniforms: {
    tDiffuse: { value: null },
    waves: { value: Array.from({ length: WARPS }, () => new THREE.Vector4(0, 0, 1, 0)) },
    radii: { value: new Array(WARPS).fill(0) },
    aspect: { value: 1 },
    time: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec4 waves[${WARPS}]; uniform float radii[${WARPS}]; uniform float aspect; uniform float time;
    varying vec2 vUv;
    void main() {
      vec2 off = vec2(0.0);
      for (int i = 0; i < ${WARPS}; i++) {
        vec4 w = waves[i];
        if (w.z >= 1.0) continue;
        vec2 d = (vUv - w.xy) * vec2(aspect, 1.0);
        float dist = length(d);
        float R = radii[i];
        if (w.w < 0.5) {
          float r = R * w.z;
          float band = R * 0.12;
          float k = smoothstep(band, 0.0, abs(dist - r)) * (1.0 - w.z);
          off += (dist > 0.0001 ? d / dist : vec2(0.0)) * k * 0.012 * sign(dist - r + 0.0001);
        } else {
          float k = smoothstep(R, R * 0.4, dist) * (1.0 - w.z) * min(1.0, w.z * 6.0);
          off += vec2(sin(vUv.y * 90.0 + time * 9.0), cos(vUv.x * 70.0 - time * 7.0)) * k * 0.0025;
        }
      }
      off.x /= aspect;
      gl_FragColor = texture2D(tDiffuse, vUv + off);
    }`,
};

// Ambient occlusion (GTAO): soft shade where wall meets floor, round the feet of figures and
// props and under ledges. Only with the Glow setting and never on a touch screen (it draws the
// scene a second time). Decals, mist, shafts, the fog's veils and sprites like smoke and dust
// (transparent, no depth) are left out of its depth pass, so they cast no shade.
const AO = { radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 8 };
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

function aoPass(scene, camera, w, h) {
  const pass = new GTAOPass(scene, camera, w, h, undefined, AO);
  pass.blendIntensity = 0.7;
  // Ambient occlusion is blurred by its denoiser, so half resolution keeps edges soft at a quarter of the pixel cost.
  const fit = pass.setSize.bind(pass);
  pass.setSize = (w, h) => fit(Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2)));
  const hide = pass._overrideVisibility.bind(pass);
  pass._overrideVisibility = function () {
    hide();
    scene.traverse((o) => {
      if (!o.visible || !(o.isMesh || o.isSprite)) return;
      if (o.userData?.noAO || (!Array.isArray(o.material) && o.material.transparent && !o.material.depthWrite)) {
        o.visible = false;
        this._visibilityCache.push(o);
      }
    });
  };
  return pass;
}

export function createPost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  // Multisampled edges, but not on a sharp screen: its pixels are small enough, and four samples
  // of a frame that size cost more than the ambient shade.
  const samples = () => (renderer.getPixelRatio() >= 2 ? 0 : 4);
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: samples() });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = aoPass(scene, camera, size.x, size.y);
  ao.setSize(size.x, size.y);
  composer.addPass(ao);
  const warp = new ShaderPass(WarpShader);
  warp.enabled = false;
  composer.addPass(warp);
  const warps = []; // { at: Vector3, kind, radius, start, ms }
  // Bloom is a soft glow; running its 5-mip blur chain at half resolution matches GTAO at a quarter of the pixel cost.
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.ceil(size.x / 2)), Math.max(1, Math.ceil(size.y / 2))),
    BLOOM.strength, BLOOM.radius, BLOOM.threshold,
  );
  const bloomFit = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomFit(Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2)));
  composer.addPass(bloom);
  // The camera is orthographic: depth is linear, and the shader must be told.
  const bokeh = new BokehPass(scene, camera, { focus: 50, aperture: 0.0035, maxblur: 0.009 });
  bokeh.materialBokeh.defines.PERSPECTIVE_CAMERA = 0;
  bokeh.materialBokeh.needsUpdate = true;
  composer.addPass(bokeh);
  const tiltX = new ShaderPass(TiltShader);
  const tiltY = new ShaderPass(TiltShader);
  composer.addPass(tiltX);
  composer.addPass(tiltY);
  let tiltPx = TILT.px;
  const lastSize = size.clone();
  const tiltSize = (w, h) => {
    lastSize.set(w, h);
    tiltX.uniforms.step.value.set(tiltPx / w, 0);
    tiltY.uniforms.step.value.set(0, tiltPx / h);
  };
  tiltSize(size.x, size.y);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  const lookPass = new ShaderPass(LookShader);
  lookPass.enabled = false;
  composer.addPass(lookPass);
  const want = { tint: new THREE.Vector3(1, 1, 1), sat: 1, contrast: 1 };
  let punch = null; // { strength, start, ms }

  const plain = scene.background;
  let toned = plain?.isColor ? untoned(plain) : plain;
  let tonedFor = plain?.isColor ? plain.getHex() : null; // a room's mood can change the colour
  let wantAo = false;
  const toTarget = new THREE.Vector3();
  const look = new THREE.Vector3();
  const lastBuffer = new THREE.Vector2();
  return {
    /** Which effects to draw. */
    set({ glow, blur, look }) {
      bloom.enabled = glow;
      wantAo = glow && !coarse;
      ao.enabled = wantAo;
      const mini = look === 'miniature';
      bokeh.enabled = blur && !mini; // a miniature's tilt-shift is its own blur
      tiltX.enabled = tiltY.enabled = mini || (glow && !blur); // photo mode's depth of field takes over
      for (const p of [tiltX, tiltY]) p.uniforms.band.value = mini ? MINI.band : TILT.band;
      tiltPx = mini ? MINI.px * renderer.getPixelRatio() : TILT.px; // the miniature's blur the same on any screen
      tiltSize(lastSize.x, lastSize.y);
      grade.enabled = glow; // the grade goes with the Glow setting (photo mode's blur alone stays ungraded)
      lookPass.enabled = !!LOOKS[look];
      lookPass.uniforms.look.value = LOOKS[look] ?? 0;
    },
    /** The act's colour grade ({ tint, sat, contrast }, or none), eased in over about a second. */
    setGrade(g = NO_GRADE, { snap = false } = {}) {
      want.tint.fromArray(g.tint);
      want.sat = g.sat;
      want.contrast = g.contrast;
      if (snap) {
        grade.uniforms.tint.value.copy(want.tint);
        grade.uniforms.sat.value = want.sat;
        grade.uniforms.contrast.value = want.contrast;
      }
    },
    /** Still easing toward the grade (the stage keeps drawing while it does). */
    grading() {
      return grade.uniforms.tint.value.distanceTo(want.tint) > 0.002 || Math.abs(grade.uniforms.sat.value - want.sat) > 0.002;
    },
    /** A shockwave ('ring') or heat shimmer ('heat') at a point on the board, `radius` in tiles. */
    warp(at, kind, { radius = 2, ms = 700 } = {}) {
      warps.push({ at: new THREE.Vector3(at.x, at.y ?? 0.4, at.z), kind, radius, start: performance.now(), ms });
      if (warps.length > WARPS) warps.shift();
    },
    /** A crit or a kill: colour fringes and a drained picture for `ms`, `strength` 0..1. */
    punch(strength = 1, ms = 420) {
      if (punch && punch.strength > strength && performance.now() - punch.start < punch.ms / 2) return;
      punch = { strength, start: performance.now(), ms };
    },
    /** In CSS px, with the renderer's pixel ratio. */
    setSize(w, h) {
      const n = samples();
      for (const t of [composer.renderTarget1, composer.renderTarget2]) {
        if (t.samples === n) continue;
        t.samples = n;
        t.dispose();
      }
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      tiltSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    },
    /** Draws a frame; the depth of field focuses on `focusAt` (a point, e.g. the camera's target). */
    render(focusAt, { backdrop = false } = {}) {
      ao.enabled = wantAo && !backdrop;
      if (bokeh.enabled) {
        camera.getWorldDirection(look);
        bokeh.uniforms.focus.value = toTarget.copy(focusAt).sub(camera.position).dot(look);
        bokeh.uniforms.aspect.value = (camera.right - camera.left) / (camera.top - camera.bottom);
        bokeh.uniforms.nearClip.value = camera.near;
        bokeh.uniforms.farClip.value = camera.far;
      }
      if (plain?.isColor && plain.getHex() !== tonedFor) {
        toned = untoned(plain);
        tonedFor = plain.getHex();
      }
      const u = grade.uniforms;
      u.tint.value.lerp(want.tint, 0.06);
      u.sat.value += (want.sat - u.sat.value) * 0.06;
      u.contrast.value += (want.contrast - u.contrast.value) * 0.06;
      const now = performance.now();
      const pt = punch ? (now - punch.start) / punch.ms : 1;
      if (pt >= 1) punch = null;
      // In fast (a frame or two), out slowly.
      u.punch.value = punch ? punch.strength * Math.min(1, pt * 8) * (1 - pt) * (1 - pt) : 0;
      for (let i = warps.length - 1; i >= 0; i--) if (now - warps[i].start > warps[i].ms) warps.splice(i, 1);
      warp.enabled = bloom.enabled && warps.length > 0;
      if (warp.enabled) {
        const wu = warp.uniforms;
        const height = (camera.top - camera.bottom) / camera.zoom;
        wu.aspect.value = (camera.right - camera.left) / (camera.top - camera.bottom);
        wu.time.value = now / 1000;
        for (let i = 0; i < WARPS; i++) {
          const w = warps[i];
          if (!w) {
            wu.waves.value[i].z = 1;
            continue;
          }
          const p = toTarget.copy(w.at).project(camera);
          wu.waves.value[i].set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, Math.min(0.999, (now - w.start) / w.ms), w.kind === 'heat' ? 1 : 0);
          wu.radii.value[i] = (w.radius * 0.8) / height;
        }
      }
      if (lookPass.enabled) {
        lookPass.uniforms.time.value = now / 1000;
        lookPass.uniforms.aspect.value = (camera.right - camera.left) / (camera.top - camera.bottom);
        renderer.getDrawingBufferSize(lastBuffer);
        lookPass.uniforms.texel.value.set(1 / lastBuffer.x, 1 / lastBuffer.y);
        lookPass.uniforms.px.value = renderer.getPixelRatio();
      }
      scene.background = toned;
      composer.render();
      scene.background = plain;
    },
  };
}
