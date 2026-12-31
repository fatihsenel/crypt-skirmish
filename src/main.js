// Controller: wires the rules engine (game/) to the renderer (render/) and HUD (ui/).
// The engine resolves everything instantly; animate.js plays the results back as animations.

import { portraits } from './render/portraits.js';
import { camp, later, loadSave, loadWonRun, hideBoot, SAVE_KEY, WON_KEY } from './boot.js';
import { Game, ELITE_TRAITS, RULES, TORCH } from './game/combat.js';
import { LEVELS } from './game/maps.js';
import { Grid, gridDistance } from './game/grid.js';
import {
  NODES, DIFFICULTIES, newCampaign, restedHero, takeRest, equip, unequip, choosePick, chooseStyle, choosePath, settlePicks, serialize,
  choices, START_NODE, runDifficulty, newGamePlus, fightRelics, takeEvent, eventProblem, easeRun, easeOffer, heroName,
} from './game/campaign.js';
import { completeFight } from './game/settle.js';
import { battleHighlights, highlightsHtml } from './game/highlights.js';
import { unlock, loadAchievements } from './game/achievements.js';
import { loadTalents } from './game/talents.js';
import { activeRunesMap, grantRuneshards } from './game/runeforge.js';
import { recordSpireClear, submitSpireFloor } from './game/spire.js';
import { recordBountyFight } from './game/bounties.js';
import { analyzeFight } from './game/tacticalReview.js';
import { buildBattleAnalytics, saveLastAnalytics } from './game/analytics.js';
import { spireFloorPlan } from './game/spire.js';
import { raidById, applyMythicRaid, recordRaidClear } from './game/raids.js';
import { loadCompanions, COMPANIONS } from './game/companions.js';
import { recordLegendFight, prestigeBonusMap } from './game/legends.js';
import { loadAwakenedRelics } from './game/artifactSets.js';
import { pickBanter } from './game/banter.js';
import { grantSeasonXp } from './game/seasonPass.js';
import { loadCallings } from './game/callings.js';
import { availableDuoUltimates, executeDuoUltimate, gainDuoBond } from './game/duoBonds.js';
import { limitBreakFor, canUseLimitBreak, executeLimitBreak } from './game/limitBreaks.js';
import { loadActiveMercenary, saveActiveMercenary, mercenaryById } from './game/mercenaries.js';
import { summarizeEnemyFormations } from './game/formations.js';
import { chooseGambitStep, loadGambits } from './game/gambits.js';
import { applyFusionPassives } from './game/relicFusion.js';
import { consumePendingEventBoon } from './game/cryptEvents.js';
import { getActiveNemesis, applyNemesisToFight, promoteNemesisFromFight, claimNemesisVengeance } from './game/nemesis.js';
import { scoreDailyDungeon, recordDailyDungeonRun } from './game/dailyDungeon.js';
import { mountVisualLookControl, visualLookEffects } from './ui/visualLook.js';
import { mountAudioStudioControl } from './ui/audioStudio.js';
import { mountDesktopShell } from './ui/desktopShell.js';
import { mountControllerPrompts } from './ui/controllerPrompts.js';
import { steamBridge } from './steam/bridge.js';
import { isSteamDemo, isDemoRoomLocked, DEMO_GAUNTLET_MAX_ROOMS } from './game/steamDemo.js';
import { triggerRumble } from './game/haptics.js';
import { loadPerfProfile } from './game/perfProfile.js';
import { createTrajectoryArc, createAoEDome, spawnSoulWisp } from './render/cinematicFx.js';
import { SYNCHRO_BURSTS } from './game/synchro.js';
import { WEATHERS } from './game/weather.js';
import { TRIALS_ARENA, applyGhostOpponent } from './game/trials.js';
import './game/extraAchievements.js';
camp.renderAwards?.(loadAchievements());
import { splitPotions } from './game/potions.js';
import { pendingScene, sceneProblem, takeScene } from './game/story.js';
import { raiseHero, recruitHero, livingCodes } from './game/grave.js';
import { restBench } from './game/guild.js';
import { Heirlooms } from './ui/heirlooms.js';
import { applyCommand, monsterTurn, heroFell, replayFight, fightCheck, newSeed, aiTurn } from './game/replay.js';
import { key } from './game/grid.js';
import { signed, seeded } from './game/dice.js';
import { SPELLS, ACTIONS } from './game/abilities.js';
import { createStage } from './render/stage.js';
import { Board, liftAt } from './render/board.js';
import { inkBattleMap } from './render/battleMap.js';
import { moodFor, actFor } from './render/mood.js';
import { UnitView, floatText } from './render/unitView.js';
import { loadModels, modelsSettled } from './render/gltfModels.js';
import { filesForRoom, allFiles } from './render/modelSpecs.js';
import { preloadDungeon } from './render/dungeonKit.js';
import { spiritWeapon, raiseFx, iceShardsFx, dustFx } from './render/effects.js';
import { enterView } from './render/entrance.js';
import { createOwl } from './render/owl.js';
import { wait, playback, calm, setMotion, onSystemMotion, keepAwake } from './render/tween.js';
import { Hud } from './ui/hud.js';
import { Bestiary } from './ui/bestiary.js';
import { Shop } from './ui/shop.js';
import { Town } from './ui/town.js';
import { build, TOWN } from './game/town.js';
import { TRAINING_ID } from './game/training.js';
import { LESSON, LESSON_TIPS, DRILLS, DRILL_SLOT, drillId, lessonStep, lessonPoint } from './game/lesson.js';
import { Vector3 } from 'three';
import { Coach, drillsDone, markDrill } from './ui/coach.js';
import { levelOf, newEndless, nextFloor, afterFloor, loadEndless, saveBestFloor, clearEndless, ENDLESS_KEY } from './game/endless.js';
import { meet, metBefore, slay, slayElite } from './game/bestiary.js';
import { TEMPLATES, PATH_CLASSES, classOf } from './game/units.js';
import { sfx, acousticsForRoom } from './audio/sfx.js';
import { music, selectCombatMood, themeForRoom } from './audio/music.js';
import { loadSettings, saveSettings, SPEEDS } from './game/settings.js';
import { SettingsPanel } from './ui/settings.js';
import { mountSaveBackup, mountFullscreen, mountItchNote } from './ui/screenTools.js';
import { voices } from './audio/voices.js';
import { hush, speak } from './render/speechBubble.js';
import { banter, SPEECH } from './speech.js';
import { tips } from './ui/tips.js';
import { pickTip } from './ui/tipList.js';
import { recordRun, loadHistory, clearLastFight } from './game/history.js';
import { createLinks } from './links.js';
import { createThreats } from './threats.js';
import { createAnimations, CLASS_TRAIL } from './animate.js';
import { createControls } from './controls.js';
import { createGamepad } from './gamepad.js';
import { createPhotoMode } from './photo.js';
import { cleanRelics, RELICS } from './game/items.js';
import { createPreview } from './preview.js';
import { createCamera } from './camera.js';
import { settleFight } from './fightEnd.js';
import { announce } from './ui/announce.js';
import { installDebug, sampleVictory } from './debug.js';
import { saveLoaded } from './offline.js';
import { track, setStats, runEvent, abandonEvent, continueEvent, leftEvent, takeInput, perfEvent } from './stats.js';
import {
  buildEvent, tradeEvent, townEvent, scoutEvent, bountyEvent, floorEvent, diveEndEvent, coopEvent, settingsEvent, versusEndEvent, guildEvent, missionEvents, lessonEvent,
  levelUpEvent, relicEvent, restEvent, diveStartEvent, installedEvent, usedEvent,
} from './statsEvents.js';
import { replayRate as barRate, replayGate as barGate, replayLabel as barLabel, replayPlay as barPlay, replaySpeed, replayProgress as barProgress, mountReplayTheater, setReplayRecording } from './ui/replayBar.js';
import { dayKey, dailyPlan, dailyCampaign, partyAt, loadDaily } from './game/daily.js';
import { weekKey, weeklyPlan, weeklyCampaign } from './game/weekly.js';
import { fetchEchoes } from './leaderboard.js';
import { CoopLobby, fightFrom } from './ui/coop.js';
import { HERO_SLOTS, LOST_TEXT } from './coop.js';
import { rebuildRun, isCampStep, enterAct, voteKey, keyAct } from './game/coopRun.js';
import './styles/campMap.css'; // the camp's map as drawn parchment, off the title's budget
import { pageTurn } from './ui/pageTurn.js';
import './styles/flourish.css'; // damage numbers by kind and the boss title cards
import { watchMapToken } from './ui/mapToken.js';
import { showBossCard } from './ui/bossCard.js';
import { showRoomCard, hideRoomCard } from './ui/roomCard.js';
import { watchMapDress } from './ui/mapDress.js';
import { decorateCamp, watchCampExtras } from './ui/campExtras.js';
import { scoutFor, scoutRoom } from './game/scouting.js';

tips.pick = (event, ctx, seen) => (training ? null : pickTip(event, ctx, seen)); // the tips' words load with the game, off the title; the training yard's coach speaks alone
watchMapDress(); // each act's ground along the map's edges, and stamps by the cleared rooms
watchMapToken(); // the party's standard on the camp's map
// Scouting a room from camp (game/roomGoals.js): not in a run together.
watchCampExtras((id) => {
  if (coop?.run || !campaign) return;
  campaign = scoutRoom(campaign, id);
  writeSave(campaign);
  const s = campaign.scout;
  if (s?.result === 'ambush') sfx.discover();
  else sfx.whoosh(true);
  camp.show(campaign);
  if (s) announce(s.result === 'ambush' ? 'Unseen: the party will strike first.' : 'Spotted: the room will be awake.');
  if (s) track(...scoutEvent(id, s.result));
}, (button) => { // the guild hall (game/guild.js, ui/guild.js): a run alone only
  if (coop?.run || !campaign) return;
  sfx.ui();
  import('./ui/guild.js').then(({ Guild }) => {
    guildPanel ??= new Guild(() => campaign, (next, sound, event) => {
      campaign = next;
      writeSave(campaign);
      if (event) track(...guildEvent(...event));
      if (sound === 'chest') sfx.chest();
      else sfx.ui();
      camp.show(campaign);
    });
    guildPanel.open(button);
  });
}, (button) => { // the training yard's button: the basics again or a class's drill, back to camp after
  if (coop?.run || !campaign || campaign.endless || training) return;
  sfx.ui();
  coach.choose({
    classes: partyClasses(campaign),
    done: drillsDone(),
    opener: button,
    onPick: (code) => {
      track(...lessonEvent(code ? `drill-${code}` : 'offer', code ? 'train' : 'camp'));
      startTraining('camp', code);
    },
  });
});
let guildPanel = null;

/** The class codes of a party, in slot order (a class drill each, game/lesson.js). */
const partyClasses = (state) => ['F', 'W', 'R', 'C'].filter((s) => state.party[s] && !state.party[s].dead).map((s) => state.party[s].cls ?? s);

// All levels share one size, so the stage is set up once.
const stage = createStage(document.getElementById('stage'), {
  width: LEVELS[0].rows[0].length,
  height: LEVELS[0].rows.length,
});
// Once a visit, after about 300 frames of movement, how smoothly the board drew (play stats).
const perfCheck = setInterval(() => {
  if (stage.perf.frames < 300) return;
  clearInterval(perfCheck);
  track(...perfEvent({ ...stage.perf, dpr: stage.renderer.getPixelRatio() }));
}, 5000);
// Once a visit, a minute in, the settings as they stand (play stats): which way players turn them.
setTimeout(() => track(...settingsEvent(settings, !!window.matchMedia?.('(display-mode: standalone)').matches)), 60_000);
// The first press of each tool in a visit (play stats: which ones players find), and an install.
const usedSeen = new Set();
document.addEventListener('click', (e) => {
  const ev = usedEvent(e.target.closest?.('button[id]')?.id, usedSeen);
  if (ev) track(...ev);
}, { capture: true, passive: true });
window.addEventListener('appinstalled', () => track(...installedEvent()));

// --- campaign & saves ---------------------------------------------------------
// Storage can be blocked (private windows, sandboxed previews); the game still runs.
// Test runs (?level=, __debug.level) never touch the save. loadSave is in boot.js.
let saving = true;
function writeSave(state) {
  if (!saving) return;
  // A dive in the Endless Crypt is kept apart from the campaign's save.
  try { localStorage.setItem(state.endless ? ENDLESS_KEY : SAVE_KEY, serialize(state)); } catch { /* not saved */ }
}
function setWonRun(state) {
  try {
    if (state) localStorage.setItem(WON_KEY, serialize(state));
    else localStorage.removeItem(WON_KEY);
  } catch { /* not kept */ }
}

function clearSave() {
  if (!saving) return;
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
}

/** Campaign state as of the last camp (and the last save). A lost fight leaves it untouched. */
let campaign = null;
/** The map node being fought. */
let nodeId = null;
/**
 * The fight in progress, saved with the campaign so a reload picks it up again:
 * { node, seed, log, check, explored, seen } (see replay.js). null when it can't be saved.
 */
let fight = null;
/**
 * The fight as it was played, to watch again from the end banner:
 * { node, seed, party, difficulty, log }. null once the AI has played a hero (autoplay).
 */
let record = null;
/**
 * The replay being watched, else null: { log, at, finished, fight, paused, speed, stepTurn, wake }.
 * `finished` and `fight` are the real fight's, put back when the replay ends.
 */
let replay = null;
/** Today's daily crypt while it's being played (see daily.js), or this week's elite crypt (weekly.js, `daily.weekly`), else null. */
let daily = null;
/** Active Draft Gauntlet / Boss Rush run (game/gauntlet.js), else null. */
let gauntlet = null;
/** Active Cursed Pacts for a Custom Arena Sandbox encounter. */
let sandboxPacts = [];
/** Active Champion Trials 4v4 rival ghost opponent, else null. */
let activeGhost = null;
/** Active Dynamic 3D Weather ID ('none' | 'storm' | 'blizzard' | 'ashfall' | 'bloodmoon'). */
let activeWeather = 'none';
/** Active Abyssal Spire floor plan, else null. */
let activeSpire = null;
/** Live 3D weather particle controller (render/weather.js), else null. */
let weatherVfx = null;
/** Active Chaos Wheel toggle for Seeded Race / Chaos Mode. */
let activeChaos = false;
/** Active Mythic Raid encounter, else null. */
let activeRaid = null;
/** Active Daily Shared 3-Room Dungeon run state, else null. */
let activeDailyDungeon = null;
/** Active Custom Dungeon Forge level object, else null. */
let activeForgeLevel = null;
/** Active Tactical Chess Puzzle & its generated level/setup callback, else null. */
let activePuzzle = null;
let activePuzzleLevel = null;
let activePuzzleApply = null;
/** Active Community Gallery map metadata for win/loss stat reporting, else null. */
let activeCommunityMap = null;
/** Per-fight Rules 23–25 tactical counters for Daily Dungeon scoring. */
let tacticalStats = { assists: 0, wallBreaks: 0, overkills: 0 };
/** Live 3D Crypt Companion controller (render/companionVfx.js), else null. */
let companionVfx = null;
/** Animated 3D Active-Hero Turn Halo & Spotlight Cone (render/turnHalo.js), else null. */
let turnHalo = null;
/** Ambient Abyss Wisps, Shimmering Chest Glints & Brazier Embers (render/ambientLife.js), else null. */
let ambientLife = null;
/** ?level=N&seed=S: the test fight's dice, for the same fight every time (the first fight only). */
let testSeed = new URLSearchParams(location.search).has('level') && new URLSearchParams(location.search).has('seed')
  ? Number(new URLSearchParams(location.search).get('seed')) >>> 0 : null;
/** A linked fight being played yourself ({ rec, theirs }: the link's record and how it went), else null. */
let challenge = null;
/**
 * A co-op fight (Play together, ui/coop.js), else null: { link, game, fight, log, at, turn,
 * remote, gone }. `log` is the commands applied here, `at` the next place in the relay's log,
 * `turn` the hero turn being timed ({ unit, since }), `remote` the hero whose commands are being
 * played from the relay, `gone` when each player who dropped out went. A whole run together also
 * has `spec` (the room's fight) and `run` (a CoopRun, game/coopRun.js): then `log` and `at` are
 * the run's, and `fight` the fight in progress ({ node, seed, n, rules }).
 */
let coop = null;
/** What this fight's attacks did, for achievements: the biggest hit and sneak attacks landed. */
let feats = { maxHit: 0, sneaks: 0, stayDown: false, held: false, coals: false, pinned: false, teamwork: false, edge: false, caught: false };

// The character models load room by room: a fight waits only for the figures it needs.
// Once the dungeon tiles are in (they gate the title), the next room's models come first,
// then the rest in the background (see the boot code at the bottom).
const $loading = document.getElementById('loading');
// The fight's map (render/battleMap.js): each hero's walks and where each foe fell, inked as
// a won fight ends; `overviewBack` puts the camera back from looking down on it.
let trails = new Map(); // hero unit -> [path, …]
let kills = [];
let overviewBack = null;
let undoState = null; // { undo, unit }: the last move, while it can still be taken back (see undoMove)
let fightTicket = 0; // the latest fight asked for while its figures were loading
const levelFor = (id) => (activePuzzleLevel && id === activePuzzleLevel.id ? activePuzzleLevel : id === 'forge-custom' && activeForgeLevel ? activeForgeLevel : id === 'trials' ? TRIALS_ARENA : raidById(id)?.arena ?? levelOf(id));
const roomFiles = (id, party) => {
  const lv = levelFor(id);
  const files = new Set(filesForRoom(lv.rows, party, lv));
  if (id === 'trials' && activeGhost?.classes) {
    const ghostParty = Object.fromEntries(Object.entries(activeGhost.classes).map(([k, cls]) => [k, { cls }]));
    for (const f of filesForRoom(lv.rows, ghostParty, lv)) files.add(f);
  }
  return [...files];
};

/** Save the campaign together with the fight in progress. */
function saveFight() {
  if (!fight || !game || game.over === 'defeat') return;
  fight.explored = board ? [...board.explored] : [];
  fight.seen = [...seenIds].map((id) => game.units.findIndex((u) => u.id === id)).filter((i) => i >= 0);
  writeSave({ ...campaign, fight });
}

mountFullscreen(); // before the Hud: it gives the corner's buttons their tip cards
mountItchNote();
const hud = new Hud({
  onEndTurn: () => endHeroTurn(),
  onUndo: () => undoMove(),
  onChoose: (choice) => choose(choice),
  onRestart: () => {
    if (!game) { // the ?victory sample: nothing to restart
      $banner.hidden = true;
      return backToTitle();
    }
    sfx.ui();
    if (coop?.run) return game?.over === 'defeat' && coopVote('retry');
    if (coop) return coop.link.host && coop.link.send({ t: 'start', fight: fightFrom(coop.link.room?.draft) }); // Play again
    if (daily || challenge) newGame(); // the daily or the linked fight again, from the same seed
    else if (game?.over === 'victory') startCampaign(); // after the final room
    else newGame(); // retry this room with the party as it entered
  },
  // The Defeat banner's offer after losing a room again and again (easeOffer): the rest of the
  // run one difficulty down, and this room again.
  onEase: () => {
    if (coop?.run) return coopVote('ease');
    if (!campaign || !game || game.over !== 'defeat') return;
    const from = campaign.difficulty;
    campaign = easeRun(campaign);
    writeSave(campaign);
    track('ease-taken', { room: nodeId, from, to: campaign.difficulty });
    sfx.ui();
    newGame();
  },
  onNext: () => (coop?.run ? coopVote('next') : leaveRoom()),
  onMap: () => {
    if (coop?.run && game?.over === 'defeat') return coopVote('camp');
    if (coop) return coop.link.host ? coop.link.send({ t: 'lobby' }) : lobby.leave(); // the lobby, or out of the room
    if (daily || challenge || (campaign?.endless && game?.over === 'defeat')) return backToTitle(); // a dive ends where it falls
    if (campaign?.grave && game?.over === 'defeat' && !livingCodes(campaign).length) return backToTitle(); // so does a Grave run with no one left
    sfx.ui();
    showCamp(null);
  },
  onToggleMusic: () => toggleMusic(),
  onToggleSound: () => toggleSound(),
});
portraits.onReady = () => game && hud.renderInitiative(game); // a figure's portrait is drawn


// The pedlar's panel: a trade is saved at once, like handing out an item.
const shop = new Shop(() => campaign, (state, act) => {
  if (coop?.run) return coopOwn(act); // shared gold: the trade lands when the relay hands it back
  sfx.chest();
  track(...tradeEvent(act[0], act[0] === 'buy' ? act[1] : campaign.pack[act[1]]));
  campaign = state;
  writeSave(campaign);
  camp.show(campaign);
});

// The village (game/town.js): rebuilt at once alone; in a run together, by vote (it spends everyone's gold).
const town = new Town(() => campaign, (id) => {
  if (coop?.run) {
    coopVote(voteKey(['town', id]));
    coopMarks();
    return false;
  }
  sfx.chest();
  campaign = build(campaign, id);
  writeSave(campaign);
  track(...townEvent(id, campaign.town[id]));
  camp.show(campaign);
  return true;
});

// The camp itself is made in boot.js, which put the title up before this file arrived.
Object.assign(later, {
  onEnter: (id) => (coop?.run ? coopVote(voteKey(enterAct(campaign, id))) : enterRoom(id)),
  onShown: () => {
    decorateCamp(camp, { together: !!coop?.run }); // bounties, scouting, exhaustion, attunement (ui/campExtras.js)
    coopMarks();
  },
  onEquip: (i, code) => {
    if (coop?.run) return coopOwn(['equip', i, code], code);
    sfx.chest();
    campaign = equip(campaign, i, code);
    writeSave(campaign);
    camp.show(campaign);
  },
  onUnequip: (code, i) => {
    if (coop?.run) return coopOwn(['unequip', code, i], code);
    sfx.ui();
    campaign = unequip(campaign, code, i);
    writeSave(campaign);
    camp.show(campaign);
  },
  onSplitPotions: () => {
    if (coop?.run) return;
    sfx.chest();
    campaign = splitPotions(campaign);
    writeSave(campaign);
    camp.show(campaign);
  },
  onPick: (code, level, stat) => {
    if (coop?.run) return coopOwn(['pick', code, level, stat], code);
    sfx.levelUp();
    campaign = choosePick(campaign, code, level, stat);
    writeSave(campaign);
    track(...buildEvent('pick', classOf(code, campaign.party[code]), stat));
    camp.show(campaign);
  },
  onStyle: (code, style) => {
    if (coop?.run) return coopOwn(['style', code, style], code);
    sfx.ui();
    campaign = chooseStyle(campaign, code, style);
    writeSave(campaign);
    track(...buildEvent('style', classOf(code, campaign.party[code]), style));
    camp.show(campaign);
  },
  // Grave mode (game/grave.js): the temple raises a fallen hero (a vote in a run together: it
  // spends everyone's gold), or a recruit takes their place (that seat's player's own step).
  onRaise: (code) => {
    if (coop?.run) {
      coopVote(voteKey(['raise', code]));
      return coopMarks();
    }
    sfx.heal();
    campaign = raiseHero(campaign, code);
    writeSave(campaign);
    camp.show(campaign);
    track('hero-raised', { room: campaign.at, difficulty: campaign.difficulty });
  },
  onRecruit: (code, cls, name) => {
    if (coop?.run) return coopOwn(['recruit', code, cls, name ?? ''], code);
    sfx.levelUp();
    campaign = recruitHero(campaign, code, cls, name);
    writeSave(campaign);
    camp.show(campaign);
    track('hero-recruited', { cls, level: campaign.party[code].level });
  },
  onPath: (code, path) => {
    if (coop?.run) return coopOwn(['path', code, path], code);
    sfx.ui();
    campaign = choosePath(campaign, code, path);
    writeSave(campaign);
    camp.show(campaign);
    track(...buildEvent('path', classOf(code, campaign.party[code]), path));
  },
  onTrade: (opener) => {
    sfx.ui();
    shop.open(opener);
  },
  onTown: (opener) => {
    sfx.ui();
    town.open(opener);
    coopMarks();
  },
  onEndless: () => startEndless(),
  onGauntlet: (opener) => startGauntlet(opener),
  onCoop: (button) => lobby.show(button),
  onEndDive: () => endDive(),
  onAbandon: () => abandonRun(),
  onNewCampaign: (difficulty, names, classes, opts) => startCampaign(difficulty, names, classes, opts),
  onDaily: () => startDaily(),
  onWeekly: () => startDaily(true),
  onLeaderboard: (mode, opener) => {
    sfx.ui();
    if (mode === 'gauntlet') {
      import('./ui/leaderboard.js').then((m) => m.openLeaderboard({
        mode: 'gauntlet', period: weekKey(), roomName: '5-Room Draft Gauntlet', opener, onWatch: (rec) => watchFromTitle(rec),
      }));
      return;
    }
    const plan = mode === 'weekly' ? weeklyPlan(weekKey()) : dailyPlan(dayKey());
    import('./ui/leaderboard.js').then((m) => m.openLeaderboard({
      mode, period: plan.key, roomName: levelOf(plan.node).name, opener, onWatch: (rec) => watchFromTitle(rec),
    }));
  },
  onWatch: (f) => watchFromTitle(f),
  onShareFight: (f, button, kind) => links.copy(f, button, kind),
  onNewGamePlus: (button) => {
    const won = loadWonRun();
    if (won) heirlooms.open(won, button);
  },
  onContinue: () => {
    sfx.ui();
    saving = true;
    daily = null;
    challenge = null;
    const save = loadSave();
    campaign = save ?? newCampaign();
    const saved = campaign.fight;
    delete campaign.fight;
    if (save) track(...continueEvent(campaign, !!saved));
    if (saved) {
      camp.hide();
      nodeId = saved.node;
      newGame(saved);
    } else {
      showCamp(null);
    }
  },
});
// boot.js hands on only the handlers it lists, and the camp calls onShown as it redraws, so it
// goes straight onto the camp (no wait for main.js, which is here by then).
camp.h.onShown = later.onShown;

// The 3D emblem loads on its own and replaces its still (the same size, so nothing jumps) when
// it's ready. With Data Saver on, or on a 2G connection, the still stays and the skull isn't
// downloaded.
const slowLink = ((c) => !!c && (c.saveData || /2g/.test(c.effectiveType ?? '')))(navigator.connection);
const logoModule = () => import('./render/titleLogo.js');
let titleLogo = null, bannerLogo = null;
// Settles once the skull is up (or has failed): the title's figure downloads wait for it.
const titleLogoUp = slowLink ? Promise.resolve() : logoModule().then((m) => m.mountTitleLogo(document.querySelector('#title .title-emblem'))).then((l) => { titleLogo = l; }).catch(() => {});

/**
 * The end banner's skull (the won campaign and every defeat): a second 3D emblem, mounted the
 * first time, that plays `move`: a laugh for the won campaign, a mocking chatter for a defeat.
 */
function bannerSkull(move) {
  if (slowLink) return;
  bannerSkull.mounting ??= logoModule()
    .then((m) => m.mountTitleLogo(document.querySelector('#banner-emblem img'), { className: 'banner-logo', hint: false }))
    .catch(() => null);
  bannerSkull.mounting.then((l) => { bannerLogo = l; setTimeout(() => l?.poke(move), 900); });
}

// The title's skull glances at a button as the pointer or the keyboard focus reaches it.
const titleEl = document.getElementById('title');
const onButton = (ev) => {
  const b = ev.target.closest?.('button');
  if (b && ev.relatedTarget?.closest?.('button') !== b) titleLogo?.glance();
};
titleEl.addEventListener('pointerover', onButton);
titleEl.addEventListener('focusin', onButton);

// K: the skull on the title (or the end banner) plays its next move.
window.addEventListener('keydown', (ev) => {
  if (ev.code !== 'KeyK' || ev.repeat || ev.altKey || ev.metaKey || ev.ctrlKey || replay) return;
  if (ev.target instanceof HTMLInputElement) return; // typing a hero's name
  if (!document.getElementById('title').hidden) titleLogo?.poke();
  else if (!document.getElementById('banner-emblem').hidden) bannerLogo?.poke();
});

function startCampaign(difficulty, names, classes, opts) {
  sfx.ui();
  saving = true;
  daily = null;
  challenge = null;
  // A run being replaced (Abandon run, or New campaign over a save) goes into the history.
  const old = loadSave();
  if (old && !old.done) {
    recordRun(old, 'abandoned');
    track(...abandonEvent(old));
  }
  clearLastFight(); // whatever it was, it isn't this run's
  setWonRun(null); // a new campaign closes the way to New Game+
  campaign = newCampaign(difficulty, names, classes, opts);
  writeSave(campaign);
  track(...runEvent(campaign));
  showCamp(null);
}

/** New Game+ after the won campaign: the same heroes, one kept item each, one tier deeper. */
const heirlooms = new Heirlooms((won, keep) => {
  sfx.ui();
  saving = true;
  daily = null;
  challenge = null;
  clearLastFight();
  setWonRun(null);
  campaign = newGamePlus(won, keep);
  writeSave(campaign);
  track(...runEvent(campaign, 'ngplus'));
  showCamp(null);
});

/**
 * The Endless Crypt after a won campaign: the dive in progress, or a new one with the won
 * party, floor after floor of rooms made from its seed (game/endless.js), until it falls.
 */
function startEndless() {
  const dive = loadEndless();
  const won = loadWonRun();
  if (!dive && !won) return;
  sfx.ui();
  saving = true;
  daily = null;
  challenge = null;
  campaign = dive ?? newEndless(won, newSeed());
  if (!dive) track(...diveStartEvent(campaign.endless.gen));
  const saved = campaign.fight;
  delete campaign.fight;
  if (!dive) writeSave(campaign);
  if (saved) {
    camp.hide();
    nodeId = saved.node;
    newGame(saved);
  } else {
    showCamp(null);
  }
}

/** Give up the dive in progress (from camp), back to the title. */
function endDive() {
  if (!campaign?.endless) return;
  track(...diveEndEvent(campaign.endless.floor, 'ended'));
  clearEndless();
  backToTitle();
}

function abandonRun() {
  const old = loadSave();
  if (old && !old.done) {
    recordRun(old, 'abandoned');
    track(...abandonEvent(old));
  }
  clearLastFight();
  clearSave();
  backToTitle();
}

/** Today's daily crypt (or, `weekly`, this week's elite crypt): its room and party, apart from the campaign (nothing is saved). */
function startDaily(weekly = false) {
  sfx.ui();
  saving = false;
  challenge = null;
  daily = weekly ? weeklyPlan(weekKey()) : dailyPlan(dayKey());
  track('daily-start', { mode: weekly ? 'weekly' : 'daily', room: daily.node });
  campaign = weekly ? weeklyCampaign(daily) : dailyCampaign(daily);
  nodeId = daily.node;
  camp.hide();
  newGame();
}

/**
 * Play a linked fight yourself: its room, party, difficulty and starting dice, apart from
 * the campaign (nothing is saved). `theirs` ({ result, rounds }) is how the link's fight went.
 */
function startChallenge(rec, theirs) {
  sfx.ui();
  saving = false;
  daily = null;
  challenge = { rec, theirs };
  track('challenge-played', { room: rec.node });
  campaign = { ...newCampaign(rec.difficulty), party: structuredClone(rec.party), ...(rec.tier && { tier: rec.tier }), relics: [...(rec.relics ?? [])] };
  nodeId = rec.node;
  camp.hide();
  newGame();
}

/** Open the lazy-loaded Hero Style & Miniatures modal. */
function openCosmeticsModal(opener = null) {
  sfx.ui();
  import('./ui/cosmetics.js').then((m) => m.openCosmetics({ opener }));
}

/** Open the lazy-loaded 3-Tier Hero Talent Trees modal. */
function openTalentsModal(opener = null) {
  sfx.ui();
  import('./ui/talents.js').then((m) => m.openTalents({ opener }));
}

/** Open the lazy-loaded Champion Trials (4v4 Async PvP Ghost Arena) modal. */
function openTrialsModal(opener = null) {
  sfx.ui();
  import('./ui/trials.js').then((m) => m.openTrials({
    opener,
    currentSquad: () => {
      const src = gauntlet?.party ?? campaign?.party;
      if (!src) return { level: 5, classes: { F: 'F', W: 'W', R: 'R', C: 'C' }, relics: [] };
      return {
        level: src.F?.level ?? 5,
        classes: Object.fromEntries(['F', 'W', 'R', 'C'].map((c) => [c, src[c]?.cls ?? c])),
        relics: gauntlet?.relics ?? campaign?.relics ?? [],
      };
    },
    onChallenge: (ghost) => {
      sfx.pactSeal();
      saving = false;
      daily = null;
      challenge = null;
      gauntlet = null;
      sandboxPacts = [];
      activeGhost = ghost;
      const base = newCampaign('normal');
      const lv = Math.max(3, Math.min(8, ghost.level ?? 5));
      for (const code of Object.keys(base.party)) {
        base.party[code].level = lv;
        const fresh = restedHero(code, base.party[code]);
        base.party[code].hp = fresh.maxHp;
        base.party[code].slots = { ...fresh.slots };
        base.party[code].oils = 1;
        base.party[code].flasks = 1;
        if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
      }
      campaign = { ...base, relics: [] };
      nodeId = 'trials';
      camp.hide();
      import('./ui/gauntlet.js').then((u) => u.updateGauntletHud(null)).catch(() => {});
  import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
      newGame();
    },
  }));
}
/** Open the lazy-loaded Runeforge modal. */
function openRuneforgeModal(opener = null) {
  sfx.ui();
  import('./ui/runeforge.js').then((m) => m.openRuneforge({ opener }));
}

