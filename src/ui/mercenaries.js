// Tavern Board — Mercenary Contracts UI modal (lazy-loaded from Camp Warband menu).
import {
  MERCENARIES,
  loadActiveMercenary,
  hireMercenary,
  dismissMercenary,
} from '../game/mercenaries.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function openTavernModal({ opener = null, getGold, setGold, onToast = null } = {}) {
  let modal = document.getElementById('tavern-modal');
  if (!modal) {
    modal = document.createElement('section');
    modal.id = 'tavern-modal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'tv-title');
    document.body.appendChild(modal);
  }

  const close = () => {
    modal.hidden = true;
    document.removeEventListener('keydown', onKey);
    opener?.focus?.();
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape') { ev.preventDefault(); close(); }
  };

  const render = () => {
    const gold = Number(getGold?.() ?? 0);
    const activeId = loadActiveMercenary();
    const activeCost = activeId ? (MERCENARIES.find((m) => m.id === activeId)?.cost ?? 0) : 0;
    const effectiveGold = gold + activeCost;

    modal.innerHTML = `
      <div class="tv-card">
        <div class="tv-head">
          <div>
            <span class="tv-kicker">Tavern Board · Warband Gold: ${gold}g</span>
            <h2 id="tv-title">🍺 Mercenary Contracts</h2>
          </div>
          <button type="button" class="tv-close" aria-label="Close Tavern Board">&times;</button>
        </div>
        <p class="tv-sub">Hire a 1-room specialist mercenary to fight alongside your warband in the next dungeon chamber. Each mercenary triggers their signature strike automatically every round.</p>
        <div class="tv-grid">
          ${MERCENARIES.map((m) => {
            const hired = activeId === m.id;
            const canAfford = effectiveGold >= m.cost;
            return `
              <article class="tv-merc ${hired ? 'hired' : ''}" data-merc-card="${esc(m.id)}">
                <div>
                  <div class="tv-top">
                    <div class="tv-name">
                      <span class="tv-ico" aria-hidden="true">${m.icon}</span>
                      <div>
                        <h3>${esc(m.name)}</h3>
                        <small>${esc(m.title)}</small>
                      </div>
                    </div>
                    <span class="tv-cost">${m.cost}g</span>
                  </div>
                  <p class="tv-effect" style="margin:8px 0 5px">${esc(m.effect)}</p>
                  <p class="tv-desc">${esc(m.desc)}</p>
                </div>
                ${hired
                  ? `<button type="button" class="tv-btn dismiss" data-dismiss="${esc(m.id)}">✓ Hired for Next Room (Click to Refund)</button>`
                  : `<button type="button" class="tv-btn" data-hire="${esc(m.id)}" ${canAfford ? '' : 'disabled'}>${canAfford ? `Hire ${m.name} (${m.cost}g)` : `Need ${m.cost}g`}</button>`}
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;

    modal.querySelector('.tv-close')?.addEventListener('click', close);
    modal.querySelectorAll('[data-hire]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = hireMercenary(btn.dataset.hire, Number(getGold?.() ?? 0));
        if (!res.ok) { onToast?.(res.reason); return; }
        setGold?.(res.newGold);
        onToast?.(`🍺 Hired ${res.merc.name} for the next room!`);
        render();
      });
    });
    modal.querySelectorAll('[data-dismiss]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = dismissMercenary(Number(getGold?.() ?? 0));
        if (res.ok) {
          setGold?.(res.newGold);
          onToast?.(`💰 Contract dismissed (+${res.refund}g refunded)`);
        }
        render();
      });
    });
  };

  modal.onclick = (ev) => { if (ev.target === modal) close(); };
  document.addEventListener('keydown', onKey);
  render();
  modal.hidden = false;
  modal.querySelector('.tv-close')?.focus?.();
  return modal;
}
