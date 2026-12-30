// Test helpers: window.__debug for the console and scripted play-testing, and the sample run
// behind ?victory. Nothing here is reached in normal play.

import * as THREE from 'three';
import { liftAt } from './render/board.js';
import { newCampaign, runSummary, runShareText } from './game/campaign.js';
import { levelById } from './game/maps.js';
import { storyOutro } from './game/story.js';
import { partyAt } from './game/daily.js';
import { tileFromEvent } from './input.js';
import { nextMonsterStep } from './game/ai.js';

/**
 * ?victory: the banner arguments for the won-campaign screen of a made-up run, to try Save
 * image and Copy result without playing to the end. &tier=2 or deeper: New Game+, with elites.
 */
export function sampleVictory(search) {
  const run = partyAt(newCampaign('normal'), 8);
  const gear = { F: ['weaponPlus2', 'gauntletsOgre'], W: ['bracersDefense', 'ringProtection', 'amuletHealth'], R: ['weaponPlus1', 'cloakProtection'], C: ['periaptPoison', 'cloakProtection', 'weaponPlus1'] };
  for (const [code, items] of Object.entries(gear)) run.party[code].items = items;
  run.cleared = ['crypt', 'ossuary', 'chapel', 'sanctum', 'catacombs', 'vault', 'barrow', 'nest', 'gallery', 'throne', 'halls', 'armory', 'tomb', 'bridge', 'lair', 'labyrinth', 'rimegate', 'icefall', 'hoard'];
  run.xp = 31400;
  const tally = (damage, kills, crits, healing, downed) => ({ damage, kills, crits, healing, downed });
  run.stats = {
    won: 19, lost: 1, rounds: 141,
    heroes: { F: tally(768, 37, 11, 0, 2), W: tally(661, 26, 2, 0, 1), R: tally(597, 23, 7, 0, 1), C: tally(372, 11, 2, 431, 1) },
  };
  run.tier = Math.max(0, Math.min(99, Math.floor(Number(new URLSearchParams(search).get('tier')) || 0)));
  if (run.tier >= 2) run.stats.elites = { regenerating: 3, relentless: 4, frenzied: 2, swift: 2, warded: 2, barbed: 1 };
  run.story = { gravedigger: 'take', journal: 'keep', hesk: 'stay', lament: 'vow', bargain: 'refuse' };
  const summary = runSummary(run);
  const last = levelById('hoard');
  return ['victory', { round: 9, level: last.name, final: true, xp: 0, outro: storyOutro(run, last.outro), summary, share: runShareText(summary) }];
}

/** Win (`team` 'monsters') or lose ('heroes') on the spot: through Relentless and Death Ward too. */
function felled(app, team) {
  const game = app.game();
  for (const u of game.living(team)) {
    for (let blows = 0; u.alive && blows < 3; blows++) game.applyDamage(u, u.hp, null);
    app.damageReaction(u);
  }
  app.checkGameOver();
}

