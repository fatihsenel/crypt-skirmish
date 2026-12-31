/**
 * The camp's later additions, written into its panels after each redraw (`onShown`), since the
 * camp's own script is on the title's budget: a room's bounty, scouting ahead, exhaustion from
 * pressing on, each hero's attunement, and the picture over a scene, a stop or a rest. The rules are game/roomGoals.js; loaded with the game.
 */
import { NODES, heroUnit } from '../game/campaign.js';
import { pendingScene } from '../game/story.js';
import { roomGoal, partyExhaustion, PRESS_AFTER, PRESS_GOLD } from '../game/roomGoals.js';
import { scoutOf, scoutProblem, roomMonsters, SCOUT_DC } from '../game/scouting.js';
import { ITEMS, attuned, ATTUNE_MAX } from '../game/items.js';
import { guildProblem, MISSIONS, abilityName } from '../game/guild.js';
import { partySynergies } from '../game/synergies.js';
import { drillsDone } from './coach.js';
import { narrator } from './narrator.js';
import { outcomeOf } from '../audio/narration.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const signed = (n) => (n < 0 ? `${n}` : `+${n}`);

/** What each level of exhaustion does (SRD), as the camp says it. */
export const EXHAUSTION = ['', 'ability checks at disadvantage', 'speed halved', 'attacks and saves at disadvantage'];

/** The room card's extras for fight room `id`. `together`: a run together, where no one scouts. */
function roomExtras(state, id, together) {
  const out = [];
  const goal = roomGoal(id);
  if (goal) {
    out.push(`<p class="bounty" data-hint="Met when the room is won: the gold comes with the room’s own."><span class="tag">Bounty</span> ${esc(goal.text)} <b>+${goal.gold} gold</b></p>`);
  }
  const worn = partyExhaustion(state);
  if (worn) {
    out.push(`<p class="worn"><span class="tag">Exhausted ${worn}</span> ${esc(cap(EXHAUSTION.slice(1, worn + 1).join('; ')))}. Pressing on pays <b>+${Math.round(PRESS_GOLD * worn * 100)}% gold</b>; a long rest clears it.</p>`);
  } else if (!state.endless && (state.pressed ?? 0) >= PRESS_AFTER - 1 && NODES[id].next.length && !NODES[id].actBreak) {
    out.push('<p class="worn soon"><span class="tag">Weary</span> Another room without a long rest and the party will be exhausted: ability checks at disadvantage.</p>');
  }
  if (!together) {
    const s = state.scout?.node === id ? state.scout : null;
    if (s) {
      const name = heroUnit(s.code, state.party[s.code]).name;
      const ambush = s.result === 'ambush';
      const seen = roomMonsters(id).map((m) => `<span>${m.count > 1 ? `${m.count} × ` : ''}${esc(m.name)}</span>`).join('');
      out.push(`<div class="scouted ${s.result}"><p><span class="tag">${ambush ? 'Unseen' : 'Spotted'}</span> ${esc(name)} ${ambush ? 'slipped close and counted them' : 'was seen, and the room is awake'} <small>(Stealth ${s.d20} ${signed(s.bonus)} = ${s.d20 + s.bonus} vs DC ${s.dc})</small>. ${ambush ? 'The party strikes first.' : 'No one in there is caught unaware.'}</p>${seen ? `<div class="seen">${seen}</div>` : ''}</div>`);
    } else if (!scoutProblem(state, id)) {
      const sc = scoutOf(state);
      const dc = NODES[id].boss ? SCOUT_DC.boss : SCOUT_DC.room;
      out.push(`<button type="button" class="scout-btn" data-scout="${id}" data-hint="Unseen, the party learns what waits there and every hero acts before the monsters in the first round. Seen, the room starts awake: no one is caught unaware.">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
        <span>Send ${esc(sc.name)} ahead</span><small>Stealth ${signed(sc.bonus)} vs DC ${dc}</small></button>`);
    }
  }
  return out.join('');
}

