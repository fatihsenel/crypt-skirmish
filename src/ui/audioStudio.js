// Audio Studio & Acoustics Control inside Settings (Spatial 3D Stereo, Per-Biome Acoustics,
// Per-Act Music Themes, Human Hero Voice Callouts & Voice/Stinger Audition — 0 bytes on title).

import { sfx, ACOUSTICS } from '../audio/sfx.js';
import { music, MUSIC_THEMES, STINGERS } from '../audio/music.js';
import { voices } from '../audio/voices.js';
import { narrator } from './narrator.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const VOICE_SAMPLES = [
  { label: '🛡 Brannoc',  code: 'F', hero: true,  kind: 'cast' },
  { label: '🔥 Ilsa',     code: 'W', hero: true,  kind: 'cast' },
  { label: '🗡 Wren',     code: 'R', hero: true,  kind: 'crit' },
  { label: '✨ Maela',    code: 'C', hero: true,  kind: 'cast' },
  { label: '👹 Orc',      code: 'o', hero: false, kind: 'attack' },
  { label: '👺 Goblin',   code: 'g', hero: false, kind: 'attack' },
  { label: '💀 Skeleton', code: 's', hero: false, kind: 'attack' },
  { label: '🐉 Dragon',   code: 'V', hero: false, kind: 'attack' },
];

