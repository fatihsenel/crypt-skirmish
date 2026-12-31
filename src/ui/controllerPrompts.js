// Steam Deck Verified Controller Glyph Swapper & Context-Aware Prompt Bar (0 bytes on title).
// Activates automatically whenever `body.pad` is active (gamepad / Steam Deck / `?pad=1`).

const KBD_SWAPS = [
  { sel: '#end-turn kbd',    key: 'Space', pad: 'X' },
  { sel: '#undo kbd',        key: 'Z',     pad: 'Y' },
  { sel: '#help summary kbd', key: 'H',    pad: 'VIEW' },
  { sel: '#log-fold kbd',    key: 'L',     pad: 'MENU' },
];

export function promptContext({ modalOpen = false, campOpen = false, titleOpen = false } = {}) {
  if (modalOpen) {
    return [
      { glyph: 'A', cls: 'pad-a', label: 'Select' },
      { glyph: 'B', cls: 'pad-b', label: 'Close' },
      { glyph: 'LB/RB', cls: 'pad-bumper', label: 'Tabs' },
      { glyph: 'D-Pad', cls: 'pad-bumper', label: 'Navigate' },
    ];
  }
  if (campOpen || titleOpen) {
    return [
      { glyph: 'A', cls: 'pad-a', label: 'Select' },
      { glyph: 'B', cls: 'pad-b', label: 'Back' },
      { glyph: 'D-Pad', cls: 'pad-bumper', label: 'Navigate' },
      { glyph: '☰', cls: 'pad-bumper', label: 'Settings' },
    ];
  }
  return [
    { glyph: 'A', cls: 'pad-a', label: 'Move / Act' },
    { glyph: 'X', cls: 'pad-x', label: 'End Turn' },
    { glyph: 'Y', cls: 'pad-y', label: 'Undo' },
    { glyph: 'LB/RB', cls: 'pad-bumper', label: 'Ability' },
    { glyph: 'LT/RT', cls: 'pad-bumper', label: 'Rotate' },
    { glyph: 'B', cls: 'pad-b', label: 'Cancel' },
  ];
}

/** Mount the Steam Deck controller glyph swapper & dynamic bottom prompt bar. */
export function mountControllerPrompts() {
  if (typeof document === 'undefined' || document.getElementById('pad-prompts')) return null;
  const bar = document.createElement('aside');
  bar.id = 'pad-prompts';
  bar.className = 'pad-bar';
  bar.hidden = true;
  bar.setAttribute('aria-label', 'Controller controls');
  document.body.append(bar);

  let lastSig = '';
  const sync = () => {
    const padOn = document.body.classList.contains('pad');
    for (const s of KBD_SWAPS) {
      const el = document.querySelector(s.sel);
      if (el) el.textContent = padOn ? s.pad : s.key;
    }
    if (!padOn) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const modalOpen = Boolean(document.querySelector('.overlay:not([hidden]), #settings:not([hidden])'));
    const campOpen = Boolean(document.querySelector('#camp:not([hidden])'));
    const titleOpen = Boolean(document.querySelector('#title:not([hidden])'));
    const ab = !modalOpen && !campOpen && !titleOpen ? document.getElementById('actionbar') : null;
    const abRect = ab?.getBoundingClientRect();
    if (abRect && abRect.height > 0 && abRect.top > 80) {
      bar.style.bottom = `${Math.max(12, Math.round(window.innerHeight - abRect.top + 8))}px`;
    } else {
      bar.style.bottom = '8px';
    }
    const items = promptContext({ modalOpen, campOpen, titleOpen });
    const sig = items.map((i) => `${i.glyph}:${i.label}`).join('|');
    if (sig === lastSig) return;
    lastSig = sig;
    bar.innerHTML = items.map((it) => `
      <span class="pad-item"><i class="pad-btn ${it.cls}" aria-hidden="true">${it.glyph}</i><span>${it.label}</span></span>
    `).join('');
  };

  window.addEventListener('crypt:padchange', sync);
  const timer = setInterval(sync, 450);
  sync();
  return { sync, dispose: () => clearInterval(timer) };
}