/** The room's results, added under the camp's report. */
function reportExtras(report) {
  const out = [];
  const b = report?.bounty;
  if (b) out.push(b.met ? `<b class="bounty-met">Bounty met</b> (${esc(b.text.toLowerCase())}): <b class="gold">+${b.gold} gold</b>.` : `Bounty missed (${esc(b.text.toLowerCase())}).`);
  for (const r of report?.guild ?? []) out.push(missionLine(r));
  if (report?.pressGold) out.push(`Fought through exhaustion: <b class="gold">+${report.pressGold} gold</b>.`);
  if (report?.exhausted) out.push(`<b class="worn-note">The party is exhausted (level ${report.exhausted}):</b> ${esc(EXHAUSTION.slice(1, report.exhausted + 1).join('; '))}, until a long rest.`);
  return out.length ? `<p class="report-extra">${out.join(' ')}</p>` : '';
}

/** A guild hero home from a job (game/guild.js), for the camp's report. */
function missionLine(r) {
  const m = MISSIONS[r.mission];
  const roll = `<small>(${esc(abilityName(m.ability))} ${r.d20} ${signed(r.bonus)} = ${r.d20 + r.bonus} vs DC ${r.dc})</small>`;
  const job = `<i>${esc(m.name)}</i> ${roll}`;
  if (r.died) return `<strong class="worn-note">${esc(r.name)} did not come back</strong> from ${job}.`;
  const got = [r.gold ? `<b class="gold">+${r.gold} gold</b>` : '', r.potions ? `${r.potions} potions` : '', r.item ? esc(ITEMS[r.item].name) : ''].filter(Boolean).join(', ');
  return r.success
    ? `<strong>${esc(r.name)} is back</strong> from ${job}: ${got}.`
    : `<strong>${esc(r.name)} came back hurt</strong> from ${job}, with half the pay: ${got}.`;
}

/** The scene, the stop with a choice or the rest the room card shows, whose picture is public/scenes/<id>.webp, or null. */
export const sceneArtId = (state, selected) => pendingScene(state) ?? (['event', 'rest'].includes(NODES[selected]?.kind) ? selected : null);

let art = null; // the picture up now, kept so a redraw of the camp doesn't make it blink

/** Put the scene's picture over its words. Its words say what it shows, so it's silent to a screen reader. */
function showArt(state, selected, report) {
  const id = sceneArtId(state, selected);
  const news = outcomeOf(report);
  narrator.camp({ news, pic: id, fresh: !state.cleared.length }); // and the words are read aloud (ui/narrator.js)
  if (news) document.querySelector('#camp-report p')?.append(' ', narrator.button(news));
  if (!id) return;
  if (art?.dataset.scene !== id) {
    art = document.createElement('div');
    art.className = 'scene-pic';
    art.dataset.scene = id;
    const img = new Image(960, 400);
    img.className = 'scene-art';
    img.alt = '';
    img.onerror = () => img.remove(); // no signal: the words alone, and the narrator's button
    img.src = `${import.meta.env.BASE_URL}scenes/${id}.webp`;
    art.append(img, narrator.button(id));
  }
  (document.querySelector('#camp-room .room-gate') ?? document.querySelector('#camp-room'))?.prepend(art);
}

