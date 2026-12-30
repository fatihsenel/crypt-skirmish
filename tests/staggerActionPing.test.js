import { describe, it, expect, beforeEach } from 'vitest';
import { Game, RULES } from '../src/game/combat.js';
import { seeded } from '../src/game/dice.js';
import { newCampaign, runDifficulty } from '../src/game/campaign.js';
import { levelById } from '../src/game/maps.js';
import { poisePipsText } from '../src/game/stagger.js';
import { isActionCamOn, setActionCamOn, createActionCam } from '../src/render/actionCam.js';
import { RoomCore, BEACON_KINDS } from '../worker/src/room.js';

function makeLocalStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => { m.clear(); },
  };
}

beforeEach(() => {
  globalThis.localStorage = makeLocalStorage();
});

describe('Rules 26: Poise / Stagger Break & Boss Arena Phylactery Crystals', () => {
  it('assigns poise pools, triggers STAGGERED (+50% dmg & skipped turn), and stays off on rules <= 25', () => {
    expect(RULES).toBeGreaterThanOrEqual(26);
    expect(poisePipsText(2, 4)).toBe('◆◆◇◇');

    const camp = newCampaign('normal');
    const arena = {
      id: 'stagger-test',
      name: 'Stagger Test',
      rows: [
        '#########',
        '#.......#',
        '#.F.o.g.#',
        '#.......#',
        '#########',
      ],
    };

    const gOld = new Game(arena, { party: camp.party, difficulty: runDifficulty('normal', 0), rng: seeded(7), rules: 25 });
    const oldOrc = gOld.living('monsters').find((m) => m.code === 'o');
    expect(oldOrc.maxPoise ?? 0).toBe(0);

    const g = new Game(arena, { party: camp.party, difficulty: runDifficulty('normal', 0), rng: seeded(7), rules: 26 });
    g.start();
    const hero = g.living('heroes')[0];
    const orc = g.living('monsters').find((m) => m.code === 'o');
    const gob = g.living('monsters').find((m) => m.code === 'g');
    expect(gob.maxPoise).toBe(0);
    // Give orc plenty of HP to survive hits while testing stagger mechanics
    orc.maxHp = 80;
    orc.hp = 80;
    orc.maxPoise = 3;
    orc.poise = 3;

    const events = [];
    g.on('stagger', (e) => events.push(['stagger', e.unit.id]));
    g.on('staggerRecover', (e) => events.push(['recover', e.unit.id]));

    g.chipPoise(orc, 2, hero, 'shove');
    expect(orc.poise).toBe(1);
    expect(orc.staggered).toBe(0);

    const broke = g.chipPoise(orc, 1, hero, 'hit');
    expect(broke).toBe(true);
    expect(orc.staggered).toBe(1);
    expect(g.momentum).toBeGreaterThanOrEqual(15);
    expect(events).toContainEqual(['stagger', orc.id]);

    // While staggered, incoming damage is multiplied by 1.5x (+50%)
    const hpBefore = orc.hp;
    g.applyDamage(orc, 10, hero);
    expect(hpBefore - orc.hp).toBe(15);

    // On its next turn, staggered monster loses its turn and resets poise
    g.turn = g.order.indexOf(orc);
    g.beginTurn();
    expect(orc.staggered).toBe(0);
    expect(orc.poise).toBe(orc.maxPoise);
    expect(orc.actionUsed).toBe(true);
    expect(events).toContainEqual(['recover', orc.id]);
  });

  it('spawns 2 interactive Phylactery Crystals in campaign boss rooms and chips boss poise on shatter', () => {
    const camp = newCampaign('normal');
    const sanctum = levelById('sanctum');
    const g = new Game(sanctum, { party: camp.party, difficulty: runDifficulty('normal', 0), rng: seeded(42), rules: 26 });
    const boss = g.living('monsters').find((m) => m.boss);
    expect(boss).toBeDefined();
    expect(boss.maxPoise).toBe(6);

    const crystals = [...g.grid.props.values()].filter((p) => p.kind === 'phylactery');
    expect(crystals).toHaveLength(2);
    expect(g.hasCampaignCrystal()).toBe(true);
    const wardedAc = g.acOf(boss);

    // Move Fighter next to first crystal and shatter it
    const hero = g.living('heroes')[0];
    hero.x = crystals[0].x;
    hero.z = crystals[0].z;
    hero.actionUsed = false;
    const res = g.useShrine(hero, crystals[0].x, crystals[0].z);
    expect(res.ok).toBe(true);
    expect(res.remaining).toBe(1);
    expect(boss.poise).toBe(4); // -2 poise from crystal shatter
    hero.x = crystals[1].x;
    hero.z = crystals[1].z;
    hero.actionUsed = false;
    const res2 = g.useShrine(hero, crystals[1].x, crystals[1].z);
    expect(res2.ok).toBe(true);
    expect(g.hasCampaignCrystal()).toBe(false);
    expect(g.acOf(boss)).toBe(wardedAc - 2);
  });
});

describe('Item 4: Dynamic 3D Action Cam Director', () => {
  it('persists toggle state and safely skips when toggled off', () => {
    expect(isActionCamOn()).toBe(true);
    setActionCamOn(false);
    expect(isActionCamOn()).toBe(false);
    const cam = createActionCam({ stage: { camera: {}, controls: {} } });
    expect(cam.trigger({ x: 3, z: 3, label: 'TEST' })).toBe(false);
    setActionCamOn(true);
    expect(isActionCamOn()).toBe(true);
  });
});

describe('Item 6: Co-op Tactical Ping Wheel, 3D Planning Arrows & Emotes', () => {
  it('broadcasts upgraded beacon kinds with planning arrow coords and sanitized emote text', () => {
    expect(BEACON_KINDS).toEqual(expect.arrayContaining(['move', 'focus', 'warn', 'push', 'heal', 'emote']));
    const room = new RoomCore();
    room.hello('playerone1', 'Varek');
    room.hello('playertwo2', 'Ilsa');
    room.message('playerone1', { t: 'start', fight: { node: 'crypt', seed: 1, level: 3, difficulty: 'normal' } });

    const pingOut = room.message('playerone1', {
      t: 'beacon', x: 6, z: 4, kind: 'push', fromX: 3, fromZ: 4,
    });
    expect(pingOut.out).toHaveLength(1);
    expect(pingOut.out[0].msg).toMatchObject({
      t: 'beacon', x: 6, z: 4, kind: 'push', fromX: 3, fromZ: 4, name: 'Varek',
    });

    const emoteOut = room.message('playertwo2', {
      t: 'beacon', x: 3, z: 4, kind: 'emote', emote: 'Combo ready!<script>',
    });
    expect(emoteOut.out).toHaveLength(1);
    expect(emoteOut.out[0].msg.emote).toBe('Combo ready!script');

    const badOut = room.message('playerone1', { t: 'beacon', x: 99, z: 4, kind: 'focus' });
    expect(badOut.out).toHaveLength(0);
  });
});
