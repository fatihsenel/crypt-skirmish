// Post-Battle MVP & Combo Highlights (Item 2): pure summary builder + HTML renderer.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const COMBO_LABELS = {
  electrify: '⚡ Electrified Water',
  ignite: '🔥 Ignited Slick',
  kegBlast: '💥 Powder Keg',
  freeze: '❄️ Froze Water',
  melt: '💨 Melted Ice',
  burnWeb: '🕸️ Burned Webs',
};

/** Compute post-battle MVP, clutch healer, elemental combos, and Cursed Pact impact. */
export function battleHighlights(game, feats = {}) {
  const heroes = (game?.units ?? []).filter((u) => u.team === 'heroes' && !u.servant && !u.corpse);
  let mvp = null;
  let healer = null;
  for (const h of heroes) {
    const st = game.stats?.[h.id] ?? {};
    const damage = st.damage ?? 0;
    const kills = st.kills ?? 0;
    const healing = st.healing ?? 0;
    const score = damage + kills * 12;
    if (score > 0 && (!mvp || score > mvp.score)) mvp = { name: h.name, cls: h.cls, damage, kills, score };
    if (healing > 0 && (!healer || healing > healer.healing)) healer = { name: h.name, healing };
  }
  const combos = [...new Set(feats?.combos ?? [])].map((k) => COMBO_LABELS[k]).filter(Boolean);
  const pacts = game?.pacts?.size ?? 0;
  return { mvp, healer, combos, pacts };
}

/** Render a compact dark-gold Battle Highlights strip for the victory banner. */
export function highlightsHtml(h) {
  const pills = [];
  if (h.mvp) {
    pills.push(`<span class="hl-pill mvp"><b>★ MVP</b> ${esc(h.mvp.name)} · ${h.mvp.damage} dmg${h.mvp.kills ? `, ${h.mvp.kills} kill${h.mvp.kills === 1 ? '' : 's'}` : ''}</span>`);
  }
  if (h.healer) {
    pills.push(`<span class="hl-pill heal"><b>✚ Healer</b> ${esc(h.healer.name)} · ${h.healer.healing} HP</span>`);
  }
  for (const c of h.combos) pills.push(`<span class="hl-pill combo">${esc(c)}</span>`);
  if (h.pacts > 0) pills.push(`<span class="hl-pill pact">☠ ${h.pacts} Cursed Pact${h.pacts === 1 ? '' : 's'}</span>`);
  if (!pills.length) return '';
  return `<div class="hl-strip" aria-label="Battle highlights">${pills.join('')}</div>`;
}
