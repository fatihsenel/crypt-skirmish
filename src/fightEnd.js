// What a finished fight leaves behind: the bestiary's blows, the last fight kept for Past
// runs, achievements, a won or lost campaign, the daily and weekly results and their best
// fights, and what the end banner shows. main.js plays the sounds and shows the banner.

import { ELITE_TRAITS } from './game/combat.js';
import { levelOf, isFloor, loadBestFloor, restFloor } from './game/endless.js';
import { relicFrom } from './game/items.js';
import { NODES, DIFFICULTIES, recordDefeat, easeOffer, runSummary, runShareText } from './game/campaign.js';
import { completeFight } from './game/settle.js';
import { fightCheck } from './game/replay.js';
import { storyOutro } from './game/story.js';
import { fightRecap, winRecap, fightNumbers } from './game/recap.js';
import { recordBlows, loadBestiary, slainTotal, loadElitesSlain } from './game/bestiary.js';
import { recordRun, saveLastFight } from './game/history.js';
import { livingCodes, deathsIn } from './game/grave.js';
import { classOf } from './game/units.js';
import { unlock } from './game/achievements.js';
import { challengeText, encodeFight, MAX_LINK_CODE } from './game/fightLink.js';
import { recordDaily, streak, shareText, recordBestFight } from './game/daily.js';
import { recordWeekly, weekStreak, weeklyShareText } from './game/weekly.js';
import { trackAll, fightEvents, sendLoss, withoutNames, takeInput } from './stats.js';
import { achievementEvents, diveEndEvent, diedEvent, attemptOf } from './statsEvents.js';
import { loadCallsign, sendScore, sendEcho } from './leaderboard.js';

/**
 * Settle a fight that is over (`game.over` is 'victory' or 'defeat'). `ctx`: the game, its
 * node, the campaign, the fight's record (for replays and links), the daily or weekly being
 * played, a challenge link's fight, whether this run is saved (test runs aren't), the feats
 * for achievements, and `store` (writeSave, clearSave, setWonRun). Returns the campaign as
 * it now stands, whether this was the campaign's last room, and the banner's options.
 */
export function settleFight({ game, nodeId, level: levelArg = null, campaign, record, daily, challenge, saving, feats, store }) {
  const won = game.over === 'victory';
  recordBlows(game.blows); // the bestiary's deadliest foes
  if (record) Object.assign(record, { result: game.over, check: fightCheck(game) }); // how it ended, for a link
  // A floor of the Endless Crypt (game/endless.js): no relic, no Past runs, no play stats.
  const deep = isFloor(nodeId);
  if (saving && record && !deep) saveLastFight({ ...record, log: [...record.log] }); // kept with the run when it ends
  const level = levelArg ?? levelOf(nodeId) ?? { id: nodeId, name: 'Custom Crypt' };
  const final = !!level.final && !challenge; // a linked fight is one room, not the campaign's end
  let summary = null;
  let awards = []; // achievements unlocked by this fight (none on test runs)
  let share = null; // a won campaign's text to share
  let graveEnd = false; // Grave mode: every hero dead, the run over
  // A boss leaves its relic behind (completeFight adds it to the run).
  const dropped = won && campaign && !daily && !challenge && NODES[nodeId]?.boss ? relicFrom(level.id) : null;
  const relic = dropped && !(campaign.relics ?? []).includes(dropped) ? dropped : null;
  if (won) {
    if (saving || daily) awards = unlock('room', { game, node: nodeId, feats, daily: !!daily, met: loadBestiary().length, slain: slainTotal(), eliteKinds: Object.keys(loadElitesSlain()).length });
    if (final) {
      // The campaign is won: record it, and the next visit starts fresh.
      campaign = completeFight(campaign, nodeId, game).state;
      if (saving) {
        recordRun(campaign, 'won');
        awards.push(...unlock('run', { state: campaign }));
      }
      store.clearSave();
      if (saving) store.setWonRun(campaign); // for New Game+, even after a reload
      summary = runSummary(campaign);
      if (saving) share = runShareText(summary);
    }
  } else if (campaign && deep) {
    store.clearEndless(); // the dive ends where the party falls
    if (saving) trackAll([diveEndEvent(campaign.endless?.floor ?? 0, 'fallen')]);
  } else if (campaign) {
    campaign = recordDefeat(campaign, game, nodeId);
    if (campaign.grave && !livingCodes(campaign).length) {
      // Grave mode with no one left: the run is over, its heroes on the memorial.
      if (saving) {
        recordRun(campaign, 'fallen');
        trackAll([['run-fallen', { room: nodeId, difficulty: campaign.difficulty, tier: campaign.tier ?? 0 }]]);
      }
      store.clearSave();
      graveEnd = true;
    } else store.writeSave(campaign);
  }
  // Anonymous play stats: real runs, dailies and linked fights, not test fights. A lost run or
  // daily also sends its replay, without names (the ?losses page).
  if ((saving && !deep) || daily || challenge) {
    const mode = challenge ? 'challenge' : daily ? (daily.weekly ? 'weekly' : 'daily') : 'campaign';
    const events = fightEvents({ game, nodeId, campaign, mode, final: final && won, input: takeInput() });
    if (mode === 'campaign' && campaign) events[0][1].attempt = attemptOf(campaign, nodeId, won); // the comebacks on ?losses
    trackAll(events);
    if (campaign?.grave && saving) trackAll(deathsIn(game).map((code) => diedEvent(classOf(code, campaign.party?.[code]), nodeId)));
    if (!won && record && !challenge) {
      const meta = { room: nodeId, difficulty: record.difficulty, tier: record.tier ?? 0, mode, rounds: game.round };
      encodeFight(withoutNames(record)).then((code) => code.length <= MAX_LINK_CODE && sendLoss(code, meta)).catch(() => {});
    }
  }
  const dailyResult = daily ? settleDaily(game, nodeId, daily, level, record, awards) : null;
  trackAll(achievementEvents(awards));
  const versus = challenge && challengeText(challenge.theirs, { won, rounds: game.round }, level.name);
  // Lost this room again and again in a real run: offer the rest of it one difficulty down.
  const ease = !won && saving && campaign && !daily && !challenge && !deep && !graveEnd ? easeOffer(campaign, nodeId) : null;
  // What the party carries out of a won room, laid out on the banner: the same sums completeFight
  // makes when the party leaves (it changes nothing here, only reads them off a copy).
  let spoils = null;
  if (won && !final && campaign && !daily && !challenge && !deep && NODES[nodeId]) {
    try {
      const r = completeFight(campaign, nodeId, game).report;
      spoils = { gold: r.gold, loot: r.loot, potions: r.potions, relic: r.relic };
    } catch { /* nothing to show */ }
  }
  const banner = {
    round: game.round, spoils, level: level.name, final, xp: game.xpEarned(), outro: final && won ? storyOutro(campaign, level.outro) : level.outro,
    longRest: deep ? restFloor(campaign.endless.floor) : !!NODES[nodeId]?.actBreak,
    deep: deep && { floor: campaign.endless.floor, best: loadBestFloor() }, links: !deep,
    summary, awards, relic, jar: !!campaign?.relics?.includes('jar') && !daily && !challenge, daily: dailyResult, challenge: versus, share, replay: !!record, recap: won ? null : fightRecap(game),
    win: won && !summary ? { ...winRecap(game), numbers: fightNumbers(game) } : null,
    graveEnd, fallen: campaign?.grave ? campaign.fallen ?? [] : null,
    ngplus: !!summary && saving && !!campaign?.done,
    ease: ease && { to: ease, name: DIFFICULTIES[ease].name, desc: DIFFICULTIES[ease].desc },
  };
  return { campaign, final, banner };
}

