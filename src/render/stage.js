// Renderer, isometric orthographic camera, lights and the render loop.

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { calm, animating, tweening, onAnimate, keepAwake } from './tween.js';
import { keepSpellLights } from './lights.js';
import { bounceView } from './bounce.js';
import { viewOf } from './view.js';
import { GRAPHICS_PRESETS, normalizePerfProfile } from '../game/perfProfile.js';
import { triggerRumble } from '../game/haptics.js';

export function createStage(container, { width, height }) {
  const center = new THREE.Vector3((width - 1) / 2, 0, (height - 1) / 2);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  // Phones have dense screens and small batteries: 1.5 device pixels per CSS pixel is sharp
  // enough there (the labels and HUD are HTML, at full sharpness) and draws half as many as 3.
  const coarse = matchMedia('(pointer: coarse)').matches;
  // It adapts after that (`sharpness` below): sharper while frames come quickly, softer when
  // they lag, so a fast phone gets up to 2 and a slow laptop down to 1.
  const RATIOS = [1, 1.25, 1.5, 1.75, 2].filter((r) => r <= Math.max(1, window.devicePixelRatio));
  let ratioAt = RATIOS.indexOf(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
  if (ratioAt < 0) ratioAt = RATIOS.length - 1;
  renderer.setPixelRatio(RATIOS[ratioAt]);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // three dropped PCFSoftShadowMap; soft through the sun's radius
  renderer.shadowMap.autoUpdate = false; // redrawn while something moves, see draw()
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  // HTML labels (HP bars, floating damage) drawn on top of the canvas.
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0b10);
  // Soft image-based lighting so metal (armor, blades) has something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  envScene.dispose();
  pmrem.dispose();
  scene.environmentIntensity = 0.35;

  // True isometric: camera on the (1,1,1) diagonal -> 45° yaw, ~35.26° pitch.
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  camera.position.copy(center).add(new THREE.Vector3(30, 30, 30));
  camera.lookAt(center);

  const controls = new MapControls(camera, renderer.domElement);
  controls.target.copy(center);
  controls.enableRotate = false;
  controls.enableDamping = true;
  controls.minZoom = 0.6;
  controls.maxZoom = 2.5;
  // Left click is reserved for the game; right-drag pans, wheel zooms.
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.update();

  // Lights
  const hemi = new THREE.HemisphereLight(0x9fb4ff, 0x2a1d12, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe0b5, 2.2);
  sun.position.copy(center).add(new THREE.Vector3(-6, 16, 9));
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); // a third cheaper per frame on a phone
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = coarse ? 2 : 3.5; // softer edges, blurred over a few texels of the map
  scene.add(sun, sun.target);

  // Post-processing (post.js), loaded the first time Glow or photo mode's blur asks for it.
  // With neither on, frames are drawn as plainly as before.
  let post = null;
  let loading = null;
  // Photo mode's looks: `look` 'print' or 'miniature' (post.js), and `torch` (torchlight only:
  // the sky's and the sun's light all but gone, so the torches and spells light the room).
  const effects = { glow: false, blur: false, look: null, torch: false };
  const posted = () => effects.glow || effects.blur || !!effects.look;
  const setEffects = async (want) => {
    Object.assign(effects, want);
    hemi.intensity = effects.torch ? 0.03 : 1.1;
    sun.intensity = effects.torch ? 0 : 2.2;
    if (posted() && !post) {
      loading ??= import('./post.js').then(({ createPost }) => {
        post = createPost(renderer, scene, camera);
        post.setGrade(grade, { snap: true });
        post.setSize(container.clientWidth, container.clientHeight);
      }).catch((e) => console.warn('Post-processing not loaded', e));
      await loading;
    }
    post?.set(effects);
    keepAwake(300);
  };
  /**
   * A shockwave ('ring') or a heat shimmer ('heat') bending the picture round a point on the
   * board (`at`: {x, z}, and y if not about chest height); only with Glow on and full motion, else nothing.
   */
  const warp = (at, kind, opts) => {
    if (!post || !effects.glow || calm()) return;
    post.warp(at, kind, opts);
    keepAwake((opts?.ms ?? 700) + 100);
  };
  /** A crit or kill's punch: camera zoom bump everywhere, plus colour fringes when Glow is on. */
  let zoomAmp = 0;
  let zoomStart = 0;
  let zoomLen = 0.42;
  const punch = (strength = 1, ms = 420) => {
    if (calm()) return;
    triggerRumble(strength >= 1.1 ? 'blast' : 'crit');
    if (post && effects.glow) post.punch(strength, ms);
    zoomAmp = Math.max(zoomAmp, 0.045 * Math.min(1.3, strength));
    zoomStart = clock.elapsedTime;
    zoomLen = Math.max(0.15, ms / 1000);
    keepAwake(ms + 100);
  };
  /** Brief frame-freeze on heavy crits, executions, and boss phase shifts (skipped under calm()). */
  let freezeUntil = 0;
  const hitStop = (ms = 65) => {
    if (calm() || !(ms > 0)) return;
    freezeUntil = Math.max(freezeUntil, clock.elapsedTime + ms / 1000);
    keepAwake(ms + 80);
  };
  let forceNoPost = false;
  let fpsCap = 0;
  /** Draws the scene once (also photo mode's Save image), with the effects that are on. */
  const render = () => {
    camera.updateMatrixWorld();
    bounceView(camera); // bounce.js works in the world, from the view
    if (post && posted() && !forceNoPost) post.render(controls.target, { backdrop: !!backdrop });
    else renderer.render(scene, camera);
  };

  // Room the HUD takes at the edges, in CSS px; replaced through setInsets.
  let insets = (w) => ({ top: 60, bottom: 120, right: w > 900 ? 310 : 0 });
  const fit = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const aspect = w / h;
    // Keep the board's diamond footprint inside the area not covered by HUD panels.
    const { top: topBar, bottom: bottomBar, right: sidePanel } = insets(w, h);
    const freeW = w - sidePanel;
    const freeH = Math.max(h * 0.35, h - topBar - bottomBar);
    const diag = (width + height) * Math.SQRT1_2;
    const needW = diag + 1;
    const needH = diag * 0.58 + 1.6;
    const view = Math.max((needH * h) / freeH, (needW * w) / freeW / aspect);
    const unitsPerPx = view / h;
    const shiftX = (sidePanel / 2) * unitsPerPx;
    const shiftY = ((bottomBar - topBar) / 2) * unitsPerPx;
    camera.left = (-view * aspect) / 2 + shiftX;
    camera.right = (view * aspect) / 2 + shiftX;
    camera.top = view / 2 - shiftY;
    camera.bottom = -view / 2 - shiftY;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    post?.setSize(w, h);
    labels.setSize(w, h);
    invalidate();
    if (backdrop) later(0);
    else keepAwake(300); // a resized canvas is blank until it's drawn again
  };
  let backdrop = false;
  let backdropDrawn = false;
  let shadowDirty = true;
  const veiled = () => container.classList.contains('veiled');
  const invalidate = () => { shadowDirty = true; backdropDrawn = false; };
  fit();
  window.addEventListener('resize', fit);

  const tickers = new Set();
  tickers.add(keepSpellLights(scene)); // the lights spells borrow (lights.js)

  // A room's mood (render/mood.js): the sky and ground light, the main light's colour and the
  // background, eased over a second when it changes. Colours only: no material recompiles.
  const mood = { from: null, to: null, t: 1 };
  const parts = () => [hemi.color, hemi.groundColor, sun.color, scene.background];
  let grade; // the act's colour grade, for post.js (it may load later)
  const setMood = (m, { snap = false } = {}) => {
    grade = m.grade;
    post?.setGrade(grade, { snap });
    mood.from = parts().map((c) => c.clone());
    mood.to = [m.sky, m.ground, m.sun, m.bg].map((c) => new THREE.Color(c));
    mood.t = snap ? 1 : 0;
    if (snap) parts().forEach((c, i) => c.copy(mood.to[i]));
    invalidate();
    if (backdrop) later(0);
    else keepAwake(1200);
  };
  tickers.add((t, dt) => {
    if (mood.t >= 1) return;
    mood.t = Math.min(1, mood.t + dt);
    parts().forEach((c, i) => c.copy(mood.from[i]).lerp(mood.to[i], mood.t));
  });
  const clock = new THREE.Clock();
  // Screen shake: a decaying jitter added to the camera just for the render.
  let shakeAmp = 0;
  let shakeEnd = 0;
  let shakeLen = 1;
  const jitter = new THREE.Vector3();
  const shake = (amp = 0.25, ms = 350) => {
    if (calm()) return; // the system asks for less motion: no shaking
    shakeAmp = Math.max(shakeAmp * Math.max(0, (shakeEnd - clock.elapsedTime) / shakeLen), amp);
    shakeLen = ms / 1000;
    shakeEnd = clock.elapsedTime + shakeLen;
  };
  // Redrawing the shadows is over half of a frame's work. Every frame while a tween moves
  // figures or props; while idle on static scenes, every SHADOW_EVERY-th frame so shadows
  // keep up without re-rendering depth maps unnecessarily.
  const SHADOW_EVERY = 12;
  let stillFrames = 0;
  const draw = () => {
    if (veiled()) return;
    renderer.shadowMap.needsUpdate = shadowDirty || (!backdrop && (tweening() || ++stillFrames % SHADOW_EVERY === 0));
    shadowDirty = false;
    const dt = clock.getDelta();
    const t = clock.elapsedTime;
    const frozen = t < freezeUntil;
    if (frozen) keepAwake(50);
    else for (const fn of tickers) fn(t, dt);
    if (controls.update()) keepAwake(100); // still gliding after a pan or zoom
    const left = (shakeEnd - t) / shakeLen;
    if (left > 0) {
      keepAwake(50);
      const a = shakeAmp * left * left;
      jitter.set(Math.sin(t * 91) * a, Math.sin(t * 73 + 1) * a * 0.6, Math.sin(t * 67 + 2) * a);
      camera.position.add(jitter);
    }
    const zp = zoomAmp > 0 ? (t - zoomStart) / zoomLen : 1;
    let savedZoom = null;
    if (zp < 1) {
      keepAwake(50);
      const k = zp < 0.16 ? zp / 0.16 : 1 - (zp - 0.16) / 0.84;
      savedZoom = camera.zoom;
      camera.zoom = savedZoom * (1 + zoomAmp * k * k);
      camera.updateProjectionMatrix();
    } else zoomAmp = 0;
    render();
    labels.render(scene, camera);
    declutter(labels.domElement);
    if (left > 0) camera.position.sub(jitter);
    if (savedZoom !== null) {
      camera.zoom = savedZoom;
      camera.updateProjectionMatrix();
    }
    if (backdrop && mood.t >= 1) backdropDrawn = true;
  };

  // Every frame while something moves (see animating in tween.js) or the player is touching,
  // pointing or pressing keys; otherwise IDLE_MS apart, enough for torchlight and breathing.
  // Title runs a slow dim backdrop without AO; Camp pauses after one backdrop frame.
  const IDLE_MS = 50;
  const TITLE_IDLE_MS = 160;
  const CAMP_IDLE_MS = 500;
  let looping = false;
  let timer = 0;
  function later(delay) {
    clearTimeout(timer);
    const wait = delay ?? (backdrop === 'camp' ? CAMP_IDLE_MS : backdrop ? TITLE_IDLE_MS : IDLE_MS);
    timer = setTimeout(() => requestAnimationFrame(idle), wait);
  }
  const idle = () => {
    if (looping) return;
    if (veiled() || (backdrop === 'camp' && backdropDrawn && !shadowDirty && mood.t >= 1)) {
      clock.getDelta();
      later();
      return;
    }
    draw();
    if (!backdrop && animating()) start();
    else later();
  };
  // Frames drawn back to back while something moves, and their time: how smoothly this
  // device draws the board (main.js reports it once a visit, play stats).
  const perf = { frames: 0, seconds: 0 };
  // Adaptive sharpness: every 90 frames drawn back to back, a slow average (past 26 ms, or a
  // quarter of them past 40) steps the pixel ratio down, a quick one (under 13 ms) steps it up
  // again, never above the start on a desktop (2) nor more than once every 4 seconds.
  const top = ratioAt + (coarse ? 1 : 0);
  let tally = { n: 0, ms: 0, slow: 0 };
  let stepped = 0;
  const sharpness = (ms, now) => {
    tally.n++;
    tally.ms += ms;
    if (ms > 40) tally.slow++;
    if (tally.n < 90) return;
    const avg = tally.ms / tally.n;
    const lag = avg > 26 || tally.slow > tally.n / 4;
    tally = { n: 0, ms: 0, slow: 0 };
    if (now - stepped < 4000) return;
    const want = lag ? ratioAt - 1 : avg < 13 ? ratioAt + 1 : ratioAt;
    if (want === ratioAt || want < 0 || want >= RATIOS.length || want > top) return;
    ratioAt = want;
    stepped = now;
    renderer.setPixelRatio(RATIOS[ratioAt]);
    renderer.setSize(container.clientWidth, container.clientHeight);
    post?.setSize(container.clientWidth, container.clientHeight);
    invalidate();
  };
  let lastFrame = 0;
  const start = () => {
    if (looping || backdrop) return;
    clearTimeout(timer);
    looping = true;
    lastFrame = 0;
    renderer.setAnimationLoop((now) => {
      if (fpsCap > 0 && lastFrame && now - lastFrame < (1000 / fpsCap) - 1.5) return;
      if (lastFrame && now - lastFrame < 500) {
        perf.frames++;
        perf.seconds += (now - lastFrame) / 1000;
        sharpness(now - lastFrame, now);
      }
      lastFrame = now;
      draw();
      if (!backdrop && animating()) return;
      renderer.setAnimationLoop(null);
      looping = false;
      later();
    });
  };
  onAnimate(start);
  const touched = () => { if (!backdrop) keepAwake(1000); };
  for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'touchmove']) {
    window.addEventListener(type, touched, { capture: true, passive: true });
  }
  // Living Title Diorama Parallax: subtle camera drift following pointer on title backdrop only
  // (never wakes Camp or modal overlays, and never dirties shadow maps).
  let parallaxX = 0;
  let parallaxZ = 0;
  if (!coarse) {
    window.addEventListener('pointermove', (ev) => {
      if (backdrop !== 'title' || calm()) return;
      if (document.querySelector('.overlay:not([hidden])')) return;
      const nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      const nextX = nx * 0.45;
      const nextZ = ny * 0.45;
      camera.position.x += (nextX - parallaxX);
      camera.position.z += (nextZ - parallaxZ);
      parallaxX = nextX;
      parallaxZ = nextZ;
      backdropDrawn = false;
      later(0);
    }, { passive: true });
  }
  keepAwake(1000);

  /** Menu mode: `'title'` (slow dim backdrop, no AO/shadows), `'camp'` (single frame), or `false`. */
  const setBackdrop = (mode) => {
    backdrop = mode || false;
    invalidate();
    if (backdrop) {
      if (looping) {
        renderer.setAnimationLoop(null);
        looping = false;
      }
      later(0);
    } else {
      clearTimeout(timer);
      keepAwake(300);
    }
  };
  const refresh = () => {
    invalidate();
    if (backdrop) later(0);
    else keepAwake(150);
  };

  /** `fn(width, height)` returns { top, bottom, right }: the px the HUD covers. Re-fits. */
  const setInsets = (fn) => {
    insets = fn;
    fit();
  };

  // Turning the view a quarter at a time (camera.js turnView): the camera orbits what it looks
  // at, keeping its height and distance, and always ends on one of the four diagonals.
  const QUARTER = Math.PI / 2;
  const HOME = Math.PI / 4; // the usual corner, +x and +z of the target
  const orbit = new THREE.Spherical();
  const offset = new THREE.Vector3();
  let goal = null; // the azimuth a turn under way is heading for
  let turnTicket = 0;
  const placeAt = (theta) => {
    orbit.setFromVector3(offset.copy(camera.position).sub(controls.target));
    orbit.theta = theta;
    camera.position.copy(controls.target).add(offset.setFromSpherical(orbit));
    camera.lookAt(controls.target);
    keepAwake(100);
  };
  const azimuth = () => {
    orbit.setFromVector3(offset.copy(camera.position).sub(controls.target));
    return orbit.theta;
  };
  const nearestQuarter = (theta) => Math.round((theta - HOME) / QUARTER) * QUARTER + HOME;
  // The ground in the middle of the area the HUD leaves free: what a turn turns about, so the
  // spot the player looks at stays where it is on screen.
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const UP = new THREE.Vector3(0, 1, 0);
  const pivotOnScreen = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const { top, bottom, right } = insets(w, h);
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2((w - right) / w - 1, 1 - (top + h - bottom) / h), camera);
    const at = new THREE.Vector3();
    return ray.ray.intersectPlane(ground, at) ? at : controls.target.clone().setY(0);
  };
  // A turn rotates the camera and its target about the pivot a little each frame (by what is
  // left of it), so a pan, a tilt or a zoom made meanwhile adds to it rather than being undone.
  let turning = null; // { pivot, applied, end }: the turn under way and how much of it is done
  const rotateBy = (angle) => {
    if (!angle) return;
    const pivot = turning ? turning.pivot : controls.target;
    camera.position.sub(pivot).applyAxisAngle(UP, angle).add(pivot);
    controls.target.sub(pivot).applyAxisAngle(UP, angle).add(pivot);
    camera.lookAt(controls.target);
    if (turning) turning.applied += angle;
    keepAwake(100);
  };
  const done = () => { turning = null; goal = null; };
  /**
   * A quarter turn: `dir` 1 moves the camera clockwise round the room seen from above. Another
   * press while it runs adds a quarter to the same turn. Resolves true once this press's turn
   * has ended, false if a later press or `finishTurn` took it over.
   */
  const turn = (dir, { snap = false } = {}) => {
    if (!turning) {
      const from = azimuth();
      turning = { pivot: pivotOnScreen(), applied: 0, end: 0 };
      goal = nearestQuarter(from);
      turning.end = goal - from; // squares up a view left off the diagonal, too
    }
    goal -= dir * QUARTER;
    turning.end -= dir * QUARTER;
    const ticket = ++turnTicket;
    if (snap || calm()) {
      finishTurn();
      return Promise.resolve(true);
    }
    const from = turning.applied;
    const end = turning.end;
    const start = performance.now();
    const MS = 300;
    return new Promise((resolve) => {
      const step = (now) => {
        if (ticket !== turnTicket || !turning) return resolve(false);
        const t = Math.min(1, (now - start) / MS);
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        rotateBy(from + (end - from) * e - turning.applied);
        if (t < 1) return requestAnimationFrame(step);
        done();
        resolve(true);
      };
      requestAnimationFrame(step);
    });
  };
  /** A turn under way jumps to its end (another camera move, or photo mode, is starting). */
  const finishTurn = () => {
    if (!turning) return;
    turnTicket++;
    rotateBy(turning.end - turning.applied);
    done();
  };
  /** Back to the usual corner, at once (a new fight). */
  const turnHome = () => {
    stopVictoryOrbit();
    turnTicket++;
    done();
    placeAt(HOME);
  };
  /** Smooth slow camera orbit around the dungeon diorama on victory (auto-stops on drag/click). */
  let orbitTick = null;
  const stopVictoryOrbit = () => {
    if (!orbitTick) return;
    tickers.delete(orbitTick);
    orbitTick = null;
  };
  const startVictoryOrbit = () => {
    if (calm() || orbitTick) return;
    orbitTick = (_t, dt) => {
      rotateBy(Math.min(0.05, dt || 0.016) * 0.22);
      keepAwake(200);
    };
    tickers.add(orbitTick);
    renderer.domElement.addEventListener('pointerdown', stopVictoryOrbit, { once: true });
    renderer.domElement.addEventListener('wheel', stopVictoryOrbit, { once: true, passive: true });
  };
  /** The diagonal the camera stands on: { x: ±1, z: ±1 } (view.js). */
  const view = () => viewOf(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  /** Project a world `{ x, z }` point through the isometric camera to stereo pan `-0.85..+0.85`. */
  const panVec = new THREE.Vector3();
  const projectPan = (pos) => {
    if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return 0;
    panVec.set(pos.x, 0.8, pos.z).project(camera);
    return Number.isFinite(panVec.x) ? Math.max(-0.85, Math.min(0.85, panVec.x * 0.9)) : 0;
  };

  /** Apply Steam Deck / Desktop graphics quality preset & frame rate cap live. */
  const applyPerfProfile = (raw) => {
    const clean = normalizePerfProfile(raw);
    const preset = GRAPHICS_PRESETS[clean.quality] ?? GRAPHICS_PRESETS.balanced;
    fpsCap = clean.fpsCap;
    forceNoPost = !preset.postFx;
    renderer.shadowMap.enabled = preset.shadows;
    const capRatio = Math.min(Math.max(1, window.devicePixelRatio || 1), preset.pixelRatioCap);
    renderer.setPixelRatio(capRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    post?.setSize(container.clientWidth, container.clientHeight);
    shadowDirty = true;
    invalidate();
    return clean;
  };

  return { scene, camera, renderer, controls, tickers, shake, hitStop, fit, setInsets, perf, render, setEffects, setMood, setBackdrop, refresh, warp, punch, turn, finishTurn, turnHome, startVictoryOrbit, stopVictoryOrbit, view, projectPan, applyPerfProfile, dom: renderer.domElement };
}

/**
 * Keep figure labels from piling up when units crowd together. The active unit's label and
 * the ones nearer the viewer (lower on screen) stay put; any label that would cover one
 * takes the shortest move up or sideways that clears it, so a crowd spreads out rather
 * than stacking into a tower.
 */
const nudged = new WeakMap(); // label element -> [dx, dy] px it is moved by
const labelSig = new WeakMap(); // label element -> last transform/display/class/tag signature
let lastLabelCount = -1;
const SIDEWAYS = 70; // the furthest a label slides left or right of its figure
function declutter(root) {
  const nodes = root.querySelectorAll('.unit-label');
  let changed = nodes.length !== lastLabelCount;
  if (!changed) {
    for (const el of nodes) {
      const sig = `${el.style.display}|${el.style.transform}|${el.className}|${el.firstChild?.childNodes.length ?? 0}`;
      if (labelSig.get(el) !== sig) {
        changed = true;
        break;
      }
    }
  }
  if (!changed) return;
  lastLabelCount = nodes.length;
  for (const el of nodes) {
    labelSig.set(el, `${el.style.display}|${el.style.transform}|${el.className}|${el.firstChild?.childNodes.length ?? 0}`);
  }
  const items = [];
  for (const el of nodes) {
    if (el.style.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    const [ox, oy] = nudged.get(el) ?? [0, 0];
    items.push({ el, ox, oy, l: r.left - ox, r: r.right - ox, t: r.top - oy, b: r.bottom - oy, active: el.classList.contains('active') });
  }
  items.sort((a, b) => (b.active - a.active) || (b.b - a.b));
  const placed = [];
  const hitAt = (it, dx, dy) => placed.find((p) =>
    it.l + dx < p.r - 2 && it.r + dx > p.l + 2 && it.t + dy < p.b && it.b + dy > p.t);
  for (const it of items) {
    // Search moves from the spot it would have; each collision suggests up, left or right.
    let best = null;
    const queue = [[0, 0]];
    const seen = new Set();
    for (let n = 0; n < 40 && queue.length; n++) {
      queue.sort((a, b) => cost(a) - cost(b));
      const [dx, dy] = queue.shift();
      if (seen.has(`${dx},${dy}`)) continue;
      seen.add(`${dx},${dy}`);
      if (best && cost([dx, dy]) >= cost(best)) break;
      const hit = hitAt(it, dx, dy);
      if (!hit) { best = [dx, dy]; break; }
      queue.push([dx, hit.t - it.b - 1]);
      if (Math.abs(hit.l - it.r - 1) <= SIDEWAYS) queue.push([hit.l - it.r - 1, dy]);
      if (Math.abs(hit.r - it.l + 1) <= SIDEWAYS) queue.push([hit.r - it.l + 1, dy]);
    }
    const [dx, dy] = best ?? [0, 0];
    placed.push({ l: it.l + dx, r: it.r + dx, t: it.t + dy, b: it.b + dy });
    if (Math.abs(dx - it.ox) > 0.5 || Math.abs(dy - it.oy) > 0.5) {
      nudged.set(it.el, [dx, dy]);
      it.el.style.translate = dx || dy ? `${dx}px ${dy}px` : '';
    }
  }
}
/** Sideways moves cost a little more than lifting, so labels stay close above their figure. */
const cost = ([dx, dy]) => Math.abs(dx) * 1.3 + Math.abs(dy);
