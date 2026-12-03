// A caster gathering a spell before it goes off (drawn only): motes in the spell's school colour
// spiral in to the caster's hands and swell into a ball of light, which bursts as the spell is
// released. A cantrip is a quick small glow; the higher the spell's level, the longer and
// brighter the gathering. Under `calm()` there's no gathering at all.

import * as THREE from 'three';
import { tween, linear, calm, keepAwake } from './tween.js';
import { puff, star } from './effects.js';
import { schoolColor } from './glyphs.js';
import { SPELLS } from '../game/abilities.js';

const MS = [220, 300, 360, 420]; // by spell level (cantrip, 1st, 2nd, 3rd and up)

const glow = (map, color) => new THREE.SpriteMaterial({
  map, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
});

/** The spell's level: 0 for a cantrip or a bolt's kind ('fire', 'necro', 'eldritch'). */
export const spellLevel = (id) => SPELLS[id]?.level ?? 0;

/**
 * Gathers the light of spell `id` at the hands of `view` (a UnitView, already turned to face its
 * target), while the casting gesture plays. Resolves when it's gathered; the ball then bursts.
 */
export async function windUp(view, id) {
  if (calm() || !view?.figure || !view.group.visible || !view.group.parent) return;
  const level = Math.min(3, spellLevel(id));
  const color = schoolColor(id);
  const scene = view.group.parent;
  const h = view.model?.height ?? 1.2;
  const hands = () => view.figure.localToWorld(new THREE.Vector3(0, h * 0.45, 0.4));
  const ball = new THREE.Sprite(glow(puff(), color));
  ball.renderOrder = 6;
  const core = new THREE.Sprite(glow(star(), 0xffffff));
  core.renderOrder = 6;
  const count = 6 + level * 3;
  const motes = Array.from({ length: count }, (_, i) => {
    const s = new THREE.Sprite(glow(star(), color));
    s.renderOrder = 6;
    s.userData = { a: (i / count) * Math.PI * 2 + Math.random() * 0.4, r: 0.45 + Math.random() * 0.3, y: (Math.random() - 0.3) * 0.5, delay: Math.random() * 0.3 };
    return s;
  });
  scene.add(ball, core, ...motes);
  const size = 0.3 + level * 0.12;
  const ms = MS[level];
  keepAwake(ms + 400);
  const at = new THREE.Vector3();
  await tween(ms, (t) => {
    at.copy(hands());
    for (const s of motes) {
      const { a, r, y, delay } = s.userData;
      const u = Math.max(0, Math.min(1, (t - delay) / (1 - delay)));
      const e = u * u;
      const turn = a + u * 2.6;
      s.position.set(at.x + Math.cos(turn) * r * (1 - e), at.y + y * (1 - e), at.z + Math.sin(turn) * r * (1 - e));
      s.scale.setScalar(0.11 + level * 0.025);
      s.material.opacity = u <= 0 ? 0 : Math.min(1, u * 5) * (1 - Math.max(0, u - 0.85) / 0.15);
    }
    ball.position.copy(at);
    ball.scale.setScalar(size * (0.2 + t * 0.8) * (1 + 0.08 * Math.sin(t * 40)));
    ball.material.opacity = t;
    core.position.copy(at);
    core.scale.setScalar(size * 0.7 * t);
    core.material.opacity = 0.9 * t;
    core.material.rotation = t * 2;
  }, linear);
  for (const s of motes) {
    s.removeFromParent();
    s.material.dispose();
  }
  // The release: a quick swell and fade, not waited on.
  tween(200, (t) => {
    ball.position.copy(hands());
    core.position.copy(ball.position);
    ball.scale.setScalar(size * (1 + t * 1.4));
    ball.material.opacity = 1 - t;
    core.scale.setScalar(size * (0.6 + t * 0.8));
    core.material.opacity = 0.9 * (1 - t);
  }, linear).then(() => {
    for (const s of [ball, core]) {
      s.removeFromParent();
      s.material.dispose();
    }
  });
}
