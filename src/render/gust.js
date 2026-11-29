// Shockwaves through the air, drawn only: a blast (Fireball, Thunderwave, Shatter, a lair's
// quake) sends a ring out from where it struck that shoves the room's mist, the haze at the
// edge of the known and the floating dust outward and thins them, and they drift back over a
// few seconds. `push(x, z)` is what every gust adds at a point now; haze.js, wisps.js and
// motes.js add it to what they draw. Reduced motion has none.

import { calm } from './tween.js';

const SPEED = 9; // tiles a second the front travels
const BACK = 0.75; // how fast the air settles again (1/s)
const gusts = []; // { x, z, at, radius, strength }
const out = { dx: 0, dz: 0, clear: 0 };

const now = () => performance.now() / 1000;

/** A blast at (x, z): pushes out to `radius` tiles, up to `strength` tiles at its middle. */
export function gust(x, z, radius = 3, strength = 0.6) {
  if (calm()) return 0;
  gusts.push({ x, z, at: now(), radius, strength });
  if (gusts.length > 6) gusts.shift();
  return 6000; // how long the air is moving, in ms (for keepAwake)
}

/** How far the gusts move the air at (x, z) now, and how much they thin it (0-1). Reused object. */
export function push(x, z) {
  out.dx = out.dz = out.clear = 0;
  if (!gusts.length) return out;
  const t = now();
  for (let i = gusts.length - 1; i >= 0; i--) {
    const g = gusts[i];
    const age = t - g.at;
    if (age > 7) {
      gusts.splice(i, 1);
      continue;
    }
    const ox = x - g.x;
    const oz = z - g.z;
    const r = Math.hypot(ox, oz);
    const reach = g.radius * 1.8; // it carries a little past the blast, weaker
    if (r > reach) continue;
    const since = age - r / SPEED; // the front reaches this point at r / SPEED
    if (since <= 0) continue;
    const fall = Math.max(0, 1 - r / reach) ** 0.7;
    // A hard shove as the front passes, then a slow drift home.
    const env = (1 - Math.exp(-since * 14)) * Math.exp(-since * BACK);
    const amount = g.strength * fall * env;
    const nx = r > 0.001 ? ox / r : 0;
    const nz = r > 0.001 ? oz / r : 0;
    out.dx += nx * amount;
    out.dz += nz * amount;
    out.clear = Math.max(out.clear, Math.min(0.85, fall * env * 0.9));
  }
  return out;
}

/** True while any gust is still moving the air. */
export const gusting = () => gusts.length > 0;
