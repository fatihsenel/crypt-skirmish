// Auto-Director Highlight Reel Scanner & Codec Helper (lazy-loaded off title budget).
// Deterministically simulates a fight replay record to locate its top dramatic moments
// (Nat 20 Crits, Stagger Breaks, Overkill Cleaves, Elemental Combos, Synchro Bursts,
// Boss Phase Shifts, Phylactery Shatters, and Final Blows) with exact command indices.

import { Game } from './combat.js';
import { seeded } from './dice.js';
import { runDifficulty } from './campaign.js';
import { applyCommand, monsterTurn, aiTurn, heroFell } from './replay.js';

/** Pick the best supported WebM MIME type for MediaRecorder. */
export function pickSupportedMimeType(MR = typeof MediaRecorder !== 'undefined' ? MediaRecorder : null) {
  if (!MR || typeof MR.isTypeSupported !== 'function') return '';
  const prefs = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return prefs.find((t) => {
    try { return MR.isTypeSupported(t); } catch { return false; }
  }) ?? '';
}

/**
 * Select the top `maxItems` highlights from a list, deduplicating per command index and
 * returning them in chronological order.
 */
export function selectTopHighlights(raw, { maxItems = 4 } = {}) {
  const byIdx = new Map();
  for (const h of raw ?? []) {
    const prev = byIdx.get(h.index);
    if (!prev || (h.score ?? 0) > (prev.score ?? 0)) byIdx.set(h.index, h);
  }
  return [...byIdx.values()]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.index - b.index)
    .slice(0, maxItems)
    .sort((a, b) => a.index - b.index);
}

/**
 * Deterministically scan a replay record (`rec`) on `level` and extract the top `maxItems`
 * dramatic highlights, returned in chronological order for Auto-Director playback.
 */
