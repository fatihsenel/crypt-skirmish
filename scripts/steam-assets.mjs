// Generates:
//   1. All 94 Steam Achievement Icons (`docs/steam/achievements/<ACH_*_unlocked.png>` & `_locked.png` at 256×256)
//      plus a visual contact sheet (`docs/steam/achievements-sheet.png`)
//   2. Native Windows `.ico`, macOS `.icns`, and Steam Community `184×184` icons in `desktop/icons/`
//
// Zero external dependencies (pure Node.js `node:zlib` PNG/ICO/ICNS writer).

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync, deflateSync } from 'node:zlib';
import { ACHIEVEMENTS } from '../src/game/achievements.js';
import '../src/game/extraAchievements.js';
import { toSteamAchievementId } from '../src/steam/bridge.js';

const ROOT = resolve('.');
const ACH_DIR = join(ROOT, 'docs', 'steam', 'achievements');
const ICON_DIR = join(ROOT, 'desktop', 'icons');
const SRC_ICON = join(ROOT, 'public', 'icon-512.png');

// --- Minimal PNG codec ---

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function decodePng(filePath) {
  const raw = readFileSync(filePath);
  let width = 0, height = 0, colorType = 6;
  const idat = [];
  let off = 8;
  while (off < raw.length) {
    const len = raw.readUInt32BE(off);
    const type = raw.toString('ascii', off + 4, off + 8);
    const body = raw.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colorType = body[9];
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inf = inflateSync(Buffer.concat(idat));
  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = inf[y * (stride + 1)];
    const sr = y * (stride + 1) + 1;
    const dr = y * stride;
    for (let x = 0; x < stride; x++) {
      const xv = inf[sr + x];
      const a = x >= bpp ? recon[dr + x - bpp] : 0;
      const b = y > 0 ? recon[dr - stride + x] : 0;
      const c = (x >= bpp && y > 0) ? recon[dr - stride + x - bpp] : 0;
      let v = xv;
      if (f === 1) v = (xv + a) & 0xff;
      else if (f === 2) v = (xv + b) & 0xff;
      else if (f === 3) v = (xv + ((a + b) >> 1)) & 0xff;
      else if (f === 4) v = (xv + paeth(a, b, c)) & 0xff;
      recon[dr + x] = v;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  if (bpp === 4) rgba.set(recon);
  else {
    for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
      rgba[j] = recon[i]; rgba[j + 1] = recon[i + 1]; rgba[j + 2] = recon[i + 2]; rgba[j + 3] = 255;
    }
  }
  return { width, height, data: rgba };
}

function encodePng({ width, height, data }, withAlpha = false) {
  const bpp = withAlpha ? 4 : 3;
  const stride = width * bpp;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const ro = y * (stride + 1);
    raw[ro] = 1;
    const sr = y * width * 4;
    for (let x = 0; x < width; x++) {
      const si = sr + x * 4;
      const di = ro + 1 + x * bpp;
      const prev = x > 0 ? sr + (x - 1) * 4 : -1;
      for (let c = 0; c < bpp; c++) {
        raw[di + c] = (data[si + c] - (prev >= 0 ? data[prev + c] : 0)) & 0xff;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = withAlpha ? 6 : 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function resizeBilinear(src, dstW, dstH) {
  const dst = new Uint8Array(dstW * dstH * 4);
  const { width: sw, height: sh, data: sd } = src;
  const xr = sw / dstW, yr = sh / dstH;
  for (let y = 0; y < dstH; y++) {
    const fy = (y + 0.5) * yr - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
    const y1 = Math.min(sh - 1, y0 + 1);
    const wy = Math.max(0, Math.min(1, fy - y0));
    const r0 = y0 * sw * 4, r1 = y1 * sw * 4, or = y * dstW * 4;
    for (let x = 0; x < dstW; x++) {
      const fx = (x + 0.5) * xr - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const wx = Math.max(0, Math.min(1, fx - x0));
      const p00 = r0 + x0 * 4, p10 = r0 + x1 * 4, p01 = r1 + x0 * 4, p11 = r1 + x1 * 4;
      const oi = or + x * 4;
      for (let c = 0; c < 4; c++) {
        const top = sd[p00 + c] * (1 - wx) + sd[p10 + c] * wx;
        const bot = sd[p01 + c] * (1 - wx) + sd[p11 + c] * wx;
        dst[oi + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return { width: dstW, height: dstH, data: dst };
}

// --- Windows .ICO & macOS .ICNS binary container builders ---

function buildIco(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = 6 + count * 16;
  for (const { size, buf } of pngBuffers) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0;
    e[3] = 0;
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += buf.length;
  }
  return Buffer.concat([header, ...entries, ...pngBuffers.map((p) => p.buf)]);
}

function buildIcns(entries) {
  // entries: [{ type: 'ic07'|'ic08'|'ic09', buf: PNG Buffer }]
  const blocks = entries.map(({ type, buf }) => {
    const hdr = Buffer.alloc(8);
    hdr.write(type, 0, 4, 'ascii');
    hdr.writeUInt32BE(8 + buf.length, 4);
    return Buffer.concat([hdr, buf]);
  });
  const totalLen = 8 + blocks.reduce((s, b) => s + b.length, 0);
  const root = Buffer.alloc(8);
  root.write('icns', 0, 4, 'ascii');
  root.writeUInt32BE(totalLen, 4);
  return Buffer.concat([root, ...blocks]);
}

// --- Procedural 256×256 Steam Achievement Medallion Renderer ---

const THEMES = [
  { key: 'boss', match: /boss|sanctum|dragon|barrow|throne|tomb|hoard|crown|raid|win|victor/i, accent: [240, 196, 86], bg: [46, 24, 34], glyph: 'crown' },
  { key: 'fire', match: /fire|burn|crit|blast|meteor|fury|slay|kill|overkill|damage|combo/i, accent: [245, 114, 72], bg: [48, 20, 18], glyph: 'flame' },
  { key: 'arcane', match: /spell|magic|relic|alchem|fusion|rune|scroll|tarot|grimoire|codex/i, accent: [176, 126, 248], bg: [28, 20, 52], glyph: 'crystal' },
  { key: 'frost', match: /shield|save|flawless|no.?down|heal|rest|bond|duo|ally|support|coop/i, accent: [96, 206, 248], bg: [16, 36, 52], glyph: 'shield' },
  { key: 'emerald', match: /gauntlet|spire|endless|daily|weekly|puzzle|speed|round|par|gold|shop|town/i, accent: [94, 224, 146], bg: [18, 42, 30], glyph: 'star' },
  { key: 'blade', match: /.*/, accent: [232, 184, 112], bg: [34, 28, 24], glyph: 'sword' },
];

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay || 1)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function glyphDistance(glyph, x, y) {
  // Normalized coordinates in [-1, 1]
  switch (glyph) {
    case 'crown': {
      const base = sdSegment(x, y, -0.46, 0.34, 0.46, 0.34) - 0.075;
      const left = sdSegment(x, y, -0.44, 0.3, -0.52, -0.26) - 0.065;
      const right = sdSegment(x, y, 0.44, 0.3, 0.52, -0.26) - 0.065;
      const midL = sdSegment(x, y, -0.5, -0.24, -0.2, 0.06) - 0.06;
      const midC1 = sdSegment(x, y, -0.2, 0.06, 0, -0.42) - 0.065;
      const midC2 = sdSegment(x, y, 0, -0.42, 0.2, 0.06) - 0.065;
      const midR = sdSegment(x, y, 0.2, 0.06, 0.5, -0.24) - 0.06;
      const gem = Math.hypot(x, y + 0.48) - 0.075;
      return Math.min(base, left, right, midL, midC1, midC2, midR, gem);
    }
    case 'flame': {
      const outer = Math.hypot(x * 1.25, (y - 0.08) * 0.92 + Math.abs(x) * 0.32) - 0.46;
      const tip = sdSegment(x, y, 0, -0.54, 0, 0.24) - (0.24 * Math.max(0.2, (y + 0.56) / 0.9));
      const innerCut = Math.hypot(x * 1.4, (y - 0.22)) - 0.16;
      return Math.max(Math.min(outer, tip), -innerCut);
    }
    case 'crystal': {
      const diamond = (Math.abs(x) * 1.35 + Math.abs(y) * 0.92) - 0.56;
      const facet = sdSegment(x, y, 0, -0.52, 0, 0.52) - 0.025;
      const ring = Math.abs(Math.hypot(x, y) - 0.58) - 0.025;
      return Math.min(diamond, facet, ring);
    }
    case 'shield': {
      const top = Math.max(Math.abs(x) - 0.42, -0.48 - y, y - 0.02);
      const bot = (Math.abs(x) * 1.05 + Math.max(0, y - 0.02) * 0.85) - 0.46;
      const body = y < 0.02 ? top : Math.max(bot, y - 0.54);
      const crossV = sdSegment(x, y, 0, -0.32, 0, 0.34) - 0.045;
      const crossH = sdSegment(x, y, -0.24, -0.05, 0.24, -0.05) - 0.045;
      return Math.min(body, crossV, crossH);
    }
    case 'star': {
      const ang = Math.atan2(y, x);
      const r = Math.hypot(x, y);
      const wave = 0.34 + 0.2 * Math.cos(ang * 5 + Math.PI / 2);
      return r - wave;
    }
    default: { // crossed swords
      const s1 = sdSegment(x, y, -0.44, -0.44, 0.44, 0.44) - 0.065;
      const s2 = sdSegment(x, y, 0.44, -0.44, -0.44, 0.44) - 0.065;
      const g1 = sdSegment(x, y, -0.38, 0.14, -0.14, 0.38) - 0.05;
      const g2 = sdSegment(x, y, 0.38, 0.14, 0.14, 0.38) - 0.05;
      return Math.min(s1, s2, g1, g2);
    }
  }
}

function renderAchievementBadge(ach, index, locked) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const text = `${ach.id} ${ach.name} ${ach.desc}`;
  const theme = THEMES.find((t) => t.match.test(text)) ?? THEMES[THEMES.length - 1];
  // Subtle hue shift per index so neighboring badges look distinct.
  const shift = ((index * 37) % 28) - 14;
  const acc = [
    Math.max(40, Math.min(255, theme.accent[0] + shift)),
    Math.max(40, Math.min(255, theme.accent[1] + Math.round(shift * 0.6))),
    Math.max(40, Math.min(255, theme.accent[2] - shift)),
  ];
  const bg = theme.bg;

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const boxEdge = Math.max(Math.abs(nx), Math.abs(ny));
      // Deep radial vignette backdrop
      const glow = Math.max(0, 1 - r * 0.92);
      let cr = bg[0] * (0.45 + glow * 0.95);
      let cg = bg[1] * (0.45 + glow * 0.95);
      let cb = bg[2] * (0.45 + glow * 0.95);

      // Subtle inner circular medallion halo
      const halo = Math.max(0, 1 - Math.abs(r - 0.72) * 18);
      cr += acc[0] * halo * 0.35;
      cg += acc[1] * halo * 0.35;
      cb += acc[2] * halo * 0.35;

      // Outer metallic square frame (Valve Steam achievement standard framing)
      if (boxEdge > 0.88 && boxEdge < 0.96) {
        const bevel = 0.72 + 0.28 * (-ny * 0.6 - nx * 0.4);
        cr = acc[0] * 0.85 * bevel;
        cg = acc[1] * 0.82 * bevel;
        cb = acc[2] * 0.75 * bevel;
      } else if (boxEdge >= 0.96) {
        cr = 14; cg = 12; cb = 18;
      }

      // Emblem silhouette with subtle inner highlight + dark drop shadow
      const d = glyphDistance(theme.glyph, nx, ny);
      const dShadow = glyphDistance(theme.glyph, nx - 0.03, ny - 0.04);
      if (dShadow < 0.03 && d > 0) {
        const sa = Math.max(0, 1 - dShadow / 0.03) * 0.65;
        cr *= (1 - sa); cg *= (1 - sa); cb *= (1 - sa);
      }
      if (d < 0.015) {
        const edge = Math.max(0, Math.min(1, (0.015 - d) / 0.03));
        const sheen = 0.82 + 0.34 * (-ny * 0.7 - nx * 0.3) + (d < -0.06 ? 0.12 : 0);
        const er = Math.min(255, acc[0] * sheen + 28);
        const eg = Math.min(255, acc[1] * sheen + 24);
        const eb = Math.min(255, acc[2] * sheen + 18);
        cr = cr * (1 - edge) + er * edge;
        cg = cg * (1 - edge) + eg * edge;
        cb = cb * (1 - edge) + eb * edge;
      }

      // Desaturate and cool-darken for Valve's locked state icon
      if (locked) {
        const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        cr = lum * 0.52;
        cg = lum * 0.54;
        cb = lum * 0.6;
      }

      const i = (y * size + x) * 4;
      data[i] = Math.max(0, Math.min(255, Math.round(cr)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(cg)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(cb)));
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

/**
 * Compose a stylish 512×512 macOS/Steam RGBA app icon with transparent squircle corners,
 * deep twilight-ember radial lighting, beveled antique-gold rim, and the cleanly extracted
 * Crypt Skirmish skull-and-archway crest centered inside (no flat black square backdrop).
 */
function buildStylishAppIcon(srcIcon) {
  const size = 512;
  const out = { width: size, height: size, data: new Uint8Array(size * size * 4) };
  const s = srcIcon.width === size ? srcIcon : resizeBilinear(srcIcon, size, size);

  // Squircle superellipse signed distance (n=4.6 matches Apple HIG macOS Dock icon silhouette)
  const squircleDist = (nx, ny, radius = 0.87) => {
    const p = 4.6;
    return Math.pow(Math.pow(Math.abs(nx), p) + Math.pow(Math.abs(ny), p), 1 / p) - radius;
  };

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const d = squircleDist(nx, ny, 0.86);
      const dShadow = squircleDist(nx, ny - 0.035, 0.86);
      const oi = (y * size + x) * 4;

      // Soft outer drop shadow on transparent corners
      if (d > 0.012) {
        if (dShadow < 0.095) {
          const sa = Math.max(0, 1 - Math.max(0, dShadow) / 0.095);
          out.data[oi] = 6;
          out.data[oi + 1] = 5;
          out.data[oi + 2] = 12;
          out.data[oi + 3] = Math.round(sa * sa * 130);
        }
        continue;
      }

      // Smooth anti-aliased squircle edge alpha
      const shapeAlpha = d < -0.008 ? 1 : Math.max(0, Math.min(1, (0.012 - d) / 0.02));

      // Rich twilight-indigo to warm torchlight-ember interior gradient
      const rad = Math.hypot(nx * 0.92, (ny - 0.04) * 0.96);
      const ember = Math.max(0, 1 - rad * 1.12);
      const topSheen = Math.max(0, (-ny * 0.7 - nx * 0.25 + 0.35) * 0.35);
      let cr = 22 + 30 * (1 - Math.min(1, rad)) + 74 * ember * ember + 22 * topSheen;
      let cg = 20 + 24 * (1 - Math.min(1, rad)) + 44 * ember * ember + 18 * topSheen;
      let cb = 42 + 36 * (1 - Math.min(1, rad)) + 16 * ember + 28 * topSheen;

      // Subtle arcane radial ring behind crest
      const ring = Math.max(0, 1 - Math.abs(rad - 0.56) * 26);
      cr += 235 * ring * 0.22;
      cg += 192 * ring * 0.22;
      cb += 105 * ring * 0.22;

      // Extract foreground crest from source icon (keying out the flat black square background)
      const scale = 1.12; // Slightly enlarge crest so it fills the squircle heroically
      const sx = Math.round(((nx / scale) * 0.5 + 0.5) * (size - 1));
      const sy = Math.round((((ny - 0.01) / scale) * 0.5 + 0.5) * (size - 1));
      if (sx >= 0 && sx < size && sy >= 0 && sy < size) {
        const si = (sy * size + sx) * 4;
        const sr = s.data[si], sg = s.data[si + 1], sb = s.data[si + 2];
        const maxCh = Math.max(sr, sg, sb);
        const crestDist = Math.hypot(nx, ny);
        const maskR = crestDist < 0.72 ? 1 : Math.max(0, 1 - (crestDist - 0.72) / 0.08);
        let fgA = 0;
        if (maxCh > 44) fgA = 1;
        else if (maxCh > 16) fgA = (maxCh - 16) / 28;
        fgA *= maskR;
        if (fgA > 0) {
          // Subtle warm golden polish on the crest
          const fr = Math.min(255, sr * 1.08 + 6);
          const fg = Math.min(255, sg * 1.05 + 4);
          const fb = Math.min(255, sb * 1.02 + 2);
          cr = fr * fgA + cr * (1 - fgA);
          cg = fg * fgA + cg * (1 - fgA);
          cb = fb * fgA + cb * (1 - fgA);
        }
      }

      // Beveled metallic antique-gold squircle border + dark outer lip
      if (d > -0.055 && d <= -0.01) {
        const bevel = 0.78 + 0.36 * (-ny * 0.65 - nx * 0.45);
        const rimMid = 1 - Math.min(1, Math.abs(d + 0.032) / 0.024);
        const gr = Math.min(255, (215 + 32 * rimMid) * bevel);
        const gg = Math.min(255, (172 + 30 * rimMid) * bevel);
        const gb = Math.min(255, (86 + 22 * rimMid) * bevel);
        const mix = d > -0.048 ? 0.94 : (d + 0.055) / 0.007;
        cr = gr * mix + cr * (1 - mix);
        cg = gg * mix + cg * (1 - mix);
        cb = gb * mix + cb * (1 - mix);
      } else if (d > -0.01) {
        cr *= 0.35;
        cg *= 0.32;
        cb *= 0.28;
      }

      // Crisp inner hairline accent
      if (d > -0.095 && d < -0.082) {
        const ha = 0.38;
        cr = 242 * ha + cr * (1 - ha);
        cg = 204 * ha + cg * (1 - ha);
        cb = 118 * ha + cb * (1 - ha);
      }

      out.data[oi] = Math.max(0, Math.min(255, Math.round(cr)));
      out.data[oi + 1] = Math.max(0, Math.min(255, Math.round(cg)));
      out.data[oi + 2] = Math.max(0, Math.min(255, Math.round(cb)));
      out.data[oi + 3] = Math.round(shapeAlpha * 255);
    }
  }
  return out;
}

export function generateSteamAssets() {
  if (!existsSync(SRC_ICON)) throw new Error(`Missing source icon: ${SRC_ICON}`);
  mkdirSync(ACH_DIR, { recursive: true });
  mkdirSync(ICON_DIR, { recursive: true });

  // 1. Stylish macOS squircle + Windows + Steam Community icons (.png, .ico, .icns, 184x184)
  const rawIcon = decodePng(SRC_ICON);
  const styledIcon = buildStylishAppIcon(rawIcon);
  writeFileSync(join(ICON_DIR, 'icon-512.png'), encodePng(styledIcon, true));
  const icon184 = resizeBilinear(styledIcon, 184, 184);
  writeFileSync(join(ICON_DIR, 'icon-184.png'), encodePng(icon184, true));

  const icoSizes = [16, 32, 48, 64, 128, 256];
  const icoPngs = icoSizes.map((s) => ({ size: s, buf: encodePng(resizeBilinear(styledIcon, s, s), true) }));
  writeFileSync(join(ICON_DIR, 'icon.ico'), buildIco(icoPngs));

  const icnsEntries = [
    { type: 'ic07', buf: encodePng(resizeBilinear(styledIcon, 128, 128), true) },
    { type: 'ic08', buf: encodePng(resizeBilinear(styledIcon, 256, 256), true) },
    { type: 'ic09', buf: encodePng(styledIcon, true) },
  ];
  writeFileSync(join(ICON_DIR, 'icon.icns'), buildIcns(icnsEntries));

  // 2. All 94 Steam Achievement Icons (47 unlocked + 47 locked) + 8-column contact sheet preview
  const cols = 8;
  const rows = Math.ceil(ACHIEVEMENTS.length / cols);
  const thumb = 96;
  const pad = 10;
  const sheetW = cols * (thumb + pad) + pad;
  const sheetH = rows * (thumb + pad) + pad;
  const sheet = { width: sheetW, height: sheetH, data: new Uint8Array(sheetW * sheetH * 4) };
  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 12; sheet.data[i + 1] = 13; sheet.data[i + 2] = 20; sheet.data[i + 3] = 255;
  }

  let count = 0;
  ACHIEVEMENTS.forEach((ach, idx) => {
    const api = toSteamAchievementId(ach.id);
    const unlocked = renderAchievementBadge(ach, idx, false);
    const locked = renderAchievementBadge(ach, idx, true);
    writeFileSync(join(ACH_DIR, `${api}_unlocked.png`), encodePng(unlocked, false));
    writeFileSync(join(ACH_DIR, `${api}_locked.png`), encodePng(locked, false));
    count += 2;

    // Blit unlocked thumbnail onto contact sheet
    const mini = resizeBilinear(unlocked, thumb, thumb);
    const cx = pad + (idx % cols) * (thumb + pad);
    const cy = pad + Math.floor(idx / cols) * (thumb + pad);
    for (let y = 0; y < thumb; y++) {
      const dstOff = ((cy + y) * sheetW + cx) * 4;
      sheet.data.set(mini.data.subarray(y * thumb * 4, (y + 1) * thumb * 4), dstOff);
    }
  });

  writeFileSync(join(ROOT, 'docs', 'steam', 'achievements-sheet.png'), encodePng(sheet, false));

  // 3. Ensure all Steam Storefront screenshots in docs/steam/screenshots/ are exact 1920×1080 RGB PNGs.
  const shotDir = join(ROOT, 'docs', 'steam', 'screenshots');
  const shotFiles = [
    '01-combat-tactical.png',
    '02-camp-warband.png',
    '03-alchemy-relic-fusion.png',
    '04-hero-bonds.png',
    '05-draft-gauntlet.png',
  ];
  let normalizedShots = 0;
  for (const name of shotFiles) {
    const p = join(shotDir, name);
    if (!existsSync(p)) continue;
    const img = decodePng(p);
    if (img.width !== 1920 || img.height !== 1080) {
      writeFileSync(p, encodePng(resizeBilinear(img, 1920, 1080), false));
    }
    normalizedShots++;
  }

  return { achievementIcons: count, achievementCount: ACHIEVEMENTS.length, normalizedShots };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = generateSteamAssets();
  console.log(`steam-assets: generated ${res.achievementIcons} achievement PNGs (${res.achievementCount} pairs), achievements-sheet.png, icon.ico, icon.icns, icon-184.png`);
}
