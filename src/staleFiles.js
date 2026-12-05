// A deploy renames the game's files (their names are hashes), so a page left open across one
// asks for files that are gone, and Vite's loader fails ('vite:preloadError'). Load the new page
// once instead; a page that fails again right after that reload lets the error be reported.

export const RELOADED = 'crypt-skirmish-reloaded'; // sessionStorage, outside the saves' prefix

const safe = (fn) => { try { return fn(); } catch { return null; } };

export function reloadOnStaleFiles(win = window, store = safe(() => sessionStorage)) {
  const just = safe(() => store?.getItem(RELOADED));
  if (just) win.setTimeout(() => safe(() => store.removeItem(RELOADED)), 20_000);
  win.addEventListener('vite:preloadError', (ev) => {
    if (safe(() => store?.getItem(RELOADED))) return;
    safe(() => store?.setItem(RELOADED, '1'));
    ev.preventDefault();
    win.location.reload();
  });
}