/** Fill in the camp's extras after a redraw. */
export function decorateCamp(camp, { together = false } = {}) {
  const state = camp.state;
  if (!state) return;
  showArt(state, camp.selected, camp.report);
  // The guild hall's button, beside the village's (game/guild.js); not in a run together.
  let guild = document.querySelector('#camp-guild');
  if (!guild) {
    document.querySelector('#camp-trade')?.insertAdjacentHTML('beforebegin', '<button id="camp-guild" type="button" data-guild>Guild<span class="wide"> hall</span></button>');
    guild = document.querySelector('#camp-guild');
  }
  if (guild) guild.hidden = together || !!guildProblem(state);
  // The training yard, to play the first lesson again (game/training.js, ui/coach.js).
  let yard = document.querySelector('#camp-yard');
  if (!yard) {
    document.querySelector('#camp-guild, #camp-trade')?.insertAdjacentHTML('beforebegin', '<button id="camp-yard" type="button" data-yard data-hint="Short practice fights: the basics, or a drill for each class’s own moves. Nothing in them counts.">Training<span class="wide"> yard</span></button>');
    yard = document.querySelector('#camp-yard');
  }
  if (yard) {
    yard.hidden = together || !!state.endless;
    // A dot while a class in the party has a drill not yet won (ui/coach.js).
    const done = drillsDone();
    yard.classList.toggle('has-new', ['F', 'W', 'R', 'C'].some((s) => state.party[s] && !state.party[s].dead && !done.has(state.party[s].cls ?? s)));
  }
  const report = document.querySelector('#camp-report');
  if (report && !report.querySelector('.report-extra')) report.insertAdjacentHTML('beforeend', reportExtras(camp.report));
  const gate = document.querySelector('#camp-room .room-gate:not(.rest)');
  const id = camp.selected;
  if (gate && !state.endless && NODES[id]?.kind === 'fight' && !gate.querySelector('.room-extra')) {
    const html = roomExtras(state, id, together);
    if (html) gate.querySelector('.enter-room')?.insertAdjacentHTML('beforebegin', `<div class="room-extra">${html}</div>`);
  }
  const ups = new Map((camp.report?.levelUps ?? []).map((l) => [l.code, l.level]));
  for (const card of document.querySelectorAll('#camp-party .hero-card:not(.fallen)')) {
    const code = [...card.classList].find((c) => state.party[c]);
    const rec = code && state.party[code];
    // Just levelled up: the card is edged in gold, with a ribbon saying to what (styles/campMap.css).
    if (ups.has(code) && !card.classList.contains('leveled')) {
      card.classList.add('leveled');
      card.insertAdjacentHTML('afterbegin', `<span class="level-ribbon" aria-hidden="true">Level ${ups.get(code)}</span>`);
    }
    const meta = card.querySelector('.hero-meta');
    if (!rec || !meta || meta.querySelector('.attuned')) continue;
    const n = attuned(rec.items);
    const names = rec.items.filter((i) => ITEMS[i]?.attune).map((i) => ITEMS[i].name);
    meta.insertAdjacentHTML('beforeend', `<span class="attuned" data-hint="Attuned to ${n} of ${ATTUNE_MAX} magic items${names.length ? `: ${esc(names.join(', '))}` : ''}">Attuned <i>${'◆'.repeat(n)}</i><s>${'◇'.repeat(Math.max(0, ATTUNE_MAX - n))}</s></span>`
      + (rec.exhaustion ? `<span class="exhaustion" data-hint="${esc(EXHAUSTION.slice(1, rec.exhaustion + 1).join('; '))}. A long rest clears it.">Exhausted ${rec.exhaustion}</span>` : ''));
  }
  const partyBox = document.querySelector('#camp-party');
  if (partyBox && !partyBox.querySelector('.camp-synergies')) {
    const syns = partySynergies(state.party, state.relics ?? []);
    if (syns.length) {
      partyBox.insertAdjacentHTML('beforeend', `<div class="camp-synergies" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${syns.map((s) => `<span data-hint="${esc(s.detail)}" style="padding:3px 8px;border-radius:999px;font-size:11px;border:1px solid #60c8ff44;background:rgba(56,189,248,0.12);color:#cceeff">${s.icon} ${esc(s.label)}</span>`).join('')}</div>`);
    }
  }
}

/** Presses on the camp's extras: the scout's button, the guild hall's and the training yard's. */
export function watchCampExtras(onScout, onGuild, onTrain) {
  const camp = document.querySelector('#camp');
  // The camp closes for a fight or the title: the narrator stops.
  if (camp) new MutationObserver(() => { if (camp.hidden) narrator.camp(); }).observe(camp, { attributes: true, attributeFilter: ['hidden'] });
  camp?.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-scout]');
    if (b) onScout(b.dataset.scout);
    const g = ev.target.closest?.('[data-guild]');
    if (g) onGuild?.(g);
    const yard = ev.target.closest?.('[data-yard]');
    if (yard) onTrain?.(yard);
  });
}
