// Controller Haptics (Gamepad Rumble) for Steam Deck, Xbox, DualSense & Switch Pro controllers.
// Uses standard Web Gamepad `vibrationActuator.playEffect('dual-rumble', ...)`, with a persisted Settings toggle.

export const HAPTICS_KEY = 'crypt-skirmish:haptics';

export const HAPTIC_PRESETS = Object.freeze({
  hit:            { duration: 60,  weakMagnitude: 0.28, strongMagnitude: 0.16 },
  crit:           { duration: 165, weakMagnitude: 0.78, strongMagnitude: 0.88 },
  poiseBreak:     { duration: 220, weakMagnitude: 0.55, strongMagnitude: 1.0 },
  blast:          { duration: 260, weakMagnitude: 0.85, strongMagnitude: 0.95 },
  bridgeCollapse: { duration: 310, weakMagnitude: 0.65, strongMagnitude: 1.0 },
  duoUltimate:    { duration: 290, weakMagnitude: 0.92, strongMagnitude: 0.92 },
  ui:             { duration: 28,  weakMagnitude: 0.14, strongMagnitude: 0.0 },
});

export function loadHapticsEnabled(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const v = storage?.getItem?.(HAPTICS_KEY);
    if (v === '0' || v === 'false') return false;
  } catch { /* ignore */ }
  return true;
}

export function saveHapticsEnabled(enabled, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const on = Boolean(enabled);
  try {
    storage?.setItem?.(HAPTICS_KEY, on ? '1' : '0');
  } catch { /* ignore */ }
  return on;
}

/**
 * Trigger tactile rumble on all connected gamepads that support dual-rumble actuators.
 * Safe zero-throw no-op when disabled, in Node tests, or when no controller is connected.
 */
export function triggerRumble(preset = 'hit', { nav = typeof navigator !== 'undefined' ? navigator : null, enabled = loadHapticsEnabled() } = {}) {
  if (!enabled || !nav || typeof nav.getGamepads !== 'function') return false;
  const spec = typeof preset === 'string' ? (HAPTIC_PRESETS[preset] ?? HAPTIC_PRESETS.hit) : preset;
  let fired = false;
  try {
    const pads = nav.getGamepads() ?? [];
    for (const pad of pads) {
      const act = pad?.vibrationActuator;
      if (!act || typeof act.playEffect !== 'function') continue;
      const type = act.type === 'dual-rumble' || !act.type ? 'dual-rumble' : act.type;
      Promise.resolve(
        act.playEffect(type, {
          startDelay: 0,
          duration: Math.max(15, Math.min(500, Number(spec.duration) || 80)),
          weakMagnitude: Math.max(0, Math.min(1, Number(spec.weakMagnitude) || 0)),
          strongMagnitude: Math.max(0, Math.min(1, Number(spec.strongMagnitude) || 0)),
        }),
      ).catch(() => {});
      fired = true;
    }
  } catch { /* browser blocked vibration */ }
  return fired;
}