/** Optional ?perf=1 real-time FPS, frame-time & WebGL draw-call profiler overlay (0 overhead when off). */
function installPerfHud(stage) {
  if (typeof window === 'undefined' || !new URLSearchParams(location.search).has('perf')) return;
  const renderer = stage?.renderer;
  if (!renderer) return;

  const box = document.createElement('aside');
  box.id = 'perf-hud';
  box.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99999;pointer-events:none;padding:8px 10px;border-radius:8px;background:rgba(10,8,16,0.88);border:1px solid rgba(96,200,255,0.45);color:#dff6ff;font:600 11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;box-shadow:0 6px 20px rgba(0,0,0,0.55)';
  box.textContent = 'PERF: sampling…';
  document.body.append(box);

  let frameCalls = 0;
  let frameTris = 0;
  let lastCalls = 0;
  let lastTris = 0;
  let drawsInWindow = 0;
  let passesInFrame = 0;
  let lastPasses = 0;

  const origRender = renderer.render.bind(renderer);
  renderer.render = (...args) => {
    const out = origRender(...args);
    frameCalls += renderer.info.render.calls;
    frameTris += renderer.info.render.triangles;
    passesInFrame++;
    return out;
  };
  stage.tickers.add(() => {
    drawsInWindow++;
  });

  const samples = [];
  let prev = performance.now();
  let lastPaint = prev;

  const loop = (now) => {
    const dt = now - prev;
    prev = now;
    if (dt > 0 && dt < 1000) samples.push({ t: now, dt });
    if (frameCalls > 0) {
      lastCalls = frameCalls;
      lastTris = frameTris;
      lastPasses = passesInFrame;
      frameCalls = 0;
      frameTris = 0;
      passesInFrame = 0;
    }
    const cutoff = now - 2000;
    while (samples.length && samples[0].t < cutoff) samples.shift();

    if (now - lastPaint >= 400 && samples.length >= 2) {
      const spanSec = Math.max(0.1, (samples[samples.length - 1].t - samples[0].t) / 1000);
      const rafFps = Math.round(samples.length / spanSec);
      const drawFps = Math.round((drawsInWindow / Math.max(0.1, (now - lastPaint) / 1000)));
      drawsInWindow = 0;
      const dts = samples.map((s) => s.dt).sort((a, b) => a - b);
      const avg = dts.reduce((a, b) => a + b, 0) / dts.length;
      const p95 = dts[Math.min(dts.length - 1, Math.floor(dts.length * 0.95))];
      const max = dts[dts.length - 1];
      const mem = renderer.info.memory;
      const dpr = renderer.getPixelRatio();
      box.textContent = [
        `RAF: ${rafFps} fps | StageDraw: ${drawFps} fps | DPR: ${dpr}`,
        `Frame: avg ${avg.toFixed(1)}ms · p95 ${p95.toFixed(1)}ms · max ${max.toFixed(1)}ms`,
        `WebGL: ${lastCalls} calls · ${lastPasses} passes · ${(lastTris / 1000).toFixed(1)}k tris`,
        `Mem: ${mem.geometries} geo · ${mem.textures} tex · ${stage.tickers.size} tickers`,
      ].join('\n');
      lastPaint = now;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** window.__debug, from the controller's state and actions in `app` (see main.js). */
export function installDebug(app) {
  installPerfHud(app.stage);
  window.__debug = {
    game: app.game,
    /** How many tiles each threat layer shows right now, and whose zone it is. */
    threats: () => {
      const board = app.board();
      const { on, focus } = app.threatState();
      return {
        on, focus: focus?.name ?? null,
        melee: board?.threatMelee.count ?? 0,
        ranged: board?.threatRanged.count ?? 0,
        far: board?.threatFar.count ?? 0,
      };
    },
    /** The tiles where a foe out of sight was last heard (the rings on the board). */
    heard: () => (app.board()?.heard.count ? app.board().heard.last.map((t) => [t.x, t.z]) : []),
    views: app.views,
    board: app.board,
    stage: app.stage,
    sfx: app.sfx,
    /** Give the current hero a command, e.g. __debug.command({ type: 'move', x: 3, z: 4 }). */
    command: app.command,
    /** The monster AI plays the heroes too (the fight can't be replayed after). */
    autoplay: app.autoplay,
    /** Jump into a room with a fresh party (no save), e.g. __debug.level(4). */
    level: app.level,
    campaign: app.campaign,
    /** The co-op fight ({ link, log, at, … }) and whether input is locked, for scripted co-op tests. */
    coop: app.coop,
    lobby: app.lobby,
    busy: app.busy,
    /** Is it a turn this device commands (a hero's, or in Versus a monster's)? */
    isHeroTurn: () => !!app.isHeroTurn?.(),
    /** What the AI would do next with the current figure (scripted play of either side). */
    nextStep: (u = app.game()?.current) => nextMonsterStep(app.game(), u, {}),
    fightCheck: app.fightCheck,
    win: () => felled(app, 'monsters'),
    /** Lift the fog of war until the next fight (for screenshots). */
    reveal: app.reveal,
    lose: () => felled(app, 'heroes'),
    /** Zoom the camera onto a tile, e.g. __debug.focus(11, 2, 3). */
    focus: (x, z, zoom = 2.5) => app.lookAt(x, z, zoom),
    /** Screen position (CSS px) of a tile, useful for scripted play-testing. */
    tileToScreen(x, z) {
      app.stage.camera.updateMatrixWorld();
      const v = new THREE.Vector3(x, liftAt(x, z), z).project(app.stage.camera);
      const r = app.stage.dom.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
    /** The tile a click or tap at (x, y) picks when moving: a foe in front of a tile takes its taps. */
    pickAt(x, y) {
      if (!app.game()) return null;
      return tileFromEvent({ clientX: x, clientY: y }, { stage: app.stage, views: app.views(), board: app.board(), game: app.game() },
        { throughAllies: true });
    },
  };
}
