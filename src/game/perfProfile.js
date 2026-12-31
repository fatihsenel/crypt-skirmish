// Steam Deck & Desktop Graphics Quality + Frame Rate Cap presets (persisted in localStorage & Steam Cloud).

export const PERF_KEY = 'crypt-skirmish:perf';

export const GRAPHICS_PRESETS = Object.freeze({
  low:      { id: 'low',      label: 'Battery Saver', pixelRatioCap: 1.0, shadows: false, postFx: false },
  balanced: { id: 'balanced', label: 'Balanced',      pixelRatioCap: 1.5, shadows: true,  postFx: true },
  ultra:    { id: 'ultra',    label: 'Ultra',         pixelRatioCap: 2.0, shadows: true,  postFx: true },
});

export const FPS_CAPS = Object.freeze([
  { value: 30, label: '30 FPS (Max Battery)' },
  { value: 40, label: '40 FPS (Steam Deck)' },
  { value: 60, label: '60 FPS (Standard)' },
  { value: 0,  label: 'Unlimited' },
]);

export const DEFAULT_PERF_PROFILE = Object.freeze({ quality: 'balanced', fpsCap: 60 });

export function normalizePerfProfile(raw) {
  const quality = raw?.quality && GRAPHICS_PRESETS[raw.quality] ? raw.quality : DEFAULT_PERF_PROFILE.quality;
  const numCap = Number(raw?.fpsCap);
  const validCap = FPS_CAPS.some((c) => c.value === numCap) ? numCap : DEFAULT_PERF_PROFILE.fpsCap;
  return { quality, fpsCap: validCap };
}

export function loadPerfProfile(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(PERF_KEY);
    if (raw) return normalizePerfProfile(JSON.parse(raw));
  } catch { /* ignore */ }
  return { ...DEFAULT_PERF_PROFILE };
}

export function savePerfProfile(profile, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const clean = normalizePerfProfile(profile);
  try {
    storage?.setItem?.(PERF_KEY, JSON.stringify(clean));
  } catch { /* ignore */ }
  return clean;
}