/** Open the lazy-loaded Slayer Bounties & Bestiary Mastery modal. */
function openBountiesModal(opener = null) {
  sfx.ui();
  import('./ui/bounties.js').then((m) => m.openBounties({ opener, dayStr: dayKey() }));
}

/** Open the lazy-loaded Guild Hall Expeditions modal. */
function openExpeditionsModal(opener = null) {
  sfx.ui();
  import('./ui/expeditions.js').then((m) => m.openExpeditions({ opener }));
}

/** Open the lazy-loaded Battle Analytics & HP-Swing Chart modal. */
function openAnalyticsModal(opener = null, data = null) {
  sfx.ui();
  import('./ui/analytics.js').then((m) => m.openAnalytics({ opener, data }));
}

/** Open the lazy-loaded Mythic Raid Encounters modal. */
function openRaidsModal(opener = null) {
  sfx.ui();
  import('./ui/raids.js').then((m) => m.openRaidsModal({
    opener,
    onEnter: (raid) => {
      sfx.pactSeal();
      saving = false;
      daily = null;
      challenge = null;
      gauntlet = null;
      activeGhost = null;
      activeSpire = null;
      activeChaos = false;
      activeRaid = raid;
      activeWeather = raid.weather || 'none';
      sandboxPacts = [];
      const base = newCampaign('normal');
      for (const code of Object.keys(base.party)) {
        base.party[code].level = raid.level;
        const fresh = restedHero(code, base.party[code]);
        base.party[code].hp = fresh.maxHp;
        base.party[code].slots = { ...fresh.slots };
        base.party[code].oils = 1;
        base.party[code].flasks = 1;
      }
      campaign = { ...base, relics: [] };
      nodeId = raid.arena.id;
      camp.hide();
      import('./ui/gauntlet.js').then((u) => u.updateGauntletHud(null)).catch(() => {});
      newGame();
    },
  }));
}

/** Open the lazy-loaded 3D Crypt Companions ("Party Menagerie") modal. */
function openCompanionsModal(opener = null) {
  sfx.ui();
  import('./ui/companions.js').then((m) => m.openCompanionsModal({ opener }));
}

/** Open the lazy-loaded Hall of Legends (Class Prestige) modal. */
function openLegendsModal(opener = null) {
  sfx.ui();
  import('./ui/legends.js').then((m) => m.openLegendsModal({ opener }));
}

/** Open the lazy-loaded Artifact Sets & Awakening modal. */
function openArtifactSetsModal(opener = null) {
  sfx.ui();
  import('./ui/artifactSets.js').then((m) => m.openArtifactSetsModal({ opener }));
}

/** Open the lazy-loaded Warband Build Profiles modal. */
function openProfilesModal(opener = null) {
  sfx.ui();
  import('./ui/profiles.js').then((m) => m.openProfilesModal({ opener }));
}

/** Open the lazy-loaded Season of Embers Mastery Track modal. */
function openSeasonPassModal(opener = null) {
  sfx.ui();
  import('./ui/seasonPass.js').then((m) => m.openSeasonPassModal({ opener }));
}

/** Open the lazy-loaded Interactive Crypt Choice Events modal. */
function openCryptEventsModal(opener = null) {
  sfx.ui();
  import('./ui/cryptEvents.js').then((m) => m.openCryptEventsModal({
    opener,
    party: campaign?.party ?? null,
    onGold: (amount) => {
      if (campaign) {
        campaign.gold = (campaign.gold ?? 0) + amount;
        writeSave(campaign);
        camp.render?.(campaign);
      }
    },
  }));
}

/** Open the lazy-loaded Hero Secondary Callings modal. */
function openCallingsModal(opener = null) {
  sfx.ui();
  import('./ui/callings.js').then((m) => m.openCallingsModal({ opener }));
}

/** Open the lazy-loaded Crypt Nemesis Dossier modal. */
function openNemesisModal(opener = null) {
  sfx.ui();
  import('./ui/nemesis.js').then((m) => m.openNemesisModal({ opener }));
}

/** Launch a fixed-seed 3-room Daily Dungeon run. */
function startDailyDungeon(plan) {
  sfx.pactSeal();
  saving = false;
  daily = null;
  challenge = null;
  gauntlet = null;
  activeGhost = null;
  activeRaid = null;
  activeSpire = null;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
  const base = newCampaign('normal');
  for (const code of Object.keys(base.party)) {
    base.party[code].level = plan.partyLevel;
    const fresh = restedHero(code, base.party[code]);
    base.party[code].hp = fresh.maxHp;
    base.party[code].slots = { ...fresh.slots };
    base.party[code].potions = 2;
    if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
  }
  campaign = { ...base, tier: 0, relics: [] };
  sandboxPacts = [...plan.pacts];
  activeWeather = plan.weather || 'none';
  activeDailyDungeon = {
    plan,
    roomIndex: 0,
    totalRounds: 0,
    assists: 0,
    wallBreaks: 0,
    overkills: 0,
    combos: 0,
  };
  testSeed = plan.seed;
  nodeId = plan.rooms[0].id;
  camp.hide();
  newGame();
}

/** Open the lazy-loaded Daily Shared 3-Room Dungeon modal. */
function openDailyDungeonModal(opener = null, runResult = null) {
  sfx.ui();
  import('./ui/dailyDungeon.js').then((m) => m.openDailyDungeonModal({
    opener,
    runResult,
    onStart: (plan) => startDailyDungeon(plan),
  }));
}

/** Launch a fixed-seed Tactical Chess Puzzle ("Crypt Trial Chamber"). */
async function startPuzzle(puzzle) {
  const { puzzleToLevel, applyPuzzleSetup } = await import('./game/puzzles.js');
  const lv = puzzleToLevel(puzzle);
  sfx.pactSeal();
  saving = false;
  daily = null;
  challenge = null;
  gauntlet = null;
  activeGhost = null;
  activeRaid = null;
  activeSpire = null;
  activeDailyDungeon = null;
  activeForgeLevel = null;
  activeCommunityMap = null;
  activePuzzle = puzzle;
  activePuzzleLevel = lv;
  activePuzzleApply = applyPuzzleSetup;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((c) => c.syncRitualTethers(stage, [], liftAt)).catch(() => {});
  const base = newCampaign('normal');
  for (const code of Object.keys(base.party)) {
    base.party[code].level = puzzle.partyLevel;
    const fresh = restedHero(code, base.party[code]);
    base.party[code].hp = fresh.maxHp;
    base.party[code].slots = { ...fresh.slots };
    base.party[code].potions = 2;
    if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
  }
  campaign = { ...base, tier: 0, relics: [] };
  sandboxPacts = [];
  activeWeather = puzzle.weather || 'none';
  testSeed = puzzle.seed;
  nodeId = lv.id;
  camp.hide();
  newGame();
}

/** Open the lazy-loaded Tactical Chess Puzzles modal. */
function openPuzzlesModal(opener = null) {
  sfx.ui();
  import('./ui/puzzles.js').then((m) => m.openPuzzlesModal({
    opener,
    onPlay: (puzzle) => startPuzzle(puzzle),
  }));
}

/** Open the lazy-loaded Crypt Lore Grimoire & Mastery Compendium modal. */
function openGrimoireModal(opener = null) {
  sfx.ui();
  import('./ui/grimoire.js').then((m) => m.openGrimoireModal({ opener }));
}

/** Open the lazy-loaded Fire Emblem-style Hero Bonds, Campfire Skits & Duo Ultimates modal. */
function openDuoBondsModal(opener = null) {
  sfx.ui();
  import('./ui/duoBonds.js').then((m) => m.openDuoBondsModal({
    opener,
    onReward: (res) => hud.toast(`🔥 Campfire Skit watched! +${res.shards} Runeshards & +${res.seasonXp} Season XP`, 'news'),
  }));
}

/** Open the lazy-loaded FFXII-style Tactical Gambits editor modal. */
function openGambitsModal(opener = null) {
  sfx.ui();
  import('./ui/gambits.js').then((m) => m.openGambitsModal({ opener }));
}

/** Open the lazy-loaded Relic Fusion & Cursed Tarot Alchemy Table modal. */
function openRelicFusionModal(opener = null) {
  sfx.ui();
  import('./ui/relicFusion.js').then((m) => m.openRelicFusionModal({
    opener,
    onFused: (recipe) => {
      sfx.pactSeal();
      hud.toast(`⚗ Forged ${recipe.icon} ${recipe.name}!`, 'news');
    },
  }));
}

function openTavernBoardModal(opener = null) {
  sfx.ui();
  import('./ui/mercenaries.js').then((m) => m.openTavernModal({
    opener,
    getGold: () => campaign?.gold ?? 0,
    setGold: (next) => {
      if (!campaign) return;
      campaign = { ...campaign, gold: next };
      writeSave(campaign);
      camp.arrive(campaign, null);
    },
    onToast: (msg) => hud.toast(msg, 'news'),
  }));
}

/** Launch a Custom Dungeon Forge blueprint (local playtest or Community Gallery map). */
async function launchForgeBlueprint(bp, communityMap = null) {
  const { blueprintToLevel } = await import('./game/dungeonForge.js');
  const lv = blueprintToLevel(bp);
  sfx.pactSeal();
  saving = false;
  daily = null;
  challenge = null;
  gauntlet = null;
  activeGhost = null;
  activeRaid = null;
  activeSpire = null;
  activeDailyDungeon = null;
  activePuzzle = null;
  activePuzzleLevel = null;
  activePuzzleApply = null;
  activeForgeLevel = lv;
  activeCommunityMap = communityMap;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((c) => c.syncRitualTethers(stage, [], liftAt)).catch(() => {});
  const base = newCampaign('normal');
  for (const code of Object.keys(base.party)) {
    base.party[code].level = lv.forgeMeta.partyLevel;
    const fresh = restedHero(code, base.party[code]);
    base.party[code].hp = fresh.maxHp;
    base.party[code].slots = { ...fresh.slots };
    base.party[code].potions = 2;
    if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
  }
  campaign = { ...base, tier: 0, relics: [] };
  sandboxPacts = [];
  activeWeather = lv.forgeMeta.weather || 'none';
  nodeId = lv.id;
  camp.hide();
  newGame();
}

/** Open the lazy-loaded Visual Custom Dungeon Forge & Community Gallery modal. */
function openDungeonForgeModal(opener = null, initialTab = 'editor') {
  sfx.ui();
  import('./ui/dungeonForge.js').then((m) => m.openDungeonForgeModal({
    opener,
    initialTab,
    onPlaytest: (bp) => launchForgeBlueprint(bp, null),
    onPlayCommunity: ({ map, bp }) => launchForgeBlueprint(bp, map),
  }));
}

/** Open the lazy-loaded Seeded Race & Chaos Wheel modal. */
function openRaceModal(opener = null) {
  sfx.ui();
  import('./ui/race.js').then((m) => m.openRaceModal({
    opener,
    onLaunch: ({ mode, seed, chaos }) => {
      sfx.pactSeal();
      activeChaos = !!chaos;
      testSeed = seed;
      if (mode === 'spire') {
        const plan = spireFloorPlan(1, weekKey());
        saving = false;
        daily = null;
        challenge = null;
        gauntlet = null;
        activeGhost = null;
  activeRaid = null;
  activeDailyDungeon = null;
  activeForgeLevel = null;
  activePuzzle = null;
  activePuzzleLevel = null;
  activePuzzleApply = null;
  activeCommunityMap = null;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
        activeSpire = plan;
        activeWeather = plan.weather || 'none';
        sandboxPacts = [...plan.pacts];
        const base = newCampaign('normal');
        for (const code of Object.keys(base.party)) {
          base.party[code].level = plan.partyLevel;
          const fresh = restedHero(code, base.party[code]);
          base.party[code].hp = fresh.maxHp;
          base.party[code].slots = { ...fresh.slots };
          base.party[code].oils = 1;
          base.party[code].flasks = 1;
        }
        campaign = { ...base, tier: plan.tier, relics: [] };
        nodeId = plan.nodeId;
        camp.hide();
        newGame();
      } else {
        startGauntlet(null, true, 'gauntlet', seed);
      }
    },
  }));
}

/** Open the lazy-loaded Abyssal Spire modal. */
function openSpireModal(opener = null) {
  sfx.ui();
  import('./ui/spire.js').then((m) => m.openSpire({
    opener,
    period: weekKey(),
    onAscend: (plan) => {
      sfx.pactSeal();
      saving = false;
      daily = null;
      challenge = null;
      gauntlet = null;
      activeGhost = null;
  activeRaid = null;
  activeDailyDungeon = null;
  activeForgeLevel = null;
  activePuzzle = null;
  activePuzzleLevel = null;
  activePuzzleApply = null;
  activeCommunityMap = null;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
      activeSpire = plan;
      activeWeather = plan.weather || 'none';
      sandboxPacts = [...plan.pacts];
      const base = newCampaign('normal');
      for (const code of Object.keys(base.party)) {
        base.party[code].level = plan.partyLevel;
        const fresh = restedHero(code, base.party[code]);
        base.party[code].hp = fresh.maxHp;
        base.party[code].slots = { ...fresh.slots };
        base.party[code].oils = 1;
        base.party[code].flasks = 1;
        if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
      }
      campaign = { ...base, tier: plan.tier, relics: [] };
      nodeId = plan.nodeId;
      camp.hide();
      import('./ui/gauntlet.js').then((u) => u.updateGauntletHud(null)).catch(() => {});
  import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
      newGame();
    },
  }));
}

