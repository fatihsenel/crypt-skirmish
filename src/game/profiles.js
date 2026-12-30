// Warband Build Profiles & Shareable Build Codes (Item 5).
// Save & 1-click swap complete builds (Talents + Runeforge sockets + 3D Companion)
// and export/import compact BUILD-... codes.

import { loadTalents, saveTalents } from './talents.js';
import { loadRuneforge, saveRuneforge } from './runeforge.js';
import { loadCompanions, saveCompanions } from './companions.js';
import { loadCallings, saveCallings } from './callings.js';

const STORE_KEY = 'crypt-skirmish:warband-profiles';

export function captureCurrentBuild() {
  return {
    talents: loadTalents(),
    runes: { ...(loadRuneforge().sockets ?? {}) },
    companion: loadCompanions().active ?? null,
    callings: loadCallings(),
  };
}

export function applyBuildSnapshot(snap) {
  if (!snap) return false;
  if (snap.talents) saveTalents(snap.talents);
  if (snap.runes) {
    const rf = loadRuneforge();
    for (const slot of ['F', 'W', 'R', 'C']) {
      const r = snap.runes[slot];
      if (!r || rf.unlocked.includes(r)) rf.sockets[slot] = r || null;
    }
    saveRuneforge(rf);
  }
  if ('companion' in snap) {
    const cp = loadCompanions();
    if (snap.companion === null || cp.unlocked.includes(snap.companion)) {
      cp.active = snap.companion;
      saveCompanions(cp);
    }
  }
  if (snap.callings) saveCallings(snap.callings);
  return true;
}

export function encodeBuildCode(snap = captureCurrentBuild()) {
  const payload = { t: snap.talents, r: snap.runes, c: snap.companion };
  if (snap.callings) payload.k = snap.callings;
  const json = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return `BUILD-${b64.replace(/=+$/, '')}`;
}

export function decodeBuildCode(code = '') {
  const clean = String(code).trim();
  if (!clean.startsWith('BUILD-')) return null;
  try {
    const raw = clean.slice(6);
    const pad = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const json = decodeURIComponent(escape(atob(pad)));
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== 'object') return null;
    return { talents: obj.t ?? null, runes: obj.r ?? null, companion: obj.c ?? null, ...(obj.k ? { callings: obj.k } : {}) };
  } catch {
    return null;
  }
}

export function loadProfiles() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveProfile(name, snap = captureCurrentBuild()) {
  const list = loadProfiles().filter((p) => p.name !== name);
  list.unshift({ id: `prof-${Date.now()}`, name: String(name || 'Custom Warband').slice(0, 24), snap, at: Date.now() });
  const trimmed = list.slice(0, 8);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(trimmed));
  } catch { /* private mode */ }
  return trimmed;
}

export function deleteProfile(name) {
  const next = loadProfiles().filter((p) => p.name !== name);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
  return next;
}
