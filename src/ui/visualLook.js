// Real-Time Visual Look & Tabletop Tilt-Shift Presets in Settings (Item 6).
// Mounted dynamically into #settings (0 bytes on title).

const STORE_KEY = 'crypt-skirmish:visual-look';

export const VISUAL_LOOKS = [
  { id: 'classic',    label: 'Crypt Classic',    effects: { look: null, torch: false } },
  { id: 'miniature',  label: 'Diorama Tilt-Shift', effects: { look: 'miniature', torch: false } },
  { id: 'torchlight', label: 'Torchlight Only',  effects: { look: null, torch: true } },
  { id: 'print',      label: 'Noir Ink',         effects: { look: 'print', torch: false } },
];

export function loadVisualLook() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (VISUAL_LOOKS.some((l) => l.id === raw)) return raw;
  } catch { /* private mode */ }
  return 'classic';
}

export function saveVisualLook(id) {
  const valid = VISUAL_LOOKS.some((l) => l.id === id) ? id : 'classic';
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, valid);
  } catch { /* private mode */ }
  return valid;
}

export function visualLookEffects(id = loadVisualLook()) {
  return (VISUAL_LOOKS.find((l) => l.id === id) ?? VISUAL_LOOKS[0]).effects;
}

/** Mount the Visual Look selector inside the #settings dialog cleanly. */
export function mountVisualLookControl(onChange) {
  if (typeof document === 'undefined' || document.getElementById('visual-look-row')) return;
  const form = document.getElementById('settings');
  if (!form) return;

  const row = document.createElement('div');
  row.id = 'visual-look-row';
  row.className = 'setting-row';
  row.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08)';
  const current = loadVisualLook();
  row.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <strong style="font-size:12.5px;color:#f0cf7b">Visual Look &amp; Tilt-Shift</strong>
      <span style="font-size:11px;opacity:0.65">Live 3D Filter</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">
      ${VISUAL_LOOKS.map((l) => `
        <button type="button" data-vlook="${l.id}" style="padding:6px 8px;border-radius:7px;font-size:11.5px;cursor:pointer;border:1px solid ${l.id === current ? 'rgba(240,207,123,0.85)' : 'rgba(255,255,255,0.14)'};background:${l.id === current ? 'rgba(240,207,123,0.18)' : 'rgba(255,255,255,0.04)'};color:${l.id === current ? '#fff2cc' : '#e9dec4'}">${l.label}</button>
      `).join('')}
    </div>
  `;

  const anchor = form.querySelector('#text-head') ?? form.querySelector('.settings-foot');
  if (anchor) anchor.before(row);
  else form.append(row);

  const syncButtons = (activeId) => {
    row.querySelectorAll('[data-vlook]').forEach((b) => {
      const on = b.dataset.vlook === activeId;
      b.style.borderColor = on ? 'rgba(240,207,123,0.85)' : 'rgba(255,255,255,0.14)';
      b.style.background = on ? 'rgba(240,207,123,0.18)' : 'rgba(255,255,255,0.04)';
      b.style.color = on ? '#fff2cc' : '#e9dec4';
    });
  };

  row.querySelectorAll('[data-vlook]').forEach((b) => b.addEventListener('click', () => {
    const id = saveVisualLook(b.dataset.vlook);
    syncButtons(id);
    onChange?.(id);
  }));
}
