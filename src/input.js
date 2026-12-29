// Board input helpers: which tile a pointer is on, where a figure stands on screen, the long
// press that shows a character card on a touch screen, and what a click on a tile asks for.

import * as THREE from 'three';
import { liftAt } from './render/board.js';
import { key, gridDistance } from './game/grid.js';
import { SPELLS } from './game/abilities.js';
import { unitRef, targetRef } from './game/replay.js';

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

/**
 * A click on a party member's figure that stands in front of an empty tile: the tile behind,
 * when the hero whose turn it is can walk there, so tall figures don't block moves. Null to
 * keep the figure (the hero themself, a foe, a tile taken or out of reach). `floor` is the
 * tile on the ground under the pointer.
 */
export function floorBehind(game, figure, floor) {
  const u = game.current;
  if (!u || !floor || figure === u || figure.team !== u.team) return null;
  if (game.unitAt(floor.x, floor.z)) return null;
  return game.destinations(u).some((t) => t.x === floor.x && t.z === floor.z) ? { x: floor.x, z: floor.z } : null;
}

/**
 * The tile under a pointer event, or null. Clicking a figure's body (or a chest) picks its
 * tile, even though it overlaps tiles behind it; the nearest object under the pointer wins.
 * Hidden things (monsters out of sight, chests in unexplored rooms) can't be picked.
 * `throughAllies`: a party member's figure in front of a tile the hero can walk to gives way
 * to that tile (see floorBehind); for moving, not for picking an ally.
 */
export function tileFromEvent(ev, { stage, views, board, game }, { throughAllies = false } = {}) {
  const r = stage.dom.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  stage.camera.updateMatrixWorld();
  raycaster.setFromCamera(ndc, stage.camera);

  const figures = [...views.values()].filter((v) => v.unit.alive && v.group.visible).map((v) => v.group);
  const hitObj = raycaster.intersectObjects([...figures, ...board.pickables.filter((p) => p.visible)], true)[0];
  if (hitObj) {
    if (hitObj.instanceId !== undefined) {
      const tile = hitObj.object.userData.tiles?.[hitObj.instanceId];
      if (tile) return { ...tile };
    }
    let o = hitObj.object;
    while (o && o.userData.unitId === undefined && !o.userData.tile) o = o.parent;
    if (o?.userData.tile) return { ...o.userData.tile };
    const u = game.units.find((x) => x.id === o?.userData.unitId);
    if (u) return (throughAllies && floorBehind(game, u, floorTile(game, board))) || { x: u.x, z: u.z };
  }
  return floorTile(game, board);
}

/** The floor tile where the raycaster's ray meets the ground, or null (a wall, off the map). */
function floorTile(game, board) {
  const hit = raycaster.intersectObject(board.pickPlane)[0];
  if (!hit) return null;
  const x = Math.round(hit.point.x);
  const z = Math.round(hit.point.z);
  return game.grid.inBounds(x, z) && !game.grid.isWall(x, z) ? { x, z } : null;
}

/** Where a figure (its view `v`) stands on screen: from the top of its label down to its tile. */
export function figureRect(stage, u, v) {
  const label = v?.label.element.getBoundingClientRect();
  const p = new THREE.Vector3(u.x, liftAt(u.x, u.z), u.z).project(stage.camera);
  const box = stage.dom.getBoundingClientRect();
  const x = box.left + ((p.x + 1) / 2) * box.width;
  const y = box.top + ((1 - p.y) / 2) * box.height;
  const top = label?.height ? label.top : y - 60;
  const half = Math.max(24, (label?.width ?? 0) / 2);
  return new DOMRect(x - half, top, half * 2, y - top);
}

const LONG_PRESS = 450;

/**
 * On a touch screen a long press on a figure shows its character card: `target(ev)` names
 * the figure under a press (or null), `show(unit)` shows its card and `hide()` takes it back.
 * `consume()` is true once after a press that showed a card, so that press isn't taken for a tap.
 * A busy page can run the timer before a quick lift gets through: the lift's own time says it
 * was a tap after all, and the card goes again.
 */
