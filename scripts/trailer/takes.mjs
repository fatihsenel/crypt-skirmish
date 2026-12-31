/* global F */
// The trailer's takes. Each opens a room (`url`), puts the figures on their marks (`setup`) and
// plays the game's own commands while film.mjs records (`play`); see kit.js for F.
/** The camp after eight rooms, at 4 pixels to a CSS one: `crop` picks its part of the page. */
const CAMP = {
  url: '', view: [1280, 900, 4], ready: "!!window.__debug && !document.querySelector('#title').hidden", settle: 2500, after: 5000,
  css: '#announce { opacity: 0 }',
  setup: async () => {
    const C = await import('/src/game/campaign.js'); const { partyAt } = await import('/src/game/daily.js');
    const run = partyAt(C.newCampaign('normal'), 6);
    Object.assign(run, { at: 'barrow', cleared: ['crypt', 'warren', 'ossuary', 'chapel', 'sanctum', 'catacombs', 'vault', 'barrow'], gold: 140, xp: 6500 });
    for (const [c, s] of Object.entries({ F: 'str', W: 'int', R: 'dex', C: 'wis' })) run.party[c].picks = { 4: s, 6: s };
    run.party.F.items = ['weaponPlus1']; run.party.W.items = ['bracersDefense']; run.party.C.items = ['cloakProtection'];
    localStorage.setItem('crypt-skirmish.save', JSON.stringify(run));
    document.querySelector('#title-continue').hidden = false; document.querySelector('#title-continue').click();
  },
  play: async () => { for (let e = document.querySelector('#camp-map'); e; e = e.parentElement) e.scrollTop = 0; },
};
export const TAKES = {
  // Cold open: a pack of goblins, one bead of fire.
  fireball: {
    url: '?level=1&party=5&seed=3', seconds: 6,
    setup: async (D) => {
      const g = D.game();
      const foes = g.units.filter((u) => u.team === 'monsters' && u.code !== 'd');
      F.only(...foes);
      const at = [[11, 7], [12, 9], [10, 8], [13, 7], [13, 9], [11, 10], [12, 7], [10, 10], [14, 8]];
      foes.forEach((u, i) => { F.place(u, ...at[i], 7, 8); F.hp(u, 5, 7); });
      F.place(F.u('W'), 7, 8, 12, 8); F.place(F.u('F'), 7, 7, 12, 8); F.place(F.u('R'), 7, 10, 12, 8); F.place(F.u('C'), 7, 9, 12, 8);
      F.learn(F.u('W'), 'fireball', 3); F.dice(0.6); F.line(F.u('W'), 'blast', 'Mind your eyebrows!');
      F.turns(F.u('W')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 9, 8.2, 2.98], [2, 10.4, 8.4, 2.71], [6, 10.8, 8.4, 3.06]); await wait(500); await F.spell('fireball', { x: 12, z: 8 }); },
  },
  fighter: {
    url: '?level=4&party=5&seed=3', seconds: 4.5,
    setup: async (D) => {
      const s = F.u('s'), s2 = F.u('s', 1); F.only(s, s2);
      F.place(s, 11, 8, 9, 8); F.place(s2, 12, 7, 9, 8); F.hp(s, 6);
      F.place(F.u('F'), 10, 8, 11, 8); F.place(F.u('W'), 8, 9, 11, 8); F.place(F.u('R'), 9, 9, 11, 8); F.place(F.u('C'), 8, 8, 11, 8);
      F.dice(0.99); F.line(F.u('F'), 'kill crit first', 'Clean through!'); F.turns(F.u('F')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 10.6, 8, 4.55], [4.5, 10.8, 8, 5.08]); await wait(400); await F.attack(F.u('s')); },
  },
  rogue: {
    url: '?level=2&party=5&seed=3', seconds: 4.5,
    setup: async (D) => {
      const o = F.u('o'); F.only(o, F.u('g'));
      F.place(o, 11, 8, 10, 8); F.place(F.u('g'), 12, 7); F.hp(o, 12);
      F.place(F.u('R'), 11, 9, 11, 8); F.place(F.u('F'), 10, 8, 11, 8); F.place(F.u('W'), 9, 9, 11, 8); F.place(F.u('C'), 9, 10, 11, 8);
      F.dice(0.99); F.line(F.u('R'), 'kill crit first', 'Lights out.'); F.turns(F.u('R')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 11, 8.6, 4.55], [4.5, 11, 8.4, 5.08]); await wait(400); await F.attack(F.u('o')); },
  },
  cleric: {
    url: '?level=5&party=5&seed=3', seconds: 5,
    setup: async (D) => {
      const foes = D.game().units.filter((u) => 'us'.includes(u.code)).slice(0, 6); F.only(...foes);
      const at = [[9, 2], [10, 1], [10, 3], [8, 1], [8, 4], [11, 3]];
      foes.forEach((u, i) => F.place(u, ...at[i], 7, 2));
      F.place(F.u('C'), 7, 2, 9, 2); F.place(F.u('F'), 7, 3, 9, 3); F.place(F.u('W'), 5, 2, 9, 2); F.place(F.u('R'), 5, 3, 9, 3);
      F.dice(0.05); F.turns(F.u('C')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 8, 2.4, 3.68], [5, 8.6, 2.4, 4.2]); await wait(300); F.say(F.u('C'), 'By the dawn!'); await wait(300); await D.command({ type: 'action', id: 'turnUndead' }); },
  },
  chasm: {
    url: '?level=15&party=5&seed=3', seconds: 5,
    setup: async (D) => {
      const x = F.u('x'); F.only(x, F.u('x', 1), F.u('a'));
      F.place(x, 8, 7, 7, 7); F.place(F.u('F'), 7, 7, 8, 7); F.place(F.u('W'), 7, 9, 8, 7); F.place(F.u('R'), 8, 9, 8, 7); F.place(F.u('C'), 7, 6, 8, 7);
      F.dice(() => (F.k = !F.k) ? 0.99 : 0.01); F.turns(F.u('F')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 8.3, 7, 4.02], [5, 9.2, 7, 4.38]); await wait(500); await D.command({ type: 'shove', target: F.i(F.u('x')), push: true }); },
  },
  brazier: {
    url: '?level=4&party=5&seed=3', seconds: 5,
    setup: async (D) => {
      const foes = [F.u('s'), F.u('s', 1), F.u('d'), F.u('H')].filter(Boolean); F.only(...foes);
      [[13, 3], [13, 2], [14, 3], [13, 4]].forEach((p, i) => foes[i] && F.place(foes[i], ...p, 11, 3));
      F.place(F.u('R'), 11, 3, 12, 3); F.place(F.u('F'), 10, 2, 12, 3); F.place(F.u('W'), 9, 3, 12, 3); F.place(F.u('C'), 9, 2, 12, 3);
      F.dice(0.3); F.turns(F.u('R')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 12, 3, 4.02], [5, 12.6, 3, 4.55]); await wait(500); F.say(F.u('R'), 'Surprise!'); await D.command({ type: 'brazier', x: 12, z: 3 }); },
  },
  lightning: {
    url: '?level=8&party=5&seed=3', seconds: 5,
    setup: async (D) => {
      const foes = D.game().units.filter((u) => 'uh'.includes(u.code)).slice(0, 5); F.only(...foes);
      [[9, 8], [10, 8], [11, 8], [11, 9], [12, 8]].forEach((p, i) => foes[i] && F.place(foes[i], ...p, 7, 8));
      foes.forEach((u) => F.hp(u, 10));
      F.place(F.u('W'), 7, 8, 10, 8); F.place(F.u('F'), 7, 7, 10, 8); F.place(F.u('R'), 5, 8, 10, 8); F.place(F.u('C'), 5, 7, 10, 8);
      F.dice(0.6); F.line(F.u('W'), 'blast', 'Watch this.'); F.turns(F.u('W')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 9, 8, 3.68], [5, 10, 8, 4.02]); await wait(500); await F.spell('lightningBolt', { x: 11, z: 8 }); },
  },
  grukk: {
    url: '?level=2&party=5&seed=3', seconds: 6,
    setup: async (D) => {
      F.only(F.u('b'), F.u('g'), F.u('g', 1), F.u('o'));
      F.place(F.u('b'), 11, 7, 9, 8); F.place(F.u('g'), 12, 6, 9, 8); F.place(F.u('g', 1), 12, 8, 9, 8); F.place(F.u('o'), 13, 7, 9, 8);
      F.place(F.u('F'), 10, 8, 11, 7); F.place(F.u('W'), 8, 9, 11, 7); F.place(F.u('R'), 9, 9, 11, 7); F.place(F.u('C'), 8, 8, 11, 7);
      F.dice(0.85); F.line(F.u('b'), 'intro', 'Grukk is king here!'); F.line(F.u('b'), 'attack', 'Grukk smash you!'); F.turns(F.u('F'), F.u('b'));
    },
    play: async (D, wait) => { F.cam([0, 11, 7.4, 3.85], [6, 11, 7.4, 4.73]); F.voices.say(F.u('b'), 'Grukk is king here!'); D.reveal(); await wait(2400); await F.end(); },
  },
  morvath: {
    url: '?level=4&party=5&seed=3', seconds: 7,
    setup: async (D) => {
      F.only(F.u('n'), F.u('s'), F.u('d'));
      F.place(F.u('n'), 11, 7, 9, 8); F.place(F.u('s'), 12, 6, 9, 8); F.place(F.u('d'), 12, 9, 9, 8);
      F.place(F.u('F'), 8, 9, 11, 7); F.place(F.u('W'), 7, 10, 11, 7); F.place(F.u('R'), 8, 10, 11, 7); F.place(F.u('C'), 7, 9, 11, 7);
      F.dice(0.5); F.line(F.u('n'), 'intro', 'Your bones will serve.'); F.line(F.u('n'), 'cast attack', 'Rise for me.'); F.turns(F.u('F'), F.u('n'));
    },
    play: async (D, wait) => { F.cam([0, 10.8, 7.4, 3.85, 0.66], [7, 10.6, 7.6, 4.55, 0.63]); F.voices.say(F.u('n'), 'Your bones will serve.'); D.reveal(); await wait(2600); await F.end(); },
  },
  nekhet: {
    url: '?level=14&party=7&seed=3', seconds: 6,
    setup: async (D) => {
      F.only(F.u('l'), F.u('y'), F.u('s'));
      F.place(F.u('l'), 10, 6, 9, 9); F.place(F.u('y'), 12, 7, 9, 9); F.place(F.u('s'), 9, 5, 9, 9);
      F.place(F.u('F'), 9, 7, 10, 6); F.place(F.u('W'), 9, 10, 10, 6); F.place(F.u('R'), 11, 9, 10, 6); F.place(F.u('C'), 10, 9, 10, 6);
      F.dice(0.8); F.line(F.u('l'), 'intro', 'Who wakes Nekhet?'); F.line(F.u('l'), 'cast attack', 'Kneel before Nekhet!'); F.turns(F.u('F'), F.u('l'));
    },
    play: async (D, wait) => { F.cam([0, 10, 7, 3.85], [6, 10, 7, 4.55]); D.reveal(); await wait(2200); F.say(F.u('l'), 'Kneel before Nekhet!'); await F.end(); },
  },
  tharok: {
    url: '?level=17&party=7&seed=3', seconds: 7,
    setup: async (D) => {
      F.only(F.u('v'));
      F.place(F.u('v'), 13, 9, 7, 9); 
      F.place(F.u('F'), 8, 9, 13, 9); F.place(F.u('W'), 7, 8, 13, 9); F.place(F.u('R'), 8, 10, 13, 9); F.place(F.u('C'), 7, 10, 13, 9);
      F.dice(0.9); F.line(F.u('v'), 'intro', 'I smell you!'); F.line(F.u('v'), 'attack', 'Crush!'); F.turns(F.u('F'), F.u('v'));
    },
    play: async (D, wait) => { F.cam([0, 12.6, 8.8, 4.4], [2.6, 12.4, 8.8, 4.8], [3.8, 9, 8.8, 3.8], [7, 8.8, 9, 4.4]); F.voices.say(F.u('v'), 'I smell you!'); D.reveal(); await wait(2500); await F.end(); },
  },
  skarnvald: {
    url: '?level=22&party=8&seed=3', seconds: 9,
    setup: async (D) => {
      F.only(F.u('V'));
      F.place(F.u('V'), 11, 5, 9, 8);
      F.place(F.u('F'), 9, 7, 11, 5); F.place(F.u('W'), 8, 9, 11, 5); F.place(F.u('R'), 10, 8, 11, 5); F.place(F.u('C'), 9, 8, 11, 5);
      F.dice(0.5); F.line(F.u('V'), 'intro', 'Warm little things, so far down…'); F.line(F.u('V'), 'attack cast', 'Burn? No. Freeze.'); F.turns(F.u('F'), F.u('V'));
    },
    play: async (D, wait) => { F.cam([0, 10.8, 5, 4], [3.4, 10.8, 5, 4.6], [4.6, 8.6, 7.4, 3.8], [9, 8.4, 7.6, 4.4]); F.voices.say(F.u('V'), 'Warm little things, so far down…'); D.reveal(); await wait(3500); await F.end(); },
  },
  barbarian: {
    url: '?level=2&party=7&seed=3&barbarian&sorcerer&monk&druid', seconds: 4,
    setup: async (D) => {
      const o = F.u('o'); F.only(o, F.u('g'), F.u('g', 1));
      F.place(o, 11, 7, 10, 7); F.place(F.u('g'), 12, 6, 10, 7); F.place(F.u('g', 1), 12, 8, 10, 7); F.hp(o, 9);
      F.party([10, 7, 11, 7], [8, 8, 11, 7], [9, 6, 11, 7], [8, 6, 11, 7]);
      F.dice(0.99); F.line(F.u('Z'), 'kill crit first', 'HA! In half!'); F.turns(F.u('Z')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 10.6, 6.8, 4.6], [4, 10.8, 6.8, 5]); await wait(400); await F.attack(F.u('o')); },
  },
  monk: {
    url: '?level=14&party=7&seed=3&barbarian&sorcerer&monk&druid', seconds: 4,
    setup: async (D) => {
      const y = F.u('y'); F.only(y, F.u('s'));
      F.place(y, 11, 6, 10, 6); F.place(F.u('s'), 12, 4, 10, 6); F.hp(y, 14);
      F.party([9, 8, 11, 6], [10, 6, 11, 6], [8, 7, 11, 6], [8, 9, 11, 6]);
      F.dice(0.99); F.line(F.u('M'), 'kill crit first', 'Exactly.'); F.turns(F.u('M')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 10.6, 6, 4.6], [4, 10.8, 6, 5]); await wait(300); await F.attack(F.u('y')); },
  },
  druid: {
    url: '?level=8&party=7&seed=3&barbarian&sorcerer&monk&druid', seconds: 4,
    setup: async (D) => {
      const foes = D.game().units.filter((u) => 'uh'.includes(u.code)).slice(0, 4); F.only(...foes);
      [[10, 8], [11, 8], [11, 9], [12, 8]].forEach((p, i) => foes[i] && F.place(foes[i], ...p, 9, 8));
      F.party([8, 9, 11, 8], [7, 8, 11, 8], [8, 7, 11, 8], [9, 8, 11, 8]);
      F.dice(0.3); F.line(F.u('D'), 'blast', 'Nature takes its course.'); F.turns(F.u('D')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 10, 8, 3.8], [4, 10.6, 8, 4.2]); await wait(400); await F.spell('thunderwave', { x: 10, z: 8 }); },
  },
  ranger: {
    url: '?level=2&party=7&seed=3&paladin&warlock&ranger&bard', seconds: 4,
    setup: async (D) => {
      const o = F.u('o'); F.only(o, F.u('g')); F.place(o, 12, 7, 8, 8); F.place(F.u('g'), 13, 8, 8, 8); F.hp(o, 9);
      F.party([8, 8, 12, 7], [9, 8, 12, 7], [8, 6, 12, 7], [9, 6, 12, 7]);
      F.dice(0.99); F.line(F.u('A'), 'kill crit first', 'Through the heart.'); F.turns(F.u('A')); D.reveal();
    },
    play: async (D, wait) => { F.cam([0, 10.6, 7, 4], [4, 11, 7, 4.3]); await wait(300); await F.attack(F.u('o'), 1); },
  },
  warlock: {
    url: '?level=11&party=7&seed=3&paladin&warlock&ranger&bard', seconds: 5,
    setup: async (D) => {
      const q = F.u('q'); F.only(q, D.game().units.find((u) => u.team === 'monsters' && u !== q)); F.place(q, 11, 6, 8, 6);
      F.party([9, 7, 11, 6], [8, 6, 11, 6], [8, 8, 11, 6], [7, 7, 11, 6]);
      F.dice(0.9); F.line(q, 'intro', 'You will not leave.'); F.line(F.u('K'), 'crit first blast', 'This will sting.'); F.turns(F.u('K'));
    },
    play: async (D, wait) => { F.cam([0, 10.4, 6, 4], [5, 9.8, 6, 4.4]); D.reveal(); await wait(2000); await F.attack(F.u('q')); },
  },
  // The game as it's played: the turn order, the action bar, where a hero can go, the odds.
  plan: {
    url: '?level=4&party=5&seed=3', seconds: 7, torch: false,
    css: '#help, #log, #hint, #toast, .toast, #log-toggle, #threats-toggle, #photo-toggle, #turn-toggle, #floor-toggle, #settings-toggle, #fullscreen-toggle, #announce, body > *:not(#app) { opacity: 0 !important; }',
    setup: async (D) => {
      const [s, s2, n, d] = [F.u('s'), F.u('s', 1), F.u('n'), F.u('d')]; F.only(s, s2, n, d);
      F.place(s, 11, 6, 9, 8); F.place(n, 13, 6, 9, 8); F.place(s2, 12, 8, 9, 8); F.place(d, 13, 9, 9, 8);
      F.place(F.u('F'), 8, 8, 11, 7); F.place(F.u('W'), 7, 7, 11, 7); F.place(F.u('R'), 8, 9, 11, 7); F.place(F.u('C'), 7, 9, 11, 7);
      F.dice(0.7); F.turns(F.u('F')); D.reveal();
    },
    play: async (D, wait) => {
      F.cam([0, 10, 7.6, 2.5, 0.48], [7, 10.3, 7.6, 2.8, 0.48]);
      const c = document.querySelector('#stage canvas');
      const point = (x, z) => { const p = D.tileToScreen(x, z); for (const t of ['pointermove', 'mousemove']) c.dispatchEvent(new PointerEvent(t, { clientX: p.x, clientY: p.y, bubbles: true, pointerType: 'mouse' })); };
      await wait(300);
      for (const [x, z] of [[9, 8], [10, 8], [11, 8], [10, 7]]) { point(x, z); await wait(420); }
      await D.command({ type: 'move', x: 10, z: 7 }); await wait(150); await F.attack(F.u('s'));
    },
  },
  map: { ...CAMP, seconds: 3, crop: '1952:1098:692:744' },
  // The party by its fire, the whole picture of it.
  hearth: { ...CAMP, seconds: 4, view: [1280, 720, 1.5], play: async () => {},
    css: '#app, #app * { transform: none !important; filter: none !important; backdrop-filter: none !important; contain: none !important; } .camp-hearth { position: fixed !important; inset: 0 !important; width: 1280px !important; height: 720px !important; max-width: none !important; max-height: none !important; z-index: 99999; margin: 0 !important; border: 0 !important; border-radius: 0 !important; } .camp-hearth canvas { width: 100% !important; height: 100% !important; } .camp-hearth > :not(canvas) { opacity: 0 !important; } button, body > *:not(#app) { opacity: 0 !important; }' },
  // No picture: the whole film's music (score.js).
  score: {
    url: '', seconds: 55, score: true, css: '', ready: '!!window.__debug', settings: { music: 1, effects: 0, voices: 0 }, settle: 500,
    setup: async () => { window.F.score = (await import('/scripts/trailer/score.js')).score; },
    play: async () => window.F.score(),
  },
};