/** A daily or weekly attempt: record it, keep its best fight, and say how it went. */
function settleDaily(game, nodeId, daily, level, record, awards) {
  const attempt = { won: game.over === 'victory', rounds: game.round, downed: Object.values(game.stats).reduce((n, h) => n + (h.downed ?? 0), 0), node: nodeId };
  const { weekly } = daily;
  const results = weekly ? recordWeekly(daily.key, attempt) : recordDaily(daily.key, attempt);
  const run = weekly ? weekStreak(results, daily.key) : streak(results, daily.key);
  const mode = weekly ? 'weekly' : 'daily';
  if (record) recordBestFight(mode, daily.key, attempt, record); // to watch from the title
  if (attempt.won) awards.push(...unlock(mode, { streak: run }));
  // Post won daily/weekly runs to the leaderboard, or record a fallen-hero echo on defeat.
  if (attempt.won && record) {
    const dmgTaken = game.blows.reduce((n, b) => n + b.damage, 0);
    const meta = { mode, period: daily.key, room: nodeId, name: loadCallsign(), rounds: game.round, downed: attempt.downed, dmgTaken };
    encodeFight(withoutNames(record)).then((code) => code.length <= MAX_LINK_CODE && sendScore({ code, ...meta })).catch(() => {});
  } else if (!attempt.won) {
    const fallen = game.units.filter((u) => u.team === 'heroes' && !u.servant && !u.alive);
    const lastBlow = [...game.blows].reverse().find((b) => b.down);
    const hero = (lastBlow && fallen.find((u) => u.name === lastBlow.to)) ?? fallen.at(-1);
    if (hero) sendEcho({ mode, period: daily.key, room: nodeId, x: hero.x, z: hero.z, hero: hero.name, round: game.round });
  }
  // A won daily can be shared: a mark per hero, a skull if they fell at any point.
  const marks = game.units.filter((u) => u.team === 'heroes' && !u.servant).map((u) => (game.stats[u.slot]?.downed ? 'fell' : 'up'));
  const result = { key: daily.key, room: level.name, level: daily.level, rounds: game.round, marks, streak: run };
  const share = attempt.won && (weekly
    ? weeklyShareText({ ...result, trait: ELITE_TRAITS.find((t) => t.id === daily.trait).name })
    : shareText(result));
  return { ...attempt, best: results[daily.key], streak: run, share, weekly: !!weekly };
}