export function longPress(dom, { target, show, hide }) {
  let press = null;
  let shown = false;
  let downAt = 0; // when the finger went down (the event's own time)
  const cancel = () => {
    if (press) clearTimeout(press.timer);
    press = null;
  };
  function start(ev) {
    cancel();
    shown = false;
    if (ev.pointerType === 'mouse') return;
    const who = target(ev);
    if (!who) return;
    downAt = ev.timeStamp;
    press = { x: ev.clientX, y: ev.clientY, timer: setTimeout(() => {
      press = null;
      shown = true;
      show(who);
    }, LONG_PRESS) };
  }
  dom.addEventListener('pointermove', (ev) => {
    if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 10) cancel();
  });
  dom.addEventListener('pointerup', (ev) => {
    if (shown && ev.timeStamp - downAt < LONG_PRESS) {
      shown = false;
      hide?.();
    }
    cancel();
  });
  dom.addEventListener('pointercancel', cancel);
  return {
    start,
    consume() {
      const was = shown;
      shown = false;
      return was;
    },
  };
}

/** Spell targetings that pick a unit (or corpse) rather than a tile. */
export const UNIT_TARGETING = ['enemy', 'ally', 'corpse'];

/**
 * What a click on tile `t` asks the hero `u` to do, given what's `selected` (an attack, a
 * spell or a shove): { cmd } to carry out, { toast } to explain why not, or null for nothing.
 * `unitAt(x, z)` is the visible unit on a tile, `spellTarget(t, spell)` a spell's unit there.
 */
export function tileCommand(game, u, t, selected, { unitAt, spellTarget }) {
  const other = unitAt(t.x, t.z);

  if (selected?.kind === 'spell') {
    const id = selected.id;
    const s = SPELLS[id];
    const target = UNIT_TARGETING.includes(s.targeting) ? spellTarget(t, s) : t;
    if (!target) return { toast: `Click ${s.targeting === 'ally' ? 'an ally' : 'a target'}` };
    const scroll = selected.scroll ?? null; // rules 10: read from a scroll
    const why = game.spellProblem(u, id, target, { scroll });
    return why ? { toast: why } : { cmd: { type: 'spell', id, ...targetRef(game, target), ...(scroll && { scroll }) } };
  }

  if (selected?.kind === 'ready') return { toast: 'Pick the attack to hold from the bar' };

  if (selected?.kind === 'feed') {
    const other = unitAt(t.x, t.z) ?? game.dyingAt(t.x, t.z); // a dying ally lies there too
    if (!other || other.team !== u.team || other === u) return { toast: game.rules >= 6 ? 'Click an ally within 15 ft' : 'Click an ally next to you' };
    const why = game.feedProblem(u, other);
    return why ? { toast: why } : { cmd: { type: 'feed', target: unitRef(game, other) } };
  }

  if (selected?.kind === 'flask') { // rules 6
    if (!other || other.team === u.team) return { toast: 'Click an enemy within 20 ft' };
    const why = game.flaskProblem(u, other);
    return why ? { toast: why } : { cmd: { type: 'flask', target: unitRef(game, other) } };
  }

  if (selected?.kind === 'caltrops') {
    const why = game.caltropProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'caltrops', x: t.x, z: t.z } };
  }

  if (selected?.kind === 'oil') {
    const why = game.oilProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'oil', x: t.x, z: t.z } };
  }

  if (selected?.kind === 'snare') { // rules 13
    const why = game.snareProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'snare', x: t.x, z: t.z } };
  }

  if (selected?.kind === 'torch' || selected?.kind === 'light') { // rules 7
    const spell = selected.kind === 'light';
    const why = game.lightProblem(u, t.x, t.z, spell);
    return why ? { toast: why } : { cmd: { type: 'torch', x: t.x, z: t.z, ...(spell && { spell: true }) } };
  }

  if (selected?.kind === 'smash') {
    const why = game.smashProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'smash', x: t.x, z: t.z } };
  }

  if (selected?.kind === 'owl' || selected?.kind === 'free') { // rules 9
    const why = selected.kind === 'owl' ? game.owlProblem(u, t.x, t.z) : game.freeProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: selected.kind, x: t.x, z: t.z } };
  }

  if (selected?.kind === 'bar' || selected?.kind === 'disarm') { // rules 8
    const why = selected.kind === 'bar' ? game.barProblem(u, t.x, t.z) : game.disarmProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: selected.kind, x: t.x, z: t.z } };
  }

  if (selected?.kind === 'grapple') {
    if (!other || other.team === u.team) return { toast: 'Click an enemy next to you' };
    const why = game.grappleProblem(u, other);
    return why ? { toast: why } : { cmd: { type: 'grapple', target: unitRef(game, other) } };
  }

  if (selected?.kind === 'help') {
    if (!other || other.team === u.team) return { toast: 'Click an enemy next to you' };
    const why = game.helpProblem(u, other);
    return why ? { toast: why } : { cmd: { type: 'help', target: unitRef(game, other) } };
  }

  if (selected?.kind === 'shove' || selected?.kind === 'push') {
    if (!other || other.team === u.team) return { toast: 'Click an enemy next to you' };
    const push = selected.kind === 'push';
    const why = game.shoveProblem(u, other, push);
    return why ? { toast: why } : { cmd: { type: 'shove', target: unitRef(game, other), ...(push && { push: true }) } };
  }

  if (other && other.team !== u.team) {
    const atk = selected?.attack ?? game.bestAttack(u, other);
    const why = game.attackProblem(u, other, atk ?? u.attacks[0]);
    if (!atk || why) return { toast: why ?? 'Cannot attack' };
    return { cmd: { type: 'attack', target: unitRef(game, other), attack: u.attacks.indexOf(atk) } };
  }

  if (game.grid.props.get(key(t.x, t.z))?.kind === 'brazier') {
    const why = game.brazierProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'brazier', x: t.x, z: t.z } };
  }

  if (['floodgate', 'obelisk', 'shrine'].includes(game.grid.props.get(key(t.x, t.z))?.kind)) {
    const why = game.shrineProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'shrine', x: t.x, z: t.z } };
  }

  if (game.grid.props.get(key(t.x, t.z))?.kind === 'lever') {
    const why = game.leverProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'lever', x: t.x, z: t.z } };
  }

  if (game.grid.chests.has(key(t.x, t.z))) {
    const why = game.chestProblem(u, t.x, t.z);
    return why ? { toast: why } : { cmd: { type: 'chest', x: t.x, z: t.z } };
  }

  if (other === u) return null;
  const node = game.reachable(u).get(key(t.x, t.z));
  if (!node || !game.canEndOn(u, t.x, t.z)) {
    return gridDistance(u, t) > u.movesLeft ? { toast: 'Too far, not enough movement left' } : null;
  }
  return { cmd: { type: 'move', x: t.x, z: t.z } };
}

