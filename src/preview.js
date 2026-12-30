// Hover previews: what a click (or tap, or Enter on the keyboard cursor) on the hovered
// tile would do, drawn on the board and said in the hint. The path and its opportunity
// attacks, the odds of an attack or shove, a spell's targets and blast.

import { key, pathFrom } from './game/grid.js';
import { connectedTiles, breakableOn } from './game/elements.js';
import { SPILL_DC, BURN_TURNS, PROP_HP, BAR_DC, TRAP_DC, OWL_RANGE, hitChance, diceRange } from './game/combat.js';
import { signed, abilityMod } from './game/dice.js';
import { SPELLS, coneTiles, lineTiles, areaTiles, directionTo } from './game/abilities.js';
import { tips } from './ui/tips.js';
import { listNames } from './threats.js';
import { attackPreviewBadges, shovePreviewBadges } from './game/tacticalPreview.js';

/**
 * `deps`: hud, unseen(u), isHeroTurn(), threats, and getters for the controller's state:
 * game(), board(), hovered(), selected(), busy(), touching(), view(u). Returns { refresh,
 * visibleUnitAt, spellTargetAt }.
 */
export function createPreview(deps) {
  const { hud, unseen, isHeroTurn, threats, touching } = deps;
  let game, board, hovered, selected, busy; // read afresh on every refresh
  const sync = () => {
    game = deps.game();
    board = deps.board();
    hovered = deps.hovered();
    selected = deps.selected();
    busy = deps.busy();
  };

  const pct = (p) => `${Math.round(p * 100)}%`;
  const coverText = (c) => (c ? ` +${c} cover` : '');
  /** Rules 16: highlight connected elemental chain tiles on the 3D board & return a short hint suffix. */
  function previewChain(kind, tiles) {
    if (!game || game.rules < 16 || !tiles?.length) return '';
    const notes = [];
    let chainTiles = [];
    let color = 0x38bdf8;
    let badge = null;
    if (kind === 'lightning' && game.grid.water.size) {
      const puddle = connectedTiles(game.grid.water, tiles);
      if (puddle.length) {
        chainTiles = puddle;
        color = 0x38bdf8;
        badge = '⚡';
        notes.push(`⚡ electrifies ${puddle.length} water tile${puddle.length === 1 ? '' : 's'}`);
      }
    }
    if (kind === 'fire' || kind === 'fire+blast') {
      if (game.grease.size) {
        const slick = connectedTiles(game.grease, tiles);
        if (slick.length) {
          chainTiles = slick;
          color = 0xff6a1a;
          badge = '🔥';
          notes.push(`🔥 ignites ${slick.length} grease tile${slick.length === 1 ? '' : 's'}`);
        }
      }
      if (game.frozen.size || game.ice?.length) {
        const melt = tiles.filter((t) => game.frozen.has(key(t.x, t.z)) || game.ice?.some((p) => p.tiles.has(key(t.x, t.z))));
        if (melt.length) {
          if (!chainTiles.length) { chainTiles = melt; color = 0xc4e3ff; badge = '💨'; }
          notes.push(`💨 melts ${melt.length} ice`);
        }
      }
    }
    if (kind === 'cold' && game.grid.water.size) {
      const freeze = tiles.filter((t) => game.grid.water.has(key(t.x, t.z)) && !game.frozen.has(key(t.x, t.z)));
      if (freeze.length) {
        chainTiles = freeze;
        color = 0x7dd3fc;
        badge = '❄';
        notes.push(`❄️ freezes ${freeze.length} water tile${freeze.length === 1 ? '' : 's'}`);
      }
    }
    if (kind === 'blast' || kind === 'fire+blast') {
      const props = breakableOn(game.grid.props, tiles);
      if (props.length) {
        const hasKeg = props.some((p) => p.prop === 'keg');
        if (!chainTiles.length || hasKeg) { chainTiles = props; color = hasKeg ? 0xff4d2d : 0xfbbf24; badge = '💥'; }
        notes.push(hasKeg ? '💥 detonates Powder Keg!' : `💥 shatters ${props.length} barricade${props.length === 1 ? '' : 's'}`);
      }
    }
    if (chainTiles.length) board.setChain?.(chainTiles, color, badge);
    return notes.length ? ` · ${notes.join(' · ')}` : '';
  }
  // The figure whose HP bar shows the hovered attack's damage: cleared on every refresh.
  let shaded = null;
  function shade(u, range) {
    shaded = deps.view(u);
    shaded?.previewDamage(range);
  }

  /** The stairs a path takes to the room's other floor, said in the hint (or ''). */
  function stairsOn(path) {
    const lower = game.grid.lower;
    const out = [];
    for (let i = 0; i < path.length - 1; i++) {
      if (Math.max(Math.abs(path[i].x - path[i + 1].x), Math.abs(path[i].z - path[i + 1].z)) <= 1) continue;
      out.push(lower.has(key(path[i].x, path[i].z)) ? 'up the stairs to the hall above' : 'down the stairs to the lower hall');
    }
    return out.join(', then ');
  }

  /** Indices of path tiles where leaving provokes an opportunity attack. */
  function provokingSteps(u, path) {
    const out = [];
    for (let i = 0; i < path.length - 1; i++) {
      if (game.provokers(u, [path[i], path[i + 1]]).length) out.push(path[i]);
    }
    return out;
  }

  function modsText(m) {
    if (m.mode === 'adv') return ` · advantage (${m.adv.join(', ')})`;
    if (m.mode === 'dis') return ` · disadvantage (${m.dis.join(', ')})`;
    return '';
  }

  function refresh() {
    sync();
    shaded?.previewDamage(null);
    shaded = null;
    hud.renderActionBar(game, { selected, busy });
    board.clearHighlights();
    threats.draw();
    const u = game.current;
    if (!u || game.over) return;
    if (!unseen(u)) board.active.set([u]);
    hud.hint('');
    if (!isHeroTurn() || busy) return;

    if (selected?.kind === 'spell') return refreshSpell(u, selected.id, { scroll: selected.scroll ?? null });
    if (selected?.kind === 'shove' || selected?.kind === 'push') return refreshShove(u, selected.kind === 'push');
    if (selected?.kind === 'help') return refreshHelp(u);
    if (selected?.kind === 'grapple') return refreshGrapple(u);
    if (selected?.kind === 'feed') return refreshFeed(u);
    if (selected?.kind === 'flask') return refreshFlask(u);
    if (selected?.kind === 'caltrops') return refreshCaltrops(u);
    if (selected?.kind === 'oil') return refreshOil(u);
    if (selected?.kind === 'snare') return refreshSnare(u);
    if (selected?.kind === 'torch' || selected?.kind === 'light') return refreshLight(u, selected.kind === 'light');
    if (selected?.kind === 'smash') return refreshSmash(u);
    if (selected?.kind === 'bar') return refreshBar(u);
    if (selected?.kind === 'disarm') return refreshDisarm(u);
    if (selected?.kind === 'owl') return refreshOwl(u);
    if (selected?.kind === 'free') return refreshFree(u);
    if (selected?.kind === 'ready') {
      const spells = u.spells.some((id) => !game.readySpellProblem(u, id));
      hud.hint(`Ready: pick the attack${spells ? ' or spell' : ''} to hold · a melee one strikes a foe stepping into reach, a ranged one${spells ? ' or a spell' : ''} a foe stepping into view · Esc to cancel`);
      return;
    }

    const reach = game.reachable(u);
    board.reach.set(game.destinations(u).filter((t) => board.isExplored(t.x, t.z)));
    const atkOk = (f) => (selected ? !game.attackProblem(u, f, selected.attack) : game.bestAttack(u, f));
    board.targets.set(game.enemiesOf(u).filter((f) => !unseen(f) && atkOk(f)));

    if (!hovered) {
      if (selected) hud.hint(`${selected.attack.name}: click an enemy · Esc to cancel`);
      return;
    }
    board.hover.set([hovered]);
    const foe = visibleUnitAt(hovered.x, hovered.z);
    if (foe && foe.team !== u.team) {
      const atk = selected?.attack ?? game.bestAttack(u, foe);
      if (atk && !game.attackProblem(u, foe, atk)) {
        const m = game.attackMods(u, foe, atk);
        // A Barbed elite cuts back on a hit: say so, and warn when that would drop the hero.
        const barbs = game.barbsAgainst(u, foe, atk);
        const drops = barbs && barbs >= u.hp + (u.tempHp ?? 0);
        const cut = barbs ? ` · its barbs cut you for ${barbs} on a hit${drops ? ', enough to drop you' : ''}` : '';
        const o = game.attackOdds(u, foe, atk);
        const tb = attackPreviewBadges(game, u, foe, o);
        if (atk.damage) shade(foe, o);
        const bonus = game.damageBonus(u, atk);
        const dmg = atk.damage ? `, ${atk.damage}${bonus ? signed(bonus) : ''} damage (${o.min}–${o.max})` : '';
        const badgeStr = tb.badges.length ? ` · ${tb.badges.join(' · ')}` : '';
        hud.hint(`${atk.name} → ${foe.name}: ${pct(o.chance)} to hit (${signed(game.toHitBonus(u, atk))} vs AC ${game.acOf(foe)}${coverText(o.cover)})${dmg}${badgeStr}${modsText(m)}${cut}`, true, { warn: !!drops || tb.lethal || tb.staggerBreak });
      } else {
        hud.hint(`${foe.name}: ${game.attackProblem(u, foe, atk ?? u.attacks[0])}`);
      }
      return;
    }
    const prop = game.grid.props.get(key(hovered.x, hovered.z));
    if (prop && ['floodgate', 'obelisk', 'shrine'].includes(prop.kind)) {
      const why = game.shrineProblem(u, hovered.x, hovered.z);
      if (why) return void hud.hint(why);
      if (prop.kind === 'floodgate') {
        const tiles = areaTiles(game.grid, prop, 2).filter((t) => !game.grid.isSolid(t.x, t.z));
        board.setChain?.(tiles, 0x38bdf8, '🌊');
        hud.hint('Floodgate Lever (free, once a fight): floods nearby tiles with water for Lightning & Cold combos!', true);
      } else if (prop.kind === 'obelisk') {
        hud.hint('Arcane Obelisk (action, once a fight): fires 2d6 chain lightning (DEX DC 14) at up to 3 foes in sight!', true);
      } else {
        hud.hint('Blood Shrine (bonus action, once a fight): sacrifice 25% max HP to restore a 1st-level spell slot (or +10 Temp HP)!', true, { warn: true });
      }
      return;
    }
    if (prop?.kind === 'lever') {
      const why = game.leverProblem(u, hovered.x, hovered.z);
      if (why) return void hud.hint(why);
      const gates = [...game.grid.gates.values()];
      board.cone.set(gates);
      hud.hint(`Pull the lever (free, once a turn): the portcullis ${prop.pulled ? 'rises' : 'drops, blocking the way but not sight'}. The clang carries`, true);
      return;
    }
    if (prop?.kind === 'brazier') {
      const why = game.brazierProblem(u, hovered.x, hovered.z);
      if (why) return void hud.hint(why);
      const tiles = game.spillTiles(u, prop);
      board.cone.set(tiles);
      const chain = previewChain('fire', tiles);
      const caught = tiles.map((t) => visibleUnitAt(t.x, t.z)).filter(Boolean);
      hud.hint(`Tip the brazier (your action): coals land on ${tiles.length} tile${tiles.length === 1 ? '' : 's'}`
        + (caught.length ? `, catching ${listNames(caught.map((c) => c.name))} (DEX save DC ${SPILL_DC}, 2d6 fire)` : '')
        + `, and burn whoever steps on them (1d6) for ${BURN_TURNS} turns${chain}`, true, { warn: caught.some((c) => c.team === u.team) });
      return;
    }
    if (game.grid.chests.has(key(hovered.x, hovered.z))) {
      const why = game.chestProblem(u, hovered.x, hovered.z);
      const odd = game.grid.chests.get(key(hovered.x, hovered.z)).suspected;
      hud.hint(why ?? (odd ? 'Open the chest… if you dare. Those are teeth marks.' : 'Open the chest (free, once per turn)'), !why);
      return;
    }
    const node = reach.get(key(hovered.x, hovered.z));
    if (node && node.dist > 0 && game.canEndOn(u, hovered.x, hovered.z)) {
      const path = pathFrom(reach, hovered.x, hovered.z);
      board.path.set(path.slice(1));
      const danger = provokingSteps(u, path);
      board.danger.set(danger);
      const who = game.provokers(u, path).map((f) => f.name);
      if (who.length) tips.notice('provoke', { touch: touching() });
      // Tharok's charge and a basilisk's stare are said even with the zones off: they're the ones that bite.
      const near = threats.near(hovered.x, hovered.z, { all: threats.active });
      const reachers = threats.active ? near.map((r) => r.unit.name) : [];
      const chargers = near.filter((r) => r.charge).map((r) => r.unit.name);
      const stone = [...new Set(near.filter((r) => r.stone).map((r) => r.unit.cls))];
      const edge = [...new Set(near.filter((r) => r.edge).map((r) => r.unit.cls))];
      const flights = stairsOn(path);
      const echo = board.echoes?.get(key(hovered.x, hovered.z));
      const echoNote = echo && board.isExplored(hovered.x, hovered.z)
        ? (echo.count > 1 ? `Echo: ${echo.count} heroes fell here (last: ${echo.hero}, round ${echo.round})` : `Echo: ${echo.hero} fell here in round ${echo.round}`)
        : '';
      const hk = key(hovered.x, hovered.z);
      const bridgeNote = game.bridges?.has(hk) ? ' · 🌉 COLLAPSIBLE BRIDGE (blasts drop into chasm!)' : '';
      const craterNote = game.craters?.has(hk) ? ' · 💥 BLAST CRATER (difficult terrain)' : '';
      hud.hint(`Move ${node.dist * 5} ft` + (flights ? ` · ${flights}` : '') + (who.length ? ` · provokes an opportunity attack from ${who.join(' and ')}` : '')
        + (reachers.length ? ` · in reach of ${listNames(reachers)} next turn` : '')
        + (chargers.length ? ` · ${listNames(chargers)} could charge you here (extra damage, STR save or prone)` : '')
        + (stone.length ? ` · a ${stone.join(' or ')}’s bite here can turn you to stone` : '')
        + (edge.length ? ` · at the chasm’s edge: a ${edge.join(' or ')} could throw you over` : '')
        + bridgeNote + craterNote
        + (echoNote ? ` · ${echoNote}` : ''), true, { warn: Boolean(bridgeNote) });
    } else if (!foe) {
      const hk = key(hovered.x, hovered.z);
      if (game.bridges?.has(hk) && board.isExplored(hovered.x, hovered.z)) {
        hud.hint('🌉 Collapsible Bridge — heavy explosions or boss slams drop this span into the chasm!', true, { warn: true });
        return;
      }
      if (game.craters?.has(hk) && board.isExplored(hovered.x, hovered.z)) {
        hud.hint('💥 Blast Crater — scorched rubble (difficult terrain)');
        return;
      }
      const echo = board.echoes?.get(hk);
      if (echo && board.isExplored(hovered.x, hovered.z)) {
        hud.hint(echo.count > 1 ? `Echo: ${echo.count} heroes fell here (last: ${echo.hero}, round ${echo.round})` : `Echo: ${echo.hero} fell here in round ${echo.round}`);
      }
    }
  }

  /** Grapple targeting: adjacent enemies light up, the hint shows the contest. */
  function refreshGrapple(u) {
    board.targets.set(game.enemiesOf(u).filter((f) => !unseen(f) && !game.grappleProblem(u, f)));
    const foe = hovered && visibleUnitAt(hovered.x, hovered.z);
    if (!foe || foe.team === u.team) {
      hud.hint('Grapple: click an enemy next to you · Esc to cancel');
      return;
    }
    board.hover.set([hovered]);
    const why = game.grappleProblem(u, foe);
    hud.hint(why ? `${foe.name}: ${why}`
      : `Grapple → ${foe.name}: Athletics ${signed(game.shoveBonus(u))} vs their ${signed(game.shoveResist(foe))}; win and it can’t move while you stay next to it`, !why);
  }

  /** Giving a potion: hurt allies next to the hero light up. */
  function refreshFeed(u) {
    board.targets.set(game.units.filter((a) => a.team === u.team && !game.feedProblem(u, a)));
    const ally = hovered && (visibleUnitAt(hovered.x, hovered.z) ?? game.dyingAt(hovered.x, hovered.z));
    if (!ally || ally.team !== u.team || ally === u) {
      hud.hint(`Give potion: click an ally ${game.rules >= 6 ? 'within 15 ft' : 'next to you'} · Esc to cancel`);
      return;
    }
    board.hover.set([hovered]);
    const why = game.feedProblem(u, ally);
    hud.hint(why ? `${ally.name}: ${why}` : `Give potion → ${ally.name}: 2d4 + 2 HP (${ally.hp}/${ally.maxHp} now)`, !why);
  }

  /** Rules 6, alchemist's fire: foes in reach light up; the hint gives the odds. */
  function refreshFlask(u) {
    board.targets.set(game.enemiesOf(u).filter((f) => !unseen(f) && !game.flaskProblem(u, f)));
    const foe = hovered && visibleUnitAt(hovered.x, hovered.z);
    if (!foe || foe.team === u.team) {
      hud.hint('Alchemist’s fire: click an enemy within 20 ft · Esc to cancel');
      return;
    }
    board.hover.set([hovered]);
    const why = game.flaskProblem(u, foe);
    if (why) return hud.hint(`${foe.name}: ${why}`);
    const ac = game.acOf(foe) + game.coverBonus(u, foe);
    const need = Math.min(20, Math.max(2, ac - (abilityMod(u.stats.dex) + u.prof)));
    hud.hint(`Alchemist’s fire → ${foe.name}: ${Math.round(((21 - need) / 20) * 100)}% to hit · 1d4 fire, then it burns`, true);
  }

  /** Rules 6, caltrops: the tiles they can go on light up. */
  function refreshCaltrops(u) {
    const tiles = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const x = u.x + dx, z = u.z + dz;
      if (!game.caltropProblem(u, x, z) && board.isExplored(x, z)) tiles.push({ x, z });
    }
    board.reach.set(tiles);
    if (!hovered) return hud.hint('Caltrops: click a floor tile within 10 ft · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.caltropProblem(u, hovered.x, hovered.z);
    hud.hint(why ? `Caltrops: ${why}` : 'Caltrops here: whoever steps on them saves (DEX 15) or takes 1 and stops', !why);
  }

  /** Rules 13, a Trapper's snare: the free tiles next to the ranger light up. */
  function refreshSnare(u) {
    const tiles = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!game.snareProblem(u, u.x + dx, u.z + dz)) tiles.push({ x: u.x + dx, z: u.z + dz });
    }
    board.reach.set(tiles);
    if (!hovered) return hud.hint('Snare: click a free tile next to you · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.snareProblem(u, hovered.x, hovered.z);
    hud.hint(why ? `Snare: ${why}` : `Snare here: the first foe to step in is held (STR ${game.snareDC(u)} to break free)`, !why);
  }

  /** Rules 7: a torch or Light: the tiles it can land on; the hover shows what it would light. */
  function refreshLight(u, spell) {
    const name = spell ? 'Light' : 'Torch';
    const range = spell ? 6 : 4;
    const tiles = [];
    for (let dz = -range; dz <= range; dz++) for (let dx = -range; dx <= range; dx++) {
      if (!game.lightProblem(u, u.x + dx, u.z + dz, spell)) tiles.push({ x: u.x + dx, z: u.z + dz });
    }
    board.reach.set(tiles);
    if (!hovered) return hud.hint(`${name}: click a tile within ${spell ? 30 : 20} ft · Esc to cancel`);
    const why = game.lightProblem(u, hovered.x, hovered.z, spell);
    const r = spell ? 4 : 2;
    const lit = [];
    if (!why) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) lit.push({ x: hovered.x + dx, z: hovered.z + dz });
    board.hover.set(why ? [hovered] : lit.filter((t) => game.grid.inBounds(t.x, t.z) && !game.grid.isWall(t.x, t.z)));
    hud.hint(why ? `${name}: ${why}` : `${name} here: lights ${spell ? 20 : 10} ft around it for the rest of the fight`, !why);
  }

  /** Rules 7: smash: the barrels and crates next to the hero. */
  function refreshSmash(u) {
    const tiles = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!game.smashProblem(u, u.x + dx, u.z + dz)) tiles.push({ x: u.x + dx, z: u.z + dz });
    }
    board.reach.set(tiles);
    if (!hovered) return hud.hint('Smash: click a barrel or crate next to you · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.smashProblem(u, hovered.x, hovered.z);
    const prop = game.grid.props.get(`${hovered.x},${hovered.z}`);
    hud.hint(why ? `Smash: ${why}` : `Smash the ${prop.kind}: ${prop.hp ?? PROP_HP[prop.kind]} HP left, and it’s cover no more once broken`, !why);
  }

  /** The tiles next to the hero where `problem` finds nothing wrong. */
  function around(u, problem) {
    const tiles = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!problem(u, u.x + dx, u.z + dz)) tiles.push({ x: u.x + dx, z: u.z + dz });
    }
    return tiles;
  }

  /** Rules 8: bar a door: the doors next to the hero. */
  function refreshBar(u) {
    board.reach.set(around(u, (h, x, z) => game.barProblem(h, x, z)));
    if (!hovered) return hud.hint('Bar door: click a door next to you · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.barProblem(u, hovered.x, hovered.z);
    const open = game.grid.doors.get(`${hovered.x},${hovered.z}`)?.open;
    hud.hint(why ? `Bar door: ${why}` : `${open ? 'Shut and bar' : 'Bar'} this door: a monster needs STR ${BAR_DC} to break it, 2 easier each try`, !why);
  }

  /** Rules 8: disarm: the found traps next to the hero, with the odds. */
  function refreshDisarm(u) {
    board.reach.set(around(u, (h, x, z) => game.disarmProblem(h, x, z)));
    if (!hovered) return hud.hint('Disarm: click a trap you’ve found next to you · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.disarmProblem(u, hovered.x, hovered.z);
    if (why) return hud.hint(`Disarm: ${why}`);
    const bonus = game.disarmBonus(u);
    const pct = (need) => Math.round(Math.min(1, Math.max(0, (21 - need) / 20)) * 100);
    const ok = pct(TRAP_DC - bonus);
    const boom = 100 - pct(TRAP_DC - 4 - bonus); // a total of DC − 5 or less
    hud.hint(`Disarm: ${ok}% to rig it against the monsters (DEX ${signed(bonus)} vs DC ${TRAP_DC}) · ${boom}% it goes off on you`, true);
  }

  /** Rules 9: the owl's flight: the tiles it can reach, and the foe it would distract there. */
  function refreshOwl(u) {
    const owl = u.familiar;
    const tiles = [];
    for (let dz = -OWL_RANGE; dz <= OWL_RANGE; dz++) for (let dx = -OWL_RANGE; dx <= OWL_RANGE; dx++) {
      const x = owl.x + dx, z = owl.z + dz;
      if (board.isExplored(x, z) && !game.owlProblem(u, x, z)) tiles.push({ x, z });
    }
    board.reach.set(tiles);
    if (!hovered) return hud.hint('Owl: click a tile within 60 ft of it · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.owlProblem(u, hovered.x, hovered.z);
    if (why) return hud.hint(`Owl: ${why}`);
    const foe = game.owlTarget(u, hovered);
    if (foe && !unseen(foe)) board.targets.set([foe]);
    const near = game.living('monsters').some((m) => !m.unaware && Math.max(Math.abs(m.x - hovered.x), Math.abs(m.z - hovered.z)) <= 1);
    hud.hint(foe && !unseen(foe) ? `Owl: distract ${foe.name}: the next hero to attack it has advantage${near ? ' · a monster beside it may swat it' : ''}` : 'Owl: fly here and look around', true);
  }

  /** Rules 9: the prisoner next to the hero. */
  function refreshFree(u) {
    board.reach.set(around(u, (h, x, z) => game.freeProblem(h, x, z)));
    if (!hovered) return hud.hint('Free prisoner: click the prisoner next to you · Esc to cancel');
    board.hover.set([hovered]);
    const why = game.freeProblem(u, hovered.x, hovered.z);
    hud.hint(why ? `Free prisoner: ${why}` : 'Break their chains: they slip away and give you what they hid', !why);
  }

  /** Help targeting: adjacent enemies light up, the hint says who it helps. */
  function refreshHelp(u) {
    board.targets.set(game.enemiesOf(u).filter((f) => !unseen(f) && !game.helpProblem(u, f)));
    const foe = hovered && visibleUnitAt(hovered.x, hovered.z);
    if (!foe || foe.team === u.team) {
      hud.hint('Help: click an enemy next to you · Esc to cancel');
      return;
    }
    board.hover.set([hovered]);
    const why = game.helpProblem(u, foe);
    hud.hint(why ? `${foe.name}: ${why}`
      : `Help → ${foe.name}: the next ally to attack it before your next turn has advantage`, !why);
  }

  /** Shove or Push targeting: adjacent enemies light up, the hint shows the contest (and where a push lands). */
  function refreshShove(u, push) {
    const name = push ? 'Push' : 'Shove';
    board.targets.set(game.enemiesOf(u).filter((f) => !unseen(f) && !game.shoveProblem(u, f, push)));
    const foe = hovered && visibleUnitAt(hovered.x, hovered.z);
    if (!foe || foe.team === u.team) {
      hud.hint(`${name}: click an enemy next to you · Esc to cancel`);
      return;
    }
    const why = game.shoveProblem(u, foe, push);
    const to = push && !why ? game.pushTo(u, foe) : null;
    board.hover.set(to ? [hovered, { x: to.x, z: to.z }] : [hovered]);
    const win = !push ? 'it is knocked prone' : to?.fall ? 'it goes over the edge' : to?.tumble ? 'it tumbles down the stairs (1d6, prone)' : 'it is pushed 5 ft back';
    const sb = why ? { badges: [], lethal: false, staggerBreak: false } : shovePreviewBadges(game, u, foe, push, to);
    const badgeStr = sb.badges.length ? ` · ${sb.badges.join(' · ')}` : '';
    hud.hint(why ? `${foe.name}: ${why}`
      : `${name} → ${foe.name}: Athletics ${signed(game.shoveBonus(u))} vs their ${signed(game.shoveResist(foe))}; win and ${win}${badgeStr}`, !why, { warn: sb.lethal || sb.staggerBreak });
  }

  /** The unit on a tile, unless it's a monster lurking out of sight. */
  function visibleUnitAt(x, z) {
    game = deps.game();
    const u = game.unitAt(x, z);
    return u && !unseen(u) ? u : null;
  }

  /** The unit (or corpse) a unit-targeted spell would hit on tile t. */
  function spellTargetAt(t, s) {
    if (!t) return null;
    game = deps.game();
    if (s.targeting === 'corpse') return game.corpses().find((c) => c.x === t.x && c.z === t.z) ?? null;
    return visibleUnitAt(t.x, t.z) ?? (s.targeting === 'ally' ? game.dyingAt(t.x, t.z) : null);
  }

  /** One-line preview of what a unit-targeted spell will do to `t`. */
  function spellPreview(u, id, t) {
    const s = SPELLS[id];
    switch (id) {
      case 'magicMissile': {
        const darts = s.darts + lowestSlot(u, 1) - 1;
        const one = diceRange(s.damage);
        shade(t, { min: one.min * darts, max: one.max * darts });
        return `Magic Missile → ${t.name}: ${darts} darts × 1d4+1 (${one.min * darts}–${one.max * darts}), never misses`;
      }
      case 'spiritualWeapon': {
        const mod = abilityMod(u.stats[u.castStat]);
        const cost = u.spiritWeapon ? 'no slot' : `a ${u.slots[2] ? '2nd' : '3rd'}-level slot`;
        const slot = u.spiritWeapon?.slot ?? lowestSlot(u, 2);
        const dice = 1 + Math.floor(Math.max(0, slot - 2) / 2);
        const range = diceRange(`${dice}d8`, mod);
        shade(t, range);
        return `Spiritual Weapon → ${t.name}: ${pct(hitChance(u.prof + mod, game.acOf(t)))} to hit (${signed(u.prof + mod)} vs AC ${game.acOf(t)}), ${dice}d8${signed(mod)} force (${range.min}–${range.max}) · ${cost}`;
      }
      case 'huntersMark':
        return `Hunter’s Mark → ${t.name}: +1d6 on your weapon hits against it · a 1st-level slot`;
      case 'hex':
        return `Hex → ${t.name}: +1d6 necrotic on every hit against it · a ${ordinalSlot(u, 1)}-level slot`;
      case 'scorchingRay': {
        const slot = lowestSlot(u, 2);
        const toHit = u.prof + abilityMod(u.stats[u.castStat]);
        const cover = game.coverBonus(u, t);
        const each = hitChance(toHit, game.acOf(t) + cover, game.attackMods(u, t, { name: s.name, reach: s.range }).mode);
        return `Scorching Ray → ${t.name}: ${s.rays + slot - 2} rays, each ${pct(each)} to hit (${signed(toHit)} vs AC ${game.acOf(t)}${coverText(cover)}) for 2d6 fire · a ${ordinalSlot(u, 2)}-level slot`;
      }
      case 'sacredFlame':
      case 'viciousMockery': {
        const stat = s.save;
        const range = diceRange(s.damage);
        shade(t, range);
        const what = id === 'sacredFlame' ? 'radiant' : 'psychic and disadvantage on its next attack';
        return `${s.name} → ${t.name}: ${pct(game.saveOdds(t, stat, game.spellDC(u)))} it fails · ${s.damage} ${what} (${range.min}–${range.max}), ` +
          `${stat.toUpperCase()} save DC ${game.spellDC(u)} negates (their ${stat.toUpperCase()} ${signed(abilityMod(t.stats[stat]))})`;
      }
      case 'cureWounds':
      case 'healingWord': {
        const [n, d] = s.heal;
        return `${s.name} → ${t === u ? 'yourself' : t.name}: heal ${n}d${d}${signed(abilityMod(u.stats[u.castStat]))} (HP ${t.hp}/${t.maxHp})`;
      }
      case 'bardicInspiration':
        return `Bardic Inspiration → ${t.name}: a d${u.inspirationDie} for a near miss or a failed save · ${u.inspiration} left`;
      case 'greaterInvisibility':
        return `${s.name} → ${t === u ? 'yourself' : t.name}: advantage on their attacks, disadvantage on attacks against them · a ${ordinalSlot(u, s.level)}-level slot`;
      case 'deathWard':
        return `${s.name} → ${t === u ? 'yourself' : t.name}: the next drop to 0 HP leaves 1 instead (${ordinalSlot(u, s.level)}-level slot)`;
      default:
        return `${s.name} → ${t.name}`;
    }
  }

  /** The slot a spell of `level` would spend: the lowest one left at that level or above. */
  function lowestSlot(u, level) {
    return Object.keys(u.slots).map(Number).sort((a, b) => a - b).find((l) => l >= level && u.slots[l] > 0) ?? level;
  }
  const ordinalSlot = (u, level) => ({ 1: '1st', 2: '2nd', 3: '3rd' })[lowestSlot(u, level)] ?? `${lowestSlot(u, level)}th`;

  function refreshSpell(u, id, opts) {
    const s = SPELLS[id];
    switch (s.targeting) {
      case 'enemy':
      case 'ally':
      case 'corpse': {
        const layer = s.targeting === 'ally' ? board.allies : board.targets;
        layer.set(game.spellTargets(u, id, opts).filter((t) => !unseen(t)));
        const t = spellTargetAt(hovered, s);
        if (t) {
          board.hover.set([hovered]);
          const why = game.spellProblem(u, id, t, opts);
          hud.hint(why ? `${t.name}: ${why}` : spellPreview(u, id, t), !why);
        } else {
          const what = { enemy: 'an enemy', ally: 'an ally or yourself', corpse: 'a corpse' }[s.targeting];
          hud.hint(`${s.name}: click ${what} · Esc to cancel`);
        }
        break;
      }
      case 'cone': {
        if (!hovered || (hovered.x === u.x && hovered.z === u.z)) {
          hud.hint(`${s.name}: point the cone with the mouse, click to cast · Esc to cancel`);
          return;
        }
        const tiles = coneTiles(game.grid, u, directionTo(u, hovered), s.range);
        board.cone.set(tiles);
        const chain = id === 'burningHands' ? previewChain('fire', tiles) : '';
        const caught = tiles.map((t) => visibleUnitAt(t.x, t.z)).filter(Boolean);
        const allies = caught.filter((c) => c.team === u.team);
        const foes = caught.filter((c) => c.team !== u.team);
        if (id === 'fear') {
          hud.hint(`${s.name}: WIS save DC ${game.spellDC(u)} or frightened for ${s.turns} turns · ` +
            (foes.length ? `catches ${foes.map((f) => f.name).join(', ')}` : 'no enemies in the cone') +
            (allies.length ? ' · the party is spared' : ''), true);
          break;
        }
        hud.hint(
          `${s.name}: ${2 + lowestSlot(u, 1)}d6 fire, DEX save DC ${game.spellDC(u)} for half · ` +
            (foes.length ? `hits ${foes.map((f) => f.name).join(', ')}` : 'no enemies in the cone') +
            (allies.length ? (u.sculpt ? ' · Sculpt Spells: the party is spared'
              : ` · ⚠ also burns ${allies.map((a) => a.name).join(', ')}!`) : '') + chain,
          true,
        );
        break;
      }
      case 'line': {
        if (!hovered || (hovered.x === u.x && hovered.z === u.z)) {
          hud.hint(`${s.name}: aim the bolt with the mouse, click to cast · Esc to cancel`);
          return;
        }
        const tiles = lineTiles(game.grid, u, hovered, s.range);
        board.cone.set(tiles);
        const chain = id === 'lightningBolt' ? previewChain('lightning', tiles) : '';
        const caught = tiles.map((t) => visibleUnitAt(t.x, t.z)).filter(Boolean);
        const allies = caught.filter((c) => c.team === u.team);
        const foes = caught.filter((c) => c.team !== u.team);
        hud.hint(
          `${s.name}: ${s.damage} lightning in a line, DEX save DC ${game.spellDC(u)} for half · ` +
            (foes.length ? `hits ${foes.map((f) => f.name).join(', ')}` : 'no enemies in the line') +
            (allies.length ? (u.sculpt ? ' · Sculpt Spells: the party is spared'
              : ` · ⚠ also strikes ${allies.map((a) => a.name).join(', ')}!`) : '') + chain,
          true,
        );
        break;
      }
      case 'area': {
        if (!hovered) {
          hud.hint(`${s.name}: pick the point of the blast · Esc to cancel`);
          return;
        }
        const why = game.spellProblem(u, id, hovered, opts);
        if (why) {
          hud.hint(`${s.name}: ${why}`);
          return;
        }
        const tiles = areaTiles(game.grid, hovered, s.radius);
        board.cone.set(tiles);
        board.hover.set([hovered]);
        board.setRunes(hovered, s.radius, id);
        const chainKind = id === 'fireball' ? 'fire+blast' : id === 'callLightning' ? 'lightning' : id === 'iceStorm' ? 'cold' : id === 'shatter' ? 'blast' : null;
        const chain = chainKind ? previewChain(chainKind, tiles) : '';
        const caught = tiles.map((t) => visibleUnitAt(t.x, t.z)).filter(Boolean);
        const allies = caught.filter((c) => c.team === u.team);
        const foes = caught.filter((c) => c.team !== u.team);
        if (id === 'entangle') {
          hud.hint(`${s.name}: STR save DC ${game.spellDC(u)} or restrained for ${s.turns} turn · ` +
            (foes.length ? `catches ${foes.map((f) => f.name).join(', ')}` : 'no enemies caught') +
            (allies.length ? ` · ⚠ also holds ${allies.map((a) => a.name).join(', ')}!` : ''), true);
          break;
        }
        if (id === 'callLightning') {
          const cost = u.storm ? 'no slot (the storm is up)' : `a ${ordinalSlot(u, 3)}-level slot, then a free bolt each turn`;
          hud.hint(`${s.name}: ${s.damage} lightning in ${s.radius * 5} ft, DEX save DC ${game.spellDC(u)} for half · ` +
            (foes.length ? `hits ${foes.map((f) => f.name).join(', ')}` : 'no enemies caught') +
            (allies.length ? ` · ⚠ also strikes ${allies.map((a) => a.name).join(', ')}!` : '') + ` · ${cost}${chain}`, true);
          break;
        }
        hud.hint(
          `${s.name}: ${id === 'shatter' ? `${2 + lowestSlot(u, 2)}d8` : s.damage} ${{ iceStorm: 'hail and cold', shatter: 'thunder' }[id] ?? 'fire'} in ${s.radius * 5} ft, ${(s.save ?? 'dex').toUpperCase()} save DC ${game.spellDC(u)} for half · ` +
            (foes.length ? `hits ${foes.map((f) => f.name).join(', ')}` : 'no enemies caught') +
            (allies.length ? (u.sculpt ? ' · Sculpt Spells: the party is spared'
              : ` · ⚠ also ${{ iceStorm: 'pounds', shatter: 'deafens' }[id] ?? 'burns'} ${allies.map((a) => a.name).join(', ')}!`) : '') + chain,
          true,
        );
        break;
      }
      case 'tile': {
        board.teleport.set(game.teleportTiles(u));
        if (hovered) {
          const ok = !game.spellProblem(u, id, hovered, opts);
          if (ok) board.hover.set([hovered]);
          hud.hint(ok ? `${s.name}: teleport here (bonus action)` : 'Pick an empty spot you can see within 30 ft', ok);
        } else {
          hud.hint(`${s.name}: click a purple tile · Esc to cancel`);
        }
        break;
      }
      default:
        hud.hint('');
    }
  }

  function refreshOil(u) {
    if (!hovered) {
      hud.hint('Oil Flask: pick a floor tile within 20 ft to coat a 3×3 flammable slick · Esc to cancel');
      return;
    }
    const why = game.oilProblem(u, hovered.x, hovered.z);
    if (why) {
      hud.hint(`Oil Flask: ${why}`);
      return;
    }
    const tiles = areaTiles(game.grid, hovered, 1);
    board.cone.set(tiles);
    board.hover.set([hovered]);
    const burning = game.burningTiles();
    const ignites = tiles.some((t) => burning.has(key(t.x, t.z)));
    hud.hint(`Oil Flask: coats ${tiles.length} tiles in slippery oil (DEX DC 12 or prone)${ignites ? ' · 🔥 touches coals & erupts immediately!' : ' · ignite with fire!'}`, true);
  }

  return { refresh, visibleUnitAt, spellTargetAt };
}
