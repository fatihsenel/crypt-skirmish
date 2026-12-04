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

/** window.__debug, from the controller's state and actions in `app` (see main.js). */
export function installDebug(app) {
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
    /** The rules engine's Game for the fight on screen. */
    game: () => app.game(),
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
