/* global F */
// Stage directions for the takes (takes.mjs), run in the page: `F` puts figures on their marks,
// gives someone the turn, fixes the dice and moves the camera. The fights themselves are the
// game's own: every blow, spell and spoken line goes through its rules and animations.
window.F = (() => {
  const D = window.__debug;
  const g = () => D.game();
  const F = {
    SPEECH: null, voices: null, bubble: null,
    /** The nth unit with this code (F, W, g, n, …). */
    u: (code, n = 0) => g().units.filter((u) => u.code === code)[n],
    view: (u) => D.views().get(u.id) ?? D.views().get(u),
    place(u, x, z, fx, fz) {
      u.x = x; u.z = z;
      const v = F.view(u);
      v.group.position.x = x; v.group.position.z = z;
      if (fx !== undefined) v.faceTowards(fx, fz);
      u.unaware = false; u.asleep = false; u.lurking = false; u.hidden = 0; if (u.conditions) for (const k of ['asleep', 'hidden']) delete u.conditions[k];
      return u;
    },
    /** Leaves only these foes in the room. */
    only(...keep) {
      const gone = g().units.filter((u) => u.team === 'monsters' && !keep.includes(u));
      for (const u of gone) {
        const v = F.view(u);
        u.alive = false; u.hp = 0;
        if (v) { v.group.visible = false; v.label.element.style.display = 'none'; v.group.position.set(-40, 0, -40); }
        u.x = -9; u.z = -9;
      }
      const G = g();
      G.order = G.order.filter((u) => !gone.includes(u));
    },
    /** These act next, in this order. */
    turns(...us) {
      const G = g();
      G.order = [...us, ...G.order.filter((u) => !us.includes(u))];
      G.turn = 0;
      G.beginTurn();
    },
    dice(v) { g().rng = typeof v === 'function' ? v : () => v; },
    hp(u, hp, max = u.maxHp) { u.maxHp = max; u.hp = hp; F.view(u).updateHp?.(); },
    i: (u) => g().units.indexOf(u),
    attack: (u, n = 0) => D.command({ type: 'attack', target: F.i(u), attack: n }),
    spell: (id, at, more) => D.command({ type: 'spell', id, ...(at?.code ? { target: F.i(at) } : at), ...more }),
    /** Teaches a spell the hero's level doesn't have, with the slots for it. */
    learn(u, id, level) { if (!u.spells.includes(id)) u.spells.push(id); u.slots[level] = Math.max(2, u.slots[level] ?? 0); },
    /** Everyone unhurt. */
    fresh() { for (const u of g().units) if (u.alive) F.hp(u, u.maxHp); },
    /** Marks for the fighter's, rogue's, wizard's and cleric's places. */
    party(...at) { g().units.filter((u) => u.team === 'heroes').forEach((u, i) => at[i] && F.place(u, ...at[i])); },
    hero: (n) => g().units.filter((u) => u.team === 'heroes')[n],
    end: () => D.command({ type: 'end' }),
    /** The only thing `u` says at these moments. */
    line(u, moments, text) {
      const pool = F.SPEECH[u.team === 'heroes' ? 'HEROES' : 'MONSTERS'][u.code];
      for (const m of moments.split(' ')) pool[m] = text ? [text] : [];
    },
    hushAll() { for (const side of ['HEROES', 'MONSTERS']) for (const p of Object.values(F.SPEECH[side])) for (const k of Object.keys(p)) p[k] = []; },
    say(u, text) { F.bubble.speak(F.view(u), text); F.voices.say(u, text); },
    /** The camera's path: [seconds, x, z, zoom, y (0-1 down the screen)] keys, eased between. */
    cam(...keys) {
      const { stage } = D;
      const t0 = window.__film.now();
      const cam = stage.camera;
      const at = (t) => {
        let i = keys.findIndex((k) => k[0] > t);
        if (i === 0 || keys.length === 1) return keys[0].slice(1);
        if (i < 0) return keys.at(-1).slice(1);
        const [a, b] = [keys[i - 1], keys[i]];
        const p = (t - a[0]) / (b[0] - a[0]);
        const e = p * p * (3 - 2 * p);
        return [1, 2, 3, 4].map((k) => (a[k] ?? 0.57) + ((b[k] ?? 0.57) - (a[k] ?? 0.57)) * e);
      };
      // In place of the orbit controls' own update: the last word on the camera before each frame,
      // with the game's screen shake still added on top. True keeps the view drawing every frame.
      stage.controls.update = () => {
        const [x, z, zoom, y = 0.57] = at((window.__film.now() - t0) / 1000);
        for (const el of document.querySelectorAll('.float-text')) if (el.textContent.includes('OVERKILL')) el.textContent = ''; // it shows before the blow lands
        if (F.bare) { D.board().showOverlays(false); for (const v of D.views().values()) v.marker.visible = false; } // as in photo mode
        cam.zoom = zoom; cam.updateProjectionMatrix();
        for (let k = 0; k < 2; k++) {
          const p = D.tileToScreen(x, z), px = D.tileToScreen(x + 1, z), pz = D.tileToScreen(x, z + 1);
          const [ax, ay, bx, by] = [px.x - p.x, px.y - p.y, pz.x - p.x, pz.y - p.y];
          const [dx, dy] = [p.x - innerWidth / 2, p.y - innerHeight * y];
          const det = ax * by - bx * ay;
          const sx = (dx * by - bx * dy) / det, sz = (ax * dy - ay * dx) / det;
          stage.controls.target.x += sx; stage.controls.target.z += sz;
          cam.position.x += sx; cam.position.z += sz;
        }
        return true;
      };
      stage.controls.update();
    },
  };
  return F;
})();
(async () => {
  F.SPEECH = (await import('/src/speech.js')).SPEECH;
  F.voices = (await import('/src/audio/voices.js')).voices;
  F.bubble = await import('/src/render/speechBubble.js');
  F.hushAll();
})();