export function extractHighlights(rec, level, { maxItems = 4 } = {}) {
  if (!rec) return [];
  if (Array.isArray(rec.highlights) && rec.highlights.length) {
    return selectTopHighlights(rec.highlights, { maxItems });
  }
  if (!level || !Array.isArray(rec.log)) return [];
  const g = new Game(level, {
    party: rec.party,
    difficulty: runDifficulty(rec.difficulty ?? 'normal', rec.tier ?? 0),
    rng: seeded(rec.seed ?? 1),
    relics: rec.relics ?? [],
    bonds: rec.bonds ?? null,
    rules: rec.rules ?? 1,
    scout: rec.scout ?? null,
  });

  const raw = [];
  let cmdIndex = 0;

  const push = (entry) => {
    raw.push({
      id: `hl-${raw.length + 1}`,
      index: Math.max(0, cmdIndex - 1),
      round: g.round || 1,
      ...entry,
    });
  };

  g.on('attack', (r) => {
    if (!r.hit || r.attacker?.team !== 'heroes') return;
    if (r.crit) {
      push({
        kind: 'crit',
        icon: '🎲',
        title: `NAT 20 CRIT · ${r.attacker.name}`,
        subtitle: `${r.damage} dmg to ${r.target?.name ?? 'foe'}`,
        score: 110 + (r.damage ?? 0),
        x: r.target?.x ?? r.attacker.x,
        z: r.target?.z ?? r.attacker.z,
        accent: '#f0cf7b',
      });
    } else if ((r.damage ?? 0) >= 12) {
      push({
        kind: 'heavy',
        icon: '⚔',
        title: `Heavy Blow · ${r.attacker.name}`,
        subtitle: `${r.damage} dmg to ${r.target?.name ?? 'foe'}`,
        score: 60 + r.damage,
        x: r.target?.x ?? r.attacker.x,
        z: r.target?.z ?? r.attacker.z,
        accent: '#e2c07a',
      });
    }
  });

  g.on('stagger', (r) => {
    push({
      kind: 'stagger',
      icon: '⚡',
      title: `STAGGER BREAK · ${r.unit.name}`,
      subtitle: '+50% burst window opened!',
      score: 128,
      x: r.unit.x,
      z: r.unit.z,
      accent: '#f59e0b',
    });
  });

  g.on('overkill', (r) => {
    push({
      kind: 'overkill',
      icon: '💀',
      title: `OVERKILL CLEAVE · ${r.source.name}`,
      subtitle: r.spill ? `Cleaved ${r.roll?.total ?? 0} into ${r.spill.name}` : `+${r.overkill} excess dmg`,
      score: 135 + (r.overkill ?? 0),
      x: r.target.x,
      z: r.target.z,
      accent: '#ff5c77',
    });
  });

  g.on('elemental', (r) => {
    const labelMap = {
      electrify: ['⚡', 'ELECTRIFIED WATERS', '#60c8ff'],
      ignite: ['🔥', 'INFERNO IGNITION', '#ff8a3d'],
      kegBlast: ['💥', 'POWDER KEG BLAST', '#ff6b4a'],
      freeze: ['❄', 'FLASH FREEZE', '#93c5fd'],
      burnWeb: ['🕸', 'WEB INFERNO', '#fb923c'],
    };
    const meta = labelMap[r.kind];
    if (!meta) return;
    const pt = r.tiles?.[0] ?? r.unit ?? { x: r.x ?? 1, z: r.z ?? 1 };
    push({
      kind: 'elemental',
      icon: meta[0],
      title: meta[1],
      subtitle: `${r.saves?.length ?? r.hits?.length ?? 1} caught in chain`,
      score: 118,
      x: pt.x ?? 1,
      z: pt.z ?? 1,
      accent: meta[2],
    });
  });

  g.on('formationBreak', (r) => {
    push({
      kind: 'formation',
      icon: r.kind === 'shieldWall' ? '🛡' : '🔮',
      title: r.kind === 'shieldWall' ? 'SHIELD WALL SHATTERED' : 'RITUAL TETHER SEVERED',
      subtitle: `${r.unit.name} exposed (+10% Momentum)`,
      score: 108,
      x: r.unit.x,
      z: r.unit.z,
      accent: r.kind === 'shieldWall' ? '#f59e0b' : '#c084fc',
    });
  });

  g.on('shrine', (r) => {
    if (r.shrine === 'phylactery') {
      push({
        kind: 'phylactery',
        icon: '💎',
        title: r.remaining === 0 ? 'BOSS WARD SHATTERED' : 'PHYLACTERY CRACKED',
        subtitle: `${r.unit.name} shattered crystal`,
        score: r.remaining === 0 ? 145 : 112,
        x: r.x,
        z: r.z,
        accent: '#34d399',
      });
    }
  });

  g.on('bossPhase', (r) => {
    push({
      kind: 'bossPhase',
      icon: '🔥',
      title: `${r.unit.name.toUpperCase()} · PHASE II`,
      subtitle: r.line ?? 'The boss unleashes its fury!',
      score: 142,
      x: r.unit.x,
      z: r.unit.z,
      accent: '#ff5c77',
    });
  });

  g.on('synchro', (r) => {
    push({
      kind: 'synchro',
      icon: '⚡',
      title: `SYNCHRO BURST · ${r.unit.name}`,
      subtitle: r.id,
      score: 155,
      x: r.unit.x,
      z: r.unit.z,
      accent: '#c084fc',
    });
  });

  g.on('death', (r) => {
    if (r.unit.team !== 'monsters' || r.unit.servant || r.unit.summoned) return;
    const remaining = g.living('monsters').length;
    const isFinal = remaining === 0;
    push({
      kind: isFinal ? 'finalBlow' : 'kill',
      icon: isFinal ? '👑' : '☠',
      title: isFinal ? `FINAL BLOW · ${r.source?.name ?? 'Party'}` : `Slain · ${r.unit.name}`,
      subtitle: isFinal ? `Finished ${r.unit.name} to win!` : `Felled by ${r.source?.name ?? 'the party'}`,
      score: isFinal ? 165 : (r.unit.boss ? 150 : 82),
      x: r.unit.x,
      z: r.unit.z,
      accent: isFinal ? '#f0cf7b' : '#f87171',
    });
  });

  g.start();
  let guard = 0;
  while (!g.over && guard++ < 2500) {
    const u = g.current;
    if (aiTurn(g, u)) {
      for (const s of monsterTurn(g, u)) void s;
      g.endTurn();
      continue;
    }
    if (cmdIndex >= rec.log.length) break;
    const cmd = rec.log[cmdIndex++];
    const r = applyCommand(g, cmd);
    if (!r?.ok) break;
    if (cmd.type !== 'end' && cmd.type !== 'delay') heroFell(g, u);
  }

  // Fallback highlight if a short fight had no dramatic events
  if (!raw.length && rec.log.length > 0) {
    const lead = g.units.find((u) => u.team === 'heroes') ?? { x: 1, z: 1, name: 'Party' };
    raw.push({
      id: 'hl-1',
      index: 0,
      round: 1,
      kind: 'opening',
      icon: '⚔',
      title: `Opening Clash · ${level.name ?? 'Crypt'}`,
      subtitle: `${rec.log.length} tactical commands`,
      score: 50,
      x: lead.x,
      z: lead.z,
      accent: '#f0cf7b',
    });
  }

  // Keep highest-scoring play per command index, pick top maxItems, then restore chronological order
  const byIdx = new Map();
  for (const h of raw) {
    const prev = byIdx.get(h.index);
    if (!prev || h.score > prev.score) byIdx.set(h.index, h);
  }
  return [...byIdx.values()]
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, maxItems)
    .sort((a, b) => a.index - b.index);
}
