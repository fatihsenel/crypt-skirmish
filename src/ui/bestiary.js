// The bestiary screen: a book of every monster kind the player has met. An index of their heads
// turns to a kind's page: its drawing in pen and wash on parchment (public/bestiary/, made by
// scripts/bestiary-plates.mjs) with its lore written beside it, then its character card and the
// tally. Opened from the title screen and from camp.

import '../styles/bestiary.css';
import { createUnit } from '../game/units.js';
import { ELITE_TRAITS } from '../game/combat.js';
import { MONSTERS, loadBestiary, loadSlain, loadHurt, deadliest, unread, markRead, loadElitesSlain, loadHeard } from '../game/bestiary.js';
import { unitCard, kindOf, OUT_OF_FIGHT } from './unitCard.js';
import { reachedNewGamePlus, loadDeepest, loadHistory } from '../game/history.js';
import { plateId } from './plateId.js';
import { announce } from './announce.js';
import { Overlay } from './overlay.js';
import { bestiaryLabel } from './bestiaryLabel.js';
import { loadWeekly } from '../game/weekly.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const LORE = {
  g: 'Small, quick and cruel. They duck out of sight when hurt and strike when you look away.',
  s: 'Bones held together by old orders. They don’t tire, and they don’t stop.',
  o: 'Raiders who charge at the first scent of a fight.',
  r: 'Fat on what the crypt leaves behind, and never alone.',
  b: 'The goblins’ boss, who lets his gang take the blows for him.',
  n: 'A necromancer who dug too deep and raises whatever he finds.',
  u: 'Grave-eaters. Their claws carry the filth they feed on.',
  h: 'An elder ghoul. The stench alone turns the stomach.',
  w: 'The older thing Morvath served: a wight in rusted mail, risen from his bier.',
  m: 'It looks like a chest until you reach for the lid.',
  k: 'It webs the passages and waits overhead.',
  e: 'A chill with a will of its own. Its touch drains the courage out of you.',
  q: 'The banshee who called Varek back. Her touch withers, her face terrifies.',
  y: 'Wrapped servants of the tomb. Their fists carry a rot that keeps wounds from closing.',
  t: 'A hateful shade that drains the life from whatever it touches.',
  x: 'The tomb’s guards, whose oaths rotted along with their lord.',
  l: 'The crypt’s first lord, sealed below the throne for an age and in no mood to be woken.',
  a: 'Carved to guard the chasm, and still guarding it. It holds still as a statue until you come close.',
  z: 'Eight legs, a heavy tail and a bite that turns flesh to stone. Its den is full of statues.',
  j: 'A mound of yellow ooze that eats through flesh and bone alike. Cut it, and there are two.',
  i: 'A block of clear jelly that sweeps the halls clean. You see it when you are already inside, with the bones of the last ones.',
  d: 'A body that forgot how to lie down. Cut it down and it gets up again, unless the blow is clean or holy.',
  c: 'Not one rat but a hundred, pouring over and under everything. Swords find little to cut.',
  f: 'A zealot in red who mutters, and the bones answer. Two skeletons at a time climb up at its call; cut it down and they fall apart.',
  p: 'A patch of dark that moves against the torchlight. Its touch leaves your sword arm weak, and plain steel passes half through it.',
  H: 'A disciplined soldier in red-lacquered mail. Alone it is careful; beside a friend it cuts you to pieces.',
  Y: 'Small, yapping and brave only in a crowd. Where one kobold is, the rest are close, slings ready.',
  v: 'The beast Nekhet walled into the labyrinth’s heart. A thousand years of pacing have not calmed him.',
  E: 'A sneering imp of living frost. It flits over the ice and spits a cloud of shards.',
  O: 'A wolf the size of a pony, white as the snow it hunts in. Its howl is a gust of killing cold.',
  G: 'A white dragon barely out of the egg, already all teeth and spite. Its breath frosts armour solid.',
  V: 'The white queen of the deep, asleep on her hoard since before the crypt was dug. The ice of her cave answers when she roars.',
};

/** "87 damage, 2 heroes dropped". */
function hurtText({ damage, downs }) {
  return `${damage} damage${downs ? `, ${downs} ${downs === 1 ? 'hero' : 'heroes'} dropped` : ''}`;
}