// Mount a single "Warband ▾" popover menu in the Camp header for secondary services (0 bytes on title).
{
  const campBestiary = document.getElementById('camp-bestiary');
  if (campBestiary && !document.getElementById('camp-warband-wrap')) {
    const wrap = document.createElement('div');
    wrap.id = 'camp-warband-wrap';
    wrap.className = 'camp-menu-wrap';

    const trigger = document.createElement('button');
    trigger.id = 'camp-warband';
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = 'Warband <span class="chev" aria-hidden="true">▾</span>';

    const menu = document.createElement('div');
    menu.id = 'camp-warband-menu';
    menu.className = 'camp-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;

    const items = [
      {
        id: 'camp-runes',
        title: 'Runeforge',
        desc: 'Socket & craft runes',
        svg: '<path d="M12 2L4 7v10l8 5 8-5V7l-8-5zm0 3.2L17 8.3v7.4l-5 3.1-5-3.1V8.3l5-3.1zm-1 3.3v7h2v-7h-2z"/>',
        open: (el) => openRuneforgeModal(el),
      },
      {
        id: 'camp-talents',
        title: 'Talents',
        desc: '3-tier hero skill trees',
        svg: '<path d="M12 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm14 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm-8-6v3.5L6.5 14.5l1.4 1.4 4.1-3.1 4.1 3.1 1.4-1.4-4.5-3V8h-2z"/>',
        open: (el) => openTalentsModal(el),
      },
      {
        id: 'camp-bounties',
        title: 'Bounties',
        desc: 'Slayer contracts',
        svg: '<path d="M12 2a7 7 0 0 0-7 7c0 2.7 1.5 5 3.8 6.2V18h6.4v-2.8C17.5 14 19 11.7 19 9a7 7 0 0 0-7-7zm-2.5 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM9 20h6v2H9v-2z"/>',
        open: (el) => openBountiesModal(el),
      },
      {
        id: 'camp-expeditions',
        title: 'Expeditions',
        desc: 'Idle guild missions',
        svg: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.2 5.8-2.3 6.1-6.1 2.3 2.3-6.1 6.1-2.3zM12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/>',
        open: (el) => openExpeditionsModal(el),
      },
      {
        id: 'camp-style',
        title: 'Hero Style',
        desc: 'Outfits & titles',
        svg: '<path d="M12 2l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 15.4 6.8 18.2l1-5.9-4.3-4.1 5.9-.9L12 2z"/>',
        open: (el) => openCosmeticsModal(el),
      },
      {
        id: 'camp-events',
        title: 'Crypt Events',
        desc: 'RPG skill dilemmas',
        svg: '<path d="M12 2a9 9 0 0 0-9 9c0 3.3 1.8 6.2 4.5 7.8V21h9v-2.2A9 9 0 0 0 21 11a9 9 0 0 0-9-9zm1 15h-2v-2h2v2zm1.5-5.6-.9.9c-.6.6-.9 1.1-.9 2h-1.8v-.5c0-.9.3-1.7.9-2.3l1.1-1.1a1.6 1.6 0 1 0-2.7-1.1H8.4a3.4 3.4 0 1 1 6.1 2.1z"/>',
        open: (el) => openCryptEventsModal(el),
      },
      {
        id: 'camp-callings',
        title: 'Callings',
        desc: 'Secondary multiclass',
        svg: '<path d="M12 2 4 6v6c0 5 3.4 9.5 8 10 4.6-.5 8-5 8-10V6l-8-4zm0 4.2L17 8.7v3.4c0 3.5-2.1 6.7-5 7.5-2.9-.8-5-4-5-7.5V8.7l5-2.5z"/>',
        open: (el) => openCallingsModal(el),
      },
      {
        id: 'camp-nemesis',
        title: 'Nemesis',
        desc: 'Rivals & bounties',
        svg: '<path d="M12 2a8 8 0 0 0-8 8c0 3 1.6 5.6 4 7v3h3v-2h2v2h3v-3c2.4-1.4 4-4 4-7a8 8 0 0 0-8-8zm-3 9.5A1.5 1.5 0 1 1 9 8.5a1.5 1.5 0 0 1 0 3zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
        open: (el) => openNemesisModal(el),
      },
      {
        id: 'camp-daily-dungeon',
        title: 'Daily Crypt',
        desc: '3-room daily run',
        svg: '<path d="M7 2v2H4v18h16V4h-3V2h-2v2H9V2H7zm-1 6h12v12H6V8zm3 2v3h3v-3H9zm4 4v3h3v-3h-3z"/>',
        open: (el) => openDailyDungeonModal(el),
      },
      {
        id: 'camp-forge',
        title: 'Dungeon Forge',
        desc: 'Paint & community maps',
        svg: '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
        open: (el) => openDungeonForgeModal(el),
      },
      {
        id: 'camp-puzzles',
        title: 'Puzzles',
        desc: '8 tactical chess trials',
        svg: '<path d="M19 22H5v-2h14v2zM17.16 8.26A4.99 4.99 0 0 0 12 3a5 5 0 0 0-5 5c0 1.48.65 2.81 1.67 3.72L6 18h12l-2.67-6.28c.95-.85 1.63-2.06 1.83-3.46z"/>',
        open: (el) => openPuzzlesModal(el),
      },
      {
        id: 'camp-grimoire',
        title: 'Grimoire',
        desc: 'Lore & % mastery',
        svg: '<path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h13v-2H6V4h13V2H6zm3 4v2h8V6H9zm0 4v2h8v-2H9zm0 4v2h5v-2H9z"/>',
        open: (el) => openGrimoireModal(el),
      },
      {
        id: 'camp-bonds',
        title: 'Hero Bonds',
        desc: 'Skits & Duo Ultimates',
        svg: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>',
        open: (el) => openDuoBondsModal(el),
      },
      {
        id: 'camp-gambits',
        title: 'Gambits',
        desc: 'Auto-turn AI rules',
        svg: '<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.58.23-1.12.54-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.31.6.22l2.39-.96c.51.4 1.05.71 1.63.94l.36 2.54c.05.24.25.42.5.42h3.84c.25 0 .45-.18.5-.42l.36-2.54c.58-.23 1.12-.54 1.63-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>',
        open: (el) => openGambitsModal(el),
      },
      {
        id: 'camp-alchemy',
        title: 'Alchemy',
        desc: 'Relic & Tarot fusion',
        svg: '<path d="M9 3h6v2h-1v4.2l4.8 7.8A2 2 0 0 1 17.1 20H6.9a2 2 0 0 1-1.7-3l4.8-7.8V5H9V3zm2 7.2L7.5 16h9L13 10.2V5h-2v5.2z"/>',
        open: (el) => openRelicFusionModal(el),
      },
      {
        id: 'camp-tavern',
        title: 'Tavern',
        desc: 'Hire mercenaries',
        svg: '<path d="M5 4h11v3h2a3 3 0 0 1 0 6h-2v3a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V4zm11 5v2h2a1 1 0 0 0 0-2h-2zM7 6v10a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V6H7z"/>',
        open: (el) => openTavernBoardModal(el),
      },
    ];

    const closeMenu = () => {
      if (menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };

    for (const item of items) {
      const btn = document.createElement('button');
      btn.id = item.id;
      btn.type = 'button';
      btn.className = 'camp-menu-item';
      btn.setAttribute('role', 'menuitem');
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${item.svg}</svg><span><b>${item.title}</b><small>${item.desc}</small></span>`;
      btn.addEventListener('click', () => {
        closeMenu();
        item.open(trigger);
      });
      menu.append(btn);
    }

    trigger.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const opening = menu.hidden;
      menu.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });
    document.addEventListener('click', (ev) => {
      if (!wrap.contains(ev.target)) closeMenu();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') closeMenu();
    });

    wrap.append(trigger, menu);
    campBestiary.before(wrap);
  }
}

// Mount an interactive Tactical Minimap toggle button in the top toolbar (0 bytes on title).
let minimap = null;
const refreshMinimap = () => { if (minimap && game && board) minimap.render(game, board); };
{
  const photoBtn = document.getElementById('photo-toggle');
  if (photoBtn && !document.getElementById('map-toggle')) {
    const btn = document.createElement('button');
    btn.id = 'map-toggle';
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.dataset.tip = 'Tactical map';
    btn.dataset.desc = 'Toggle floor minimap (click to pan camera)';
    btn.dataset.key = 'G';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zm6-2v14m6-12v14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Map</span>';
    btn.addEventListener('click', async () => {
      sfx.ui();
      if (!minimap) {
        const { Minimap } = await import('./ui/minimap.js');
        minimap = new Minimap({
          onPan: (x, z) => lookAt(x, z),
          onToggle: (open) => {
            btn.setAttribute('aria-pressed', String(open));
            if (open && innerWidth <= 680) {
              const helpEl = document.getElementById('help');
              if (helpEl?.open) helpEl.open = false;
            }
          },
        });
      }
      minimap.toggle();
      refreshMinimap();
    });
    document.getElementById('help')?.addEventListener('toggle', (ev) => {
      if (ev.target.open && innerWidth <= 680) minimap?.setOpen(false);
    });
    photoBtn.before(btn);
    window.addEventListener('keydown', (ev) => {
      if (ev.key?.toLowerCase() !== 'g' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (!game || document.querySelector('.overlay:not([hidden])')) return;
      ev.preventDefault();
      btn.click();
    });

    // Item 4: Dynamic 3D Action Cam & Slow-Mo Kill-Cam Director toggle button (0 bytes on title).
    const camBtn = document.createElement('button');
    camBtn.id = 'action-cam-toggle';
    camBtn.type = 'button';
    const initCamOn = (() => { try { return localStorage.getItem('crypt-skirmish:action-cam') !== '0'; } catch { return true; } })();
    camBtn.setAttribute('aria-pressed', String(initCamOn));
    camBtn.dataset.tip = 'Action Cam';
    camBtn.dataset.desc = 'Toggle dramatic slow-mo close-ups on crits, staggers & kills';
    camBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Cam</span>';
    camBtn.addEventListener('click', async () => {
      sfx.ui();
      const m = await import('./render/actionCam.js');
      const next = m.setActionCamOn(!m.isActionCamOn());
      camBtn.setAttribute('aria-pressed', String(next));
      if (!next) actionCam?.cancel();
      hud.toast(next ? '🎥 Action Cam enabled' : '🎥 Action Cam off');
    });
    btn.after(camBtn);

    // Item 6: Co-op & Solo Tactical Ping Wheel, 3D Arrows & Hero Emote button (key B, 0 bytes on title).
    const pingBtn = document.createElement('button');
    pingBtn.id = 'ping-toggle';
    pingBtn.type = 'button';
    pingBtn.dataset.tip = 'Tactical ping & emotes';
    pingBtn.dataset.desc = 'Draw 3D planning arrow or pop a hero emote bubble';
    pingBtn.dataset.key = 'B';
    pingBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Ping</span>';
    pingBtn.addEventListener('click', () => openTacticalPingWheel(pingBtn));
    camBtn.after(pingBtn);

    window.addEventListener('keydown', (ev) => {
      if (ev.key?.toLowerCase() !== 'b' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (!game || game.over || camp.open || document.querySelector('.overlay:not([hidden])')) return;
      ev.preventDefault();
      openTacticalPingWheel(pingBtn);
    });
  }
  // Inject Elemental Combos quick reference + G / B shortcuts into Controls panel (0 bytes on title).
  const helpGrid = document.querySelector('#help .help-mouse .help-grid');
  if (helpGrid && !helpGrid.querySelector('[data-mm-key]')) {
    helpGrid.insertAdjacentHTML('beforeend', '<li data-mm-key><kbd>G</kbd>Tactical map</li><li><kbd>B</kbd>Ping &amp; emotes</li>');
  }
  const helpBody = document.querySelector('#help .help-body');
  if (helpBody && !helpBody.querySelector('.help-combos')) {
    helpBody.insertAdjacentHTML('beforeend', `<div class="help-combos" style="margin-top:10px;padding-top:8px;border-top:1px solid #c9b07a24;font-size:11.5px;color:#d6ccb9">
      <div style="font:700 10px var(--display,Cinzel,serif);letter-spacing:0.1em;text-transform:uppercase;color:#d9b86c;margin-bottom:5px">Elemental Combos</div>
      <div style="display:grid;gap:3px;line-height:1.35">
        <span>⚡ <b>Lightning + Water</b> · arcs 2d6 across puddle</span>
        <span>🔥 <b>Fire + Grease/Oil</b> · ignites blazing coals (2d6)</span>
        <span>🕸️ <b>Fire + Webs</b> · burns webs off (+1d6 fire)</span>
        <span>❄️ <b>Cold + Water</b> · freezes into black ice</span>
        <span>💨 <b>Fire + Ice</b> · melts ice back to water</span>
        <span>💥 <b>Blast + Keg</b> · detonates Powder Kegs (3d6)</span>
      </div>
    </div>`);
  }
}

/** Open the lazy-loaded Custom Arena Sandbox modal. */
function openSandboxModal(opener = null) {
  sfx.ui();
  import('./ui/sandbox.js').then((m) => m.openSandbox({
    opener,
    onLaunch: ({ room, level, difficulty, weather, classes, relics, pacts }) => {
      sfx.ui();
      saving = false;
      daily = null;
      challenge = null;
      gauntlet = null;
      activeGhost = null;
  activeRaid = null;
  activeDailyDungeon = null;
  activeForgeLevel = null;
  activePuzzle = null;
  activePuzzleLevel = null;
  activePuzzleApply = null;
  activeCommunityMap = null;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
      activeSpire = null;
      activeWeather = weather || 'none';
      sandboxPacts = [...pacts];
      const base = newCampaign(difficulty, {}, classes ?? {});
      for (const code of Object.keys(base.party)) {
        base.party[code].level = level;
        const fresh = restedHero(code, base.party[code]);
        base.party[code].hp = fresh.maxHp;
        base.party[code].slots = { ...fresh.slots };
        base.party[code].oils = 1;
        base.party[code].flasks = 1;
        if (fresh.layOnHands != null) base.party[code].layOnHands = fresh.layOnHands;
      }
      campaign = { ...base, relics: [...relics] };
      nodeId = room;
      camp.hide();
      import('./ui/gauntlet.js').then((u) => u.updateGauntletHud(null)).catch(() => {});
  import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
      newGame();
    },
  }));
}

/** Draft Gauntlet / Boss Rush: 5-room roguelike (or 6-boss Boss Rush) with 3-card drafts & Cursed Pacts. */
async function startGauntlet(opener = null, fresh = false, variant = 'gauntlet', forcedSeed = null) {
  sfx.ui();
  $loading.hidden = false;
  const [gt, ui] = await Promise.all([import('./game/gauntlet.js'), import('./ui/gauntlet.js')]);
  $loading.hidden = true;
  saving = false;
  daily = null;
  challenge = null;
  sandboxPacts = [];
  if (!forcedSeed) activeChaos = false;
  const saved = !fresh ? gt.loadGauntlet() : null;
  const runSeed = forcedSeed ?? newSeed();
  gauntlet = (saved && (variant === 'gauntlet' || saved.variant === variant))
    ? saved
    : (variant === 'bossRush' ? gt.newBossRush(runSeed) : gt.newGauntlet(runSeed));
  gt.saveGauntlet(gauntlet);

  const launchRoom = () => {
    campaign = { ...newCampaign('normal'), party: structuredClone(gauntlet.party), relics: [...gauntlet.relics], ...(gauntlet.overdrive && { tier: gauntlet.overdrive }) };
    nodeId = gauntlet.rooms[gauntlet.roomIndex];
    camp.hide();
    ui.updateGauntletHud(gauntlet, {
      onAbandon: () => {
        gt.clearGauntlet();
        gauntlet = null;
        ui.updateGauntletHud(null);
        backToTitle();
      },
    });
    newGame();
  };

  const showDraft = (btn = opener) => {
    ui.openGauntletDraft(gauntlet, {
      opener: btn,
      onPick: (card) => {
        if (card.kind === 'pact') sfx.pactSeal();
        else sfx.ui();
        gauntlet = gt.applyDraftPick(gauntlet, card);
        gt.saveGauntlet(gauntlet);
        launchRoom();
      },
      onReroll: () => {
        sfx.ui();
        gauntlet = gt.rerollDraft(gauntlet);
        gt.saveGauntlet(gauntlet);
        showDraft(null);
      },
      onBossRush: (b) => startGauntlet(b, true, 'bossRush'),
      onSandbox: (b) => openSandboxModal(b),
      onSpire: (b) => openSpireModal(b),
      onRaids: (b) => openRaidsModal(b),
      onCompanions: (b) => openCompanionsModal(b),
      onArtifactSets: (b) => openArtifactSetsModal(b),
      onProfiles: (b) => openProfilesModal(b),
      onSeasonPass: (b) => openSeasonPassModal(b),
      onLegends: (b) => openLegendsModal(b),
      onRace: (b) => openRaceModal(b),
      onAnalytics: (b) => openAnalyticsModal(b),
      onRuneforge: (b) => openRuneforgeModal(b),
      onBounties: (b) => openBountiesModal(b),
      onExpeditions: (b) => openExpeditionsModal(b),
      onTrials: (b) => openTrialsModal(b),
      onTalents: (b) => openTalentsModal(b),
      onCosmetics: (b) => openCosmeticsModal(b),
      onAbandon: () => {
        gt.clearGauntlet();
        gauntlet = null;
        ui.updateGauntletHud(null);
        backToTitle();
      },
      onLeaderboard: (b) => later.onLeaderboard('gauntlet', b),
    });
  };

  if (gauntlet.phase === 'fight') return launchRoom();
  showDraft(opener);
}

/** Lazy-loaded Dynamic 3D Action Cam controller (render/actionCam.js). */
let actionCam = null;
function triggerActionCam(opts) {
  if (!game || camp.open || photo?.active) return;
  import('./render/actionCam.js').then((m) => {
    actionCam ??= m.createActionCam({ stage, photo: () => photo?.active });
    actionCam.trigger(opts);
  }).catch(() => {});
}

/** Open the Tactical Ping Wheel & Emote Quick-Chat (works both in Co-op and Solo). */
function openTacticalPingWheel(opener = null) {
  if (!game || game.over || camp.open) return;
  sfx.ui();
  const hero = (game.current?.team === 'heroes' && game.current.alive)
    ? game.current
    : game.living('heroes')[0] ?? null;
  const foe = game.living('monsters').find((m) => !unseen(m)) ?? null;
  const target = hovered ?? (foe ? { x: foe.x, z: foe.z } : hero ? { x: hero.x, z: hero.z } : { x: 1, z: 1 });
  import('./ui/pingWheel.js').then((m) => m.openPingWheel({
    opener,
    target,
    heroName: hero?.name ?? 'Hero',
    coop: Boolean(coop && !coop.link.watch),
    onPing: (kind) => {
      sfx.ui();
      const extra = hero ? { fromX: hero.x, fromZ: hero.z } : {};
      if (coop && !coop.link.watch) {
        coop.link.beacon(target.x, target.z, kind, extra);
      } else {
        import('./render/pings.js').then((p) => p.showPing(stage, {
          x: target.x, z: target.z, kind, name: hero?.name ?? '', ...extra,
        }, floatText)).catch(() => {});
      }
      hud.log(`📡 <b>${hero?.name ?? 'Party'}</b> signals <b>${kind.toUpperCase()}</b> at (${target.x}, ${target.z}).`, 'sys');
    },
    onEmote: (text) => {
      sfx.ui();
      if (hero) {
        const v = view(hero);
        if (v) speak(v, text);
        hud.log(`💬 <b class="heroes">${hero.name}</b>: "${text}"`, 'info');
        if (coop && !coop.link.watch) {
          coop.link.beacon(hero.x, hero.z, 'emote', { emote: text });
        } else {
          import('./render/pings.js').then((p) => p.showPing(stage, {
            x: hero.x, z: hero.z, kind: 'emote', name: hero.name, emote: text,
          }, null)).catch(() => {});
        }
      }
    },
  }));
}

/** From a daily crypt back to the title screen, with the empty dungeon behind it. */
function backToTitle() {
  $loading.hidden = true;
  sfx.ui();
  gauntlet = null;
  sandboxPacts = [];
  activeGhost = null;
  activeRaid = null;
  activeDailyDungeon = null;
  activeForgeLevel = null;
  activePuzzle = null;
  activePuzzleLevel = null;
  activePuzzleApply = null;
  activeCommunityMap = null;
  stage.stopVictoryOrbit?.();
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
  minimap?.setOpen(false);
  import('./ui/gauntlet.js').then((u) => u.updateGauntletHud(null)).catch(() => {});
  import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
  if (coop) { // out of the room too
    coop = null;
    lobby.leave(true);
  }
  ++fightTicket;
  for (const id of [...spiritWeapons.keys()]) clearSpiritWeapon(id);
  clearOwls();
  if (board) {
    stage.scene.remove(board.group);
    board.dispose();
  }
  for (const v of views.values()) {
    v.dispose();
    stage.scene.remove(v.group);
  }
  views = new Map();
  game = null;
  fight = null;
  daily = null;
  challenge = null;
  campaign = null;
  hud.reset();
  showBackdrop();
  camp.showTitle(loadSave(), loadWonRun());
}

function showCamp(report) {
  syncTacticalDock(true);
  steamBridge.syncAchievements(loadAchievements());
  if (steamBridge.available) steamBridge.syncCloudSave();
  const fromFight = !$banner.hidden;
  const lost = fromFight && game?.over === 'defeat';
  if (fromFight) pageTurn('camp'); // from a fight's end, a page turns in over it
  $loading.hidden = true;
  stage.setBackdrop('camp');
  $banner.hidden = true;
  stage.dom.classList.remove('inked'); // the fight's map stays on its board, not behind the camp
  camp.arrive(campaign, report);
  if (isSteamDemo()) {
    import('./ui/demoWishlist.js').then(({ mountDemoCampPill, openDemoWishlistModal }) => {
      mountDemoCampPill({
        onClick: (btn) => openDemoWishlistModal({ opener: btn, reason: 'banner' }),
      });
    }).catch(() => {});
  }
  showHearth();
  // After a defeat the party sits slumped over a low fire, until a fight is won or a run is opened.
  if (fromFight || !report) hearth?.then((h) => h?.mood(lost ? 'defeat' : null));
  // A hero who levelled up stands in a pillar of light by the fire (hearth.js).
  const up = [...new Set((report?.levelUps ?? []).map((l) => l.code))];
  if (up.length) hearth?.then((h) => h?.celebrate(up));
  tips.notice('camp', { report });
}

/** The party round the fire in the camp's left column (render/hearth.js, loaded the first time). */
let hearth = null;
function showHearth() {
  if (hearth) return hearth.then((h) => h?.refresh());
  hearth = import('./render/hearth.js').then((m) => m.mountHearth(document.querySelector('#camp .camp-left'), () => campaign))
    .catch((err) => console.warn('No hearth', err));
}

function enterRoom(id) {
  sfx.ui();
  if (isSteamDemo() && isDemoRoomLocked(id)) {
    const base = id.includes(':') ? id.split(':')[0] : id;
    const node = NODES[base];
    const roomName = node?.name || LEVELS.find((l) => l.id === node?.level)?.name || (id === 'deep' ? 'The Endless Crypt' : base);
    import('./ui/demoWishlist.js').then(({ openDemoWishlistModal }) => {
      openDemoWishlistModal({ reason: 'locked-room', roomName });
    }).catch(() => {});
    return;
  }
  // The Endless Crypt's next floor.
  if (id === 'deep') {
    if (!campaign?.endless) return;
    campaign = settlePicks(campaign); // an ability increase left open keeps the usual one
    writeSave(campaign);
    pageTurn('fight');
    camp.hide();
    tips.hide();
    nodeId = nextFloor(campaign);
    newGame();
    return;
  }
  // A scene between fights (game/story.js): "scene:gravedigger:take".
  if (id.startsWith('scene:')) {
    const [, scene, opt] = id.split(':');
    if (sceneProblem(campaign, scene, opt)) return;
    const { state, report } = takeScene(campaign, scene, opt);
    campaign = state;
    writeSave(campaign);
    track('stop', { stop: scene, choice: opt, difficulty: campaign.difficulty });
    if (report.gold) sfx.chest();
    else if (report.potions) sfx.heal();
    else sfx.discover();
    showCamp(report);
    return;
  }
  // The way on stays shut while a scene waits for its answer.
  if (pendingScene(campaign)) return;
  // A stop with no fight: the choice is made from the camp ("altar:offer").
  if (id.includes(':')) {
    const [node, opt] = id.split(':');
    if (eventProblem(campaign, node, opt)) return;
    const { state, report } = takeEvent(campaign, node, opt);
    campaign = state;
    writeSave(campaign);
    track('stop', { stop: node, choice: opt, difficulty: campaign.difficulty });
    if (node === 'reliquary') sfx.unlock();
    else if (node === 'altar') sfx.discover();
    else if (opt === 'tend') sfx.heal();
    else sfx.chest();
    showCamp(report);
    return;
  }
  if (NODES[id].kind === 'rest') {
    campaign = takeRest(campaign, id);
    restBench(campaign); // the guild's bench rests too (game/guild.js)
    writeSave(campaign);
    track(...restEvent(id));
    sfx.heal();
    showCamp({ rest: id });
    return;
  }
  if (offersTraining(id)) return;
  campaign = settlePicks(campaign);
  writeSave(campaign);
  pageTurn('fight'); // the camp's page turns away over the room
  camp.hide();
  tips.hide(); // the camp's tip is about the camp
  nodeId = id;
  newGame();
}

// --- the training yard (game/training.js, ui/coach.js) -----------------------------------
// Offered once before a new run's first room, while tips are on (turning tips back on from
// the title offers it again). It plays like a test fight: the real campaign waits aside, unsaved
// and unsettled, and comes back when the yard is left.
const coach = new Coach();
let training = null; // { back: the campaign, saving, help: the controls panel open } while the yard is on

function offersTraining(id) {
  if (id !== START_NODE || coop || daily || challenge || campaign.endless || campaign.cleared?.length) return false;
  if (!tips.on || tips.seen.has('training')) return false;
  tips.seen.add('training');
  tips.save();
  coach.offer({
    onTrain: () => { track(...lessonEvent('offer', 'train')); startTraining(); },
    onSkip: () => { track(...lessonEvent('offer', 'skip')); enterRoom(id); },
  });
  return true;
}

/**
 * Into the yard: `from` is 'crypt' (offered before the first room) or 'camp' (its button there).
 * `drill`, a class code, plays that class's drill (game/lesson.js) with the party's names.
 */
function startTraining(from = 'crypt', drill = null) {
  training ??= { back: campaign, saving, help: helpBox.open, from, drill };
  drill = training.drill;
  helpBox.dataset.coached = '1';
  helpBox.open = false; // the coach's card takes its place
  saving = false;
  const back = training.back;
  if (drill) {
    const slot = DRILL_SLOT[drill];
    const names = Object.fromEntries(Object.entries(back?.party ?? {}).map(([c, r]) => [c, r.name]));
    campaign = newCampaign('normal', names, { [slot]: drill }); // a friend, where a drill has one, is a fighter
    for (const [s, hp] of Object.entries(DRILLS[drill].hurt ?? {})) campaign.party[s].hp = hp;
  } else {
    campaign = newCampaign('normal');
    campaign.party.C.potions = 1;
    for (const id of Object.values(LESSON_TIPS)) tips.seen.add(id); // the lesson says these itself
    tips.save();
  }
  pageTurn('fight');
  camp.hide();
  tips.hide();
  nodeId = drill ? drillId(drill) : TRAINING_ID;
  coach.start({ fighter: heroName('F', campaign.party.F), cleric: heroName('C', campaign.party.C) }, {
    touch: controls.touching,
    back: training.from,
    drill,
    onSkip: () => {
      track(...lessonEvent(lessonAt(), 'skip'));
      if (!drill) {
        for (const s of LESSON) if (!coach.done.has(s.id) && LESSON_TIPS[s.id]) tips.seen.delete(LESSON_TIPS[s.id]); // not learnt: the tips still say it
        tips.save();
      }
      leaveTraining();
    },
  });
  newGame();
}

/** Every frame in the yard, on the player's turn: point where the lesson's step happens (over a foe's head). */
const pointed = new Vector3();
stage.tickers.add(() => {
  const at = training && game && board && !busy && !camp.open && isHeroTurn() && lessonPoint(game, coach.done, (m) => !unseen(m), coach.drill);
  if (!at) return coach.point(null);
  pointed.set(at.x, liftAt(at.x, at.z) + (at.unit ? 1.25 : 0.02), at.z).project(stage.camera);
  const r = stage.dom.getBoundingClientRect();
  coach.point({ x: r.left + ((pointed.x + 1) / 2) * r.width, y: r.top + ((1 - pointed.y) / 2) * r.height, label: at.label, foe: !!at.unit });
});

/** The lesson's step now, for the stats (a drill's as `<class>-<step>`). */
const lessonAt = () => {
  const id = lessonStep(coach.done, coach.steps)?.id ?? 'win';
  return training?.drill ? `${training.drill}-${id}` : id;
};

/** Out of the yard: the real campaign back, and on into the first room. */
function leaveTraining() {
  coach.close();
  if (!training) return;
  const { from } = training;
  fight = null; // nothing of the yard is ever saved with the run
  record = null;
  leftFor = game;
  campaign = training.back;
  saving = training.saving;
  helpBox.open = training.help;
  setTimeout(() => delete helpBox.dataset.coached, 0); // after the toggle event
  training = null;
  if (from === 'crypt') return enterRoom(START_NODE);
  game = null; // a monster turn still under way sees it's gone and stops
  pageTurn('camp');
  stage.setBackdrop('camp');
  showCamp();
}

// A fight still going when the page closes or reloads is counted (play stats), once a fight:
// real runs, dailies and linked fights, not test fights or replays.
let leftFor = null;
window.addEventListener('pagehide', () => {
  if (!game || game.over || replay || !campaign || campaign.endless || !(saving || daily || challenge) || leftFor === game) return;
  leftFor = game;
  const mode = challenge ? 'challenge' : daily ? (daily.weekly ? 'weekly' : 'daily') : 'campaign';
  track(...leftEvent({ game, nodeId, campaign, mode, input: takeInput() }));
});

/** After a won room: rest, XP, loot, save, then back to the map. */
function leaveRoom() {
  if (game?.over !== 'victory') return;
  sfx.ui();
  let { state, report } = completeFight(campaign, nodeId, game);
  if (state.endless) { // a floor of the Endless Crypt: its gold, the next floor, a long rest every third
    const f = afterFloor(state);
    state = f.state;
    Object.assign(report, { gold: f.gold, longRest: f.longRest, floor: f.floor });
    saveBestFloor(f.floor);
    track(...floorEvent(f.floor, state.endless.gen));
  } else {
    const b = bountyEvent(nodeId, report.bounty);
    if (b) track(...b);
    for (const e of missionEvents(report.guild)) track(...e); // the guild's heroes home from jobs
  }
  if (report.relic) track(...relicEvent(report.relic, nodeId));
  for (const l of report.levelUps) track(...levelUpEvent(classOf(l.code, state.party[l.code]), l.level));
  campaign = state;
  writeSave(campaign);
  // Two heroes trade a line in camp (with speech bubbles on).
  const heroes = game.units.filter((u) => u.team === 'heroes' && !u.servant && (u.alive || u.dying));
  if (settings.bubbles) report.banter = banter(heroes, { downed: game.blows.filter((b) => b.down).map((b) => b.to), boss: !!NODES[nodeId]?.boss });
  showCamp(report);
  if (report.levelUps.length) setTimeout(() => sfx.levelUp(), 250);
}

const $banner = document.getElementById('banner');


// --- the camera: framing the board round the HUD, and its moves in a fight (camera.js) ---------
const floorButton = document.getElementById('floor-toggle');
const camera = createCamera({ stage, hud, game: () => game, board: () => board, photo: () => photo, floorButton });
const { frameParty, lookAt, keepInView, bossSweep, stairCamera, lastBlow, peekFloor, setPeek, turnView } = camera;

// Audio may only start after a user gesture. Safari on a phone takes the end of a tap, not its
// start: a context made on touch-down says it's running yet stays silent. So start it on the
// end of a tap, a click or a key, and for the first few of those kick it again the way the
// Sound button does (wake it, then set the volume afresh); after that only when it has
// stopped (a call, or the app going to the background).
const unlockAudio = () => {
  sfx.unlock();
  music.start();
  voices.warm(); // the recorded voices, loaded once
};
let audioKicks = 0;
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => {
    if (sfx.ready && audioKicks >= 4) return;
    audioKicks++;
    unlockAudio();
    sfx.setMuted(sfx.muted);
  }, { capture: true, passive: true });
}

function toggleSound() {
  sfx.unlock();
  sfx.setMuted(!sfx.muted);
  hud.setSound(!sfx.muted);
}
hud.setSound(!sfx.muted);

function toggleMusic() {
  unlockAudio();
  music.setEnabled(!music.enabled);
  hud.setMusic(music.enabled);
}
hud.setMusic(music.enabled);

// Volumes, the monster-turn speed and the dice badge (the Settings button).
// Monsters met before the bestiary existed: from the save, past runs and daily crypts.
{
  const save = loadSave();
  meet(metBefore({
    cleared: save?.cleared,
    at: save?.at,
    reached: loadHistory().map((r) => r.reached),
    daily: Object.values(loadDaily()).map((d) => d.node),
  }));
}
const bestiary = new Bestiary();
for (const b of document.querySelectorAll('.bestiary-open')) b.addEventListener('click', () => bestiary.open(b));

const settings = loadSettings();
document.body.classList.toggle('colorblind', settings.colorblind);
/** The Motion setting, for the animations (calm in tween.js) and the page's CSS (data-motion). */
function applyMotion() {
  setMotion(settings.motion);
  document.documentElement.dataset.motion = calm() ? 'reduce' : 'full';
}
applyMotion();
onSystemMotion(applyMotion);
/** The Glow setting: bloom (render/post.js), on Auto everywhere but phones. */
const glowOn = () => settings.glow === 'on' || (settings.glow === 'auto' && !matchMedia('(pointer: coarse)').matches);
/** And reflections in the water (render/reflect.js), which go with it. */
/** Torch shadows go with Glow, on a fine pointer only (six shadow passes a redraw). */
const torchShadows = () => glowOn() && !matchMedia('(pointer: coarse)').matches;
const applyGlow = () => {
  board?.setReflections(glowOn());
  board?.setTorchShadow(torchShadows(), game?.current);
  return stage.setEffects({ glow: glowOn(), ...visualLookEffects() });
};
stage.setEffects({ glow: glowOn(), ...visualLookEffects() }); // (the board, made later, takes its reflections from glowOn)
mountSaveBackup(); // the settings' Saves: back up and load
mountVisualLookControl(() => applyGlow());
sfx.setSpatializer((pos) => stage.projectPan(pos));
const audioStudio = mountAudioStudioControl({ onUnlock: unlockAudio });
stage.applyPerfProfile?.(loadPerfProfile());
mountDesktopShell({
  onToast: (msg) => hud.toast(msg, 'news'),
  onPerfChange: (p) => stage.applyPerfProfile?.(p),
});
mountControllerPrompts();
steamBridge.hydrateFromCloud().catch(() => {});
steamBridge.syncAchievements(loadAchievements()).catch(() => {});
steamBridge.status().then((st) => {
  if (st?.isSteamDeck) {
    document.body.classList.add('pad');
    window.dispatchEvent(new CustomEvent('crypt:padchange', { detail: { pad: true } }));
  }
}).catch(() => {});
new SettingsPanel(settings, (key, value) => {
  settings[key] = value;
  saveSettings(settings);
  if (key === 'motion') return applyMotion();
  if (key === 'glow') return applyGlow();
  if (key === 'text') {
    document.documentElement.dataset.text = value;
    camera.remeasure(); // the action bar's height changed: measure it afresh, smaller too
    return stage.fit(); // the panels' edges moved
  }
  if (key === 'stats') return setStats(value);
  if (key === 'colorblind') {
    board?.setThreatColors(value);
    document.body.classList.toggle('colorblind', value);
  }
  if (key === 'bubbles' && !value) hush();
  if (key === 'speed' || key === 'rolls' || key === 'throwDice' || key === 'colorblind' || key === 'bubbles') return;
  unlockAudio();
  sfx.setLevel(key, value);
});

// The controls panel: open the first time, then remembered. On a phone it would cover
// the board, so there it starts closed.
const HELP_KEY = 'crypt-skirmish:help';
const helpBox = document.getElementById('help');
if (matchMedia('(max-width: 900px)').matches) helpBox.open = false;
try {
  if (localStorage.getItem(HELP_KEY) === '0') helpBox.open = false;
} catch {
  /* storage unavailable: start open */
}
helpBox.addEventListener('toggle', () => {
  if (matchMedia('(max-width: 900px)').matches) return; // phones always start closed
  if (training || helpBox.dataset.coached) return; // the yard folds it for its card, not for good
  try {
    localStorage.setItem(HELP_KEY, helpBox.open ? '1' : '0');
  } catch {
    /* setting just won't persist */
  }
});

/** What the music, theme & room acoustics should be doing right now (polled; ignores repeats). */
function currentMood() {
  if (!game || camp.open || game.over === 'defeat') return 'calm';
  return selectCombatMood(game, Boolean(NODES[nodeId]?.boss || activeRaid));
}
function syncSoundscape() {
  const ctx = {
    campOpen: !game || camp.open,
    nodeId: nodeId ?? '',
    act: actFor(nodeId ?? ''),
    isBoss: Boolean(NODES[nodeId]?.boss || activeRaid),
  };
  const prevAc = sfx.activeAcoustics();
  const prevTh = music.activeTheme().id;
  sfx.setAcoustics(acousticsForRoom(ctx));
  music.setTheme(themeForRoom(ctx));
  music.setMood(currentMood());
  steamBridge.setRichPresence({
    campOpen: ctx.campOpen,
    roomName: levelFor(nodeId)?.name ?? '',
    round: game?.round ?? 1,
    partyLevel: campaign?.party?.F?.level ?? 1,
    isBoss: ctx.isBoss,
    phase2: Boolean(game?.living?.('monsters')?.some((m) => m.phased)),
    gauntlet: gauntlet ? { room: (gauntlet.cleared ?? 0) + 1, total: gauntlet.total ?? 5 } : null,
  });
  if (sfx.activeAcoustics() !== prevAc || music.activeTheme().id !== prevTh) audioStudio?.refresh();
}
setInterval(syncSoundscape, 400);

let game;
let board;
let views = new Map();
let busy = false;
let ended = false;
let revealed = false; // __debug.reveal(): the fog lifted for a screenshot, until the next fight
/** null = default (click enemy to attack with best weapon, click tile to move),
 *  { kind: 'attack', attack } or { kind: 'spell', id } = targeting mode. */
let selected = null;
let hovered = null; // {x, z}
let pendingReveals = []; // traps spotted during a move, shown once the move has played out
let pendingAlerts = [];  // monsters that noticed the party, shown once the action has played out
let pendingSpotted = []; // hidden heroes found (or giving themselves away), shown the same way
let debugAutoplay = false; // __debug.autoplay(true): the monster AI plays the heroes too

const view = (u) => views.get(u.id);

// --- fog of war -----------------------------------------------------------------
// Vision follows the figures as drawn (a hero walking through a door reveals the room
// as they step in), not the engine's instant results.
let visible = new Set();   // tile keys the heroes see right now
let seenIds = new Set();   // monsters the heroes have laid eyes on this fight
let homes = new Map();      // where each monster began this fight: first seen still there, it makes an entrance
let visionSig = '';

const tileOf = (v) => ({ x: Math.round(v.group.position.x), z: Math.round(v.group.position.z) });
const inView = (t) => visible.has(key(t.x, t.z));
/** Is this unit hidden from the heroes right now? */
const unseen = (u) => u.team === 'monsters' && !!view(u) && !inView(tileOf(view(u)));

function updateVision(force = false) {
  if (!game || !board) return;
  const grid = game.grid;
  if ((game.over && ended) || revealed || dungeonSide()) {
    // The fight is decided (or __debug.reveal()): lift the fog (the stairs, who was lurking where).
    if (visionSig === 'over') return;
    visionSig = 'over';
    visible = new Set();
    for (let z = 0; z < grid.height; z++) for (let x = 0; x < grid.width; x++) visible.add(key(x, z));
    board.setVision(visible);
    return;
  }
  const eyes = game.units.filter((u) => u.team === 'heroes' && u.alive && view(u)).map((u) => tileOf(view(u)));
  // Rules 9: an owl sees from its perch, in the dark too (drawn only: the rules' sight is the heroes').
  const owlEyes = [...owls.values()].map((o) => o.tile).filter(Boolean);
  // A hero on a stair to the other floor sees down (or up) it: from the stair at its other end too.
  for (const e of [...eyes]) {
    const far = grid.links.get(key(e.x, e.z));
    if (far) eyes.push(far);
  }
  const doors = [...board.doors.values()].map((d) => (d.opened ? 1 : 0)).join('');
  // In a dark room, thrown torches, Light and burning creatures change what's lit too.
  const lit = game.dark.size ? '|' + game.lamps.length + ':' + game.units.filter((u) => u.alive && game.has(u, 'burning')).map((u) => key(u.x, u.z)).join(';') : '';
  const fog = game.fogs?.length ? game.fogTiles() : null; // rules 10: Fog Cloud
  const sig = eyes.map((e) => key(e.x, e.z)).join(';') + '|' + owlEyes.map((e) => key(e.x, e.z)).join(';') + '|' + doors + lit + (fog ? '|' + [...fog].join(';') : '');
  if (sig === visionSig && !force) return;
  const first = !visionSig;
  visionSig = sig;
  const blocks = (x, z) => grid.isWall(x, z) || grid.opaqueProp(x, z) || (grid.doors.has(key(x, z)) && !board.doors.get(key(x, z)).opened);
  if (fog) {
    // Rules 10: nobody sees into, out of or through Fog Cloud past 5 ft.
    const inFog = (e) => fog.has(key(e.x, e.z));
    visible = grid.visibleFrom(eyes.filter((e) => !inFog(e)), (x, z) => blocks(x, z) || fog.has(key(x, z)));
    const near = (x, z) => eyes.some((e) => Math.abs(e.x - x) <= 1 && Math.abs(e.z - z) <= 1);
    for (const k of fog) {
      const [x, z] = k.split(',').map(Number);
      if (!near(x, z)) visible.delete(k);
    }
    for (const e of eyes) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) visible.add(key(e.x + dx, e.z + dz));
  } else visible = grid.visibleFrom(eyes, blocks);
  // Rules 6: a dark area shows only as far as the heroes' torches reach.
  if (game.dark.size) {
    for (const k of game.dark) {
      const [x, z] = k.split(',').map(Number);
      if (visible.has(k) && game.dim(x, z, eyes)) visible.delete(k);
    }
  }
  if (owlEyes.length) for (const k of grid.visibleFrom(owlEyes, blocks)) visible.add(k);
  board.setVision(visible, { snap: first, from: [...eyes, ...owlEyes] });
}

/**
 * Every frame: outline the hovered figure (warm) and each foe the action can reach (red), from
 * the board's hover and target tiles, so taps and the arrow-key cursor get them too. None in
 * photo mode, on the fallen or on what the heroes can't see.
 */
stage.tickers.add(() => {
  if (!game || !board) return;
  const on = board.overlaysOn !== false;
  // The pointed tile itself (an area preview's hover is the whole blast), while one is drawn.
  const hoverKey = on && hovered && board.hover.last?.length ? key(hovered.x, hovered.z) : null;
  const targets = new Set(on ? (board.targets.last ?? []).map((t) => key(Math.round(t.x), Math.round(t.z))) : []);
  for (const v of views.values()) {
    const u = v.unit;
    let kind = null;
    if (u.alive && !v.gone && !v.ghost && v.group.visible && !unseen(u)) {
      const t = tileOf(v);
      const k = key(t.x, t.z);
      kind = k === hoverKey ? 'hover' : targets.has(k) ? 'target' : null;
    }
    v.setOutline(kind);
  }
});

/**
 * The edges of the screen darken while a hero is near death: a little below a quarter of their
 * hit points, more while one lies dying. Gone once the fight is over.
 */
const vignette = document.getElementById('vignette');
stage.tickers.add(() => {
  let level = 0;
  if (game && !game.over && !camp.open) {
    for (const u of game.units) {
      if (!heroCommands(u)) continue;
      if (u.dying && !u.dying.stable) level = 2;
      else if (u.alive && u.hp > 0 && u.hp < u.maxHp / 4) level = Math.max(level, 1);
    }
  }
  if (vignette.dataset.level !== String(level)) vignette.dataset.level = level;
});

/** Every frame: hide monsters out of sight, notice new ones. */
stage.tickers.add(() => {
  if (!game || !board) return;
  updateVision();
  let spotted = false;
  let elite = null;
  let entrances = 0; // those seen together come on one after another
  const kinds = [];
  for (const v of views.values()) {
    const u = v.unit;
    if (u.team !== 'monsters') continue;
    const t = tileOf(v);
    const show = u.alive ? inView(t) : board.isExplored(t.x, t.z);
    v.group.visible = show && !v.gone;
    if (heard.has(u.id) && (show || !u.alive || inView(heard.get(u.id)))) {
      heard.delete(u.id); // seen, gone, or its tile seen empty: no need to guess any more
      drawHeard();
    }
    if (show && u.alive && !seenIds.has(u.id)) {
      seenIds.add(u.id);
      kinds.push(u.code);
      spotted = true;
      if (u.elite) elite = u;
      if (homes.get(u.id) === `${u.x},${u.z}`) {
        const delay = Math.max(0, (board.riseEnds ?? 0) - performance.now()) + Math.min(entrances++, 5) * 140;
        enterView(stage.scene, v, delay, awayFromHeroes(u));
      }
      anim.intro(u); // a named foe says who it is
      if (SPEECH.NAMED.has(u.code) && u.alive) {
        bossSweep(u); // and the camera turns to it
        if (u.name === TEMPLATES[u.code]?.name && !photo.active) { // its title card (not a numbered one)
          hideRoomCard();
          showBossCard(u, { act: actFor(nodeId ?? game.levelId ?? ''), portrait: () => portraits.get(u), calm: calm() });
        }
      }
    }
  }
  if (spotted) hud.renderInitiative(game);
  // The first of a kind ever seen goes into the bestiary.
  const fresh = meet(kinds);
  const names = fresh.map((c) => TEMPLATES[c].name).join(' and ');
  if (fresh.length) hud.log(`New in the bestiary: <b>${names}</b>.`, 'sys');
  if (elite) spotElite(elite, fresh.length ? `New in the bestiary: ${names}` : '');
  else if (fresh.length) {
    hud.toast(`New in the bestiary: ${names}`, 'news');
    sfx.bestiary();
  }
});

/** The way from the nearest hero to monster `u` (it steps in from there), or null. */
function awayFromHeroes(u) {
  let best = null;
  for (const h of game.units) {
    if (h.team !== 'heroes' || !h.alive) continue;
    const d = Math.hypot(u.x - h.x, u.z - h.z);
    if (d > 0 && (!best || d < best.d)) best = { d, x: (u.x - h.x) / d, z: (u.z - h.z) / d };
  }
  return best;
}

/** The elite comes into view: name its trait in the log and a toast (after `news`, if any), sound a horn, flare its band and, on a phone, pan to it. */
function spotElite(u, news) {
  const t = ELITE_TRAITS.find((e) => e.id === u.elite);
  if (!t) return;
  hud.log(`<span class="monsters" data-unit="${u.id}">${u.name}</span> is an <b>elite</b>: ${t.name.toLowerCase()} (${t.desc}).`, 'sys');
  hud.toast(`${news ? `${news} · ` : ''}Elite: ${t.name}`, 'news');
  sfx.elite();
  view(u)?.flashElite();
  keepInView(u);
}

function addView(u) {
  const v = new UnitView(u, stage);
  views.set(u.id, v);
  stage.scene.add(v.group);
  return v;
}

// --- setup ----------------------------------------------------------------
/** Spectral weapons on the board, by the id of the cleric who summoned them. */
const spiritWeapons = new Map();
/** Rules 9: the wizards' and warlocks' owls on the board, by their master's id. */
const owls = new Map();
function clearOwls() {
  for (const o of owls.values()) o.remove();
  owls.clear();
}
const killers = new WeakMap(); // a felled unit -> who felled it (the death event's source)
const anim = createAnimations({
  stage, hud, settings, spiritWeapons, owls, view, addView, unseen, inView, flushReveals, syncStatus, keepInView,
  game: () => game, board: () => board, selected: () => selected, busy: () => busy, touching: () => controls.touching,
  killer: (u) => killers.get(u), lastBlow: (at) => lastBlow(at), stairCamera: (step, unit, ms) => stairCamera(step, unit, ms), views: () => views,
  // A friend's hero in co-op is played like a replay: no throwing their dice for them.
  isHeroTurn: () => isHeroTurn(),
  autoplaying: () => debugAutoplay, replaying: () => !!replay || (!!coop && !!game?.current && !coopMine(game.current)),
});
const { play, damageReaction, throwsOwn } = anim;

function clearSpiritWeapon(id) {
  spiritWeapons.get(id)?.remove();
  spiritWeapons.delete(id);
}

/**
 * Start the fight at `nodeId` with the party as it entered. With `resume` (a saved fight),
 * replay it to where it was saved instead; if that fails, the party is back at camp.
 */
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

function newGame(resume = null) {
  const files = roomFiles(nodeId, campaign.party);
  const ticket = ++fightTicket;
  // Always let the browser paint the loading card before synchronous board/rig setup and shader compilation.
  $loading.hidden = false;
  Promise.all([loadModels(files), kit, nextPaint()]).then(async () => {
    if (ticket !== fightTicket) return; // another fight was asked for meanwhile
    startFight(resume);
    if (game && stage.renderer.compileAsync) {
      try { await stage.renderer.compileAsync(stage.scene, stage.camera); } catch { /* sync fallback on first draw */ }
    }
    if (ticket !== fightTicket) return;
    $loading.hidden = true;
  });
}

/** Start a fight, or (`watch`: a record) a replay of a finished one. */
function startFight(resume, watch = null) {
  for (const id of [...spiritWeapons.keys()]) clearSpiritWeapon(id);
  clearOwls();
  if (board) {
    stage.scene.remove(board.group);
    board.dispose();
  }
  for (const v of views.values()) {
    v.dispose();
    stage.scene.remove(v.group);
  }

  const level = levelFor(nodeId);
  // A daily always starts from the day's seed, so every try (and everyone) faces the same dice.
  // A linked fight played yourself starts from the link's seed: the same dice it had.
  const seed = watch?.seed ?? resume?.seed ?? daily?.seed ?? challenge?.rec.seed ?? coop?.fight.seed ?? testSeed ?? newSeed();
  testSeed = null; // ?level=N&seed=S fixes the first fight's dice only
  const party = watch?.party ?? campaign.party;
  const difficulty = watch?.difficulty ?? campaign.difficulty;
  const tier = (watch ? watch.tier : campaign.tier) ?? 0; // New Game+
  // A saved fight keeps the relics it began with (none for one saved before relics).
  const relics = (watch ? watch.relics : resume ? resume.relics : fightRelics(campaign)) ?? [];
  const bonds = (watch ? watch.bonds : resume ? resume.bonds : campaign?.bonds) ?? null;
  const hasBonds = !!bonds && Object.keys(bonds).length > 0;
  // A saved fight, replay or played link keeps the rules it began under (none: the first).
  const from = watch ?? resume ?? challenge?.rec ?? coop?.fight;
  const rules = from ? from.rules ?? 1 : RULES;
  const ru = rules > 1 ? { rules } : {};
  // Rules 15: how the camp's scouting went (roomGoals.js); a saved fight, replay or link keeps its own.
  const scout = (from ? from.scout : !daily && scoutFor(campaign, nodeId)) || null;
  const sc = scout ? { scout } : {};
  const talents = !from && rules >= 17 ? loadTalents() : null;
  const runes = !from && rules >= 18 ? activeRunesMap() : null;
  const weather = !from && rules >= 18 ? activeWeather : 'none';
  const chaos = !from && rules >= 20 ? activeChaos : false;
  const companion = !from && rules >= 21 ? loadCompanions().active : null;
  const prestige = !from && rules >= 21 ? prestigeBonusMap() : null;
  const awakened = !from && rules >= 22 ? loadAwakenedRelics() : [];
  const callings = !from && rules >= 25 ? loadCallings() : null;
  const eventBoon = !from && rules >= 25 ? consumePendingEventBoon() : null;
  const isHourglass = !!resume?._hourglass;
  const activeMercId = !from && rules >= 29 && !activePuzzle ? loadActiveMercenary() : null;
  if (activeMercId && !isHourglass) saveActiveMercenary(null); // 1-room contract consumed on entry
  tacticalStats = { assists: 0, wallBreaks: 0, overkills: 0 };
  hourglassUsed = isHourglass;
  autoTurning = false;
  const bootOpts = isHourglass && fightBoot
    ? { ...fightBoot.opts, party: structuredClone(fightBoot.opts.party) }
    : { party: structuredClone(party), difficulty: runDifficulty(difficulty, tier), relics: [...relics], bonds: bonds ? { ...bonds } : null, rules, scout, pacts: gauntlet?.pacts ?? sandboxPacts, talents, runes, weather, chaos, companion, prestige, awakened, callings, eventBoon, mercenary: activeMercId };
  if (!isHourglass) fightBoot = { level, seed, opts: { ...bootOpts, party: structuredClone(bootOpts.party) } };
  game = new Game(level, { ...bootOpts, rng: seeded(seed) });
  if (activeGhost && nodeId === 'trials') applyGhostOpponent(game, activeGhost);
  if (activeRaid && nodeId === activeRaid.arena.id) applyMythicRaid(game, activeRaid);
  if (activePuzzle && activePuzzleApply && nodeId === activePuzzleLevel?.id) activePuzzleApply(game, activePuzzle);
  const fusedActive = !from && rules >= 27 && !activePuzzle ? applyFusionPassives(game).applied : [];
  if (!from && rules >= 25 && !activeRaid && !activeGhost && !activeDailyDungeon && !activePuzzle) {
    const rival = getActiveNemesis();
    if (rival) {
      const injected = applyNemesisToFight(game, rival);
      if (injected) {
        sfx.nemesisAmbush();
        hud.log(`☠ <b>NEMESIS AMBUSH:</b> ${injected.name} stalks this chamber!`, 'crit');
      }
    }
  }
  if (companionVfx) { companionVfx.dispose(); companionVfx = null; }
  if (turnHalo) { turnHalo.dispose(); turnHalo = null; }
  if (ambientLife) { ambientLife.dispose(); ambientLife = null; }
  if (stage._ritualTethers) import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, [], liftAt)).catch(() => {});
  stage.stopVictoryOrbit?.();
  import('./render/turnHalo.js').then((m) => {
    turnHalo = m.createTurnHalo(stage);
    if (game?.current) turnHalo?.focus(game.current, liftAt(game.current.x, game.current.z));
  }).catch(() => {});
  import('./render/ambientLife.js').then((m) => {
    if (game) ambientLife = m.createAmbientLife(stage, game, { width: game.grid.width, height: game.grid.height });
  }).catch(() => {});
  if (game.companion) {
    const cId = game.companion;
    import('./render/companionVfx.js').then((m) => {
      if (game?.companion === cId) {
        companionVfx = m.createCompanionVfx(stage, cId, () => {
          const lead = game?.units?.find((u) => u.team === 'heroes' && u.alive && !u.servant);
          return lead ? { x: lead.x, z: lead.z } : null;
        });
      }
    }).catch(() => {});
  }
  game.on('companion', (ev) => {
    const meta = COMPANIONS[ev.companion];
    if (ev.tempHp) {
      hud.log(`${meta?.icon ?? '⚙'} ${meta?.name} shields ${ev.target.name} (+${ev.tempHp} Temp HP).`, 'heal');
      floatText(stage.scene, ev.target.x, 1.5, ev.target.z, `+${ev.tempHp} Ward`, meta?.hex ?? '#f0cf7b');
    } else if (ev.target && ev.damage) {
      hud.log(`${meta?.icon ?? '🔥'} ${meta?.name} strikes ${ev.target.name} for ${ev.damage} damage!`, 'hit');
      floatText(stage.scene, ev.target.x, 1.5, ev.target.z, `${meta?.icon ?? '🔥'} -${ev.damage}`, meta?.hex ?? '#ff8a3d');
    }
  });
  game.on('mercenary', (ev) => {
    const m = ev.merc;
    if (ev.wardTarget && ev.wardAmount) {
      view(ev.wardTarget)?.sync(ev.wardTarget);
      floatText(stage.scene, ev.wardTarget.x, 1.6, ev.wardTarget.z, `${m.icon} +${ev.wardAmount} Ward`, m.accent);
    }
    if (ev.target && ev.damage) {
      view(ev.target)?.sync(ev.target);
      sfx.at(ev.target, () => sfx.hit());
      floatText(stage.scene, ev.target.x, 1.7, ev.target.z, `${m.icon} -${ev.damage}`, m.accent);
      hud.log(`${m.icon} <b>${m.name}</b> strikes ${ev.target.name} for ${ev.damage} dmg!${ev.momentumGain ? ` (+${ev.momentumGain}% Momentum)` : ''}`, 'hit');
    }
  });
  if (weatherVfx) { weatherVfx.dispose(); weatherVfx = null; }
  if (game.weather && game.weather !== 'none') {
    const wId = game.weather;
    const gw = game.grid.width;
    const gh = game.grid.height;
    import('./render/weatherVfx.js').then((m) => {
      if (game?.weather === wId) weatherVfx = m.createWeatherVfx(stage, wId, gw, gh);
    }).catch(() => {});
  }
  game.on('weather', (ev) => {
    const w = WEATHERS[ev.weather];
    if (ev.tiles?.length && board) board.addWater?.(ev.tiles);
    if (ev.struck) {
      hud.log(`${w?.icon ?? '⛈'} Thunderstorm arcs to ${ev.struck.unit.name} for ${ev.struck.damage} lightning!`, 'hit');
      floatText(stage.scene, ev.struck.unit.x, 1.5, ev.struck.unit.z, `⚡ -${ev.struck.damage}`, '#60c8ff');
    } else if (ev.chilled?.length) {
      hud.log(`${w?.icon ?? '❄'} Blizzard chills ${ev.chilled.map((u) => u.name).join(', ')} (-10 ft speed).`, 'info');
    }
  });
  const syncMomentum = () => {
    import('./ui/synchro.js').then((m) => m.updateMomentumHud(game, {
      onClick: (btn) => m.openSynchroModal(game, {
        opener: btn,
        onUnleash: (id) => {
          if (!game || game.over || game.current?.team !== 'heroes') return;
          const res = game.useSynchro(game.current, id);
          if (!res.ok) return;
          const meta = SYNCHRO_BURSTS[id];
          sfx.pactSeal();
          music.stinger('duo');
          voices.bark(game.current, 'cast');
          stage.punch(1.3, 460);
          stage.hitStop(75);
          import('./render/cinematicFx.js').then((fx) => {
            fx.spawnCastingSigil(stage, { x: game.current.x, z: game.current.z, color: 0xf0cf7b, radius: 1.05, duration: 820 });
            fx.spawnShockwave(stage, { x: game.current.x, z: game.current.z, color: 0xc084fc, maxRadius: 4.2, duration: 620 });
          }).catch(() => {});
          hud.log(`${meta?.icon ?? '⚡'} SYNCHRO BURST: ${meta?.name ?? id}!`, 'hit');
          floatText(stage.scene, game.current.x, 2.0, game.current.z, `${meta?.icon ?? '⚡'} ${meta?.name ?? id}!`, meta?.color ?? '#f0cf7b');
          triggerActionCam({ x: game.current.x, z: game.current.z, label: `${meta?.icon ?? '⚡'} ${meta?.name ?? id}`, accent: meta?.color ?? '#c084fc', slowMo: 0.35, holdMs: 560 });
          syncStatus();
          refresh();
          checkGameOver();
        },
      }),
    })).catch(() => {});
  };
  syncMomentum();
  game.on('momentum', syncMomentum);
  game.on('hazardTelegraph', ({ hazard }) => {
    board?.setHazards(game.hazards);
    hud.log(`⚠ ${hazard.name} telegraphed! Move off the glowing red tiles before next round.`, 'info');
  });
  game.on('hazardDetonate', ({ hazard, saves }) => {
    board?.setHazards([]);
    stage.punch(1.1, 380);
    import('./render/cinematicFx.js').then((fx) => {
      const center = hazard?.tiles?.[0];
      if (center) {
        fx.spawnShockwave(stage, { x: center.x, z: center.z, color: 0xff2a4b, maxRadius: 2.8, duration: 520 });
        fx.spawnAftermathDecal(board, { x: center.x, z: center.z, kind: 'scorch' });
      }
    }).catch(() => {});
    if (saves?.length) {
      hud.log(`💥 ${hazard.name} erupts across the danger zone!`, 'hit');
      for (const s of saves) floatText(stage.scene, s.unit.x, 1.6, s.unit.z, `💥 -${s.damage}`, '#ff5c77');
    }
  });
  game.on('shatter', ({ x, z, hits }) => {
    board?.removeProp(x, z);
    board?.addRubble([{ x, z }]);
    stage.punch(1.0, 320);
    import('./render/cinematicFx.js').then((fx) => {
      fx.spawnShockwave(stage, { x, z, color: 0xd4c39a, maxRadius: 2.2, duration: 460 });
      fx.spawnAftermathDecal(board, { x, z, kind: 'rubble' });
    }).catch(() => {});
    hud.log(`🪨 Stone column shatters into rubble!${hits?.length ? ` (${hits.length} caught in blast)` : ''}`, 'hit');
    floatText(stage.scene, x, 1.5, z, '🪨 SHATTER!', '#f0cf7b');
  });
  game.on('crater', ({ x, z }) => {
    board?.addCrater(x, z);
    hud.log('💥 <b>Blast Crater</b> carved into the dungeon floor (difficult terrain)!', 'sys');
  });
  game.on('bridgeCollapse', ({ x, z, victim, saved, escapedTo }) => {
    board?.collapseTile(x, z);
    board?.setFragileBridges(game.bridges);
    stage.shake(0.32, 460);
    stage.punch(1.15, 420);
    sfx.at({ x, z }, () => sfx.fall());
    import('./render/cinematicFx.js').then((fx) => {
      fx.spawnShockwave(stage, { x, z, color: 0xff6b35, maxRadius: 2.6, duration: 520 });
    }).catch(() => {});
    floatText(stage.scene, x, 1.7, z, '🌉 COLLAPSED!', '#ff8a3d');
    if (victim) {
      view(victim)?.sync(victim);
      if (saved && escapedTo) {
        hud.log(`🌉 <b>BRIDGE COLLAPSE!</b> ${victim.name} leaps clear to safety (DC 14 DEX save)!`, 'sys');
      } else {
        hud.log(`🌉 <b>BRIDGE COLLAPSE!</b> ${victim.name} plummets into the abyss!`, 'crit');
        view(victim)?.die?.();
      }
    } else {
      hud.log('🌉 <b>BRIDGE COLLAPSE!</b> The fragile span crumbles into a chasm!', 'sys');
    }
  });
  game.on('spikeTrap', ({ x, z, victim, roll }) => {
    board?.disarmSpikePlate(x, z);
    stage.shake(0.22, 320);
    stage.punch(0.95, 280);
    sfx.at({ x, z }, () => sfx.trap?.() ?? sfx.hit());
    view(victim)?.sync(victim);
    floatText(stage.scene, x, 1.6, z, `⚙ SPIKES -${roll.total}`, '#f59e0b');
    hud.log(`⚙ <b>SPIKE PLATE!</b> ${victim.name} triggers floor spikes for ${roll.total} dmg &amp; -2 Poise!`, 'hit');
  });
  game.on('leverPull', ({ unit, lever, hits }) => {
    board?.pullLeverVisual();
    stage.shake(0.26, 380);
    stage.punch(1.1, 340);
    sfx.at(lever, () => sfx.unlock?.() ?? sfx.hit());
    floatText(stage.scene, lever.x, 1.7, lever.z, '⚙ DART VOLLEY!', '#f0cf7b');
    for (const h of hits) {
      view(h.unit)?.sync(h.unit);
      floatText(stage.scene, h.unit.x, 1.6, h.unit.z, `🎯 -${h.damage}`, '#fbbf24');
    }
    hud.log(`⚙ <b>DUNGEON LEVER!</b> ${unit.name} unleashes a hidden Dart Volley (${hits.length} foe${hits.length === 1 ? '' : 's'} struck)!`, 'crit');
  });
  game.on('secretWall', ({ x, z, gold, momentum }) => {
    board?.breachSecretWallVisual();
    stage.shake(0.28, 420);
    stage.punch(1.2, 420);
    sfx.at({ x, z }, () => sfx.chest?.() ?? sfx.discover?.());
    if (campaign) campaign.gold = (campaign.gold ?? 0) + gold;
    floatText(stage.scene, x, 1.8, z, `💎 SECRET VAULT +${gold}g!`, '#fde047');
    hud.log(`💎 <b>SECRET VAULT BREACHED!</b> Hidden reliquary yields +${gold} gold &amp; +${momentum}% Party Momentum!`, 'crit');
  });
  game.on('chaos', ({ event }) => {
    sfx.pactSeal();
    hud.log(`🎡 CHAOS WHEEL: ${event.icon} ${event.name} — ${event.desc}`, 'hit');
    const c = game.current;
    if (c) floatText(stage.scene, c.x, 2.0, c.z, `🎡 ${event.name}!`, event.color ?? '#c084fc');
    if (event.id === 'bloodMoon' && !weatherVfx) {
      import('./render/weatherVfx.js').then((m) => {
        if (game?.weather === 'bloodmoon') weatherVfx = m.createWeatherVfx(stage, 'bloodmoon', game.grid.width, game.grid.height);
      }).catch(() => {});
    }
  });
  game.versus = !!(coop && !coop.run && coop.fight?.versus); // Versus: a player commands the monsters (replay.js aiTurn)
  fight = daily || challenge || watch || coop || gauntlet || sandboxPacts.length || activeGhost || activePuzzle || activeForgeLevel ? null : { node: nodeId, seed, ...ru, log: [], check: null, explored: [], seen: [], ...sc, ...(relics.length && { relics: [...relics] }), ...(hasBonds && { bonds: { ...bonds } }) };
  if (!watch) record = { node: nodeId, seed, ...ru, ...sc, party: structuredClone(party), difficulty, ...(tier && { tier }), ...(relics.length && { relics: [...relics] }), ...(hasBonds && { bonds: { ...bonds } }), log: resume ? [...resume.log] : [], highlights: [] };
  const noteHighlight = (entry) => {
    if (!record || watch) return;
    record.highlights.push({
      id: `hl-${record.highlights.length + 1}`,
      index: Math.max(0, record.log.length - 1),
      round: game?.round || 1,
      ...entry,
    });
  };
  feats = { maxHit: 0, sneaks: 0, stayDown: false, held: false, coals: false, pinned: false, teamwork: false, edge: false, combos: [] };
  overviewBack?.();
  overviewBack = null;
  stage.dom.classList.remove('inked');
  trails = new Map();
  kills = [];
  game.on('move', ({ unit, path }) => {
    if (unit.team !== 'heroes' || unit.servant) return;
    if (!trails.has(unit)) trails.set(unit, []);
    trails.get(unit).push(path.map((p) => ({ x: p.x, z: p.z })));
    refreshMinimap();
  });
  game.on('death', ({ unit, dying, source }) => {
    if (unit.team === 'monsters' && !unit.servant && !unit.summoned && !unit.fell && !dying) {
      kills.push({ x: unit.x, z: unit.z });
      const isFinal = game.living('monsters').length === 0;
      noteHighlight({
        kind: isFinal ? 'finalBlow' : 'kill',
        icon: isFinal ? '👑' : '☠',
        title: isFinal ? `FINAL BLOW · ${source?.name ?? 'Party'}` : `Slain · ${unit.name}`,
        subtitle: isFinal ? `Finished ${unit.name} to clear the room!` : `Felled by ${source?.name ?? 'the party'}`,
        score: isFinal ? 165 : (unit.boss ? 150 : 85),
        x: unit.x,
        z: unit.z,
        accent: isFinal ? '#f0cf7b' : '#f87171',
      });
      if (source && source.team === 'heroes') {
        spawnSoulWisp(stage, { from: { x: unit.x, z: unit.z }, to: { x: source.x, z: source.z }, color: 0x60c8ff });
      }
    }
    if (source) killers.set(unit, source); // for the XP wisps (animate.js)
  });
  if (!watch) takeInput(); // the fight's presses count from here (play stats)
  game.on('attack', (r) => {
    if (r.target) {
      import('./render/cinematicFx.js').then((fx) => {
        if (!r.hit) fx.spawnHitSparks(stage, { x: r.target.x, z: r.target.z, color: 0xfff3d1, count: 12, duration: 320 });
        else if (r.crit) fx.spawnHitSparks(stage, { x: r.target.x, z: r.target.z, color: 0xff5c77, count: 24, duration: 480 });
      }).catch(() => {});
    }
    if (r.attacker.team !== 'heroes' || !r.hit) return;
    feats.maxHit = Math.max(feats.maxHit, r.damage ?? 0);
    if (r.sneak) feats.sneaks++;
    if (r.crit) {
      const quip = pickBanter('crit', r.attacker.cls);
      if (quip) hud.log(`💬 ${r.attacker.name}: "${quip}"`, 'info');
      stage.punch(1.1, 360);
      stage.hitStop(55);
      import('./render/cinematicFx.js').then((fx) => {
        fx.spawnShockwave(stage, { x: r.target.x, z: r.target.z, color: 0xf0cf7b, maxRadius: 1.9, duration: 420 });
      }).catch(() => {});
      import('./render/d20Crit.js').then((d) => d.showD20Roll({ value: 20, label: 'NAT 20 CRIT!', color: 0xd9a441 })).catch(() => {});
      if (r.target) {
        triggerActionCam({ x: r.target.x, z: r.target.z, label: '🎲 NAT 20 CRITICAL!', accent: '#f0cf7b', slowMo: 0.38, holdMs: 440 });
        noteHighlight({ kind: 'crit', icon: '🎲', title: `NAT 20 CRIT · ${r.attacker.name}`, subtitle: `${r.damage} dmg to ${r.target.name}`, score: 115 + (r.damage ?? 0), x: r.target.x, z: r.target.z, accent: '#f0cf7b' });
      }
    } else if ((r.damage ?? 0) >= 12 && r.target) {
      noteHighlight({ kind: 'heavy', icon: '⚔', title: `Heavy Blow · ${r.attacker.name}`, subtitle: `${r.damage} dmg to ${r.target.name}`, score: 70 + r.damage, x: r.target.x, z: r.target.z, accent: '#e2c07a' });
    } else if (r.fumble) {
      import('./render/d20Crit.js').then((d) => d.showD20Roll({ value: 1, label: 'NAT 1 FUMBLE!', color: 0xdc2626 })).catch(() => {});
    }
  });
  game.on('deathSave', (r) => {
    if (!r?.d20) return;
    import('./render/d20Crit.js').then((d) => d.showD20Roll({
      value: r.d20,
      label: r.d20 >= 10 ? 'DEATH SAVE PASSED' : 'DEATH SAVE FAILED',
      color: r.d20 >= 10 ? 0x34d399 : 0xdc2626,
    })).catch(() => {});
  });
  game.on('chest', (r) => {
    if (r?.x == null) return;
    import('./render/cinematicFx.js').then((fx) => fx.spawnChestBeam(stage, { x: r.x, z: r.z })).catch(() => {});
  });
  game.on('combo', (r) => {
    if (!r?.tiles?.length) return;
    const kind = r.combo === 'electrify' ? 'lightning' : r.combo === 'freeze' ? 'frost' : 'fire';
    import('./render/elementalGround.js').then((eg) => {
      for (const t of r.tiles.slice(0, 6)) eg.spawnElementalTileShader(stage, { x: t.x, z: t.z, kind, duration: 2800 });
    }).catch(() => {});
  });
  game.on('spell', (r) => {
    if (!r?.caster) return;
    import('./render/cinematicFx.js').then((fx) => {
      fx.spawnCastingSigil(stage, { x: r.caster.x, z: r.caster.z, color: 0x60c8ff, radius: 0.72, duration: 680 });
    }).catch(() => {});
  });
  // A Relentless elite finished in the round it clung on at 1 HP.
  let clung = null;
  game.on('ward', (r) => { if (r.relentless) clung = { unit: r.unit, round: game.round }; });
  // The board and the new actions: the hero attack that dropped a foe, coals, a hold.
  let blow = null;
  let scorched = null; // the last one the coals landed on or burned
  game.on('attack', (r) => { blow = r.attacker.team === 'heroes' ? r : null; scorched = null; });
  game.on('spell', () => { blow = null; scorched = null; });
  game.on('spill', (r) => { blow = null; scorched = r.unit; });
  game.on('burn', (r) => { blow = null; scorched = r.unit; });
  game.on('throw', (r) => { if (r.target.team === 'heroes' && r.edge?.success) feats.caught = true; });
  game.on('shove', (r) => { if (r.push?.stair && !r.push.crash && r.attacker.team === 'heroes') feats.stairs = true; });
  game.on('grappleEnd', ({ unit, why }) => { if (why === 'fell' && unit.team === 'monsters' && !unit.alive) feats.pinned = true; });
  game.on('death', ({ unit }) => {
    if (clung?.unit === unit && clung.round === game.round) feats.stayDown = true;
    if (unit.team !== 'monsters') return;
    if (scorched === unit) feats.coals = true;
    if (unit.fell) feats.edge = true;
    if (blow?.target === unit) {
      if (blow.readied) feats.held = true;
      if (blow.mods.adv.some((a) => a.startsWith('help from'))) feats.teamwork = true;
    }
  });
  if (resume && !replaySaved(resume)) {
    if (coop) { // can't happen unless the relay's log is broken: out of the room
      game = null;
      hud.toast('The shared fight couldn’t be rebuilt, so you left the room.');
      lobby.leave();
      return;
    }
    game = null;
    record = null;
    views = new Map();
    fight = null;
    showBackdrop();
    writeSave(campaign);
    showCamp(null);
    hud.toast('The fight in progress couldn’t be restored, so the party is back at camp.');
    return;
  }
  board = new Board(game.grid, stage, { act: actFor(nodeId ?? level.id) }); // the act picks the wall lights (sconces.js)
  stage.setBackdrop(false);
  voices.learn(game.units); // their speech bubbles' spoken lines
  board.dressWalls([...(game.secrets?.keys() ?? [])]); // never on a secret door (wallDecor.js)
  stage.turnHome(); // every fight starts from the usual corner
  board.setReflections(glowOn()); // the water's reflections go with the Glow setting
  stage.setMood(moodFor(nodeId ?? level.id)); // each act's light (render/mood.js)
  floorButton.hidden = !game.grid.links.size; // rooms on two floors only
  heard.clear();
  setPeek(null);
  board.setThreatColors(settings.colorblind);
  stage.scene.add(board.group);
  board.frozen = game.frozen; // act six: the room's black ice, always drawn
  board.setIce(game.icyTiles()); // a restored fight may have icy ground
  board.setFire(game.burningTiles()); // and coals from a tipped brazier
  board.setOil(oilTiles(game)); // rules 15: a room's spilled oil, until it catches
  board.setCaltrops(game.caltropTiles); // and caltrops (rules 6)
  board.setCeilings(game.ceilings); // rules 10: cracked ceilings, rubble, Grease and Fog Cloud
  board.addRubble([...game.rubble].map((k) => { const [x, z] = k.split(',').map(Number); return { x, z }; }));
  board.setGrease(game.grease.keys());
  board.setFog(game.fogTiles());
  board.setFragileBridges(game.bridges);
  for (const k of game.craters ?? []) {
    const [cx, cz] = k.split(',').map(Number);
    board.addCrater(cx, cz);
  }
  for (const p of game.spikePlates?.values() ?? []) {
    board.addSpikePlate(p.x, p.z);
    if (!p.armed) board.disarmSpikePlate(p.x, p.z);
  }
  if (game.lever) {
    board.addDungeonLever(game.lever.x, game.lever.z);
    if (game.lever.pulled) board.pullLeverVisual();
  }
  if (game.secretWall) {
    board.addSecretWall(game.secretWall.x, game.secretWall.z);
    if (game.secretWall.breached) board.breachSecretWallVisual();
  }
  if (daily && !watch) {
    const targetBoard = board;
    const echoTicket = fightTicket;
    fetchEchoes(daily.weekly ? 'weekly' : 'daily', daily.key).then((list) => {
      if (!list.length || echoTicket !== fightTicket || board !== targetBoard) return;
      import('./render/echoes.js').then((m) => {
        if (echoTicket === fightTicket && board === targetBoard) m.mountEchoes(targetBoard, list);
      }).catch(() => {});
    });
  }
  for (const p of game.grid.props.values()) if (p.tipped) board.tipBrazier(p.x, p.z, p.from.x, p.from.z, true);
  if ([...game.grid.gates.values()].some((g) => g.down)) board.setGates(true, true); // a portcullis already down
  views = new Map();
  for (const u of game.units) addView(u);
  // The run's relics, one a hero, hang at their belts (render/regalia.js).
  game.units.filter((u) => u.team === 'heroes' && !u.servant).forEach((u, i) => view(u)?.regalia?.relic(game.relics[i]));
  for (const u of game.units) if (u.alive && u.familiar?.alive) owls.set(u.id, createOwl(stage.scene, u.familiar));
  if (game.dark.size) {
    // Rules 6: each hero carries a torch, lit while dark lies within its reach.
    board.setDark(game.dark);
    const near = (x, z) => { for (let dz = -TORCH; dz <= TORCH; dz++) for (let dx = -TORCH; dx <= TORCH; dx++) if (game.dark.has(key(x + dx, z + dz))) return true; return false; };
    for (const v of views.values()) if (v.unit.team === 'heroes') v.carryTorch(near, TORCH + 2);
  }

  busy = false;
  ended = false;
  revealed = false;
  setUndo(null);
  selected = null;
  pendingReveals = [];
  anim.clearRisings();
  pendingAlerts = [];
  pendingSpotted = [];
  visionSig = '';
  seenIds = new Set();
  if (resume) restoreBoard(resume);
  board.fadeSources = () => [...views.values()]
    .filter((v) => v.unit.alive && v.group.visible)
    .map((v) => v.group.position);
  updateVision();
  if (!resume) {
    // The room builds itself in a wave out from where the party stands (drawn only).
    const heroes = game.units.filter((u) => u.team === 'heroes');
    const mid = (k) => heroes.reduce((n, u) => n + u[k], 0) / (heroes.length || 1);
    board.rise({ x: mid('x'), z: mid('z') });
    // The room's name brushed across the top with its act's sketch (ui/roomCard.js).
    const id = nodeId ?? game.levelId ?? '';
    const deep = /^deep:[^:]+:(\d+)/.exec(id);
    const shownFor = game;
    if (level?.name) setTimeout(() => { // once the turn order has its place
      if (game === shownFor && !photo.active && !game.over) showRoomCard(level.name, { act: actFor(id), kicker: deep ? `The Endless Crypt · Floor ${deep[1]}` : null, calm: calm() });
    }, 450);
  }
  // A monster first seen where it began (not on a restored fight) makes an entrance (render/entrance.js).
  homes = new Map(resume ? [] : game.units.filter((u) => u.team === 'monsters').map((u) => [u.id, `${u.x},${u.z}`]));
  hud.unknown = (u) => u.team === 'monsters' && !seenIds.has(u.id);
  hud.portrait = (u) => portraits.get(u);
  hud.hidden = (u) => unseen(u);
  hud.commands = (u) => commanded(u); // a hero, or in Versus an aware monster
  hud.reset();
  hud.levelIntro(level, party.F.level);
  if (fusedActive.length) {
    hud.log(`⚗ <b>ALCHEMY ACTIVE:</b> ${fusedActive.map((r) => `${r.icon} ${r.name}`).join(' · ')}`, 'sys');
  }
  if (game.mercenary) {
    const m = mercenaryById(game.mercenary);
    if (m) hud.log(`🍺 <b>MERCENARY CONTRACT:</b> ${m.icon} ${m.name} (${m.effect})`, 'sys');
  }
  const activeFormations = summarizeEnemyFormations(game);
  if (activeFormations.length && !activePuzzle) {
    hud.log(`🛡 <b>ENEMY TACTICS:</b> ${activeFormations.join(' · ')}`, 'info');
  }
  if (activePuzzle) {
    hud.log(`♟ <b>Trial #${activePuzzle.number}: ${activePuzzle.title}</b> — ${activePuzzle.mechanic} (Par ${activePuzzle.par})`, 'sys');
    hud.log(`💡 ${activePuzzle.hint}`, 'info');
  }
  if (resume) hud.log(`The fight picks up where you left it: round ${game.round}.`, 'sys');

  game.on('initiative', ({ order }) => {
    hud.log('<b>Roll for initiative!</b>', 'sys');
    sfx.dice();
    let lurking = 0;
    for (const u of order) {
      if (unseen(u)) {
        lurking++;
        continue;
      }
      hud.log(`<span class="${u.team}" data-unit="${u.id}">${u.name}</span> <span class="dice">d20 ${u.initRoll} ${signed(u.initiative - u.initRoll)} = ${u.initiative}</span>`);
    }
    if (lurking) hud.log(`<span class="monsters">Something</span> stirs beyond your sight…`, 'sys');
    // The run's relics that change how a fight starts.
    if (game.relics.includes('horn')) hud.log(`<b class="relic">${RELICS.horn.name}</b> sounds: the heroes go first.`, 'sys');
    if (game.relics.includes('veil')) hud.log(`<b class="relic">${RELICS.veil.name}</b> hides the party.`, 'sys');
    // New Game+ 2 and deeper: the elite's trait is named once it's seen (the vision ticker).
    const elite = game.units.find((u) => u.elite && u.alive);
    if (elite && unseen(elite)) hud.log('Something strong lurks here: an <b>elite</b>.', 'sys');
  });
  game.on('round', ({ round }) => { board?.tracks?.age(); board?.marks?.age(); board?.critters?.round(round); board?.water?.thaw(); }); // footprints and blood dry, ice on the pools melts; the room stirs
  game.on('round', ({ round }) => hud.log(game.hold ? `Round ${round} of ${game.hold.rounds}` : `Round ${round}`, 'round'));
  game.on('turnStart', ({ unit }) => onTurnStart(unit));
  game.on('turnEnd', () => hud.endTurn()); // before the next round's heading
  game.on('attack', (r) => {
    // The player is about to throw this one: the log waits until the die lands.
    if (throwsOwn(r)) hud.holdLog();
    if (r.guard) hud.logGuard(r); // rules 11: Protection
    hud.logAttack(r);
  });
  // Rules 11: a shadow's touch, radiant on a shadow, and a shadow slipping back into the dark.
  game.on('drain', (r) => hud.logDrain(r));
  game.on('vulnerable', (r) => { if (!unseen(r.unit)) hud.logVulnerable(r); });
  game.on('shadowHide', (r) => { if (!unseen(r.unit)) hud.logShadowHide(r); });
  game.on('spell', (r) => {
    if (unseen(r.caster)) hud.log('You hear chanting somewhere in the dark…', 'sys');
    else hud.logSpell(r);
  });
  game.on('action', (r) => { if (!unseen(r.unit)) hud.logAction(r); });
  game.on('death', ({ unit, unmarked, blessing, dying }) => {
    clearSpiritWeapon(unit.id); // a fallen cleric's weapon fades
    if (unit.team === 'monsters' && !replay) {
      slay(unit.code); // the bestiary's tally
      if (unit.elite) slayElite(unit.elite);
    }
    if (unmarked) view(unmarked)?.updateStatus(); // and a fallen ranger's mark
    if (unit.team === 'heroes' && !dying) graveDeath(unit); // massive damage: no death saves
    if (unseen(unit)) hud.log('Something falls in the dark.', 'death');
    else if (dying) hud.log(`<span class="${unit.team}" data-unit="${unit.id}">${unit.name}</span> falls, dying: death saves until healed.`, 'death');
    else hud.log(`<span class="${unit.team}" data-unit="${unit.id}">${unit.name}</span> falls.`, 'death');
    if (blessing) {
      hud.logBlessing(blessing);
      // Shown once the blow has landed (the death plays out first).
      wait(500).then(() => {
        floatText(stage.scene, { x: blessing.unit.x, z: blessing.unit.z - 0.5 }, `+${blessing.tempHp} temp HP`, 'heal');
        view(blessing.unit)?.updateHp();
      });
    }
  });
  // Death saves (rules 2): rolled as a dying hero's turn comes round.
  game.on('deathSave', (r) => {
    hud.logDeathSave(r);
    hud.renderInitiative(game);
    const text = r.result === 'rally' ? 'Back up!' : r.result === 'stable' ? 'Stable' : r.result === 'dead' ? 'Gone' : r.d20 >= 10 ? 'Save ✓' : 'Save ✗';
    floatText(stage.scene, r.unit, text, r.result === 'dead' || (!r.result && r.d20 < 10) ? 'crit' : 'heal');
    if (r.result === 'rally') view(r.unit)?.getUp();
    if (r.result === 'dead' && !graveDeath(r.unit)) view(r.unit)?.fadeMeshes(0.4);
  });
  game.on('concentration', (r) => {
    hud.logConcentration(r);
    // Shown once the blow has landed.
    wait(500).then(() => {
      if (r.cause === 'damage') floatText(stage.scene, { x: r.unit.x, z: r.unit.z - 0.5 }, r.broken ? 'Concentration lost' : 'Concentration held', r.broken ? 'warn' : 'heal');
      // The sigil at the caster's feet (render/auras.js): a held save shakes it, a lost one breaks it.
      const auras = unseen(r.unit) ? null : view(r.unit)?.auras;
      if (!r.broken) auras?.jolt('focus');
      else if (r.cause !== 'switch' && auras?.shatter('focus')) sfx.shatter();
      for (const u of [r.unit, ...r.touched]) view(u)?.updateStatus();
    });
  });
  game.on('revive', ({ unit, by }) => {
    if (by) hud.log(`<span class="heroes" data-unit="${unit.id}">${unit.name}</span> is back in the fight, prone.`, 'sys');
  });
  game.on('ward', (r) => {
    hud.logWard(r);
    // Shown once the blow has landed.
    wait(500).then(() => {
      floatText(stage.scene, { x: r.unit.x, z: r.unit.z - 0.5 }, r.relic ? 'Phylactery!' : r.relentless ? 'Relentless!' : r.keepWatch ? 'Kept watch!' : 'Death Ward!', r.relentless ? 'warn' : 'heal');
      view(r.unit)?.updateStatus();
    });
  });
  game.on('barbs', (r) => hud.logBarbs(r)); // shown by playBarbs in animate.js
  game.on('regen', (r) => {
    if (unseen(r.unit)) return; // out of sight: nothing to see
    hud.logRegen(r);
    floatText(stage.scene, r.unit, `+${r.amount}`, 'heal');
    view(r.unit)?.updateHp();
    view(r.unit)?.updateStatus();
  });
  game.on('rising', (r) => anim.queueRising(r));
  game.on('bossPhase', (r) => {
    bossSweep(r.unit);
    import('./render/bossDrama.js').then((d) => d.showBossCard(r.unit.name, { phase2: true })).catch(() => {});
    hud.log(`<span class="monsters" data-unit="${r.unit.id}">${r.unit.name}</span> shifts into phase two: “${r.line}”`, 'sys');
    hud.toast(`${r.unit.name}: “${r.line}”`, 'news');
    sfx.elite();
    music.stinger('phase2');
    stage.shake(0.28, 420);
    stage.punch(0.9, 480);
    stage.hitStop(70);
    triggerActionCam({ x: r.unit.x, z: r.unit.z, label: `🔥 ${r.unit.name}: PHASE II`, accent: '#ff5c77', slowMo: 0.42, holdMs: 540 });
    keepInView(r.unit);
    const v = view(r.unit);
    v?.flashElite();
    v?.updateHp();
    v?.updateStatus();
    floatText(stage.scene, r.unit, 'Phase II!', 'warn');
    if (r.kind === 'darkness') board.setDark(game.dark);
    if (r.kind === 'tremor' && r.tiles.length) board.addRubble(r.tiles);
    if (r.kind === 'blizzard') board.setIce(game.icyTiles());
    for (const s of r.risen ?? []) addView(s);
    for (const sv of r.saves ?? []) {
      view(sv.target)?.updateStatus();
      if (!sv.success) floatText(stage.scene, sv.target, r.kind === 'wail' ? 'Frightened!' : 'Prone!', 'warn');
    }
    hud.renderInitiative(game);
  });
  // A storm’s frost goes down as its hail lands (playSpell in animate.js); it thaws here.
  game.on('ice', (r) => {
    if (!r.melted) return;
    board.setIce(r.tiles);
    sfx.thaw();
    hud.log('The ice from the hailstorm thaws.', 'sys');
  });
  game.on('trap', (r) => {
    if (r.unit.team === 'monsters' && !inView(r.trap)) hud.log('A trap snaps shut somewhere in the dark.', 'sys');
    else hud.logTrap(r);
  });
  game.on('chest', (r) => hud.logChest(r));
  game.on('brazier', (r) => hud.logBrazier(r));
  game.on('lever', (r) => hud.logLever(r));
  game.on('spill', (r) => { if (!unseen(r.unit)) hud.logSpill(r); });
  game.on('burn', (r) => {
    if (unseen(r.unit)) hud.log('Something blunders onto the coals in the dark.', 'sys');
    else hud.logBurn(r);
  });
  game.on('coals', (r) => {
    board.setFire(r.tiles);
    hud.log('The spilled coals burn out.', 'sys');
  });
  game.on('elemental', (r) => {
    if (['electrify', 'ignite', 'kegBlast', 'freeze', 'melt', 'burnWeb'].includes(r.kind)) {
      (feats.combos ??= []).push(r.kind);
    }
    const lift = (x, z) => board.liftAt?.(x, z) ?? 0;
    import('./render/elementsVfx.js').then((vfx) => {
      if (r.kind === 'electrify') {
        vfx.playElectrifyVfx(stage.scene, r.tiles, lift);
        vfx.showComboBanner('⚡ ELECTRIFIED!', 'electrify');
      } else if (r.kind === 'ignite') {
        vfx.playIgniteVfx(stage.scene, r.tiles, lift);
        vfx.showComboBanner('🔥 GREASE IGNITED!', 'ignite');
      } else if (r.kind === 'burnWeb') {
        vfx.playWebBurnVfx(stage.scene, r.unit, lift);
        vfx.showComboBanner('🕸️ WEBS BURNED!', 'burnWeb');
      } else if (r.kind === 'freeze') {
        vfx.playFreezeVfx(stage.scene, r.tiles, lift);
        vfx.showComboBanner('❄️ WATER FROZEN!', 'freeze');
      } else if (r.kind === 'melt') {
        vfx.playMeltVfx(stage.scene, r.tiles, lift);
        vfx.showComboBanner('💨 ICE MELTED!', 'melt');
      } else if (r.kind === 'corpseBlast') {
        vfx.playIgniteVfx(stage.scene, [{ x: r.unit.x, z: r.unit.z }], lift);
      } else if (r.kind === 'kegBlast') {
        vfx.playIgniteVfx(stage.scene, r.tiles, lift);
        vfx.showComboBanner('💥 POWDER KEG DETONATED!', 'ignite');
      } else if (r.kind === 'staticAura') {
        vfx.playElectrifyVfx(stage.scene, [{ x: r.unit.x, z: r.unit.z }, ...r.hits.map((h) => ({ x: h.unit.x, z: h.unit.z }))], lift);
      }
    }).catch(() => {});
    if (r.kind === 'electrify') {
      sfx.electrify();
      hud.log(`Lightning arcs across the water!${r.saves.length ? ` (${r.saves.map((s) => `${s.unit.name} ${s.damage}`).join(', ')})` : ''}`, 'spell');
      for (const s of r.saves) {
        view(s.unit)?.updateStatus();
        floatText(stage.scene, s.unit, `⚡ ${s.damage}`, 'dmg');
      }
    } else if (r.kind === 'ignite') {
      sfx.ignite();
      board.setGrease(game.grease.keys());
      board.setFire(game.burningTiles());
      hud.log(`The grease slick erupts in flames!${r.saves.length ? ` (${r.saves.map((s) => `${s.unit.name} ${s.damage}`).join(', ')})` : ''}`, 'spell');
      for (const s of r.saves) {
        view(s.unit)?.updateStatus();
        floatText(stage.scene, s.unit, `Ignited! ${s.damage}`, 'dmg');
      }
    } else if (r.kind === 'burnWeb') {
      sfx.ignite();
      view(r.unit)?.updateStatus();
      floatText(stage.scene, r.unit, `Webs burned! -${r.damage}`, 'dmg');
      hud.log(`${r.unit.name}’s webs catch fire for ${r.damage} damage and burn away.`, 'spell');
    } else if (r.kind === 'freeze') {
      board.setIce(game.icyTiles(), game.frozen);
      sfx.freeze();
      hud.log('The water freezes into black ice!', 'spell');
    } else if (r.kind === 'melt') {
      board.setIce(game.icyTiles(), game.frozen);
      sfx.thaw();
      hud.log('The fire melts the ice away.', 'sys');
    } else if (r.kind === 'blastProps') {
      for (const p of r.props) board.smashProp(p.x, p.z);
      hud.log(`The blast shatters ${r.props.length === 1 ? `a ${r.props[0].prop}` : `${r.props.length} barricades`}!`, 'sys');
    } else if (r.kind === 'corpseBlast') {
      sfx.ignite();
      hud.log(`${r.unit.name}’s volatile corpse explodes for ${r.roll.total} fire damage!`, 'spell');
      for (const h of r.hits) {
        view(h.unit)?.updateStatus();
        floatText(stage.scene, h.unit, `💥 ${h.damage}`, 'dmg');
      }
    } else if (r.kind === 'kegBlast') {
      sfx.kegBoom();
      board.smashProp(r.x, r.z);
      board.setFire(game.burningTiles());
      hud.log(`A powder keg explodes in a fiery blast!${r.saves.length ? ` (${r.saves.map((s) => `${s.unit.name} ${s.damage}`).join(', ')})` : ''}`, 'spell');
      for (const s of r.saves) {
        view(s.unit)?.updateStatus();
        floatText(stage.scene, s.unit, `💥 ${s.damage}`, 'dmg');
      }
    } else if (r.kind === 'staticAura') {
      sfx.electrify();
      hud.log(`${r.unit.name}’s Storm Conduit arcs lightning (${r.hits.map((h) => `${h.unit.name} ${h.damage}`).join(', ')})!`, 'spell');
      for (const h of r.hits) {
        view(h.unit)?.updateStatus();
        floatText(stage.scene, h.unit, `⚡ ${h.damage}`, 'dmg');
      }
    }
  });
  game.on('mimic', (r) => hud.logMimic(r));
  game.on('mimicFound', (r) => pendingReveals.push(r));
  game.on('rider', (r) => { if (!unseen(r.target)) hud.logRider(r); });
  game.on('technique', (r) => { if (!unseen(r.target)) hud.logTechnique(r); });
  game.on('shove', (r) => hud.logShove(r));
  // Rules 13: the second paths.
  for (const kind of ['pull', 'net', 'crush', 'holdLine', 'tailwind', 'storm', 'shadowStep']) {
    game.on(kind, (r) => { if (!unseen(r.target ?? r.unit)) hud.logPath(kind, r); });
  }
  game.on('tumble', (r) => { if (unseen(r.unit)) hud.log(r.through ? 'Stone gives way somewhere in the dark.' : r.ledge ? 'Something falls in the dark.' : 'Something tumbles down the stairs in the dark.', 'sys'); else hud.logTumble(r); });
  game.on('throw', (r) => hud.logThrow(r));
  game.on('help', (r) => hud.logHelp(r));
  game.on('feed', (r) => hud.logFeed(r));
  // Rules 6: the pedlar's flasks and caltrops.
  game.on('flask', (r) => hud.logFlask(r));
  game.on('caltrops', (r) => hud.logCaltrops(r));
  game.on('oil', (r) => {
    board.setGrease(game.grease.keys());
    hud.log(`${r.unit.name} hurls an <b>Oil Flask</b>, coating a 3×3 flammable slick!`, 'spell');
    refreshMinimap();
  });
  game.on('shrine', (r) => {
    if (r.shrine === 'floodgate') {
      sfx.thaw();
      hud.log(`${r.unit.name} pulls the <b>Floodgate Lever</b> — water surges across ${r.tiles.length} tiles!`, 'spell');
      import('./render/elementsVfx.js').then((v) => v.showComboBanner('🌊 FLOODGATE OPENED!', 'electrify')).catch(() => {});
    } else if (r.shrine === 'obelisk') {
      sfx.electrify();
      hud.log(`${r.unit.name} channels the <b>Arcane Obelisk</b>!${r.saves.length ? ` (${r.saves.map((s) => `${s.unit.name} ${s.damage}`).join(', ')})` : ''}`, 'spell');
      for (const s of r.saves) floatText(stage.scene, s.unit, `⚡ ${s.damage}`, 'dmg');
      import('./render/elementsVfx.js').then((v) => {
        v.playElectrifyVfx(stage.scene, [{ x: r.x, z: r.z }, ...r.saves.map((s) => ({ x: s.unit.x, z: s.unit.z }))]);
        v.showComboBanner('⚡ OBELISK DISCHARGED!', 'electrify');
      }).catch(() => {});
    } else if (r.shrine === 'phylactery') {
      sfx.formationBreak();
      board.smashProp?.(r.x, r.z);
      stage.punch(1.1, 420);
      hud.log(`${r.unit.name} shatters a <b>Phylactery Crystal</b>!${r.remaining === 0 ? ' Boss ward broken — <b>3d6 backlash</b>!' : ` (${r.remaining} remaining)`}`, 'spell');
      floatText(stage.scene, { x: r.x, z: r.z }, r.remaining === 0 ? '💎 WARD BROKEN!' : '💎 CRYSTAL SHATTERED!', 'crit');
      triggerActionCam({ x: r.x, z: r.z, label: r.remaining === 0 ? '💎 BOSS WARD SHATTERED!' : '💎 PHYLACTERY CRACKED!', accent: '#34d399', slowMo: 0.38, holdMs: 520 });
      import('./render/cinematicFx.js').then((fx) => fx.spawnShockwave(stage, { x: r.x, z: r.z, y: 0.2 + liftAt(r.x, r.z), color: 0x10b981, maxRadius: 3.0 })).catch(() => {});
      syncStatus();
    } else {
      sfx.pactSeal();
      hud.log(`${r.unit.name} offers ${r.cost} HP at the <b>Blood Shrine</b> for ${r.restored}!`, 'spell');
      floatText(stage.scene, r.unit, r.restored, 'heal');
      import('./render/elementsVfx.js').then((v) => v.showComboBanner('🩸 BLOOD SHRINE BOON!', 'ignite')).catch(() => {});
    }
    refreshMinimap();
  });
  game.on('light', (r) => hud.logLight(r));
  game.on('smash', (r) => hud.logSmash(r));
  // Rules 8: barred doors, disarmed traps and Undead Fortitude.
  game.on('bar', (r) => hud.logBar(r));
  game.on('bash', (r) => {
    const seen = !unseen(r.unit);
    if (seen || inView(r)) hud.logBash(r, seen);
    else hud.log('Something pounds on a barred door in the dark.', 'sys');
  });
  game.on('disarm', (r) => hud.logDisarm(r));
  game.on('fortitude', (r) => {
    if (unseen(r.unit)) return;
    hud.logFortitude(r);
    if (r.success) {
      floatText(stage.scene, { x: r.unit.x, z: r.unit.z - 0.5 }, 'Gets back up!', 'warn');
      wait(450).then(() => view(r.unit)?.stagger()); // once the blow has landed
    }
  });
  game.on('morale', (r) => {
    if (unseen(r.unit)) return;
    hud.logMorale(r);
    if (!r.success) {
      floatText(stage.scene, { x: r.unit.x, z: r.unit.z - 0.5 }, 'Flees!', 'warn');
      view(r.unit)?.updateStatus();
    }
  });
  game.on('moraleShock', (r) => {
    for (const m of r.units) {
      if (unseen(m)) continue;
      floatText(stage.scene, m, '⚠ Rattled!', 'warn');
      view(m)?.updateStatus();
    }
  });
  game.on('delay', (r) => {
    sfx.ui();
    hud.log(`<b class="heroes">${r.unit.name}</b> delays their turn to act after <b>${r.after.name}</b>.`, 'sys');
    floatText(stage.scene, r.unit, '⏳ Delayed', 'cond');
    hud.renderInitiative(game);
  });
  game.on('assist', (r) => {
    tacticalStats.assists++;
    gainDuoBond(r.ally.slot, r.by.slot, 1);
    sfx.assist();
    hud.log(`<b class="heroes">${r.ally.name}</b> follows up on ${r.by.name}’s ${r.condition} with a <b>Coordinated Assist Strike</b>!`, 'sys');
    floatText(stage.scene, r.ally, '⚡ ASSIST!', 'crit');
    view(r.ally)?.lunge?.(r.target);
    view(r.ally)?.updateStatus();
    view(r.target)?.updateStatus();
  });
  game.on('coat', (r) => {
    sfx.coatBlade(r.id);
    const label = r.id === 'frost' ? '❄ Frost Oil' : r.id === 'venom' ? '☠ Venom Oil' : '⚡ Spark Oil';
    hud.log(`<b class="heroes">${r.unit.name}</b> coats their weapon with <b>${label}</b> (3 turns).`, 'spell');
    floatText(stage.scene, r.unit, label, 'spell');
    view(r.unit)?.updateStatus();
  });
  game.on('coatingProc', (r) => {
    if (unseen(r.target)) return;
    const icon = r.id === 'frost' ? '❄' : r.id === 'venom' ? '☠' : '⚡';
    floatText(stage.scene, r.target, `${icon} +${r.roll.total}`, 'spell');
    if (r.id === 'venom' && r.save && !r.save.success) {
      hud.log(`${r.target.name} fails DC 13 CON save and is <b class="cond">poisoned</b> by Venom Oil!`, 'sys');
    }
    view(r.target)?.updateStatus();
  });
  game.on('formationBreak', (r) => {
    if (r.kind === 'shieldWall') tacticalStats.wallBreaks++;
    sfx.formationBreak();
    const isWall = r.kind === 'shieldWall';
    hud.log(isWall
      ? `<b>Shield Wall Broken!</b> ${r.unit.name} loses +2 AC (+10 Momentum).`
      : `<b>Ritual Tether Severed!</b> ${r.unit.name}’s dark link collapses (+10 Momentum).`, 'sys');
    if (!unseen(r.unit)) {
      floatText(stage.scene, r.unit, isWall ? '💥 Wall Broken!' : '⚡ Tether Broken!', 'crit');
      import('./render/cinematicFx.js').then((m) => m.spawnShockwave(stage, {
        x: r.unit.x, z: r.unit.z, y: 0.14 + liftAt(r.unit.x, r.unit.z),
        color: isWall ? 0xf59e0b : 0xc084fc, maxRadius: 2.2,
      })).catch(() => {});
    }
    syncStatus();
  });
  game.on('poise', (r) => {
    if (!unseen(r.unit)) view(r.unit)?.updateStatus();
  });
  game.on('stagger', (r) => {
    sfx.at(r.unit, () => sfx.formationBreak());
    music.stinger('stagger');
    stage.punch(1.15, 420);
    stage.hitStop(70);
    hud.log(`⚡ <b>STAGGER BREAK!</b> <span class="monsters" data-unit="${r.unit.id}">${r.unit.name}</span> is exposed (+50% damage & skips next turn, +15% Momentum)!`, 'crit');
    noteHighlight({ kind: 'stagger', icon: '⚡', title: `STAGGER BREAK · ${r.unit.name}`, subtitle: '+50% burst window opened!', score: 130, x: r.unit.x, z: r.unit.z, accent: '#f59e0b' });
    if (!unseen(r.unit)) {
      floatText(stage.scene, r.unit, '⚡ STAGGERED! +50% DMG', 'crit');
      view(r.unit)?.updateStatus();
      import('./render/cinematicFx.js').then((fx) => fx.spawnShockwave(stage, {
        x: r.unit.x, z: r.unit.z, y: 0.16 + liftAt(r.unit.x, r.unit.z), color: 0xf59e0b, maxRadius: 2.6,
      })).catch(() => {});
      triggerActionCam({ x: r.unit.x, z: r.unit.z, label: '⚡ STAGGER BREAK!', accent: '#f59e0b', slowMo: 0.36, holdMs: 520 });
    }
  });
  game.on('staggerRecover', (r) => {
    if (!unseen(r.unit)) {
      view(r.unit)?.updateStatus();
      hud.log(`<span class="monsters" data-unit="${r.unit.id}">${r.unit.name}</span> loses its turn recovering its poise.`, 'sys');
    }
  });
  game.on('overkill', (r) => {
    tacticalStats.overkills++;
    sfx.overkill();
    noteHighlight({ kind: 'overkill', icon: '💀', title: `OVERKILL CLEAVE · ${r.source.name}`, subtitle: r.spill ? `Cleaved ${r.roll?.total ?? 0} into ${r.spill.name}` : `+${r.overkill} excess dmg!`, score: 140 + (r.overkill ?? 0), x: r.target.x, z: r.target.z, accent: '#ff5c77' });
    if (!unseen(r.target)) triggerActionCam({ x: r.target.x, z: r.target.z, label: '💀 OVERKILL CLEAVE!', accent: '#ff5c77', slowMo: 0.38, holdMs: 460 });
    const spillNote = r.spill ? `, spilling <b>${r.roll.total}</b> dmg to ${r.spill.name}` : '';
    const strideNote = r.stride ? ', +10 ft stride' : '';
    hud.log(`<b class="heroes">${r.source.name}</b> unleashes an <b>Overkill Cleave</b> (+${r.overkill} overkill, +10 Momentum${strideNote}${spillNote})!`, 'sys');
    if (!unseen(r.target)) {
      floatText(stage.scene, r.target, '💥 OVERKILL!', 'crit');
      import('./render/cinematicFx.js').then((m) => m.spawnShockwave(stage, {
        x: r.target.x, z: r.target.z, y: 0.16 + liftAt(r.target.x, r.target.z),
        color: 0xff6b4a, maxRadius: 2.5,
      })).catch(() => {});
    }
    if (r.spill && !unseen(r.spill)) floatText(stage.scene, r.spill, `-${r.roll.total}`, 'dmg');
  });
  game.on('nemesisSlain', (r) => {
    const res = claimNemesisVengeance(r.nemesis.id);
    if (!res.ok) return;
    if (campaign) {
      campaign.gold = (campaign.gold ?? 0) + res.reward.gold;
      writeSave(campaign);
    }
    grantRuneshards(res.reward.shards);
    grantSeasonXp(res.reward.seasonXp);
    hud.log(`✦ <b>VENGEANCE CLAIMED!</b> ${r.nemesis.fullName} falls (+${res.reward.gold}g, +${res.reward.shards} Shards, +${res.reward.seasonXp} Season XP)!`, 'crit');
    if (!unseen(r.unit)) floatText(stage.scene, r.unit, '✦ AVENGED!', 'crit');
  });
  game.on('digest', (r) => {
    hud.logDigest(r);
    sfx.fireImpact();
    floatText(stage.scene, r.unit, `Acid −${r.damage}`, 'crit');
    anim.damageReaction(r.unit);
  });
  game.on('caltropStep', (r) => {
    if (unseen(r.unit)) { if (!r.success) hud.log('Someone yelps on the caltrops in the dark.', 'sys'); } else hud.logCaltropStep(r);
  });
  game.on('aflame', (r) => { // burning at the end of its turn (the save comes after)
    if (unseen(r.unit)) return;
    hud.logAflame(r);
    sfx.fireImpact();
    floatText(stage.scene, r.unit, `Burns −${r.damage}`, 'crit');
    anim.damageReaction(r.unit);
  });
  game.on('grapple', (r) => hud.logGrapple(r));
  game.on('struggle', (r) => { if (!unseen(r.unit)) hud.logStruggle(r); });
  game.on('snareSave', (r) => { // rules 13
    if (unseen(r.unit)) return;
    hud.logSnareSave(r);
    if (r.success) floatText(stage.scene, { x: r.unit.x, z: r.unit.z - 0.5 }, 'Breaks free', 'miss');
  });
  game.on('snare', (r) => hud.logSnare(r));
  game.on('roots', (r) => {
    if (unseen(r.unit)) return;
    hud.logRoots(r);
    floatText(stage.scene, r.unit, `Roots −${r.damage}`, 'crit');
    view(r.unit)?.updateHp();
  });
  game.on('harvest', (r) => {
    if (!r.healed) return;
    hud.log(`<span class="heroes" data-unit="${r.unit.id}">${r.unit.name}</span> drinks in the dying spark: <b class="heal">Grim Harvest +${r.healed} HP</b>.`);
    wait(400).then(() => { floatText(stage.scene, r.unit, `+${r.healed}`, 'heal'); view(r.unit)?.updateHp(); });
  });
  game.on('grappleEnd', (r) => {
    if (!unseen(r.unit)) hud.logGrappleEnd(r);
    view(r.unit)?.updateStatus();
  });
  game.on('stench', (r) => {
    hud.logStench(r);
    floatText(stage.scene, r.target, r.rider.success ? 'Resists the stench' : 'Gagging!', r.rider.success ? 'miss' : 'cond');
    view(r.target)?.updateStatus();
  });
  game.on('condition', (r) => {
    if (!unseen(r.unit)) hud.logCondition(r);
    if ((r.name === 'burning' || r.name === 'engulfed') && !r.on) view(r.unit)?.updateStatus(); // ended between turns
  });
  game.on('trapFound', (r) => pendingReveals.push(r));
  game.on('alert', (r) => pendingAlerts.push(r));
  game.on('revealed', (r) => pendingSpotted.push(r));
  // Rules 9: the gong, those who answer it, the fanatic's skeletons, the owl, secret doors and the prisoner.
  game.on('gong', (r) => {
    hud.logGong(r);
    sfx.gong();
    stage.shake(0.15, 500);
    board.strikeGong();
    floatText(stage.scene, { x: r.x, z: r.z - 0.5 }, 'GONG!', 'warn');
    keepAwake(1000);
  });
  game.on('arrive', (r) => {
    hud.logArrive(r);
    voices.learn(r.units);
    if (r.why === 'hold') sfx.raise();
    r.units.forEach((u, i) => enterView(stage.scene, addView(u), i * 140, awayFromHeroes(u)));
    hud.renderInitiative(game);
  });
  game.on('summon', (r) => {
    if (unseen(r.unit)) hud.log('Someone chants in the dark.', 'sys');
    else hud.logSummon(r);
    sfx.raise();
    if (inView(r.spawn)) raiseFx(stage.scene, r.spawn);
    addView(r.spawn).rise();
    hud.renderInitiative(game);
  });
  game.on('crumble', (r) => {
    hud.logCrumble(r);
    for (const u of r.called) wait(300).then(() => view(u)?.die());
  });
  game.on('owl', (r) => hud.logOwl(r));
  game.on('owlSwat', (r) => {
    hud.logOwlSwat(r);
    if (!r.hit) return;
    owls.get(r.master.id)?.vanish();
    owls.delete(r.master.id);
    floatText(stage.scene, { x: r.master.familiar.x, z: r.master.familiar.z - 0.5 }, 'Owl lost!', 'crit');
  });
  game.on('secret', (r) => {
    hud.logSecret(r);
    board.revealSecret(r.x, r.z);
    sfx.discover();
    floatText(stage.scene, { x: r.x, z: r.z - 0.5 }, 'Secret door!', 'spell');
  });
  game.on('captive', (r) => {
    hud.logCaptive(r);
    if (r.kind !== 'lost') return; // a freeing plays out in playFree (animate.js)
    board.removeProp(r.x, r.z);
    floatText(stage.scene, { x: r.x, z: r.z - 0.5 }, 'Dragged off!', 'crit');
  });
  // Rules 10: lair actions, climbing out of pits, Counterspell and Fog Cloud lifting.
  game.on('lair', (r) => {
    hud.logLair(r);
    const at = r.unit;
    board.lairShake(); // the torches gutter and dust comes down
    if (r.kind === 'quake' && at) board.gust(at, 5, 0.5); // the ground's shudder stirs the haze (gust.js)
    if (r.kind !== 'quake') stage.shake(0.12, 500);
    if (r.kind === 'hands') {
      sfx.necro();
      for (const s of r.saves) {
        floatText(stage.scene, s.unit, s.success ? 'Breaks free' : 'Grasped!', s.success ? 'miss' : 'cond');
        wait(50).then(() => view(s.unit)?.updateStatus());
      }
    } else if (r.kind === 'icefall') {
      sfx.fall();
      stage.shake(0.25, 500);
      for (const s of r.saves) {
        if (!unseen(s.unit)) {
          iceShardsFx(stage.scene, s.unit);
          floatText(stage.scene, s.unit, s.success ? `Save −${s.damage}` : `−${s.damage}`, 'crit');
        }
        wait(50).then(() => { const v = view(s.unit); v?.updateHp(); if (!s.unit.alive) v?.die(); });
      }
    } else if (r.kind === 'sandstorm') {
      sfx.whoosh(true);
      if (inView(at)) floatText(stage.scene, { x: at.x, z: at.z - 0.5 }, 'Sandstorm!', 'warn');
    } else {
      sfx.fall();
      stage.shake(0.3, 600);
      for (const s of r.saves) {
        floatText(stage.scene, s.unit, s.success ? 'Keeps footing' : 'Knocked prone!', s.success ? 'miss' : 'cond');
        wait(50).then(() => view(s.unit)?.updateStatus());
      }
    }
    keepAwake(800);
  });
  game.on('climb', (r) => {
    if (unseen(r.unit)) return;
    hud.logClimb(r);
    floatText(stage.scene, r.unit, r.success ? 'Climbs out' : 'Still in the pit', r.success ? 'spell' : 'miss');
    wait(50).then(() => view(r.unit)?.updateStatus());
  });
  game.on('counterspell', (r) => hud.logCounterspell(r));
  game.on('slip', (r) => { if (!unseen(r.unit)) hud.logSlip(r); });
  // Act six: breath weapons and their recharge.
  game.on('breath', (r) => {
    if (unseen(r.attacker)) hud.log('A blast of cold rolls out of the dark…', 'sys');
    else hud.logBreath(r);
  });
  game.on('recharged', (r) => { if (r.breath && !unseen(r.unit)) hud.logRecharged(r); });
  game.on('caveIn', (r) => hud.logCaveIn(r));
  // Rules 15: the room changes as the rounds go by (game.roomShifts).
  game.on('blaze', (r) => {
    hud.log('Spilled oil catches, and the fire spreads across the floor.', 'sys');
    sfx.fireImpact();
    const mid = r.tiles[Math.floor(r.tiles.length / 2)];
    if (inView(mid)) floatText(stage.scene, { x: mid.x, z: mid.z - 0.5 }, 'Fire spreads!', 'warn');
    board.gust(mid, 3, 0.4);
    keepAwake(800);
    raceFlames(game, board, r.tiles);
  });
  game.on('creak', (r) => {
    hud.log('Dust sifts from a cracked ceiling: it will come down next round.', 'sys');
    board.creak(r.ceilings); // grit and pebbles trickle down until it falls
    board.lairShake();
    for (const c of r.ceilings) if (inView(c)) floatText(stage.scene, { x: c.x, z: c.z - 0.5 }, 'Creaking…', 'warn');
    keepAwake(800);
  });
  game.on('collapse', (r) => { anim.caveIns(r.caveIns); });
  game.on('fog', (r) => {
    board.setFog(r.tiles);
    hud.log('The fog cloud thins away.', 'sys');
  });
  // A hold-out is won as a round begins, not on anyone's move.
  game.on('gameOver', (r) => {
    if (!r.held) return;
    hud.log(`The heroes held out to the end of round ${game.hold.rounds}!`, 'sys');
    const g = game;
    Promise.resolve().then(() => { if (game === g) checkGameOver(); });
  });

  frameParty();
  if (!resume) {
    if (game.hold) hud.log(`<b>Hold out</b> until the end of round ${game.hold.rounds}: the dead will keep coming.`, 'sys');
    if (game.captive) hud.log(`A <b>prisoner</b> is chained here. Free them (stand beside them: More → Free prisoner) before round ${game.captive.until + 1}, or they’re dragged off.`, 'sys');
    game.start();
    saveFight();
    if (game.scout === 'ambush') glimpse(game); // rules 15: the scout marks where they wait
    if (NODES[nodeId]?.boss) {
      import('./render/bossDrama.js').then((d) => d.showBossCard(nodeId)).catch(() => {});
    }
    refreshMinimap();
  } else if (game.over) {
    checkGameOver(); // saved on the victory banner
  } else {
    onTurnStart(game.current);
  }
}

/** Replay a saved fight on the new `game`. False if it didn't land where it was saved. */
function replaySaved(saved) {
  try {
    const r = replayFight(game, saved.log);
    // A co-op log or Chrono Hourglass rewind has no check, and may hold a turn's end that came after the fight was decided.
    if (saved.coop || saved._hourglass ? !r.ok && !game.over : !r.ok || r.check !== saved.check) return false;
    if (fight) {
      fight.log = [...saved.log];
      fight.check = r.check;
    }
    return true;
  } catch (err) {
    console.warn('Saved fight did not replay:', err);
    return false;
  }
}

/**
 * Grave mode, a hero dead for good (rules 2 on: out of death saves or massive damage): the body
 * turns to stone, a soul rises, and a candle is left burning by it. False when it isn't one.
 */
function graveDeath(unit, instant = false) {
  if (!campaign?.grave || game.rules < 2 || unit.team !== 'heroes' || unit.servant || unit.alive || unit.dying || unit.raised) return false;
  const v = view(unit);
  if (!v) return false;
  v.passAway({ instant }).then(() => board.graveCandle(unit.x, unit.z, unit.id.length % 2 ? 1 : -1));
  return true;
}

/** Draw a replayed fight as it stood: the dead, sprung traps, explored rooms, spirit weapons. */
function restoreBoard(saved) {
  board.explored = new Set(saved.explored);
  seenIds = new Set(saved.seen.map((i) => game.units[i]?.id).filter(Boolean));
  for (const v of views.values()) if (!v.unit.alive) v.restoreDead();
  for (const v of views.values()) if (!v.unit.alive) graveDeath(v.unit, true);
  for (const t of game.grid.traps.values()) {
    if (!t.revealed) continue;
    board.showTrap(t).then(() => t.sprung && board.retractTrap(t));
  }
  for (const u of game.units) {
    const w = u.alive && u.spiritWeapon;
    if (w) spiritWeapons.set(u.id, spiritWeapon(stage.scene, { x: w.x, z: w.z }));
  }
}

function isHeroTurn() {
  return game && !replay && !game.over && !camp.open && commanded(game.current) && (!coop || coopMine(game.current));
}

/** Is `u`'s turn played by commands: a hero's, or in Versus an aware monster's (replay.js aiTurn)? */
function commanded(u) {
  return !!u && !!game && !aiTurn(game, u);
}

/** Versus: does this device play the monsters? Then it sees the whole room, as the dungeon does. */
function dungeonSide() {
  return !!(game?.versus && coop && coop.fight?.versus === coop.link.you);
}

/** A party member, played by commands (rules 13: a Gravecaller's Bone Servant is on the heroes' side but acts on its own). */
function heroCommands(u) {
  return u?.team === 'heroes' && !u.servant;
}

/** The dungeon without anyone in it, behind the title screen. */
function showBackdrop() {
  stage.setBackdrop('title');
  board = new Board(new Grid(LEVELS[0].rows), stage);
  stage.setMood(moodFor(LEVELS[0].id));
  board.setThreatColors(settings.colorblind);
  stage.scene.add(board.group);
}

function syncStatus() {
  if (game?.rules >= 24) {
    game.syncFormations();
    const tethers = game.ritualTethers();
    if (tethers.length || stage._ritualTethers) {
      const visible = tethers.filter((t) => !unseen(t.caster) && !unseen(t.target));
      import('./render/cinematicFx.js').then((m) => m.syncRitualTethers(stage, visible, liftAt)).catch(() => {});
    }
  }
  flushAlerts();
  for (const v of views.values()) v.updateStatus();
}

const ALERT_TEXT = {
  sight: 'spots the party!',
  ally: 'is roused by a shout!',
  noise: 'hears the fighting!',
  hurt: 'is caught off guard!',
};

/** Monsters that just noticed the party: a "!" over each one in view, one log line. */
function flushAlerts() {
  for (const { unit, cause, by } of pendingSpotted) {
    if (unseen(unit)) continue; // a goblin found somewhere the party can't see
    const who = `<span class="${unit.team}" data-unit="${unit.id}">${unit.name}</span>`;
    if (cause === 'spotted' || cause === 'searched') {
      floatText(stage.scene, unit, cause === 'searched' ? 'Found!' : 'Spotted!', unit.team === 'heroes' ? 'warn' : 'spell');
      const finder = by && !unseen(by) ? `<span class="${by.team}" data-unit="${by.id}">${by.name}</span>` : 'Something';
      hud.log(`${finder} ${cause === 'searched' ? 'finds' : 'spots'} ${who} in the shadows!`, 'sys');
    } else if (unit.team === 'monsters' && cause === 'attack') {
      hud.log(`${who} strikes from hiding!`, 'sys');
    } else {
      hud.log(`${who} ${cause === 'hurt' ? 'is driven out of hiding' : 'steps out of hiding'}.`, 'sys');
    }
  }
  pendingSpotted = [];
  if (!pendingAlerts.length) return;
  let hidden = 0;
  for (const { unit, cause, wasAsleep } of pendingAlerts) {
    if (!unit.alive) continue; // killed by the blow that woke it: "falls" says it all
    if (unseen(unit)) {
      hidden++;
      continue;
    }
    if (cause !== 'hurt') view(unit)?.alertMark(cause === 'noise' ? '?' : '!');
    const text = wasAsleep && cause !== 'hurt' ? 'wakes with a start!' : ALERT_TEXT[cause];
    hud.log(`<span class="monsters" data-unit="${unit.id}">${unit.name}</span> ${text}`, 'sys');
  }
  if (hidden) hud.log('Somewhere in the dark, something stirs.', 'sys');
  if (pendingAlerts.some((a) => !unseen(a.unit) && a.cause !== 'hurt')) sfx.alert();
  pendingAlerts = [];
}

/** Shows traps a hero spotted, after their move has finished playing. */
function flushReveals() {
  for (const r of pendingReveals) {
    if (r.chest) {
      hud.logMimicFound(r);
      sfx.discover();
      floatText(stage.scene, r.chest, 'Teeth?!', 'warn');
      continue;
    }
    hud.logTrapFound(r);
    board.showTrap(r.trap);
    sfx.discover();
    floatText(stage.scene, r.trap, 'Trap!', 'warn');
  }
  pendingReveals = [];
}

async function onTurnStart(unit) {
  flushReveals();
  setPeek(null); // a new turn's view starts from here
  for (const v of views.values()) v.setActive(v.unit === unit);
  views.get(unit.id)?.unstick?.(); // its shafts are pulled as its turn begins
  if (unit.team === 'heroes') board?.setTorchShadow(torchShadows(), unit); // the torch by the hero casts
  if (!unseen(unit)) keepInView(unit);
  selected = null;
  controls.disarm();
  if (!unseen(unit)) announce(`${unit.name}’s turn${unit.team === 'heroes' ? '' : ' (enemy)'}`);
  syncStatus();
  hud.renderInitiative(game);
  refresh();
  if (replay) {
    const g = game;
    replayLabel();
    if (replay.stepTurn) { // "Next turn": stop at the one after
      replay.stepTurn = false;
      replay.paused = true;
      replayLabel();
    }
    await replayGate();
    if (game !== g) return;
    if (heroCommands(unit)) {
      hud.beginTurn(unit, () => false, true);
      await replayHeroTurn(unit);
    }
    else await runMonsterTurn(unit);
    return;
  }
  if (commanded(unit)) hud.beginTurn(unit, () => false, true); // open while they act
  if (coop && commanded(unit)) {
    await null; // the command that ended the last turn has its place in the log now (command)
    if (game?.current !== unit) return;
    coop.turn = { unit, since: Date.now() };
    // A friend's hero, or commands for ours already in (sent for it while this device lagged).
    const remote = !coopMine(unit) || coop.link.log.length > coop.at;
    const loop = remote ? coopRemoteTurn(unit) : null; // marks the turn as played from the relay
    coopTick(); // so its own check doesn't start a second loop
    if (loop && !await loop) return;
  }
  if (heroCommands(unit)) {
    sfx.turn();
    voices.bark(unit, 'turn'); // now and then
    saveFight(); // with the rooms seen so far
    if (game.has(unit, 'petrified')) hud.toast(`${unit.name} is stone: no move or action this turn.`);
    if (game.has(unit, 'paralyzed')) hud.toast(`${unit.name} is paralysed: no move or action this turn (a CON save next turn may end it).`);
    if (!debugAutoplay) {
      const chestInSight = [...game.grid.chests.keys()].some((k) => visible.has(k));
      const near = (t) => Math.max(Math.abs(t.x - unit.x), Math.abs(t.z - unit.z)) <= 1;
      const foes = game.enemiesOf(unit);
      tips.notice('heroTurn', {
        unit, chestInSight, touch: controls.touching,
        brazierNext: [...game.grid.props.values()].some((p) => p.kind === 'brazier' && !p.tipped && near(p)),
        leverNext: [...game.grid.props.values()].some((p) => p.kind === 'lever' && near(p)),
        waterInSight: [...game.grid.water].some((k) => visible.has(k)),
        chasmInSight: [...game.grid.chasms].some((k) => visible.has(k)),
        stairsInSight: [...game.grid.links.keys()].some((k) => visible.has(k)),
        cracksInSight: [...game.grid.cracks.keys()].some((k) => visible.has(k)),
        darkNear: [...game.dark].some((k) => visible.has(k)),
        edgeFoe: foes.find((f) => !unseen(f) && near(f) && !game.shoveProblem(unit, f, true) && game.pushTo(unit, f).fall),
        foeNext: foes.some((f) => !unseen(f) && near(f)),
        // Foes on the hunt but none in sight: a moment to Ready.
        foesComing: foes.length > 0 && foes.every((f) => unseen(f)) && foes.some((f) => !f.unaware),
        hurtAllyNext: game.alliesOf(unit).some((a) => near(a) && a.hp * 2 <= a.maxHp),
        dyingAlly: game.units.find((a) => a.team === 'heroes' && a.dying && !unseen(a)),
        paralysed: [unit, ...game.alliesOf(unit)].find((a) => game.has(a, 'paralyzed')),
        petrified: [unit, ...game.alliesOf(unit)].find((a) => game.has(a, 'petrified')),
        rules: game.rules,
      });
    }
  }
  if (!commanded(unit) || debugAutoplay) await runMonsterTurn(unit);
}

// --- threat zones: where the monsters in sight could strike next turn ------------------
const threats = createThreats({
  game: () => game, board: () => board, unseen, showing: () => isHeroTurn() && !busy, refresh,
});
const drawThreats = () => threats.draw();

// --- Items 1, 4, 6: Combat Tactical Dock (Duo Ultimate, Chrono Hourglass, Gambit Auto-Turn) ---
let hourglassUsed = false;
let autoTurning = false;
let fightBoot = null;
let tacticalDock = null;
let dockObserver = null;

function positionTacticalDock() {
  if (!tacticalDock || tacticalDock.hidden) return;
  const bar = document.getElementById('actionbar');
  const rect = bar?.getBoundingClientRect();
  if (rect && rect.height > 0) {
    tacticalDock.style.bottom = `${Math.max(12, Math.round(window.innerHeight - rect.top + 8))}px`;
  }
}

function ensureTacticalDock() {
  if (tacticalDock || typeof document === 'undefined') return tacticalDock;
  tacticalDock = document.createElement('div');
  tacticalDock.id = 'tactical-dock';
  tacticalDock.hidden = true;
  tacticalDock.setAttribute('aria-label', 'Tactical tools');
  tacticalDock.innerHTML = `
    <button id="limit-break-btn" type="button" class="tac-pill tac-duo" hidden></button>
    <button id="duo-btn" type="button" class="tac-pill tac-duo" hidden></button>
    <button id="lever-btn" type="button" class="tac-pill tac-hourglass" hidden>⚙ Pull Lever</button>
    <button id="hourglass-btn" type="button" class="tac-pill tac-hourglass" title="Rewind the last turn once per fight">⏳ Hourglass</button>
    <button id="auto-turn-btn" type="button" class="tac-pill tac-auto" title="Execute active hero's turn using FFXII Tactical Gambits">🤖 Auto-Turn</button>
  `;
  document.body.append(tacticalDock);
  window.addEventListener('resize', positionTacticalDock, { passive: true });
  const bar = document.getElementById('actionbar');
  if (bar && typeof ResizeObserver !== 'undefined') {
    dockObserver = new ResizeObserver(positionTacticalDock);
    dockObserver.observe(bar);
  }
  tacticalDock.querySelector('#limit-break-btn').addEventListener('click', triggerActiveLimitBreak);
  tacticalDock.querySelector('#duo-btn').addEventListener('click', triggerActiveDuo);
  tacticalDock.querySelector('#lever-btn').addEventListener('click', triggerDungeonLever);
  tacticalDock.querySelector('#hourglass-btn').addEventListener('click', rewindWithHourglass);
  tacticalDock.querySelector('#auto-turn-btn').addEventListener('click', runGambitAutoTurn);
  return tacticalDock;
}

function syncTacticalDock(forceHide = false) {
  if (typeof document === 'undefined') return;
  const dock = forceHide ? tacticalDock : ensureTacticalDock();
  if (!dock) return;
  if (forceHide || !game || game.over || replay || camp.open) {
    dock.hidden = true;
    return;
  }
  dock.hidden = false;
  const u = game.current;
  const heroTurn = isHeroTurn() && !busy && !autoTurning;
  const lbBtn = dock.querySelector('#limit-break-btn');
  const lb = heroTurn ? limitBreakFor(u) : null;
  if (lb && canUseLimitBreak(game, u)) {
    lbBtn.hidden = false;
    lbBtn.textContent = `${lb.icon} ${lb.name}`;
    lbBtn.title = `Class Limit Break (40% Momentum, once per fight): ${lb.desc}`;
  } else {
    lbBtn.hidden = true;
  }
  const levBtn = dock.querySelector('#lever-btn');
  if (heroTurn && game.lever && !game.lever.pulled && gridDistance(u, game.lever) <= 1) {
    levBtn.hidden = false;
    levBtn.title = 'Free tactical action: pull the dungeon lever to fire a hidden Dart Volley at nearby enemies';
  } else {
    levBtn.hidden = true;
  }
  const duoBtn = dock.querySelector('#duo-btn');
  const duos = heroTurn ? availableDuoUltimates(game, u) : [];
  if (duos.length) {
    const d = duos[0];
    duoBtn.hidden = false;
    duoBtn.textContent = `${d.tech.icon} ${d.tech.name}`;
    duoBtn.title = `Duo Ultimate with ${d.partner.name} (Rank ${d.rank}): ${d.tech.desc}`;
  } else {
    duoBtn.hidden = true;
  }
  const hgBtn = dock.querySelector('#hourglass-btn');
  const canRewind = heroTurn && !hourglassUsed && !coop && (record?.log?.length ?? 0) > 0 && !!fightBoot;
  hgBtn.disabled = !canRewind;
  hgBtn.textContent = hourglassUsed ? '⏳ Used' : '⏳ Hourglass';

  const autoBtn = dock.querySelector('#auto-turn-btn');
  autoBtn.disabled = !heroTurn || !!coop;
  autoBtn.classList.toggle('running', autoTurning);
  autoBtn.textContent = autoTurning ? '⚙ Running…' : '🤖 Auto-Turn';
  requestAnimationFrame(positionTacticalDock);
}

function triggerActiveLimitBreak() {
  if (!game || game.over || !isHeroTurn() || busy || autoTurning) return;
  const u = game.current;
  const res = executeLimitBreak(game, u);
  if (!res.ok) { hud.toast(res.reason); return; }
  const { lb, hits, healed, focal } = res;
  triggerRumble('duoUltimate');
  sfx.at(u, () => sfx.pactSeal());
  music.stinger('duo');
  voices.bark(u, 'cast');
  stage.punch(1.3, 460);
  stage.hitStop(75);
  import('./render/cinematicFx.js').then((fx) => {
    fx.spawnCastingSigil(stage, { x: u.x, z: u.z, color: 0xf6d068, radius: 1.0, duration: 780 });
    fx.spawnShockwave(stage, { x: focal.x, z: focal.z, color: 0xf59e0b, maxRadius: 3.8, duration: 600 });
  }).catch(() => {});
  hud.log(`${lb.icon} <b>LIMIT BREAK — ${lb.name}!</b> ${u.name} unleashes their signature technique!`, 'crit');
  floatText(stage.scene, u.x, 2.0, u.z, `${lb.icon} ${lb.name}!`, lb.accent);
  for (const h of hits) {
    floatText(stage.scene, h.unit.x, 1.6, h.unit.z, `-${h.damage}`, lb.accent);
    view(h.unit)?.sync(h.unit);
  }
  for (const hl of healed) {
    if (hl.amount > 0) floatText(stage.scene, hl.unit.x, 1.6, hl.unit.z, `+${hl.amount}`, 'heal');
    view(hl.unit)?.sync(hl.unit);
  }
  triggerActionCam({ x: focal.x, z: focal.z, label: `${lb.icon} ${lb.name}`, accent: lb.accent, slowMo: 0.34, holdMs: 580 });
  syncStatus();
  hud.renderInitiative(game);
  refresh();
  checkGameOver();
}

function triggerDungeonLever() {
  if (!game || game.over || !isHeroTurn() || busy || autoTurning) return;
  const res = game.pullDungeonLever(game.current);
  if (!res.ok) { hud.toast(res.reason); return; }
  syncStatus();
  hud.renderInitiative(game);
  refresh();
  checkGameOver();
}

function triggerActiveDuo() {
  if (!game || game.over || !isHeroTurn() || busy || autoTurning) return;
  const u = game.current;
  const duos = availableDuoUltimates(game, u);
  if (!duos.length) return;
  const { pair, tech, partner } = duos[0];
  const res = executeDuoUltimate(game, u, partner, pair);
  triggerRumble('duoUltimate');
  if (!res.ok) { hud.toast(res.reason); return; }
  sfx.at(u, () => sfx.pactSeal());
  music.stinger('duo');
  voices.bark(u, 'cast');
  stage.punch(1.35, 480);
  stage.hitStop(80);
  import('./render/cinematicFx.js').then((fx) => {
    fx.spawnCastingSigil(stage, { x: u.x, z: u.z, color: 0xf0cf7b, radius: 1.05, duration: 840 });
    fx.spawnShockwave(stage, { x: u.x, z: u.z, color: 0xff8a3d, maxRadius: 4.0, duration: 640 });
  }).catch(() => {});
  hud.log(`${tech.icon} <b>DUO ULTIMATE — ${tech.name}!</b> ${u.name} × ${partner.name} unleash their bond!`, 'crit');
  floatText(stage.scene, u.x, 2.0, u.z, `${tech.icon} ${tech.name}!`, tech.accent);
  floatText(stage.scene, partner.x, 1.9, partner.z, `💞 ${u.name}!`, '#f6e09a');
  for (const h of res.hits) {
    floatText(stage.scene, h.unit.x, 1.6, h.unit.z, `-${h.damage}`, tech.accent);
    view(h.unit)?.sync(h.unit);
  }
  for (const hl of res.healed) {
    if (hl.amount > 0) floatText(stage.scene, hl.unit.x, 1.6, hl.unit.z, `+${hl.amount}`, 'heal');
    view(hl.unit)?.sync(hl.unit);
  }
  triggerActionCam({ x: u.x, z: u.z, label: `${tech.icon} ${tech.name}`, accent: tech.accent, slowMo: 0.32, holdMs: 620 });
  syncStatus();
  hud.renderInitiative(game);
  refresh();
  checkGameOver();
}

function rewindWithHourglass() {
  if (!game || game.over || !isHeroTurn() || busy || autoTurning || hourglassUsed || coop || replay || !record?.log?.length || !fightBoot) return;
  let cut = record.log.length - 1;
  while (cut > 0 && record.log[cut - 1]?.type !== 'end') cut--;
  if (cut === record.log.length - 1 && cut > 0) {
    cut--;
    while (cut > 0 && record.log[cut - 1]?.type !== 'end') cut--;
  }
  const trimmed = record.log.slice(0, cut);
  startFight({ ...record, log: trimmed, _hourglass: true });
  sfx.discover();
  if (game?.current) {
    import('./render/cinematicFx.js').then((fx) => {
      fx.spawnShockwave(stage, { x: game.current.x, z: game.current.z, color: 0x60c8ff, maxRadius: 3.4, duration: 540 });
    }).catch(() => {});
    floatText(stage.scene, game.current.x, 1.9, game.current.z, '⏳ REWOUND', '#60c8ff');
  }
  hud.log('⏳ <b>Chrono Hourglass</b> turns back time to the previous turn!', 'sys');
  hud.toast('⏳ Chrono Hourglass turned! Rewound turn cleanly.', 'news');
  refresh();
}

async function runGambitAutoTurn() {
  if (!game || game.over || !isHeroTurn() || busy || autoTurning || coop || replay) return;
  const g = game;
  const u = game.current;
  autoTurning = true;
  syncTacticalDock();
  try {
    const gambits = loadGambits();
    for (let stepIdx = 0; stepIdx < 8; stepIdx++) {
      if (game !== g || game.over || !isHeroTurn() || game.current !== u) break;
      const step = chooseGambitStep(game, u, gambits, { unseen });
      if (!step || step.cmd.type === 'end') {
        endHeroTurn();
        break;
      }
      if (step.rule) hud.log(`⚙ <b>Gambit</b> [${step.rule.icon} ${step.rule.action}] → ${u.name}`, 'sys');
      const r = await heroCommand(step.cmd);
      if (!r?.ok || game !== g || game.over) break;
      await wait(120);
    }
    if (game === g && !game.over && isHeroTurn() && game.current === u && !busy) endHeroTurn();
  } finally {
    autoTurning = false;
    syncTacticalDock();
  }
}

// --- hover previews: the path, the odds, the blast (see preview.js) --------------------
const preview = createPreview({
  hud, unseen, isHeroTurn, threats,
  game: () => game, board: () => board, hovered: () => hovered, selected: () => selected,
  busy: () => busy, touching: () => controls.touching, view: (u) => view(u),
});
/** Redraw the highlights and the hint for the current hero, selection and hovered tile. */
const trajectoryArc = createTrajectoryArc(stage);
const aoeDome = createAoEDome(stage);
function refresh() {
  preview.refresh();
  syncTacticalDock();
  const u = game?.current;
  if (!u || !hovered || u.team !== 'heroes' || busy || game.over) {
    trajectoryArc.hide();
    aoeDome.hide();
    return;
  }
  const kind = selected?.kind;
  if (kind === 'push') {
    const foe = visibleUnitAt(hovered.x, hovered.z);
    if (foe && foe.team !== u.team && !game.shoveProblem(u, foe, true)) {
      const to = game.pushTo(u, foe);
      if (to) {
        trajectoryArc.show({ x: foe.x, z: foe.z }, { x: to.x, z: to.z }, to.fall ? 0xff4d4d : 0xf0cf7b);
        aoeDome.hide();
        return;
      }
    }
  }
  const isRangedAtk = kind === 'attack' && (selected.attack?.reach ?? 1) > 1;
  const isSpell = kind === 'spell';
  const isFlask = kind === 'action' && (selected.id === 'oil' || selected.id === 'fire');
  if (isRangedAtk || isSpell || isFlask) {
    const col = isFlask ? 0xff8a3d : isSpell ? 0x60c8ff : 0xf0cf7b;
    trajectoryArc.show({ x: u.x, z: u.z }, hovered, col);
    const sp = isSpell ? SPELLS[selected.id] : null;
    if (isFlask || (sp && (sp.radius || sp.area))) {
      const r = sp?.radius ? sp.radius + 0.5 : 1.5;
      aoeDome.show({ x: hovered.x, z: hovered.z, radius: r, color: isFlask ? 0xff7b29 : 0x60c8ff });
    } else {
      aoeDome.hide();
    }
  } else {
    trajectoryArc.hide();
    aoeDome.hide();
  }
}
/** The unit on a tile, unless it's a monster lurking out of sight. */
function visibleUnitAt(x, z) { return preview.visibleUnitAt(x, z); }
/** The unit (or corpse) a unit-targeted spell would hit on tile t. */
function spellTargetAt(t, s) { return preview.spellTargetAt(t, s); }

// --- a fight decided (results are animated in animate.js) -------------------------
/**
 * A won fight: the coins on the floor leap to the heroes while the camera rises over the room,
 * and the fight's map is inked on it (render/battleMap.js), before the banner.
 */
async function battleMapEnd(g) {
  const heroes = g.units.filter((u) => u.team === 'heroes' && u.alive);
  board.coins?.gather(heroes.map((u) => ({ x: u.x, z: u.z })));
  const walked = [...trails].filter(([, ws]) => ws.length);
  const points = [...walked.flatMap(([, ws]) => ws.flat()), ...kills, ...heroes];
  if (!walked.length && !kills.length) return;
  const view = camera.overview(points);
  overviewBack = view.back;
  stage.dom.classList.add('inked');
  await view.done;
  if (game !== g) return;
  await inkBattleMap(board, liftAt, {
    trails: walked.map(([u, walks]) => ({ color: u.color ?? CLASS_TRAIL[u.code] ?? 0xd9b45a, walks })),
    kills,
  });
  if (game === g) await wait(calm() ? 900 : 1700); // a moment to read it before the banner
}
/** Shows the end banner once the game is decided. Returns true if over. */
async function checkGameOver() {
  if (!game.over) return false;
  if (ended) return true;
  ended = true;
  tips.hide(); // a tip would sit on the end banner
  await wait(400);
  board.clearHighlights();
  hud.hint(''); // nor the preview's hint, while the last word is said
  drawThreats(); // the fight is over: no zones left
  if (replay) {
    await wait(600);
    if (!replay) return true;
    if (replay.link) { // a link's fight: stay at its end, where it can be played or left
      replay.over = true;
      replayLabel();
      return true;
    }
    endReplay();
    return true;
  }
  const g = game;
  if (anim.lastWords(game.over)) await wait(1400); // the last word, before the banner
  if (game !== g) return true;
  await anim.celebrate(game.over); // the winners cheer
  if (game !== g) return true;
  if (game.over === 'victory') await battleMapEnd(g);
  if (game !== g) return true;
  if (training) { // the yard settles nothing: the coach says the last word
    const won = game.over === 'victory';
    if (won) { sfx.victory(); music.stinger('victory'); } else { sfx.defeat(); music.stinger('defeat'); }
    const drill = training.drill;
    track(...lessonEvent(drill ? `drill-${drill}` : 'win', won ? 'won' : 'lost'));
    if (won && drill) markDrill(drill);
    hud.renderActionBar(game, { selected: null, busy: false });
    coach.finish(won, { onGo: leaveTraining, onAgain: () => { track(...lessonEvent(drill ? `drill-${drill}` : 'again', drill ? 'again' : 'done')); startTraining(); } });
    return true;
  }
  if (gauntlet) {
    const won = game.over === 'victory';
    if (won) { sfx.victory(); music.stinger('victory'); } else { sfx.defeat(); music.stinger('defeat'); }
    hud.renderActionBar(game, { selected: null, busy: false });
    const [gt, ui] = await Promise.all([import('./game/gauntlet.js'), import('./ui/gauntlet.js')]);
    const heroes = game.units.filter((u) => u.team === 'heroes' && !u.servant);
    const downed = game.blows.filter((b) => b.down && heroes.some((h) => h.id === b.to)).length;
    const dmgTaken = heroes.reduce((s, h) => s + Math.max(0, h.maxHp - Math.max(0, h.hp)), 0);
    gauntlet = gt.afterGauntletRoom(gauntlet, { won, rounds: game.round, downed, dmgTaken, party: game.exportParty() });
    if (won) {
      unlock('room', { game, node: nodeId, feats });
      grantRuneshards(15);
      grantSeasonXp(40);
    }
    if (gauntlet.phase === 'draft' && isSteamDemo() && gauntlet.cleared >= DEMO_GAUNTLET_MAX_ROOMS) {
      gt.clearGauntlet();
      ui.updateGauntletHud(null);
      gauntlet = null;
      import('./ui/demoWishlist.js').then(({ openDemoWishlistModal }) => {
        openDemoWishlistModal({ reason: 'gauntlet-cap' });
      }).catch(() => {});
      return true;
    }
    if (gauntlet.phase === 'draft') {
      gt.saveGauntlet(gauntlet);
      ui.updateGauntletHud(gauntlet);
      const showNextDraft = () => {
        ui.openGauntletDraft(gauntlet, {
          onPick: (card) => {
            if (card.kind === 'pact') sfx.pactSeal();
            else sfx.ui();
            gauntlet = gt.applyDraftPick(gauntlet, card);
            gt.saveGauntlet(gauntlet);
            campaign = { ...newCampaign('normal'), party: structuredClone(gauntlet.party), relics: [...gauntlet.relics], ...(gauntlet.overdrive && { tier: gauntlet.overdrive }) };
            nodeId = gauntlet.rooms[gauntlet.roomIndex];
            ui.updateGauntletHud(gauntlet);
            newGame();
          },
          onReroll: () => {
            sfx.ui();
            gauntlet = gt.rerollDraft(gauntlet);
            gt.saveGauntlet(gauntlet);
            showNextDraft();
          },
          onSandbox: (b) => openSandboxModal(b),
          onSpire: (b) => openSpireModal(b),
          onRaids: (b) => openRaidsModal(b),
          onCompanions: (b) => openCompanionsModal(b),
          onArtifactSets: (b) => openArtifactSetsModal(b),
          onProfiles: (b) => openProfilesModal(b),
          onSeasonPass: (b) => openSeasonPassModal(b),
          onLegends: (b) => openLegendsModal(b),
          onRace: (b) => openRaceModal(b),
          onAnalytics: (b) => openAnalyticsModal(b),
          onRuneforge: (b) => openRuneforgeModal(b),
          onBounties: (b) => openBountiesModal(b),
          onExpeditions: (b) => openExpeditionsModal(b),
          onTrials: (b) => openTrialsModal(b),
          onTalents: (b) => openTalentsModal(b),
          onCosmetics: (b) => openCosmeticsModal(b),
          onAbandon: () => {
            gt.clearGauntlet();
            gauntlet = null;
            ui.updateGauntletHud(null);
            backToTitle();
          },
          onLeaderboard: (btn) => later.onLeaderboard('gauntlet', btn),
        });
      };
      showNextDraft();
    } else {
      gt.clearGauntlet();
      ui.updateGauntletHud(null);
      const sc = gt.gauntletScore(gauntlet);
      gt.saveBestGauntlet({ score: sc.total, cleared: gauntlet.cleared, rounds: gauntlet.rounds, pacts: gauntlet.pacts.length });
      if (gauntlet.phase === 'won') {
        unlock('gauntlet', { run: gauntlet });
        import('./leaderboard.js').then(({ sendScore, loadCallsign }) => {
          sendScore({
            mode: 'gauntlet',
            period: weekKey(),
            name: loadCallsign(),
            rounds: gauntlet.rounds,
            downed: gauntlet.downed,
            dmgTaken: gauntlet.dmgTaken,
          });
        }).catch(() => {});
      }
      const variant = gauntlet.variant;
      const finished = gauntlet;
      ui.openGauntletSummary(finished, {
        onOverdrive: () => {
          sfx.pactSeal();
          gauntlet = gt.enterOverdrive(finished);
          gt.saveGauntlet(gauntlet);
          ui.updateGauntletHud(gauntlet);
          startGauntlet(null, false, variant);
        },
        onRestart: () => startGauntlet(null, true, variant),
        onTitle: () => backToTitle(),
        onLeaderboard: (btn) => later.onLeaderboard('gauntlet', btn),
      });
    }
    return true;
  }
  // Daily Shared 3-Room Dungeon progression & Wordle-style result card.
  if (activeDailyDungeon && !gauntlet) {
    const dd = activeDailyDungeon;
    dd.totalRounds += game.round;
    dd.assists += tacticalStats.assists;
    dd.wallBreaks += tacticalStats.wallBreaks;
    dd.overkills += tacticalStats.overkills;
    dd.combos += feats?.combos?.length ?? 0;
    const won = game.over === 'victory';
    if (won && dd.roomIndex + 1 < dd.plan.rooms.length) {
      dd.roomIndex++;
      // Carry living hero HP into next Daily room.
      for (const h of game.units.filter((u) => u.team === 'heroes' && !u.servant)) {
        if (campaign?.party?.[h.slot]) campaign.party[h.slot].hp = Math.max(1, h.hp);
      }
      sfx.victory();
      nodeId = dd.plan.rooms[dd.roomIndex].id;
      testSeed = dd.plan.seed + dd.roomIndex * 101;
      hud.toast(`Daily Room ${dd.roomIndex} cleared! Entering ${dd.plan.rooms[dd.roomIndex].name}…`);
      setTimeout(() => newGame(), 950);
      return true;
    }
    const roomsCleared = won ? dd.plan.rooms.length : dd.roomIndex;
    const heroes = game.units.filter((u) => u.team === 'heroes' && !u.servant);
    const totalMax = heroes.reduce((s, h) => s + h.maxHp, 0) || 1;
    const totalCur = heroes.reduce((s, h) => s + Math.max(0, h.hp), 0);
    const hpPct = Math.round((totalCur / totalMax) * 100);
    const score = scoreDailyDungeon({
      roomsCleared,
      totalRooms: dd.plan.rooms.length,
      totalRounds: dd.totalRounds,
      hpPct,
      assists: dd.assists,
      wallBreaks: dd.wallBreaks,
      overkills: dd.overkills,
      combos: dd.combos,
    });
    const runResult = {
      dateKey: dd.plan.dateKey,
      mutators: dd.plan.mutators,
      roomsCleared,
      totalRooms: dd.plan.rooms.length,
      totalRounds: dd.totalRounds,
      hpPct,
      score,
      assists: dd.assists,
      wallBreaks: dd.wallBreaks,
      overkills: dd.overkills,
      failed: !won,
    };
    recordDailyDungeonRun(runResult);
    activeDailyDungeon = null;
    import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
    if (won) { sfx.victory(); music.stinger('victory'); grantRuneshards(30); grantSeasonXp(150); }
    else { sfx.defeat(); music.stinger('defeat'); }
    openDailyDungeonModal(null, runResult);
    return true;
  }
  // Tactical Chess Puzzles ("Crypt Trial Chambers") settlement.
  if (activePuzzle && !gauntlet) {
    const pz = activePuzzle;
    const won = game.over === 'victory';
    const rounds = game.round;
    activePuzzle = null;
    activePuzzleLevel = null;
    activePuzzleApply = null;
    import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
    if (won) {
      sfx.victory();
      const { recordPuzzleSolve } = await import('./game/puzzles.js');
      const res = recordPuzzleSolve(pz.id, rounds, pz.par);
      if (res.newlySolved) {
        grantRuneshards(15);
        grantSeasonXp(60);
      }
      hud.toast(`${'★'.repeat(res.stars)} Trial #${pz.number} Cleared in ${rounds}t!${res.newlySolved ? ' (+15 Shards, +60 XP)' : ''}`, 'news');
    } else {
      sfx.defeat();
      hud.toast(`Trial failed — Hint: ${pz.hint}`);
    }
    openPuzzlesModal(null);
    return true;
  }
  // Community Dungeon Gallery clear-rate telemetry.
  if (activeCommunityMap) {
    const cm = activeCommunityMap;
    activeCommunityMap = null;
    import('./game/communityGallery.js').then((m) => m.reportCommunityMapResult(cm, game.over === 'victory')).catch(() => {});
  }
  // Rules 25: promote any monster that downed a hero or won the fight into a persistent Crypt Nemesis.
  if (game.rules >= 25 && !activeRaid && !activeGhost) {
    const promo = promoteNemesisFromFight(game);
    if (promo.promoted && promo.nemesis) {
      hud.log(`☠ <b>Nemesis Forged:</b> ${promo.nemesis.fullName} remembers your party!`, 'crit');
    }
  }
  // A co-op fight leaves nothing behind on this device but the bestiary's blows.
  const none = () => {};
  const store = coop ? { writeSave: none, clearSave: none, setWonRun: none, clearEndless: none } : { writeSave, clearSave, setWonRun, clearEndless };
  const end = settleFight({ game, nodeId, level: levelFor(nodeId), campaign, record, daily, challenge, saving, feats, store });
  campaign = end.campaign;
  import('./ui/synchro.js').then((m) => m.updateMomentumHud(null)).catch(() => {});
  {
    const heroesAll = game.units.filter((u) => u.team === 'heroes' && !u.servant);
    const downedCount = game.blows.filter((b) => b.down && heroesAll.some((h) => h.id === b.to)).length;
    const slainCodes = game.units.filter((u) => u.team === 'monsters' && !u.alive && !u.servant && !u.summoned).map((u) => u.code);
    recordBountyFight({
      dayStr: dayKey(),
      won: game.over === 'victory',
      rounds: game.round,
      downed: downedCount,
      combos: feats?.combos?.length ?? 0,
      shrines: game.shrinesUsed ?? 0,
      synchros: game.synchrosUsed ?? 0,
      slainCodes,
    });
    recordLegendFight(game);
  }
  if (game.over === 'victory') {
    grantRuneshards(activeRaid ? activeRaid.rewardShards : (activeSpire || activeGhost ? 25 : 15));
    grantSeasonXp(activeRaid ? 100 : activeGhost ? 75 : activeSpire ? 60 : 40);
    if (activeRaid) {
      recordRaidClear(activeRaid.id);
      activeRaid = null;
    }
    if (activeSpire) {
      const cleared = activeSpire.floor;
      recordSpireClear(cleared);
      import('./leaderboard.js').then(({ loadCallsign }) => {
        submitSpireFloor({ period: weekKey(), name: loadCallsign(), floor: cleared, rounds: game.round });
      }).catch(() => {});
      activeSpire = null;
    }
  }
  if (coop?.run) { // a run together: the loss counts toward it (as rebuildRun counts it)
    if (coop.run.phase === 'fight') coop.run.fightOver(game);
    campaign = coop.run.state;
    const ease = game.over === 'defeat' && easeOffer(campaign, nodeId);
    end.banner.ease = ease && { to: ease, name: DIFFICULTIES[ease].name, desc: DIFFICULTIES[ease].desc };
  }
  hud.renderActionBar(game, { selected: null, busy: false });
  if (game.over === 'victory') {
    sfx.victory();
    music.stinger('victory');
    stage.startVictoryOrbit?.();
    if (end.final) bannerSkull('laugh');
    if (!end.final) {
      board.lightStairs();
      setTimeout(() => sfx.stairs(), 900);
    }
  } else {
    sfx.defeat();
    music.stinger('defeat');
    bannerSkull('chatter');
  }
  hud.banner(game.over, end.banner);
  if (game.over === 'victory') {
    const hlObj = battleHighlights(game, feats);
    if (end.banner.summary) {
      end.banner.summary.combos = hlObj.combos;
      if (hlObj.mvp) {
        const m = end.banner.summary.heroes?.find((h) => h.name === hlObj.mvp.name);
        if (m) m.mvp = true;
      }
    }
    const hl = highlightsHtml(hlObj);
    const statsEl = document.getElementById('banner-stats');
    if (hl && statsEl) {
      statsEl.hidden = false;
      statsEl.insertAdjacentHTML('afterbegin', hl);
    }
    if (isSteamDemo() && nodeId === 'sanctum' && statsEl) {
      statsEl.hidden = false;
      const demoBanner = document.createElement('div');
      demoBanner.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(23,56,86,0.72);border:1px solid rgba(102,192,244,0.5);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#e6f5ff';
      demoBanner.innerHTML = '<span><strong>Act I Demo Cleared!</strong> Carry your warband into Acts II–VI in the full release.</span>'
        + '<button type="button" id="demo-act1-wishlist" style="padding:6px 12px;border-radius:8px;border:1px solid rgba(102,192,244,0.75);background:linear-gradient(135deg,#1b5c8c,#2d87c8);color:#fff;font-weight:700;cursor:pointer">★ Wishlist on Steam</button>';
      statsEl.appendChild(demoBanner);
      demoBanner.querySelector('#demo-act1-wishlist')?.addEventListener('click', (ev) => {
        import('./ui/demoWishlist.js').then(({ openDemoWishlistModal }) => {
          openDemoWishlistModal({ opener: ev.currentTarget, reason: 'act1-complete' });
        }).catch(() => {});
      });
    }
  }
  {
    const statsEl = document.getElementById('banner-stats');
    if (statsEl && record && !replay) {
      const snap = saveLastAnalytics(buildBattleAnalytics(game, feats));
      const review = analyzeFight(game, record, feats);
      statsEl.hidden = false;
      const box = document.createElement('div');
      box.className = 'tactical-review';
      box.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(18,16,28,0.75);border:1px solid rgba(240,207,123,0.28);text-align:left;font-size:12px;color:rgba(235,224,200,0.88)';
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;flex-wrap:wrap">`
        + `<strong style="color:#f0cf7b;font-family:var(--display,Cinzel,serif)">Tactical Breakdown · Turning Point: Round ${review.turningRound}</strong>`
        + `<span style="display:flex;gap:6px">`
        + `<button type="button" id="open-battle-analytics" style="padding:3px 9px;border-radius:6px;border:1px solid rgba(96,200,255,0.55);background:rgba(56,189,248,0.16);color:#cceeff;font-size:11.5px;font-weight:600;cursor:pointer">📊 Analytics</button>`
        + (record.log?.length ? `<button type="button" id="open-highlight-reel" style="padding:3px 9px;border-radius:6px;border:1px solid rgba(192,132,252,0.55);background:rgba(168,85,247,0.18);color:#f0ddff;font-size:11.5px;font-weight:600;cursor:pointer">🎬 Highlight Reel</button>` : '')
        + (record.log?.length ? `<button type="button" id="retry-turning-point" style="padding:3px 9px;border-radius:6px;border:1px solid rgba(240,207,123,0.55);background:rgba(240,207,123,0.16);color:#fff2cc;font-size:11.5px;font-weight:600;cursor:pointer">⚡ Retry From Round ${review.turningRound}</button>` : '')
        + `</span></div><ul style="margin:0;padding-left:16px;line-height:1.45">${review.tips.map((t) => `<li>${t}</li>`).join('')}</ul>`;
      statsEl.append(box);
      box.querySelector('#open-battle-analytics')?.addEventListener('click', (ev) => openAnalyticsModal(ev.currentTarget, snap));
      box.querySelector('#open-highlight-reel')?.addEventListener('click', (ev) => openHighlightReelFor(record, ev.currentTarget));
      box.querySelector('#retry-turning-point')?.addEventListener('click', () => {
        const idx = review.turningPointIndex;
        startReplay(record);
        setTimeout(() => {
          const scrub = document.getElementById('replay-scrub');
          if (scrub) {
            scrub.value = String(idx);
            scrub.dispatchEvent(new Event('change'));
          }
          document.getElementById('replay-fork')?.click();
        }, 350);
      });
    }
  }
  if (game.versus) versusBanner();
  if (coop) coopBanner(end.final);
  if (coop?.run) coopPull(); // camp steps that came in meanwhile
  if (end.banner.ease && !coop) track('ease-offered', { room: nodeId, difficulty: campaign.difficulty });
  return true;
}

// --- turns ------------------------------------------------------------------
/**
 * While the game is out of sight (another tab or app, a locked screen) or in photo mode,
 * monsters wait to take their turn, and their next step, until it's back, so the player sees
 * what they do. Null (no wait) while it shows.
 */
function whileAway() {
  const away = () => document.hidden || photo.active;
  if (!away()) return null;
  return new Promise((resolve) => {
    const back = () => {
      if (away()) return;
      document.removeEventListener('visibilitychange', back);
      setTimeout(resolve, 400); // a moment to take in the board first
    };
    document.addEventListener('visibilitychange', back);
    photo.onLeave(back);
  });
}

/**
 * Where each foe out of sight was last heard (unit id -> tile): an aware monster that moves or
 * strikes where no hero can see it leaves rings on its tile, until it's seen or it dies.
 * Drawn only: the rules never hear of it.
 */
const heard = new Map();
function drawHeard() {
  board?.heard.set([...heard.values()]);
  board?.eyes.set([...heard.values()]);
  keepAwake(100);
}

async function runMonsterTurn(unit) {
  const g = game; // a restart or level change mid-turn abandons this turn
  busy = true;
  refresh();
  // The monster-turn speed setting: everything plays faster until the turn is over.
  playback.rate = replay ? replayRate() : unit.team === 'monsters' ? SPEEDS[settings.speed] : 1;
  try {
    // Monsters out of sight act quickly: nothing to watch.
    const pace = (ms) => wait(unit.team === 'monsters' && (unseen(unit) || unit.unaware) ? ms / 4 : ms);
    await whileAway();
    if (game !== g) return;
    await view(unit)?.entered; // still coming on (render/entrance.js)
    if (game !== g) return;
    await pace(450);

    if (!heroCommands(unit)) hud.beginTurn(unit, () => unseen(unit));
    let acted = false;
    for (const { step, result } of monsterTurn(g, unit)) {
      if (result.ok) hud.turnNote(stepNote(step));
      if (result.ok && step.type !== 'end') acted = true;
      try {
        if (result.ok) await play(unit, step.type, result);
      } catch (err) {
        if (game === g) throw err;
        return; // the fight was left mid-animation (a replay exited to the title): nothing to finish
      }
      if (game !== g) return;
      syncStatus();
      hud.renderActionBar(game, { selected, busy });
      await pace(180);
      await replayGate();
      await whileAway();
      if (game !== g) return;
    }

    if (acted && unit.team === 'monsters' && unit.alive && unseen(unit)) {
      heard.set(unit.id, { ...tileOf(view(unit)), code: unit.code, undead: unit.undead, huge: unit.huge });
      drawHeard();
    }
    if (game !== g || await checkGameOver()) return;
    await pace(300);
    if (game !== g) return;
  } finally {
    playback.rate = replay ? replayRate() : 1;
    hud.endTurn();
  }
  busy = false;
  game.endTurn();
}

const STEP_VERBS = { dash: 'dashes', dodge: 'dodges', disengage: 'disengages', hide: 'hides', nimbleHide: 'hides',
  nimbleEscape: 'slips away', search: 'searches', aggressive: 'charges', potion: 'drinks a potion', ready: 'readies', delay: 'delays', coat: 'coats weapon' };

/** What a step (a monster's, or a hero's command) adds to its turn's line in the log (attacks add their own). */
function stepNote(step) {
  if (step.type === 'move') return 'moves';
  if (step.type === 'shove') return step.push ? 'pushes' : 'shoves';
  if (step.type === 'help') return 'helps';
  if (step.type === 'grapple') return 'grapples';
  if (step.type === 'feed') return step.thrown ? 'tosses a potion' : 'gives a potion';
  if (step.type === 'flask') return 'throws alchemist’s fire';
  if (step.type === 'caltrops') return 'spreads caltrops';
  if (step.type === 'torch') return step.spell ? 'casts Light' : 'throws a torch';
  if (step.type === 'smash') return 'smashes cover';
  if (step.type === 'bar') return 'bars a door';
  if (step.type === 'disarm') return 'works at a trap';
  if (step.type === 'chest') return 'opens a chest';
  if (step.type === 'brazier') return 'tips a brazier';
  if (step.type === 'lever') return 'pulls the lever';
  if (step.type === 'owl') return 'sends the owl';
  if (step.type === 'free') return 'frees the prisoner';
  if (step.type === 'spell') return `casts ${SPELLS[step.id]?.name ?? 'a spell'}`;
  if (step.type === 'action' || step.type === 'bonus') return STEP_VERBS[step.id] ?? ACTIONS[step.id]?.name.toLowerCase() ?? null;
  return null;
}

// A name in the combat log: hovering marks its figure's tile, clicking looks at it.
let spotTimer = 0;
hud.onLogName = (id, how) => {
  clearTimeout(spotTimer);
  const u = game?.units.find((x) => x.id === id);
  const shown = u?.alive && !unseen(u) && !hud.unknown?.(u);
  board?.spot.set(how !== 'leave' && shown ? [u] : []);
  keepAwake(100);
  if (how !== 'go' || !shown) return;
  lookAt(u.x, u.z, stage.camera.zoom);
  spotTimer = setTimeout(() => {
    board?.spot.clear();
    keepAwake(100);
  }, 1500);
};

// --- watching a finished fight again ------------------------------------------
const $replayBar = document.getElementById('replay-bar');
const replayRate = () => barRate(replay);
const replayGate = () => barGate(replay);
const replayLabel = () => barLabel(replay, game?.round ?? 0);
const replayPlay = (stepTurn = false) => barPlay(replay, game?.round ?? 0, stepTurn);

/**
 * Replay a fight from its record (seed and the commands given, see replay.js): the one that
 * just ended, from the end banner, or a past run's last fight, from the title (`fromTitle`).
 */
function startReplay(rec = record, { fromTitle = false, link = false } = {}) {
  if (!rec || replay || (!fromTitle && !game?.over)) return;
  sfx.ui();
  replay = { rec, log: rec.log, at: 0, finished: fromTitle ? null : game, fight, fromTitle, link, over: false, paused: false, speed: 0, stepTurn: false, wake: null };
  track('replay-watched', { from: link ? 'link' : fromTitle ? 'title' : 'banner', room: rec.node });
  $banner.hidden = true;
  tips.hide(); // nothing to do while watching
  document.body.classList.add('replaying');
  $replayBar.hidden = false;
  if (kitLoaded) return void startFight(null, rec);
  // From the title before the dungeon tiles are in (a #watch= link, say): wait for them.
  $loading.hidden = false;
  kit.then(() => {
    $loading.hidden = true;
    if (replay?.rec === rec && !game) startFight(null, rec);
  });
}

/** Past runs → Watch the last fight: the room's figures first, then the replay; Exit goes back to the title. */
function watchFromTitle(rec, { link = false } = {}) {
  if (replay || !NODES[rec.node]) return;
  camp.hide();
  nodeId = rec.node;
  const files = roomFiles(rec.node, rec.party);
  const ticket = ++fightTicket;
  $loading.hidden = modelsSettled(files);
  loadModels(files).then(() => {
    if (ticket !== fightTicket) return;
    $loading.hidden = true;
    startReplay(rec, { fromTitle: true, link });
  });
}

const links = createLinks({ hud, touch: () => controls.touching, watch: watchFromTitle, play: startChallenge, idle: () => !replay && !game });

/** Back to the end banner, with the real fight as it ended. */
function endReplay() {
  if (!replay) return;
  cancelAutoDirector();
  if (clipRecorder?.isRecording()) toggleClipRecording();
  const r = replay;
  replay = null;
  r.wake?.();
  playback.rate = 1;
  game = r.finished;
  fight = r.fight;
  ended = true;
  busy = false;
  document.body.classList.remove('replaying');
  $replayBar.hidden = true;
  if (r.link) links.clearHash(); // done with the link: a reload shows the title
  if (r.fromTitle) return backToTitle();
  hud.renderInitiative(game);
  syncStatus();
  $banner.hidden = false;
}

document.getElementById('watch').addEventListener('click', () => startReplay());
document.getElementById('ngplus').addEventListener('click', (ev) => campaign?.done && heirlooms.open(campaign, ev.currentTarget));
document.getElementById('copy-link').addEventListener('click', (ev) => links.copy(record, ev.currentTarget));
document.getElementById('copy-challenge').addEventListener('click', (ev) => links.copy(record, ev.currentTarget, 'play'));
// After a challenge: the fight it was made from, then back to this end screen.
document.getElementById('watch-theirs').addEventListener('click', () => challenge && startReplay(challenge.rec));
document.getElementById('replay-pause').addEventListener('click', () => replayPlay());
document.getElementById('replay-step').addEventListener('click', () => replayPlay(true));
document.getElementById('replay-speed').addEventListener('click', () => replaySpeed(replay, game?.round ?? 0, 1, true));
document.getElementById('replay-play').addEventListener('click', () => {
  if (!replay?.link) return;
  const { rec } = replay;
  endReplay(); // back to the title, then straight into the fight
  startChallenge(rec, { result: rec.result, rounds: rec.rounds });
});
document.getElementById('replay-exit').addEventListener('click', () => {
  sfx.ui();
  endReplay();
});

/** Lazily created WebM clip recorder & Auto-Director Highlight Reel runner. */
let clipRecorder = null;
let directorTicket = 0;

function cancelAutoDirector() {
  directorTicket++;
  import('./ui/highlightReel.js').then((u) => u.showDirectorCaption(null)).catch(() => {});
}

async function toggleClipRecording() {
  if (!clipRecorder) {
    const { createClipRecorder } = await import('./render/clipRecorder.js');
    clipRecorder = createClipRecorder({ stage, fps: 30 });
  }
  if (clipRecorder.isRecording()) {
    const res = await clipRecorder.stop({ download: true });
    setReplayRecording(false);
    if (res.ok) hud.toast(`🎬 Saved WebM clip (${res.sizeKb} KB, ${(res.durationMs / 1000).toFixed(1)}s)!`, 'news');
    return res;
  }
  const lvName = levelFor(replay?.rec?.node ?? nodeId)?.name ?? 'Crypt Skirmish';
  const started = clipRecorder.start({
    caption: lvName,
    sub: 'Replay Theater Capture',
    onTick: (secs) => setReplayRecording(true, secs),
  });
  if (!started.ok) {
    hud.toast(started.reason || 'Could not start video recording.');
    return started;
  }
  setReplayRecording(true, 0);
  hud.toast('⏺ Recording 30fps WebM clip… Click Stop when done!', 'news');
  return started;
}

function seekReplayTo(targetAt) {
  if (!replay || !game) return;
  const clamped = Math.max(0, Math.min(replay.log.length, targetAt | 0));
  replay.paused = true;
  replay.over = false;
  replay.at = clamped;
  const lv = levelFor(replay.rec.node);
  const rebuilt = new Game(lv, {
    party: replay.rec.party,
    difficulty: runDifficulty(replay.rec.difficulty, replay.rec.tier ?? 0),
    rng: seeded(replay.rec.seed),
    relics: replay.rec.relics ?? [],
    bonds: replay.rec.bonds ?? null,
    rules: replay.rec.rules ?? 1,
    scout: replay.rec.scout ?? null,
  });
  rebuilt.start();
  let i = 0;
  let guard = 0;
  while (i < clamped && !rebuilt.over && guard++ < 2500) {
    const u = rebuilt.current;
    if (aiTurn(rebuilt, u)) {
      for (const s of monsterTurn(rebuilt, u)) void s;
      rebuilt.endTurn();
      continue;
    }
    const cmd = replay.log[i++];
    if (!applyCommand(rebuilt, cmd)?.ok) break;
    if (cmd.type !== 'end' && cmd.type !== 'delay') heroFell(rebuilt, u);
  }
  game = rebuilt;
  for (const [id, v] of views) {
    const u = game.units.find((x) => x.id === id);
    if (u) v.sync(u);
  }
  hud.renderInitiative(game);
  syncStatus();
  replayLabel();
}

async function runAutoDirectorReel(rec, highlights, { recordWebm = false } = {}) {
  if (!rec || !highlights?.length) return;
  const ticket = ++directorTicket;
  if (!replay) {
    startReplay(rec);
    await wait(500);
  }
  if (ticket !== directorTicket || !replay) return;

  const ui = await import('./ui/highlightReel.js');
  if (recordWebm) {
    if (!clipRecorder) {
      const { createClipRecorder } = await import('./render/clipRecorder.js');
      clipRecorder = createClipRecorder({ stage, fps: 30 });
    }
    if (!clipRecorder.isRecording()) {
      const started = clipRecorder.start({
        caption: highlights[0].title,
        sub: `Highlight 1/${highlights.length} · Round ${highlights[0].round}`,
        onTick: (secs) => setReplayRecording(true, secs),
      });
      if (started.ok) setReplayRecording(true, 0);
      else hud.toast(started.reason || 'Recording unavailable — playing Auto-Director Reel instead.');
    }
  }

  for (let i = 0; i < highlights.length; i++) {
    if (ticket !== directorTicket || !replay) break;
    const h = highlights[i];
    seekReplayTo(Math.max(0, h.index - 1));
    const kicker = `HIGHLIGHT ${i + 1}/${highlights.length} · ROUND ${h.round}`;
    ui.showDirectorCaption({ kicker, title: `${h.icon} ${h.title}`, sub: h.subtitle, accent: h.accent });
    clipRecorder?.setCaption(`${h.icon} ${h.title}`, `${kicker} · ${h.subtitle}`);
    triggerActionCam({ x: h.x, z: h.z, label: `${h.icon} ${h.title}`, accent: h.accent, slowMo: 0.48, holdMs: 680 });
    if (replay.paused) replayPlay();
    await wait(2400);
  }

  if (ticket !== directorTicket) return;
  ui.showDirectorCaption(null);
  if (recordWebm && clipRecorder?.isRecording()) {
    const res = await clipRecorder.stop({ download: true });
    setReplayRecording(false);
    if (res.ok) hud.toast(`🎬 Exported Highlight Reel (${res.sizeKb} KB WebM)!`, 'news');
  } else if (replay) {
    hud.toast('🎬 Highlight Reel finished!');
  }
}

async function openHighlightReelFor(rec = replay?.rec ?? record, opener = null) {
  if (!rec) return;
  sfx.ui();
  const [{ extractHighlights }, { openHighlightReelModal }] = await Promise.all([
    import('./game/highlightReel.js'),
    import('./ui/highlightReel.js'),
  ]);
  const lv = levelFor(rec.node);
  const highlights = extractHighlights(rec, lv, { maxItems: 4 });
  openHighlightReelModal({
    opener,
    roomName: lv?.name ?? 'Crypt Skirmish',
    highlights,
    onJump: async (h) => {
      if (!replay) {
        startReplay(rec);
        await wait(450);
      }
      if (!replay) return;
      seekReplayTo(Math.max(0, h.index - 1));
      const { showDirectorCaption } = await import('./ui/highlightReel.js');
      showDirectorCaption({ kicker: `ROUND ${h.round}`, title: `${h.icon} ${h.title}`, sub: h.subtitle, accent: h.accent });
      triggerActionCam({ x: h.x, z: h.z, label: `${h.icon} ${h.title}`, accent: h.accent, slowMo: 0.48, holdMs: 650 });
      if (replay.paused) replayPlay();
      setTimeout(() => showDirectorCaption(null), 2600);
    },
    onPlayReel: (list) => runAutoDirectorReel(rec, list, { recordWebm: false }),
    onRecordReel: (list) => runAutoDirectorReel(rec, list, { recordWebm: true }),
  });
}

mountReplayTheater({
  onSeek: (targetAt) => {
    cancelAutoDirector();
    seekReplayTo(targetAt);
  },
  onReel: (btn) => openHighlightReelFor(replay?.rec ?? record, btn),
  onRecord: () => toggleClipRecording(),
  onFork: () => {
    if (!replay || !game || game.over) return;
    cancelAutoDirector();
    if (clipRecorder?.isRecording()) toggleClipRecording();
    sfx.pactSeal();
    const r = replay;
    replay = null;
    r.wake?.();
    playback.rate = 1;
    ended = false;
    busy = false;
    saving = false;
    document.body.classList.remove('replaying');
    $replayBar.hidden = true;
    hud.log('⚡ Forked from replay! You now have live tactical control from this exact turn.', 'info');
    hud.renderInitiative(game);
    syncStatus();
    refresh();
  },
});

let _lastHaloKey = '';
stage.tickers.add((_t, dt) => {
  if (weatherVfx) weatherVfx.tick(dt);
  if (companionVfx) companionVfx.tick(dt);
  if (turnHalo) {
    const cur = game?.current && !game.over ? game.current : null;
    const hKey = cur ? `${cur.id}:${cur.x},${cur.z}:${cur.alive}` : '';
    if (hKey !== _lastHaloKey) {
      _lastHaloKey = hKey;
      if (cur) turnHalo.focus(cur, liftAt(cur.x, cur.z));
      else turnHalo.focus(null);
    }
    turnHalo.tick(dt);
  }
  if (ambientLife) ambientLife.tick(dt);
});

/** A hero's turn as it was played: the commands the player gave, one after another. */
async function replayHeroTurn(unit) {
  const g = game;
  busy = true;
  refresh();
  playback.rate = replayRate();
  await wait(350);
  while (game === g && game.current === unit && !game.over) {
    const cmd = replay.log[replay.at++];
    const r = cmd ? applyCommand(game, cmd) : null;
    if (!r?.ok) return endReplay(); // the record ran out or went astray
    barProgress(replay);
    if (cmd.type === 'end' || cmd.type === 'delay') return; // the next turn has begun
    hud.turnNote(stepNote(cmd));
    try {
      await play(unit, cmd.type, r);
    } catch (err) {
      if (game === g) console.error(err); // else the replay was exited mid-animation
    }
    if (game !== g) return;
    syncStatus();
    if (await checkGameOver()) return;
    if (!unit.alive) {
      await wait(500);
      if (game !== g) return;
      heroFell(game, unit);
      return;
    }
    await wait(250);
    await replayGate();
  }
}

// --- co-op online (Play together): each device plays the fight from the relay's order ------
// Our own heroes' commands apply here at once and go to the relay with their place in the log
// (`command`); a friend's are played from the relay as they come (`coopRemoteTurn`), like a
// replay. If the relay refuses one of ours (someone was quicker, a takeover), this device
// rebuilds the fight from the relay's log. See src/coop.js and worker/src/room.js.
const TURN_MS = 90_000; // a hero's turn, then it ends on its own
const MONSTER_TURN_MS = 45_000; // Versus: a monster's (there are many), then the dungeon plays it
const TAKEOVER_MS = 15_000; // a player gone this long: the host plays their heroes
const GRACE_MS = 45_000; // past the turn's time: a friend ends it for a player whose device stalled
// (wide, as each device starts the clock when it gets there: monster turns play at each one's speed)

const lobby = new CoopLobby({
  onFight: (link, room) => startCoop(link, room),
  onLobby: () => {
    coop = null; // keep the room: back to its lobby, the title behind it
    backToTitle();
  },
  onRoom: (link, room) => coopRoom(link, room),
  onLeave: () => { if (coop) backToTitle(); },
  onStatus: () => coopTick(),
  onStale: (link, msg) => coopStale(msg),
  onCmd: () => coopPull(),
  onBeacon: (link, msg) => {
    if (!game || !board || !game.grid.inBounds(msg.x, msg.z)) return;
    sfx.ui();
    if (msg.emote) {
      const speaker = game.units.find((u) => u.alive && u.x === msg.x && u.z === msg.z) ?? null;
      if (speaker && view(speaker)) speak(view(speaker), msg.emote);
      hud.log(`💬 <b>${msg.name || speaker?.name || 'Ally'}</b>: "${msg.emote}"`, 'info');
    }
    import('./render/pings.js').then((m) => m.showPing(stage, msg, msg.emote ? null : floatText)).catch(() => {});
  },
});
lobby.bar.addEventListener('click', () => lobby.show(lobby.bar));

/** Is hero `u` played on this device (its seat is ours and the room is reachable)? */
function coopMine(u) {
  return coop.link.status === 'open' && !coop.link.watch && coopSeat(u) === coop.link.you;
}

/** Who plays `u`: a hero's seat, or in Versus the monsters' player. */
function coopSeat(u) {
  return u.team === 'monsters' ? coop.fight?.versus : coop.link.seat(u.slot);
}

// Pressing P during a co-op fight drops a tactical ping beacon on the hovered tile for all players.
document.addEventListener('keydown', (ev) => {
  if (ev.repeat || ev.key.toLowerCase() !== 'p' || !coop || coop.link.watch || !game || game.over || camp.open || !hovered) return;
  if (ev.target?.matches?.('input, textarea, select')) return;
  const foe = visibleUnitAt(hovered.x, hovered.z);
  const trap = game.grid.traps.get(key(hovered.x, hovered.z));
  const kind = foe && foe.team === 'monsters' ? 'focus' : (trap?.revealed && !trap.sprung) || game.grid.chasms.has(key(hovered.x, hovered.z)) ? 'warn' : 'move';
  coop.link.beacon(hovered.x, hovered.z, kind);
});

/** The host started a fight (or one was running when we joined): everyone plays it from its seed. */
function startCoop(link, room) {
  const f = room.fight;
  if ((f.rules ?? 1) > RULES || (!f.run && !levelOf(f.node))) {
    hud.toast('The host has a newer version of the game: reload this page to play with them.');
    lobby.show(null);
    return;
  }
  if (replay) endReplay();
  sfx.ui();
  camp.hide();
  $banner.hidden = true;
  saving = false;
  daily = null;
  challenge = null;
  track(...coopEvent(!!f.run, room.players?.length ?? 0, !!f.versus));
  if (f.run) lobby.remember(link.code); // a run's room, to come back to
  else if (lobby.savedRun() === link.code) lobby.remember(null); // this room holds no run now
  if (f.run) { // a whole run: built from the relay's log, camp steps and fights alike
    coop = { link, game: room.game, spec: f, run: null, fight: null, log: [], checks: [], at: 0, turn: null, remote: null, gone: new Map(), sent: 0, forced: -1, decided: -1 };
    coopRoom(link, room);
    coopLoadRun();
    return;
  }
  campaign = partyAt(newCampaign(f.difficulty, {}, f.classes ?? {}), f.level);
  nodeId = f.node;
  coop = { link, game: room.game, fight: f, log: [], checks: [], at: 0, turn: null, remote: null, gone: new Map(), sent: 0, forced: -1 };
  coopRoom(link, room);
  newGame(link.log.length ? coopResume() : null);
}

/**
 * A run together as the relay's log has it (on joining, or out of step): the camp, or the fight
 * in progress (or just decided) replayed and drawn as a restored fight.
 */
function coopLoadRun() {
  const c = coop;
  const b = rebuildRun(c.spec, c.link.log);
  if (!b.ok) { // can't happen unless the relay's log is broken
    hud.toast('The shared run couldn’t be rebuilt, so you left the room.');
    lobby.leave();
    return;
  }
  const same = c.fight && c.fight.n === b.run.fight?.n; // the fight on the board: keep what was explored
  Object.assign(c, { run: b.run, log: [...c.link.log], at: c.link.log.length, checks: [], remote: null, decided: -1 });
  campaign = c.run.state;
  if (c.run.phase === 'fight' || c.run.phase === 'after') {
    c.fight = { ...c.run.fight, rules: c.run.rules };
    nodeId = c.fight.node;
    camp.hide();
    tips.hide();
    shop.close();
    town.close();
    $banner.hidden = true;
    newGame({ seed: c.fight.seed, rules: c.run.rules, relics: fightRelics(campaign), log: [...c.run.cmds], coop: true, explored: same && board ? [...board.explored] : [], seen: [] });
  } else {
    c.fight = null;
    coopCamp(null);
  }
}

/** The camp in a run together (the board of the last fight, if any, behind it). */
function coopCamp(report) {
  nodeId = campaign.at;
  showCamp(report);
}

/** Apply the run's camp steps the relay has handed out, up to a fight (its commands go to the fight). */
function coopPull() {
  const c = coop;
  if (!c?.run) return;
  while (c.at < c.link.log.length && c.run.phase !== 'fight') {
    const cmd = c.link.log[c.at];
    c.log.push(cmd);
    c.at++;
    if (!isCampStep(cmd)) continue; // a turn's end that came after the fight was decided
    const r = c.run.step(cmd.act);
    if (!r.ok) continue; // two clicks at once: this one no longer fits (every device skips it)
    campaign = c.run.state;
    coopStepped(cmd.act, r);
  }
  coopDecide();
}

/** A camp step landed: draw what it did. */
function coopStepped([kind], r) {
  if (r.fight) { // the next fight (or this one again)
    if (kind === 'ease') hud.toast(`The rest of the run is played on ${DIFFICULTIES[campaign.difficulty].name}.`);
    coop.fight = { ...r.fight, rules: coop.run.rules };
    nodeId = r.fight.node;
    shop.close();
    town.close();
    camp.hide();
    tips.hide();
    $banner.hidden = true;
    sfx.ui();
    newGame();
    return;
  }
  if (kind === 'buy' || kind === 'sell' || kind === 'equip' || kind === 'unequip') sfx.chest();
  else if (kind === 'pick') sfx.levelUp();
  else if (kind === 'style' || kind === 'path') sfx.ui();
  if (['buy', 'sell', 'equip', 'unequip', 'pick', 'style', 'path', 'recruit'].includes(kind)) { // a player's own: the camp as it was
    camp.show(campaign);
    if (shop.isOpen) shop.draw();
    return;
  }
  if (kind === 'town') { // the village voted a stage up: the camp as it was, with the news
    sfx.chest();
    if (town.isOpen) town.draw();
    camp.show(campaign); // (marks the votes, the panel's too)
    town.news(r.report.built);
    hud.toast(`${TOWN[r.report.built].name} rebuilt.`);
    return;
  }
  if (kind === 'raise') { // the temple raised a fallen hero, by vote
    sfx.heal();
    camp.show(campaign);
    return hud.toast(`${heroName(r.report.raised, campaign.party[r.report.raised])} rises again.`);
  }
  if (kind === 'rest') sfx.heal();
  else if (kind === 'event' || kind === 'scene') sfx.discover();
  coopCamp(r.report);
  if (r.report?.levelUps?.length) setTimeout(() => sfx.levelUp(), 250);
}

/** Vote for a step of the run (the same vote again takes it back). */
function coopVote(key) {
  const { link } = coop;
  if (link.status !== 'open') return hud.toast(LOST_TEXT);
  sfx.ui();
  const mine = link.room?.votes?.[link.you];
  link.send({ t: 'vote', key: mine === key ? null : key });
}

/** A player's own step in a run (their heroes' gear, picks and style, or a trade): to the relay. */
function coopOwn(act, hero = null) {
  const c = coop;
  const who = hero && c.link.seat(hero);
  if (who && who !== c.link.you) {
    hud.toast(`${c.link.playerName(who)} plays ${campaign.party[hero]?.name ?? 'that hero'}: theirs to change.`);
    camp.show(campaign);
    return false;
  }
  if (c.link.status !== 'open') return hud.toast(LOST_TEXT), false;
  if (c.run.problem(act) || c.at !== c.link.log.length) return false;
  c.link.command({ type: 'camp', act }, c.at); // applied when the relay hands it back (coopPull)
  return false;
}

/**
 * The host settles the votes: a step most of the players here want, or, once everyone here has
 * voted, the one with the most votes (a tie goes the host's way). Sent once per place in the log.
 */
function coopDecide() {
  const c = coop;
  const { link } = c ?? {};
  // (Sent once a place; again after 4 s, in case it was lost on the way.)
  if (!c?.run || !link.host || link.status !== 'open' || c.run.phase === 'fight' || c.at !== link.log.length
    || (c.decided === c.at && Date.now() - c.decidedAt < 4000)) return;
  const votes = link.room?.votes ?? {};
  const here = link.room.players.filter((p) => p.on).map((p) => p.id);
  const count = new Map();
  for (const id of here) {
    const key = votes[id];
    const act = keyAct(key);
    if (act && !c.run.problem(act)) count.set(key, (count.get(key) ?? 0) + 1);
  }
  const voted = [...count.values()].reduce((a, b) => a + b, 0);
  let pick = [...count].find(([, n]) => n * 2 > here.length)?.[0];
  if (!pick && voted && voted === here.length) {
    const most = Math.max(...count.values());
    const top = [...count].filter(([, n]) => n === most).map(([k]) => k);
    pick = top.includes(votes[link.you]) ? votes[link.you] : top[0];
  }
  if (!pick) return;
  c.decided = c.at;
  c.decidedAt = Date.now();
  link.command({ type: 'camp', act: keyAct(pick), decided: true }, c.at);
}

/** Who voted for what, on the camp's ways on and the banner's buttons. */
function coopMarks() {
  const run = !!coop?.run;
  document.getElementById('camp-new').hidden = run; // leaving goes through the room
  const room = run && coop.link.room;
  const votes = room?.votes ?? {};
  const here = room ? room.players.filter((p) => p.on).length : 0;
  const mark = (b, key) => {
    const who = room ? Object.keys(votes).filter((id) => votes[id] === key) : [];
    b.classList.toggle('voted', who.includes(coop?.link.you));
    if (!who.length) {
      delete b.dataset.votes;
      b.removeAttribute('aria-description');
      return;
    }
    b.dataset.votes = `${who.length} of ${here}`;
    b.setAttribute('aria-description', `Votes: ${who.map((id) => coop.link.playerName(id)).join(', ')}`);
  };
  for (const b of document.querySelectorAll('[data-enter]')) mark(b, run ? voteKey(enterAct(campaign, b.dataset.enter)) : '');
  for (const b of document.querySelectorAll('[data-build]')) mark(b, run ? `town:${b.dataset.build}` : '');
  for (const b of document.querySelectorAll('[data-raise]')) mark(b, run ? `raise:${b.dataset.raise}` : '');
  for (const [id, key] of [['next', 'next'], ['restart', 'retry'], ['ease', 'ease'], ['to-map', 'camp']]) mark(document.getElementById(id), run ? key : '');
}

/** The fight as the relay has it, to replay: the seed and every command so far. */
function coopResume() {
  const log = [...coop.link.log];
  coop.log = [...log];
  coop.checks = [];
  coop.at = log.length;
  coop.remote = null;
  return { seed: coop.fight.seed, rules: coop.fight.rules ?? 1, log, coop: true, explored: board && game ? [...board.explored] : [], seen: [] };
}

/** Out of step with the relay: start the fight again from its log (drawn as a restored fight). */
function coopRebuild() {
  if (!coop) return;
  coop.rebuilds = (coop.rebuilds ?? 0) + 1;
  hud.toast('A friend’s move came first: the fight catches up.');
  if (coop.run) coopLoadRun();
  else newGame(coopResume());
  coop?.link.send({ t: 'ready' }); // the relay takes our commands again
}

/** Have we applied anything the relay doesn't have (in that place)? */
function coopAhead() {
  const theirs = coop.link.log;
  return coop.log.length > theirs.length || coop.log.some((c, i) => JSON.stringify(c) !== JSON.stringify(theirs[i]));
}

/** The relay refused a command of ours. */
function coopStale(msg) {
  if (!coop || msg.g !== coop.game) return;
  coop.decided = -1; // a decided step refused: the host may send it again
  if (coop.link.log.length < msg.at) return coop.link.resync(); // missed some: a fresh sync
  if (coopAhead()) coopRebuild();
  else coop.link.send({ t: 'ready' }); // a forced end that lost a race: nothing to undo here
}

/** The room changed: who's here (for takeovers), and after a reconnect, whether we're in step. */
function coopRoom(link, room) {
  if (!coop || room.game !== coop.game) return;
  const now = Date.now();
  for (const p of room.players) {
    if (p.on) coop.gone.delete(p.id);
    else if (!coop.gone.has(p.id)) coop.gone.set(p.id, now);
  }
  if (room.t === 'sync' && game && coopAhead()) coopRebuild();
  if (room.t === 'sync' && coop) coop.decided = -1;
  if (coop?.run) {
    coopPull(); // a reconnect may bring steps
    coopMarks();
  }
  coopTick();
}

/**
 * A hero's turn played from the relay: a friend's, or commands for ours that came in before this
 * device got here. True if the turn is ours to play now (the commands ran out, or it was handed
 * to us), false once it's over.
 */
async function coopRemoteTurn(unit) {
  const g = game;
  const c = coop;
  if (c.remote === unit) return false; // already being played
  c.remote = unit;
  busy = true;
  refresh();
  try {
    while (game === g && coop === c && game.current === unit && !game.over) {
      const cmd = await c.link.next(c.game, c.at, () => coopMine(unit) && c.link.log.length <= c.at);
      if (game !== g || coop !== c || game.current !== unit) return false;
      if (!cmd) {
        if (!coopMine(unit)) return false; // the room was left or the fight ended
        busy = false;
        refresh();
        return true;
      }
      if (isCampStep(cmd)) { // a camp step sent as the fight began: too late, skipped (as rebuildRun does)
        c.log.push(cmd);
        c.at++;
        continue;
      }
      c.log.push(cmd);
      c.at++;
      record?.log.push(cmd);
      if (cmd.type === 'end' || cmd.type === 'delay') busy = false; // the next turn starts inside applyCommand
      const r = applyCommand(game, cmd);
      if (!r?.ok) {
        coopRebuild();
        return false;
      }
      c.checks[c.at - 1] = fightCheck(game);
      if (cmd.type === 'end' || cmd.type === 'delay') return false;
      hud.turnNote(stepNote(cmd));
      try {
        await playCommand(unit, cmd, r);
      } catch (err) {
        if (game === g) console.error(err);
      }
      hud.releaseLog();
      if (game !== g) return false;
      syncStatus();
      if (await checkGameOver()) return false;
      if (!unit.alive) {
        await wait(500);
        if (game !== g) return false;
        busy = false;
        heroFell(game, unit);
        return false;
      }
      refresh();
    }
    return false;
  } finally {
    if (c.remote === unit) c.remote = null;
  }
}

/** Once a second in co-op: the line over the fight, the turn timer, the host's takeovers. */
function coopTick() {
  if (!coop) return lobby.status(null);
  const { link } = coop;
  const now = Date.now();
  // The host plays the heroes of anyone gone a while (they're handed back from the lobby).
  if (link.host && link.status === 'open' && now - coop.sent > 3000) {
    const seats = {};
    for (const s of HERO_SLOTS) {
      const who = link.seat(s);
      if (who !== link.you && !link.isOn(who) && now - (coop.gone.get(who) ?? now) > TAKEOVER_MS) seats[s] = link.you;
    }
    if (Object.keys(seats).length) {
      coop.sent = now;
      link.send({ t: 'seats', seats });
      hud.toast('A player dropped out: you play their heroes until they’re back.');
    }
  }
  const u = game?.current;
  // A hero's turn that went elsewhere (handed away, or played for us while we were gone): play
  // it from the relay. And one handed to us mid-turn is ours once the relay's commands run out.
  if (commanded(u) && link.status === 'open' && !game.over && !replay && !coop.remote && !busy
    && (!coopMine(u) || link.log.length > coop.at)) coopRemoteTurn(u);
  // Versus: the monsters' player gone a while, the host's device lets the dungeon play their turns.
  const ghost = game?.versus && commanded(u) && u.team === 'monsters' ? coop.fight.versus : null;
  if (ghost && link.host && ghost !== link.you && !link.isOn(ghost) && now - (coop.gone.get(ghost) ?? now) > TAKEOVER_MS
    && link.status === 'open' && !game.over && coop.remote === u && link.log.length === coop.at && coop.forced !== coop.at) {
    coop.forced = coop.at;
    link.command({ type: coop.log[coop.at - 1]?.type === 'auto' ? 'end' : 'auto' }, coop.at);
  }
  coopDecide();
  let text;
  if (link.status !== 'open') text = LOST_TEXT;
  else if (coop.run && coop.run.phase !== 'fight') { // at camp or after a fight: the votes
    const here = link.room.players.filter((p) => p.on);
    const fits = (key) => keyAct(key) && !coop.run.problem(keyAct(key)); // (a late click's vote doesn't)
    const voted = here.filter((p) => fits(link.room.votes?.[p.id])).length;
    text = `${link.code} · ${voted ? `${voted} of ${here.length} voted` : 'time to vote'}`;
  } else if (!game || game.over) text = `Room ${link.code}`;
  else if (u?.servant) text = `${u.name}’s turn`;
  else if (!commanded(u)) text = 'The monsters’ turn';
  else {
    const who = coopSeat(u);
    const since = coop.turn?.unit === u ? coop.turn.since : now;
    const left = Math.max(0, (u.team === 'monsters' ? MONSTER_TURN_MS : TURN_MS) - (now - since));
    const secs = Math.ceil(left / 1000);
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const mine = who === link.you;
    text = `${u.name}: ${mine ? 'your turn' : `${link.playerName(who)}’s turn${link.isOn(who) ? '' : ' (away)'}`} · ${clock}`;
    if (mine && !left && isHeroTurn() && !busy) {
      hud.toast(`Time’s up: ${u.name}’s turn ends.`);
      if (u.team === 'monsters') dungeonPass(); // the dungeon finishes it
      else endHeroTurn();
    } else if (!mine && now - since > TURN_MS + GRACE_MS && coop.remote === u
      && link.log.length === coop.at && coop.forced !== coop.at) {
      // Their device stalled (or they walked off mid-throw): any friend ends the turn for them.
      // The relay takes the first; the others are refused and carry on (coopStale).
      coop.forced = coop.at;
      link.command({ type: 'end' }, coop.at);
    }
  }
  lobby.status(text, !game || !!game.over || (!!coop.run && coop.run.phase !== 'fight'));
}
setInterval(coopTick, 1000);
document.addEventListener('grave-drawn', () => coop?.run && coopMarks()); // the fallen's Raise buttons come late (ui/grave.js)

/** Versus: the banner says which side won, to each player from their side. */
function versusBanner() {
  const party = game.over === 'victory';
  if (coop.link.host && !game.versusTracked) { // one count a match, from the host's device
    game.versusTracked = true;
    track(...versusEndEvent(coop.fight.node, party ? 'party' : 'dungeon', game.round));
  }
  const dungeon = dungeonSide();
  const rounds = `${game.round} round${game.round === 1 ? '' : 's'}`;
  const who = coop.link.playerName(coop.fight.versus);
  document.getElementById('banner-title').textContent = dungeon ? party ? 'Your room falls' : 'The dungeon wins' : party ? 'The party wins' : 'The dungeon wins';
  if (dungeon) { // the party's XP and finds aren't the dungeon's; its blows are the party's wounds
    document.getElementById('banner-spoils')?.setAttribute('hidden', '');
    document.querySelector('#banner-tiles .tile-xp')?.remove();
    const label = (cls, text) => { const dt = document.querySelector(`#banner-tiles .tile-${cls} dt`); if (dt) dt.textContent = text; };
    label('dealt', 'Taken');
    label('took', 'Dealt');
  }
  document.getElementById('banner-text').textContent = dungeon
    ? party ? `The party cleared your room in ${rounds}. Set the next trap better.` : `Your monsters brought the party down in ${rounds}.`
    : party ? `You beat ${who}’s monsters in ${rounds}.` : `${who}’s monsters brought the party down in ${rounds}.`;
}

/** The end banner in co-op: the host plays again or goes back to the lobby; the others can leave. */
function coopBanner(final) {
  const host = coop.link.host;
  if (coop.run && coop.run.phase !== 'done' && !(final && game.over === 'victory')) { // a run goes on, by vote
    const won = game.over === 'victory';
    for (const id of ['watch', 'ngplus']) document.getElementById(id).hidden = true;
    document.getElementById('next').hidden = !won;
    const again = document.getElementById('restart');
    again.hidden = won;
    again.textContent = 'Try again';
    const out = document.getElementById('to-map');
    out.hidden = won;
    out.textContent = 'Back to camp';
    hud.toast('Vote on what comes next: the host’s device settles it.');
    coopMarks();
    return;
  }
  for (const id of ['next', 'ease', 'watch', 'ngplus']) document.getElementById(id).hidden = true;
  const again = document.getElementById('restart');
  again.hidden = !host || !!coop.run; // a won run: back to the lobby for another
  again.textContent = 'Play again';
  const out = document.getElementById('to-map');
  out.hidden = false;
  out.textContent = host ? 'Back to the lobby' : 'Leave the room';
}

function endHeroTurn() {
  if (!isHeroTurn() || busy) return;
  command({ type: 'end' });
}

/** A command's animation: an `auto` (Versus) plays the AI's steps one after another. */
async function playCommand(unit, cmd, r) {
  if (cmd.type !== 'auto') return play(unit, cmd.type, r);
  const g = game;
  for (const { step, result } of r.steps) {
    if (!result.ok) continue;
    hud.turnNote(stepNote(step));
    await play(unit, step.type, result);
    if (game !== g) return;
    syncStatus();
    await wait(180);
  }
}

/** Versus: the dungeon plays the rest of this monster's turn, then ends it (a pass, or time's up). */
async function dungeonPass() {
  if (!isHeroTurn() || busy || game.current.team !== 'monsters') return;
  const u = game.current;
  const r = await heroCommand({ type: 'auto' });
  if (r?.ok && game?.current === u && !game.over && !busy) endHeroTurn();
}

/**
 * The player's command for the hero whose turn it is: resolve it, save it, then play it
 * back with input locked. Every hero action goes through here (see replay.js).
 */
async function heroCommand(cmd) {
  const u = game.current;
  const known = { explored: board.explored.size, seen: seenIds.size };
  const r = command(cmd);
  if (!r.ok) {
    hud.toast(r.reason);
    return r;
  }
  if (training) for (const id of coach.acted(cmd)) track(...lessonEvent(training.drill ? `${training.drill}-${id}` : id, 'done'));
  hud.turnNote(stepNote(cmd));
  const g = game;
  busy = true;
  selected = null;
  hovered = null;
  refresh();
  try {
    await playCommand(u, cmd, r);
  } catch (err) {
    // A broken animation must never leave the controls locked: the rules already applied.
    console.error(err);
  }
  hud.releaseLog(); // in case the throw never came (nothing held: no-op)
  if (game !== g) return r;
  syncStatus();
  if (await checkGameOver()) return r;
  if (!u.alive) {
    // Cut down by an opportunity attack mid-move: input stays locked until the turn passes.
    await wait(500);
    if (game !== g) return r;
    busy = false;
    heroFell(game, u);
    return r;
  }
  // A move that rolled nothing and showed nothing new can be taken back (the view settles first).
  if (r.undo && !coop) { // not in co-op: the friends have seen it
    await new Promise(requestAnimationFrame);
    if (game !== g) return r;
    if (board.explored.size === known.explored && seenIds.size === known.seen && game.current === u) setUndo({ undo: r.undo, unit: u });
  }
  busy = false;
  refresh();
  if (game.current === u && !game.over && cmd.type !== 'end') tips.notice('acted', { unit: u, cmd, touch: controls.touching });
  return r;
}

function setUndo(state) {
  undoState = state;
  hud.canUndo = !!state;
}

/** Take back the last move: the hero walks back, and the save forgets it. */
async function undoMove() {
  if (!isHeroTurn() || busy || !undoState) return;
  const { undo, unit } = undoState;
  setUndo(null);
  if (!game.undoMove(undo)) {
    refresh();
    return;
  }
  sfx.ui();
  record?.log.pop();
  trails.get(unit)?.pop(); // the walk taken back leaves the fight's map too
  if (fight) {
    fight.log.pop();
    fight.check = fightCheck(game);
    saveFight();
  }
  const g = game;
  busy = true;
  selected = null;
  hovered = null;
  refresh();
  await view(unit).moveAlong([...undo.path].reverse());
  if (game !== g) return;
  hud.log(`<span class="heroes" data-unit="${unit.id}">${unit.name}</span> takes the move back.`, 'sys');
  busy = false;
  refresh();
}

/** Resolve a command and add it to the fight's save. */
function command(cmd) {
  setUndo(null); // anything else the hero does settles the move before it
  const r = applyCommand(game, cmd);
  if (r.ok) record?.log.push(cmd);
  if (r.ok && coop) { // to the relay, for its place in the shared log
    coop.log.push(cmd);
    coop.checks[coop.at] = fightCheck(game); // where it left the fight, to compare devices (tests)
    coop.link.command(cmd, coop.at++);
  }
  if (r.ok && fight) {
    fight.log.push(cmd);
    fight.check = fightCheck(game);
    saveFight();
  }
  return r;
}

function choose(choice) {
  if (!isHeroTurn() || busy) return;
  sfx.ui();
  const u = game.current;
  if (choice.kind === 'delay') {
    const r = command({ type: 'delay' });
    if (!r.ok) hud.toast(r.reason);
    else refresh();
    return;
  }
  if (choice.kind === 'coat') {
    heroCommand({ type: 'coat', id: choice.id });
    return;
  }
  if (choice.kind === 'action') {
    heroCommand({ type: 'action', id: choice.id });
    return;
  }
  if (choice.kind === 'readyAttack') { // Ready, then the attack to hold
    selected = null;
    heroCommand({ type: 'action', id: 'ready', attack: choice.attack });
    return;
  }
  if (choice.kind === 'readySpell') { // or a spell, its slot spent now
    selected = null;
    heroCommand({ type: 'action', id: 'ready', spell: choice.id });
    return;
  }
  if (choice.kind === 'dungeon') { // Versus: the AI plays the rest of this monster's turn
    selected = null;
    dungeonPass();
    return;
  }
  if (choice.kind === 'smite') {
    const r = command({ type: 'smite' });
    if (r.ok) hud.logSmiteArmed(u, r.armed);
    else hud.toast(r.reason);
    refresh();
    return;
  }
  if (choice.kind === 'rebuke') {
    const r = command({ type: 'rebuke' });
    if (r.ok) {
      hud.logRebukeArmed(u, r.armed);
      view(u)?.updateStatus();
    } else hud.toast(r.reason);
    refresh();
    return;
  }
  if (choice.kind === 'spell' && SPELLS[choice.id].targeting === 'self') {
    heroCommand({ type: 'spell', id: choice.id, ...(choice.scroll && { scroll: choice.scroll }) });
    return;
  }
  const same = selected?.kind === choice.kind
    && (choice.kind === 'attack' ? selected.attack === choice.attack : selected.id === choice.id && selected.scroll === choice.scroll);
  selected = same ? null : choice;
  controls.disarm();
  if (controls.touching) hovered = null; // aim afresh: a tap from before must not cast at once
  refresh();
}

// --- input ----------------------------------------------------------------
// Mouse, touch and keyboard (see controls.js).
const controls = createControls({
  stage, hud, threats, helpBox, camp,
  game: () => game, board: () => board, views: () => views, busy: () => busy, replay: () => replay,
  hovered: () => hovered, setHovered: (t) => { hovered = t; },
  selected: () => selected, setSelected: (s) => { selected = s; },
  isHeroTurn, refresh, heroCommand, endHeroTurn, undoMove, endReplay, keepInView, peekFloor, turnView,
  toggleSound, toggleMusic, visibleUnitAt, spellTargetAt, photo: () => photo.active,
});
// A gamepad drives the same cursor and keys, and moves focus in the menus (gamepad.js).
createGamepad({ hud, hovered: () => hovered, onBoard: () => !!game && !!board && !camp.open });
// Photo mode (P): no HUD, a free camera and Save image. Monster turns wait for it (whileAway).
const photo = createPhotoMode(stage, {
  canEnter: () => !!game && !!board && !camp.open && document.getElementById('title').hidden,
  board: () => board,
  views: () => views,
  focus: () => { // the figure whose turn it is, if it can be seen (a hidden one stays hidden)
    const c = game?.current;
    return c?.alive && visibleUnitAt(c.x, c.z) === c ? c : null;
  },
  touch: () => hud.touch,
});
/** ?victory: the won-campaign screen for a made-up run (see debug.js). Nothing is saved or recorded. */
function showSampleVictory() {
  saving = false;
  hud.banner(...sampleVictory(location.search));
  bannerSkull('laugh');
}

// ?level=3 jumps straight into a room with a fresh party (handy for testing); &party=5 sets
// the heroes' level, &paladin swaps the Fighter for a Paladin, &warlock the Wizard for a
// Warlock and &ranger the Rogue for a Ranger.
// The title waits only for the dungeon tiles (~0.25 MB compressed); the .glb figures
// follow, the next room's first, and a fight waits only for its own. Any that fail fall
// back to the built-in miniatures.
// #boot (inline in index.html) covers the page until the title is up.
const $boot = document.getElementById('boot');
function bootProgress(done, total) {
  if (!$boot) return;
  $boot.querySelector('.boot-fill').style.width = `${Math.round(10 + (90 * done) / total)}%`;
  $boot.querySelector('.boot-status').textContent = `Laying the crypt stones… ${done}/${total}`;
}
// The title is plain HTML over a backdrop room, so it shows as soon as the code is here; the
// dungeon tiles (~600 kB) follow, the backdrop is rebuilt from them, and fights wait for
// them (see newGame and startReplay). Only ?level= waits behind the boot screen.
let kitLoaded = false;
const kit = preloadDungeon(bootProgress).then(() => { kitLoaded = true; });
// The stand-in blocks stay hidden (#stage starts .veiled in index.html), so the crypt fades in
// once, finished.
showBackdrop();
kit.then(() => {
  if (!game) {
    stage.scene.remove(board.group);
    board.dispose();
    showBackdrop();
  }
  requestAnimationFrame(() => {
    document.getElementById('stage').classList.remove('veiled');
    stage.refresh();
  });
});
const levelParam = Number(new URLSearchParams(location.search).get('level'));
if (levelParam >= 1 && levelParam <= LEVELS.length) {
  kit.then(() => {
    saving = false;
    const q = new URLSearchParams(location.search);
    const d = q.get('difficulty'); // e.g. &difficulty=hard
    campaign = partyAt(newCampaign(DIFFICULTIES[d] ? d : 'normal', {}, { ...(q.has('paladin') && { F: 'P' }), ...(q.has('warlock') && { W: 'K' }), ...(q.has('ranger') && { R: 'A' }), ...(q.has('bard') && { C: 'B' }), ...(q.has('barbarian') && { F: 'Z' }), ...(q.has('sorcerer') && { W: 'S' }), ...(q.has('monk') && { R: 'M' }), ...(q.has('druid') && { C: 'D' }) }), Number(q.get('party')));
    if (q.has('paths')) for (const code of Object.keys(campaign.party)) campaign = choosePath(campaign, code, PATH_CLASSES[classOf(code, campaign.party[code])] ?? null); // every hero on its second path
    campaign.tier = Math.max(0, Math.min(99, Math.floor(Number(q.get('tier')) || 0))); // &tier=2: New Game+
    campaign.relics = cleanRelics((q.get('relics') ?? '').split(',')); // &relics=veil,horn
    nodeId = LEVELS[levelParam - 1].id;
    newGame();
    loadModels(roomFiles(nodeId, campaign.party)).then(() => loadModels(allFiles())); // this room first
    hideBoot();
  });
} else {
  if (new URLSearchParams(location.search).has('victory')) {
    showSampleVictory();
  } else {
    const save = loadSave(); // the title is up already (boot.js)
    links.open(location.hash); // a #watch= replay or #play= challenge
    const m = location.hash.match(/^#coop=([A-Za-z0-9]{6})(:watch)?$/); // an invite or watch link to a co-op room
    if (m) {
      history.replaceState(null, '', location.pathname + location.search);
      lobby.show(null, m[1].toUpperCase(), { watch: !!m[2] });
    }
    // While the title is up, once its skull is in (at most 6 s: on mobile data the two would
    // share the line and the skull would come last): the figures for the room the player is
    // most likely to enter next (the saved fight, the rooms open from the saved camp, or the
    // first room), then every other model. A fight started sooner asks for its own at once.
    let next = [START_NODE];
    if (save?.fight) next = [save.fight.node];
    else if (save) next = choices(save).filter((id) => NODES[id].kind === 'fight');
    const first = [...new Set(next.flatMap((id) => roomFiles(id, save?.party ?? null)))];
    Promise.race([titleLogoUp, new Promise((r) => setTimeout(r, 6000))])
      .then(() => loadModels(first)).then(() => loadModels(allFiles())).then(() => saveLoaded(true)); // all in: keep them offline
  }
  hideBoot();
}

// Handy for debugging in the console (see debug.js).
/**
 * Rules 15: a scout who slipped close unseen shows the party where the room's monsters wait:
 * their eyes glow through the fog for a few seconds as the fight begins. Drawn only.
 */
function glimpse(g) {
  const foes = g.living('monsters').filter((m) => unseen(m)).map((m) => ({ x: m.x, z: m.z, code: m.code, undead: m.undead, huge: m.huge }));
  if (!foes.length) return;
  hud.log('The scout points out where they wait.', 'sys');
  board.eyes.set(foes);
  keepAwake(3600);
  setTimeout(() => { if (game === g) board?.eyes.set([...heard.values()]); }, 3500);
}

/** Rules 15: the tiles of a room's spilled oil that haven't caught yet (drawn only). */
function oilTiles(g) {
  const out = new Set();
  for (const [round, x0, z0, x1, z1] of g.blaze ?? []) {
    if (round <= g.round) continue;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!g.grid.isSolid(x, z)) out.add(`${x},${z}`);
  }
  return out;
}

/**
 * Rules 15: spilled oil catching: the flames race across it from one end, tile by tile, sparks
 * flying where they reach. The rules lit it all at once; this only draws it (all at once under
 * reduced motion or out of sight).
 */
async function raceFlames(g, b, tiles) {
  const lit = new Set(tiles.map((t) => `${t.x},${t.z}`));
  const before = [...g.burningTiles()].filter((k) => !lit.has(k));
  const oil = oilTiles(g);
  if (calm() || !tiles.some((t) => inView(t))) {
    b.setFire(g.burningTiles());
    b.setOil(oil);
    return;
  }
  const from = tiles[0];
  const order = [...tiles].sort((a, c) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(c.x - from.x, c.z - from.z));
  const burning = new Set(before);
  for (const [i, t] of order.entries()) {
    if (g !== game) return; // a new fight began
    burning.add(`${t.x},${t.z}`);
    b.setFire(burning);
    b.setOil([...oil, ...order.slice(i + 1).map((o) => `${o.x},${o.z}`)]);
    if (inView(t)) dustFx(stage.scene, t, { count: 6, size: 0.3, color: i % 2 ? 0xffb04a : 0xff7a1a, y: 0.05, life: 520 });
    await wait(60);
  }
  if (g === game) b.setFire(g.burningTiles());
}

installDebug({
  isHeroTurn,
  game: () => game,
  board: () => board,
  threatState: () => ({ on: threats.on, focus: threats.focus }),
  views: () => views,
  stage,
  sfx,
  campaign: () => campaign,
  coop: () => coop,
  lobby: () => lobby,
  busy: () => busy,
  fightCheck: () => game && fightCheck(game),
  command: (cmd) => heroCommand(cmd),
  reveal() {
    revealed = true;
    updateVision(true);
  },
  autoplay(on = true) {
    debugAutoplay = on;
    if (on) record = null; // the AI's hero turns aren't commands: nothing to replay
    if (on && fight) {
      // The AI's hero turns aren't commands, so this fight can't be replayed.
      fight = null;
      writeSave(campaign);
    }
    if (on && isHeroTurn() && !busy) runMonsterTurn(game.current);
  },
  level(n) {
    camp.hide();
    daily = null; // a test fight isn't a try at the daily or a linked fight
    challenge = null;
    saving = false;
    campaign = newCampaign();
    // A number is a campaign room in order; a string is any room id, an Endless floor too ('deep:3:4:3').
    nodeId = typeof n === 'string' && levelOf(n) ? n : LEVELS[Math.min(LEVELS.length, Math.max(1, Number(n) || 1)) - 1].id;
    newGame();
  },
  damageReaction,
  checkGameOver,
  lookAt,
});