/** Arrow keys as directions on screen (y grows downward). */
export const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * The keyboard cursor's next tile from `from`, one step toward screen direction `dir` ([dx, dy]):
 * of the eight neighbours that aren't walls, the one whose screen offset points most nearly
 * that way (the board is seen at an angle, so "up" isn't one grid axis). `toScreen(x, z)` gives
 * a tile's screen position. Stays put when nothing lies roughly that way.
 */
export function stepTile(grid, from, dir, toScreen) {
  const o = toScreen(from.x, from.z);
  let best = null;
  let bestScore = 0.4; // within about 65° of the arrow: around a wall, but never backwards
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const x = from.x + dx;
      const z = from.z + dz;
      if ((!dx && !dz) || !grid.inBounds(x, z) || grid.isWall(x, z)) continue;
      const p = toScreen(x, z);
      const vx = p.x - o.x;
      const vy = p.y - o.y;
      const len = Math.hypot(vx, vy);
      if (!len) continue;
      // Straight neighbours win a near tie with diagonals, so tapping one arrow walks a line.
      const score = (vx * dir[0] + vy * dir[1]) / len + (dx && dz ? 0 : 0.02);
      if (score > bestScore) {
        bestScore = score;
        best = { x, z };
      }
    }
  }
  return best ?? from;
}

/**
 * What's on tile `t`, in words for a screen reader: the unit there with its HP, a chest, or
 * the floor. `unitAt(x, z)` is the visible unit on a tile, `explored(x, z)` whether it's mapped.
 */
export function tileSummary(game, t, { unitAt, explored }) {
  if (!explored(t.x, t.z)) return 'Unexplored';
  const u = unitAt(t.x, t.z);
  if (u) return `${u.name}${u === game.current ? ' (your turn)' : ''}, ${u.hp} of ${u.maxHp} HP`;
  if (game.grid.chests.has(key(t.x, t.z))) return 'A chest';
  const prop = game.grid.props.get(key(t.x, t.z));
  if (prop?.kind === 'brazier') return prop.tipped ? 'A brazier on its side' : 'A lit brazier, to tip over from next to it';
  if (prop?.kind === 'lever') return `A lever, ${prop.pulled ? 'down: pull it to raise' : 'up: pull it to drop'} the portcullis`;
  const gate = game.grid.gates.get(key(t.x, t.z));
  if (gate) return gate.down ? 'A lowered portcullis: no way through, but you can see and shoot past it' : 'Under a raised portcullis';
  if (game.burningTiles().has(key(t.x, t.z))) return 'Burning coals';
  if (game.grid.water.has(key(t.x, t.z))) return 'Shallow water, double movement';
  if (game.grid.chasms.has(key(t.x, t.z))) return 'A chasm: no way across, but you can see and shoot over it';
  if (game.grid.links.has(key(t.x, t.z))) return game.grid.lower.has(key(t.x, t.z)) ? 'Stairs up to the hall above' : 'Stairs down to the lower hall';
  return 'Floor';
}

