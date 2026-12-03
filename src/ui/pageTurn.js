// A page of the camp's parchment turning between camp and fight (drawn only). Into a fight the
// camp's sheet lifts from its right edge and turns away over the room; back to camp a sheet turns
// in over the fight and settles into the camp. Under reduced motion it's a short fade. The layer
// takes no clicks, so nothing waits for it.

let layer = null;

/** `into`: 'fight' (the page turns away) or 'camp' (a page turns in). */
export function pageTurn(into) {
  layer?.remove();
  const reduce = document.documentElement.dataset.motion === 'reduce'
    || (document.documentElement.dataset.motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const el = document.createElement('div');
  el.className = `page-turn to-${into}${reduce ? ' still' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="sheet"><i></i></div><div class="shade"></div>';
  document.body.append(el);
  layer = el;
  const gone = () => { if (layer === el) layer = null; el.remove(); };
  el.addEventListener('animationend', (e) => { if (e.target === el) gone(); });
  setTimeout(gone, 1600); // in case an animation never ends (a hidden tab)
}