export class Bestiary {
  constructor() {
    this.panel = new Overlay($('#bestiary'));
    this.code = null; // the page it's open at, kept for the next time
    const index = $('#bestiary .beasts');
    index.addEventListener('click', (ev) => {
      const code = ev.target.closest('[data-beast]')?.dataset.beast;
      if (code) this.turnTo(code, true);
    });
    // Left and Right leaf through the book.
    index.addEventListener('keydown', (ev) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      const all = [...index.querySelectorAll('[data-beast]')];
      const next = step && all[all.indexOf(ev.target.closest('[data-beast]')) + step];
      if (!next) return;
      ev.preventDefault();
      next.focus();
      this.turnTo(next.dataset.beast, true);
    });
  }

  /** Shows a kind's page. `turned`: the player asked for it, so it's spoken. */
  turnTo(code, turned = false) {
    this.code = code;
    const u = createUnit(code, 0, 0);
    const { slain, hurt, heard } = this;
    for (const b of document.querySelectorAll('#bestiary [data-beast]')) {
      const here = b.dataset.beast === code;
      if (here) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
      if (here) { // the index follows (a column, or a strip on a phone), without moving the page
        const list = b.closest('.beasts');
        const { offsetLeft, offsetTop } = b.parentElement;
        if (list.scrollWidth > list.clientWidth) list.scrollLeft = offsetLeft - (list.clientWidth - b.offsetWidth) / 2;
        else if (offsetTop < list.scrollTop || offsetTop + b.offsetHeight > list.scrollTop + list.clientHeight) {
          list.scrollTop = offsetTop - (list.clientHeight - b.offsetHeight) / 2;
        }
      }
    }
    const kind = kindOf(u).replace(`${u.name} · `, ''); // "CR 1/4", not "Goblin · CR 1/4" under Goblin
    const page = $('#bestiary .beast-page');
    page.innerHTML = `<div class="leaf">
        <img src="${import.meta.env.BASE_URL}bestiary/${plateId(code)}.webp" alt="" />
        <div class="notes"><h3>${esc(u.name)}</h3><p class="kind">${esc(kind)}</p>
          <p class="lore">${esc(LORE[code] ?? '')}</p>${heard[code] ? `<p class="said">“${esc(heard[code])}”</p>` : ''}</div>
      </div>
      <div class="tipcard">${unitCard(OUT_OF_FIGHT, u)}
        <p class="slain">${slain[code] ? `Slain: ${slain[code]}` : 'None slain yet'}${hurt[code] ? ` · Dealt you ${hurtText(hurt[code])}` : ''}</p></div>`;
    $('#bestiary .overlay-card').scrollTop = 0;
    if (turned) announce(`${u.name}. ${kind}. ${LORE[code] ?? ''}`);
  }

  /** A button that opens it (see bestiaryLabel). */
  static label(button) {
    bestiaryLabel(button);
  }

  open(opener) {
    const met = loadBestiary();
    const slain = loadSlain();
    const hurt = loadHurt();
    Object.assign(this, { slain, hurt, heard: loadHeard() });
    const name = (code) => createUnit(code, 0, 0).name;
    const worst = deadliest(hurt).filter((h) => met.includes(h.code));
    $('#bestiary-deadliest').hidden = !worst.length;
    $('#bestiary-deadliest').innerHTML = worst.length
      ? `<b>Deadliest foes:</b> ${worst.map((h) => `${esc(name(h.code))} (${hurtText(h)})`).join(', ')}`
      : '';
    // New Game+ 2 and deeper: what an elite can be, shown once New Game+ is open or a weekly
    // elite crypt has been tried.
    const eliteSlain = loadElitesSlain();
    const elites = reachedNewGamePlus(loadDeepest(), loadHistory()) || Object.keys(loadWeekly()).length > 0;
    $('#bestiary-elites').hidden = !elites;
    $('#bestiary-elites').innerHTML = !elites ? '' : `<h3 class="sub">Elites</h3>
      <p class="muted">From New Game+ 2, the strongest monster in each room is an elite with one of these traits. It wears a gold band.</p>
      <ul class="elite-traits">${ELITE_TRAITS.map((t) => `<li><b>${esc(t.name)}</b>: ${esc(t.desc)}.${
        eliteSlain[t.id] ? ` <span class="muted">${eliteSlain[t.id]} slain</span>` : ''}</li>`).join('')}</ul>`;
    const fresh = unread();
    markRead();
    for (const b of document.querySelectorAll('.bestiary-open')) Bestiary.label(b);
    $('#bestiary-count').textContent = met.length === MONSTERS.length
      ? 'Every creature of the crypt, met and survived.'
      : !met.length ? 'No creatures met yet. Each one gets a page here once you’ve seen it in a fight.'
        : `${met.length} of ${MONSTERS.length} met. The rest wait deeper down.`;
    $('#bestiary .codex').hidden = !met.length;
    $('#bestiary .beasts').innerHTML = met.map((code) => `<li><button type="button" data-beast="${code}">
      <img src="${import.meta.env.BASE_URL}bestiary/${plateId(code)}-s.webp" alt="" loading="lazy" />
      <span>${esc(name(code))}</span>${fresh.includes(code) ? '<i class="new-tag">New</i>' : ''}</button></li>`).join('');
    this.panel.open(opener);
    if (met.length) this.turnTo(fresh[0] ?? (met.includes(this.code) ? this.code : met[0])); // once shown: the strip scrolls to it
  }
}