/**
 * Enter on the keyboard cursor's tile `t`, like a second tap on a touch screen: the first
 * Enter picks the tile ('arm': its preview says Enter again), the second does it ('act').
 * `armed` is the key of the tile picked, `r` what a click there would do (see tileCommand);
 * a tile with nothing to do acts at once, so its reason shows straight away.
 */
export function enterStep(armed, t, r) {
  return !r?.cmd || armed === key(t.x, t.z) ? 'act' : 'arm';
}

/**
 * V, in a room on two floors: the tile at the far end of the stair nearest `from` on its own
 * floor (the one it stands on, if any), and whether that end is in the lower hall. Null in a
 * room on one floor.
 */
export function otherFloor(grid, from) {
  if (!grid.stairways.length) return null;
  const lower = grid.lower.has(key(from.x, from.z));
  const ends = grid.stairways.map((s) => (lower ? [s.up, s.down] : [s.down, s.up]));
  const [, far] = ends.reduce((a, b) => (gridDistance(from, b[0]) < gridDistance(from, a[0]) ? b : a));
  return { x: far.x, z: far.z, lower: !lower };
}

/**
 * The board around hero `u` in words, for a screen reader (the R key): the hero's HP and
 * movement, the enemies `seen(unit)` allows, nearest first, with whether `u` can attack each
 * now (in range), and the heroes who are down.
 */
export function surroundings(game, u, { seen }) {
  const g = game.grid;
  // In a room on two floors, which floor everyone is on, and how far it is on foot (the stairs).
  const floors = g.links.size > 0;
  const below = (t) => g.lower.has(key(t.x, t.z));
  const walk = floors ? g.flood(u.x, u.z, Infinity, (x, z) => !g.isSolid(x, z)) : null;
  const away = (e) => (floors ? walk.get(key(e.x, e.z))?.dist ?? gridDistance(u, e) : gridDistance(u, e));
  const where = (e) => (!floors || below(e) === below(u) ? '' : below(e) ? ', below, by the stairs' : ', above, by the stairs');
  const here = floors ? (below(u) ? ', in the lower hall' : ', in the hall above') : '';
  const parts = [`${u.name}${here}: ${u.hp} of ${u.maxHp} HP, ${u.movesLeft * 5} ft of movement.`];
  const foes = game.enemiesOf(u).filter((e) => e.alive && seen(e))
    .sort((a, b) => away(a) - away(b));
  parts.push(foes.length
    ? `Enemies in sight: ${foes.map((e) => `${e.name}, ${away(e) * 5} ft${where(e)}, ${e.hp} of ${e.maxHp} HP${game.bestAttack(u, e) ? ', in range' : ''}`).join('; ')}.`
    : 'No enemies in sight.');
  const down = game.units.filter((h) => h.team === u.team && !h.alive);
  if (down.length) parts.push(`Down: ${down.map((h) => h.name).join(', ')}.`);
  const brazier = [...game.grid.props.values()].find((p) => p.kind === 'brazier' && !p.tipped && gridDistance(u, p) <= 1);
  if (brazier) parts.push('A lit brazier stands next to you: you can tip it over.');
  const edge = foes.filter((e) => gridDistance(u, e) <= 1 && !game.shoveProblem(u, e, true) && game.pushTo(u, e).fall);
  if (edge.length) parts.push(`${edge.map((e) => e.name).join(' and ')} ${edge.length > 1 ? 'stand' : 'stands'} at the chasm’s edge: Push sends ${edge.length > 1 ? 'them' : 'it'} over.`);
  else if ([...game.grid.chasms].some((k) => { const [x, z] = k.split(',').map(Number); return gridDistance(u, { x, z }) <= 1; })) parts.push('A chasm opens next to you.');
  if ([...game.grid.props.values()].some((p) => p.kind === 'lever' && gridDistance(u, p) <= 1)) {
    parts.push(`A lever stands next to you: pulling it ${game.grid.gates.values().next().value?.down ? 'raises' : 'drops'} the portcullis.`);
  }
  return parts.join(' ');
}
