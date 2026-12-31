// Pure window-state & display-mode helpers for the Electron Steam wrapper (unit-tested in Vitest).

export const DISPLAY_MODES = ['windowed', 'borderless', 'fullscreen'];

export const DESKTOP_RESOLUTIONS = [
  { id: '1280x720',  width: 1280, height: 720,  label: '1280 × 720 (HD)' },
  { id: '1280x800',  width: 1280, height: 800,  label: '1280 × 800 (Steam Deck)' },
  { id: '1600x900',  width: 1600, height: 900,  label: '1600 × 900 (HD+)' },
  { id: '1920x1080', width: 1920, height: 1080, label: '1920 × 1080 (Full HD)' },
];

export const DEFAULT_WINDOW_STATE = Object.freeze({
  width: 1280,
  height: 800,
  mode: 'windowed', // 'windowed' | 'borderless' | 'fullscreen'
});

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

export function mimeFor(pathname) {
  const m = /\.[^./\\]+$/.exec(String(pathname ?? '').toLowerCase());
  return (m && MIME[m[0]]) || 'application/octet-stream';
}

export function normalizeWindowState(raw) {
  const d = DEFAULT_WINDOW_STATE;
  if (!raw || typeof raw !== 'object') return { ...d };
  const width = Number.isFinite(raw.width) ? Math.max(960, Math.min(3840, Math.round(raw.width))) : d.width;
  const height = Number.isFinite(raw.height) ? Math.max(600, Math.min(2160, Math.round(raw.height))) : d.height;
  const mode = DISPLAY_MODES.includes(raw.mode) ? raw.mode : d.mode;
  return { width, height, mode };
}

/** Resolve an `app://crypt-skirmish/<path>` URL safely inside `rootDir` (blocks path traversal). */
export function resolveAppAsset(urlString, rootDir, pathLib) {
  if (typeof urlString !== 'string' || !/^app:\/\//i.test(urlString)) return null;
  const rawTail = urlString.replace(/^app:\/\/[^/?#]*/i, '').split(/[?#]/)[0];
  let reqPath = '/index.html';
  try {
    const u = new URL(urlString);
    reqPath = decodeURIComponent(u.pathname || '/');
  } catch {
    return null;
  }
  const hasDotDot = (s) => /(^|[\\/])\.\.([\\/]|$)/.test(s);
  if (hasDotDot(rawTail) || hasDotDot(reqPath)) return null;
  if (!reqPath || reqPath === '/') reqPath = '/index.html';
  const cleaned = reqPath.replace(/^\/+/, '');
  const root = pathLib.resolve(rootDir);
  const target = pathLib.resolve(root, cleaned);
  if (target !== root && !target.startsWith(root + pathLib.sep)) return null;
  return target;
}
