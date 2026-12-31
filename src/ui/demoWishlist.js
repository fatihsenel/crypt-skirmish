// Steam Next Fest Demo Camp Pill & Wishlist Modal (lazy-loaded).
import '../styles/demoWishlist.css';
import { DEMO_FULL_FEATURES, STEAM_STORE_URL } from '../game/steamDemo.js';
import { steamBridge } from '../steam/bridge.js';
import { tSteam } from '../game/steamLocale.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Mount or refresh the Steam Next Fest Demo pill inside the Camp header. */
export function mountDemoCampPill({ onClick }) {
  const head = document.querySelector('#camp .camp-head');
  if (!head) return null;
  let btn = document.getElementById('camp-demo-wishlist');
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'camp-demo-wishlist';
    btn.type = 'button';
    btn.addEventListener('click', () => onClick?.(btn));
    head.appendChild(btn);
  }
  btn.innerHTML = `<span class="demo-tag">${esc(tSteam('nextFestTag'))}</span><span>★ ${esc(tSteam('wishlistCta'))}</span>`;
  btn.hidden = false;
  return btn;
}

/**
 * Open the Steam Next Fest Wishlist modal.
 * @param {{ opener?: HTMLElement|null, reason?: 'banner'|'locked-room'|'act1-complete'|'gauntlet-cap', roomName?: string }} opts
 */
export function openDemoWishlistModal({ opener = null, reason = 'banner', roomName = '' } = {}) {
  let modal = document.getElementById('demo-wishlist-modal');
  if (!modal) {
    modal = document.createElement('section');
    modal.id = 'demo-wishlist-modal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'dw-title');
    document.body.appendChild(modal);
  }

  let kicker = 'Steam Next Fest Demo · Act I Included';
  let title = 'Wishlist Crypt Skirmish on Steam';
  let lead = 'You are playing the free Steam Next Fest Demo featuring all of Act I (through Morvath’s Sanctum), Hero Bonds, Tactical Gambits, Relic Fusion preview, and 3-room Draft Gauntlets.';

  if (reason === 'locked-room') {
    kicker = 'Act II+ · Full Steam Release';
    title = `${roomName || 'The Deeper Crypt'} Awaits in the Full Game`;
    lead = 'Your warband has reached the edge of the Steam Next Fest Demo! Wishlist Crypt Skirmish on Steam to carry your save forward into Acts II–VI, Mythic Raids, and the Endless Spire.';
  } else if (reason === 'act1-complete') {
    kicker = 'Act I Complete · Demo Cleared!';
    title = 'Morvath Has Fallen — Your Descent Begins';
    lead = 'Congratulations on conquering Act I in the Crypt Skirmish Demo! Wishlist the full Steam release so your warband, relics, and bonds carry straight into Act II on launch day.';
  } else if (reason === 'gauntlet-cap') {
    kicker = 'Demo Gauntlet Cap (3 Rooms)';
    title = 'Unlock Full 5-Room Draft Gauntlets & Overdrive';
    lead = 'The Steam Next Fest Demo includes 3-room Draft Gauntlets. Wishlist the full game to push into 5-room Gauntlets, Overdrive tiers, Boss Rush, and global weekly leaderboards.';
  }

  const featuresHtml = DEMO_FULL_FEATURES.map(
    (f) => `<article class="dw-feat"><span class="dw-ico" aria-hidden="true">${f.icon}</span><div><h3>${esc(f.title)}</h3><p>${esc(f.desc)}</p></div></article>`,
  ).join('');

  modal.innerHTML = `
    <div class="dw-card">
      <div class="dw-head">
        <div>
          <span class="dw-kicker">${esc(kicker)}</span>
          <h2 id="dw-title">${esc(title)}</h2>
        </div>
        <button type="button" class="dw-close" aria-label="Close wishlist window">&times;</button>
      </div>
      <p class="dw-lead">${esc(lead)}</p>
      <div class="dw-grid">${featuresHtml}</div>
      <p class="dw-note">✓ Save Transfer Ready: Your Act I campaign progress, party builds, and achievements carry directly into the full Steam release.</p>
      <div class="dw-actions">
        <button type="button" class="dw-secondary" data-dw-close>${esc(tSteam('continueDemo'))}</button>
        <a class="dw-primary" href="${esc(STEAM_STORE_URL)}" target="_blank" rel="noopener noreferrer">★ ${esc(tSteam('wishlistCta'))}</a>
      </div>
    </div>
  `;

  const close = () => {
    modal.hidden = true;
    document.removeEventListener('keydown', onKey);
    opener?.focus?.();
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  };
  modal.querySelector('.dw-close')?.addEventListener('click', close);
  modal.querySelector('[data-dw-close]')?.addEventListener('click', close);
  modal.querySelector('.dw-primary')?.addEventListener('click', (ev) => {
    if (steamBridge.available) {
      ev.preventDefault();
      steamBridge.openStorePage(STEAM_STORE_URL);
    }
  });
  modal.onclick = (ev) => {
    if (ev.target === modal) close();
  };
  document.addEventListener('keydown', onKey);

  modal.hidden = false;
  modal.querySelector('.dw-primary')?.focus?.();
  return modal;
}