/** Mount the Spatial Audio, Room Acoustics, Voices & Soundtrack Studio panel inside #settings. */
export function mountAudioStudioControl({ onUnlock = null } = {}) {
  if (typeof document === 'undefined' || document.getElementById('audio-studio-row')) return;
  const form = document.getElementById('settings');
  if (!form) return;

  const box = document.createElement('div');
  box.id = 'audio-studio-row';
  box.className = 'setting-row';
  box.style.cssText = 'display:flex;flex-direction:column;gap:9px;margin-top:10px;padding:10px 11px;border-radius:10px;background:rgba(20,17,30,0.72);border:1px solid rgba(240,207,123,0.22)';

  const render = () => {
    const activeAcoustics = ACOUSTICS[sfx.activeAcoustics()]?.label ?? 'Damp Stone Crypt';
    const activeTheme = music.activeTheme()?.label ?? 'Crypt Catacombs';
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <strong style="font-size:12px;color:#f0cf7b;letter-spacing:0.03em">🎧 Spatial Audio Studio</strong>
        <button type="button" id="as-test-pan" style="flex-shrink:0;white-space:nowrap;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;cursor:pointer;border:1px solid rgba(96,200,255,0.5);background:rgba(56,189,248,0.14);color:#d7f2ff">◀ L · R ▶ Pan</button>
      </div>

      <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#ece0c4;cursor:pointer">
        <span>3D Stereo Board Panning</span>
        <input type="checkbox" id="as-spatial-chk" ${sfx.spatial ? 'checked' : ''} />
      </label>

      <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#ece0c4;cursor:pointer">
        <span>Spoken Lines</span>
        <input type="checkbox" id="as-spoken-chk" ${voices.spokenCallouts ? 'checked' : ''} />
      </label>

      <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#ece0c4;cursor:pointer">
        <span>Camp Narrator</span>
        <input type="checkbox" id="as-narrator-chk" ${narrator.on ? 'checked' : ''} />
      </label>

      <div style="display:grid;gap:4px">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#d8ccb2">
          <span>Room Acoustics (Reverb)</span>
          <span style="color:#60c8ff;font-weight:600">${esc(activeAcoustics)}</span>
        </div>
        <select id="as-acoustics-sel" aria-label="Room Acoustics" style="width:100%;padding:6px 8px;border-radius:7px;background:#12101a;color:#f4e7c8;border:1px solid rgba(255,255,255,0.16);font-size:12px">
          <option value="auto" ${sfx.acousticsOverride === 'auto' ? 'selected' : ''}>Auto (Per-Biome Room)</option>
          ${Object.values(ACOUSTICS).map((a) => `<option value="${a.id}" ${sfx.acousticsOverride === a.id ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}
        </select>
      </div>

      <div style="display:grid;gap:4px">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#d8ccb2">
          <span>Soundtrack Theme</span>
          <span style="color:#f6e09a;font-weight:600">${esc(activeTheme)}</span>
        </div>
        <select id="as-theme-sel" aria-label="Soundtrack Theme" style="width:100%;padding:6px 8px;border-radius:7px;background:#12101a;color:#f4e7c8;border:1px solid rgba(255,255,255,0.16);font-size:12px">
          <option value="auto" ${music.themeOverride === 'auto' ? 'selected' : ''}>Auto (Camp &amp; Per-Act)</option>
          ${Object.values(MUSIC_THEMES).map((t) => `<option value="${t.id}" ${music.themeOverride === t.id ? 'selected' : ''}>${esc(t.label)} (${t.bpm} BPM)</option>`).join('')}
        </select>
      </div>

      <div style="display:grid;gap:5px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:rgba(235,224,200,0.68)">Audition Hero &amp; Monster Voices</span>
          <span id="as-voice-status" style="font-size:10.5px;color:#7ee787;text-align:right"></span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px">
          ${VOICE_SAMPLES.map((vs, idx) => `
            <button type="button" data-voice-sample="${idx}" style="padding:5px 8px;border-radius:7px;font-size:11.5px;cursor:pointer;border:1px solid ${vs.hero ? 'rgba(96,200,255,0.34)' : 'rgba(248,113,113,0.34)'};background:${vs.hero ? 'rgba(56,189,248,0.09)' : 'rgba(239,68,68,0.09)'};color:${vs.hero ? '#dff4ff' : '#ffd8d8'};white-space:nowrap;text-align:left">${vs.label}</button>
          `).join('')}
        </div>
      </div>

      <div style="display:grid;gap:5px">
        <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:rgba(235,224,200,0.68)">Audition Beat-Synced Stingers</span>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px">
          ${STINGERS.map((st) => `
            <button type="button" data-stinger="${st.id}" style="padding:6px 8px;border-radius:7px;font-size:11.5px;cursor:pointer;border:1px solid rgba(240,207,123,0.3);background:rgba(240,207,123,0.08);color:#f6e7c4;white-space:nowrap;text-align:left">${st.label}</button>
          `).join('')}
        </div>
      </div>
    `;

    box.querySelector('#as-spatial-chk')?.addEventListener('change', (ev) => {
      sfx.setSpatial(ev.target.checked);
      onUnlock?.();
      if (ev.target.checked) sfx.testStereoPan();
      else sfx.ui();
    });

    box.querySelector('#as-spoken-chk')?.addEventListener('change', (ev) => {
      voices.setSpokenCallouts(ev.target.checked);
      onUnlock?.();
      if (ev.target.checked) voices.audition('F', { hero: true, kind: 'turn' });
      else sfx.ui();
    });

    box.querySelector('#as-narrator-chk')?.addEventListener('change', (ev) => {
      narrator.setOn(ev.target.checked);
      onUnlock?.();
      sfx.ui();
    });

    box.querySelector('#as-test-pan')?.addEventListener('click', () => {
      onUnlock?.();
      sfx.testStereoPan();
    });

    box.querySelector('#as-acoustics-sel')?.addEventListener('change', (ev) => {
      onUnlock?.();
      sfx.setAcousticsOverride(ev.target.value);
      sfx.testStereoPan();
      render();
    });

    box.querySelector('#as-theme-sel')?.addEventListener('change', (ev) => {
      onUnlock?.();
      music.setThemeOverride(ev.target.value);
      sfx.ui();
      render();
    });

    box.querySelectorAll('[data-voice-sample]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const vs = VOICE_SAMPLES[Number(btn.dataset.voiceSample)];
        if (!vs) return;
        const st = box.querySelector('#as-voice-status');
        if (st) { st.style.color = '#f6e09a'; st.textContent = 'Loading…'; }
        onUnlock?.();
        const res = await voices.audition(vs.code, { hero: vs.hero, kind: vs.kind });
        if (st) {
          if (res?.ok) {
            st.style.color = '#7ee787';
            st.textContent = `🔊 ${vs.label.replace(/^\S+\s*/, '')}`;
          } else {
            st.style.color = '#fca5a5';
            st.textContent = res?.reason || 'Muted';
          }
        }
      });
    });

    box.querySelectorAll('[data-stinger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onUnlock?.();
        music.stinger(btn.dataset.stinger);
      });
    });
  };

  render();
  const anchor = form.querySelector('#speed-head') ?? form.querySelector('#visual-look-row') ?? form.querySelector('.settings-foot');
  if (anchor) anchor.before(box);
  else form.append(box);

  return { refresh: render };
}
