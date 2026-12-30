// Generates all 6 official Valve Steamworks storefront & library graphical assets into `docs/steam/`:
//   1. capsule-main-1232x706.png   (Main Store Capsule — 1232×706)
//   2. capsule-header-920x430.png  (Header Capsule — 920×430)
//   3. capsule-small-462x174.png   (Small Capsule — 462×174)
//   4. library-capsule-600x900.png (Vertical Library Poster — 600×900)
//   5. library-hero-3840x1240.png  (Wide Text-Free Library Hero — 3840×1240)
//   6. library-logo-1280x720.png   (Transparent RGBA Library Logo — 1280×720)
//
// Zero external dependencies (pure Node.js `node:zlib` PNG codec + bilinear resampler + feathered compositor),
// so it runs deterministically on macOS, Linux, Windows, and GitHub Actions without ffmpeg/ImageMagick.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync, deflateSync } from 'node:zlib';

const ROOT = resolve('.');
const OUT_DIR = join(ROOT, 'docs', 'steam');
const COVER = join(ROOT, 'docs', 'itch', 'cover-1260x1000.png');
const BANNER = join(ROOT, 'docs', 'itch', 'banner-960x300.png');
const SCENE = join(ROOT, 'docs', 'itch', 'screenshot-2-fireball.png');
const ICON = join(ROOT, 'public', 'icon-512.png');

export const STEAM_CAPSULE_SPECS = [
  { file: 'capsule-main-1232x706.png', width: 1232, height: 706, alpha: false },
  { file: 'capsule-header-920x430.png', width: 920, height: 430, alpha: false },
  { file: 'capsule-small-462x174.png', width: 462, height: 174, alpha: false },
  { file: 'library-capsule-600x900.png', width: 600, height: 900, alpha: false },
  { file: 'library-hero-3840x1240.png', width: 3840, height: 1240, alpha: false },
  { file: 'library-logo-1280x720.png', width: 1280, height: 720, alpha: true },
];

// --- Minimal spec-compliant 8-bit RGB/RGBA PNG decoder & encoder ---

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
  if (raw.readUInt32BE(0) !== 0x89504e47) throw new Error(`Not a PNG: ${filePath}`);
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  const idatParts = [];
  let off = 8;
  while (off < raw.length) {
    const len = raw.readUInt32BE(off);
    const type = raw.toString('ascii', off + 4, off + 8);
    const body = raw.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      bitDepth = body[8];
      colorType = body[9];
    } else if (type === 'IDAT') {
      idatParts.push(body);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format (depth=${bitDepth}, colorType=${colorType}) in ${filePath}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = inflateSync(Buffer.concat(idatParts));
  const recon = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const filter = inflated[y * (stride + 1)];
    const srcRow = y * (stride + 1) + 1;
    const dstRow = y * stride;
    for (let x = 0; x < stride; x++) {
      const xVal = inflated[srcRow + x];
      const a = x >= bpp ? recon[dstRow + x - bpp] : 0;
      const b = y > 0 ? recon[dstRow - stride + x] : 0;
      const c = (x >= bpp && y > 0) ? recon[dstRow - stride + x - bpp] : 0;
      let val = xVal;
      if (filter === 1) val = (xVal + a) & 0xff;
      else if (filter === 2) val = (xVal + b) & 0xff;
      else if (filter === 3) val = (xVal + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (xVal + paeth(a, b, c)) & 0xff;
      recon[dstRow + x] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  if (bpp === 4) {
    rgba.set(recon);
  } else {
    for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
      rgba[j] = recon[i];
      rgba[j + 1] = recon[i + 1];
      rgba[j + 2] = recon[i + 2];
      rgba[j + 3] = 255;
    }
  }
  return { width, height, data: rgba };
}

function encodePng({ width, height, data }, withAlpha = false) {
  const bpp = withAlpha ? 4 : 3;
  const stride = width * bpp;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 1; // Sub filter for compact compression
    const srcRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = rowOut + 1 + x * bpp;
      const prev = x > 0 ? srcRow + (x - 1) * 4 : -1;
      for (let c = 0; c < bpp; c++) {
        const cur = data[si + c];
        const left = prev >= 0 ? data[prev + c] : 0;
        raw[di + c] = (cur - left) & 0xff;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = withAlpha ? 6 : 2; // RGBA or RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Image processing helpers ---

function createCanvas(width, height, r = 0, g = 0, b = 0, a = 0) {
  const data = new Uint8Array(width * height * 4);
  if (r || g || b || a) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  return { width, height, data };
}

function resizeBilinear(src, dstW, dstH) {
  const dst = new Uint8Array(dstW * dstH * 4);
  const sw = src.width;
  const sh = src.height;
  const sd = src.data;
  const xRatio = sw / dstW;
  const yRatio = sh / dstH;

  for (let y = 0; y < dstH; y++) {
    const fy = (y + 0.5) * yRatio - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
    const y1 = Math.min(sh - 1, y0 + 1);
    const wy = Math.max(0, Math.min(1, fy - y0));
    const iwy = 1 - wy;
    const r0 = y0 * sw * 4;
    const r1 = y1 * sw * 4;
    const outRow = y * dstW * 4;

    for (let x = 0; x < dstW; x++) {
      const fx = (x + 0.5) * xRatio - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const wx = Math.max(0, Math.min(1, fx - x0));
      const iwx = 1 - wx;
      const p00 = r0 + x0 * 4;
      const p10 = r0 + x1 * 4;
      const p01 = r1 + x0 * 4;
      const p11 = r1 + x1 * 4;
      const oi = outRow + x * 4;
      for (let c = 0; c < 4; c++) {
        const top = sd[p00 + c] * iwx + sd[p10 + c] * wx;
        const bot = sd[p01 + c] * iwx + sd[p11 + c] * wx;
        dst[oi + c] = Math.round(top * iwy + bot * wy);
      }
    }
  }
  return { width: dstW, height: dstH, data: dst };
}

function cropImage(src, sx, sy, cw, ch) {
  const dst = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const srcOff = ((sy + y) * src.width + sx) * 4;
    dst.set(src.data.subarray(srcOff, srcOff + cw * 4), y * cw * 4);
  }
  return { width: cw, height: ch, data: dst };
}

function coverCrop(src, targetW, targetH, anchorY = 0.5) {
  const scale = Math.max(targetW / src.width, targetH / src.height);
  const cw = Math.max(1, Math.round(targetW / scale));
  const ch = Math.max(1, Math.round(targetH / scale));
  const sx = Math.max(0, Math.floor((src.width - cw) / 2));
  const sy = Math.max(0, Math.min(src.height - ch, Math.floor((src.height - ch) * anchorY)));
  return resizeBilinear(cropImage(src, sx, sy, cw, ch), targetW, targetH);
}

/** Fast separable box blur (2 passes approximates Gaussian cleanly) on a downscaled copy for creamy backdrops. */
function makeBlurredBackdrop(src, targetW, targetH, darken = 0.58) {
  const smallW = Math.max(64, Math.round(targetW / 6));
  const smallH = Math.max(48, Math.round(targetH / 6));
  const small = coverCrop(src, smallW, smallH);
  const rad = 5;
  const tmp = new Uint8Array(small.data.length);
  const passH = (input, output) => {
    for (let y = 0; y < smallH; y++) {
      for (let x = 0; x < smallW; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = Math.max(0, Math.min(smallW - 1, x + k));
          const i = (y * smallW + xx) * 4;
          r += input[i]; g += input[i + 1]; b += input[i + 2]; n++;
        }
        const oi = (y * smallW + x) * 4;
        output[oi] = r / n; output[oi + 1] = g / n; output[oi + 2] = b / n; output[oi + 3] = 255;
      }
    }
  };
  const passV = (input, output) => {
    for (let y = 0; y < smallH; y++) {
      for (let x = 0; x < smallW; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let k = -rad; k <= rad; k++) {
          const yy = Math.max(0, Math.min(smallH - 1, y + k));
          const i = (yy * smallW + x) * 4;
          r += input[i]; g += input[i + 1]; b += input[i + 2]; n++;
        }
        const oi = (y * smallW + x) * 4;
        output[oi] = r / n; output[oi + 1] = g / n; output[oi + 2] = b / n; output[oi + 3] = 255;
      }
    }
  };
  passH(small.data, tmp);
  passV(tmp, small.data);
  const up = resizeBilinear(small, targetW, targetH);
  for (let i = 0; i < up.data.length; i += 4) {
    up.data[i] = Math.round(up.data[i] * darken);
    up.data[i + 1] = Math.round(up.data[i + 1] * darken);
    up.data[i + 2] = Math.round(up.data[i + 2] * darken);
    up.data[i + 3] = 255;
  }
  return up;
}

/** Alpha-composite `fg` onto `bg` at `(dx, dy)` with optional edge feathering (pixels). */
function composite(bg, fg, dx, dy, featherX = 0, featherY = 0) {
  for (let y = 0; y < fg.height; y++) {
    const by = dy + y;
    if (by < 0 || by >= bg.height) continue;
    let fy = 1;
    if (featherY > 0) {
      fy = Math.min(1, y / featherY, (fg.height - 1 - y) / featherY);
      fy = fy * fy * (3 - 2 * fy);
    }
    for (let x = 0; x < fg.width; x++) {
      const bx = dx + x;
      if (bx < 0 || bx >= bg.width) continue;
      let fx = 1;
      if (featherX > 0) {
        fx = Math.min(1, x / featherX, (fg.width - 1 - x) / featherX);
        fx = fx * fx * (3 - 2 * fx);
      }
      const si = (y * fg.width + x) * 4;
      const a = (fg.data[si + 3] / 255) * fx * fy;
      if (a <= 0) continue;
      const di = (by * bg.width + bx) * 4;
      const ia = 1 - a;
      bg.data[di] = Math.round(fg.data[si] * a + bg.data[di] * ia);
      bg.data[di + 1] = Math.round(fg.data[si + 1] * a + bg.data[di + 1] * ia);
      bg.data[di + 2] = Math.round(fg.data[si + 2] * a + bg.data[di + 2] * ia);
      bg.data[di + 3] = Math.min(255, Math.round((a + (bg.data[di + 3] / 255) * ia) * 255));
    }
  }
}

/** Add subtle dark cinematic vignette around edges. */
function applyVignette(img, strength = 0.42, bottomStrength = 0.25) {
  const { width, height, data } = img;
  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1)) * 2 - 1;
    const bot = Math.max(0, (y / height - 0.55) / 0.45);
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1)) * 2 - 1;
      const dist = Math.min(1, Math.hypot(nx * 0.85, ny));
      const v = 1 - strength * dist * dist - bottomStrength * bot * bot;
      const mul = Math.max(0.28, v);
      const i = (y * width + x) * 4;
      data[i] = Math.round(data[i] * mul);
      data[i + 1] = Math.round(data[i + 1] * mul);
      data[i + 2] = Math.round(data[i + 2] * mul);
    }
  }
}

/** Draw a crisp metallic gold inset border matching Crypt Skirmish's art direction. */
function drawGoldFrame(img, inset = 10, thickness = 2, alpha = 0.52) {
  const { width, height, data } = img;
  const gr = 220, gg = 182, gb = 96;
  const blend = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = (y * width + x) * 4;
    data[i] = Math.round(gr * alpha + data[i] * (1 - alpha));
    data[i + 1] = Math.round(gg * alpha + data[i + 1] * (1 - alpha));
    data[i + 2] = Math.round(gb * alpha + data[i + 2] * (1 - alpha));
  };
  for (let t = 0; t < thickness; t++) {
    const x0 = inset + t;
    const x1 = width - 1 - inset - t;
    const y0 = inset + t;
    const y1 = height - 1 - inset - t;
    for (let x = x0; x <= x1; x++) { blend(x, y0); blend(x, y1); }
    for (let y = y0; y <= y1; y++) { blend(x0, y); blend(x1, y); }
  }
}

/**
 * Extract the golden "CRYPT SKIRMISH · TURN-BASED DUNGEON TACTICS" lockup from banner-960x300.png
 * onto a clean transparent RGBA cutout (for Steam Library Hero overlay).
 */
function extractGoldenTitleCutout(banner) {
  // Crop tightly around the typography + diamond divider so no dungeon background highlights leak in.
  const inner = cropImage(banner, 108, 86, banner.width - 216, 138);
  const out = createCanvas(inner.width, inner.height, 0, 0, 0, 0);
  for (let y = 0; y < inner.height; y++) {
    for (let x = 0; x < inner.width; x++) {
      // Mask out lower side corners outside the centered subtitle band.
      if (y > 88 && (x < 145 || x > inner.width - 145)) continue;
      const i = (y * inner.width + x) * 4;
      const r = inner.data[i];
      const g = inner.data[i + 1];
      const b = inner.data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const warmth = Math.max(0, r - b);
      const score = lum + warmth * 0.52;
      let a = 0;
      if (score > 195) a = 1;
      else if (score > 136) a = (score - 136) / 59;
      if (a > 0) {
        out.data[i] = Math.min(255, Math.round(r * 1.06));
        out.data[i + 1] = Math.min(255, Math.round(g * 1.04));
        out.data[i + 2] = Math.min(255, Math.round(b * 1.0));
        out.data[i + 3] = Math.round(a * 255);
      }
    }
  }
  // Soft drop-shadow pass under the extracted text for readability over any hero background.
  const shadowed = createCanvas(out.width, out.height, 0, 0, 0, 0);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const a = out.data[(y * out.width + x) * 4 + 3];
      if (!a) continue;
      for (let oy = -2; oy <= 4; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          const ty = y + oy;
          const tx = x + ox;
          if (tx < 0 || tx >= out.width || ty < 0 || ty >= out.height) continue;
          const ti = (ty * out.width + tx) * 4;
          const sa = Math.min(220, Math.round((a / 255) * 145));
          if (sa > shadowed.data[ti + 3]) {
            shadowed.data[ti] = 8;
            shadowed.data[ti + 1] = 6;
            shadowed.data[ti + 2] = 12;
            shadowed.data[ti + 3] = sa;
          }
        }
      }
    }
  }
  composite(shadowed, out, 0, 0);
  return shadowed;
}

/** Key out the solid dark backdrop of `public/icon-512.png` so the golden arch & skull float cleanly on RGBA. */
function extractCrestCutout(icon) {
  const out = createCanvas(icon.width, icon.height, 0, 0, 0, 0);
  const cx = icon.width / 2;
  const cy = icon.height / 2;
  const maxR = icon.width * 0.44;
  for (let y = 0; y < icon.height; y++) {
    for (let x = 0; x < icon.width; x++) {
      const i = (y * icon.width + x) * 4;
      const r = icon.data[i];
      const g = icon.data[i + 1];
      const b = icon.data[i + 2];
      const dist = Math.hypot(x - cx, y - cy);
      const radMask = dist < maxR ? 1 : Math.max(0, 1 - (dist - maxR) / (icon.width * 0.06));
      const maxCh = Math.max(r, g, b);
      let lumaMask = 0;
      if (maxCh > 52) lumaMask = 1;
      else if (maxCh > 24) lumaMask = (maxCh - 24) / 28;
      const a = Math.round(radMask * lumaMask * 255);
      if (a > 0) {
        out.data[i] = r;
        out.data[i + 1] = g;
        out.data[i + 2] = b;
        out.data[i + 3] = a;
      }
    }
  }
  return out;
}

export function generateSteamCapsules() {
  for (const src of [COVER, BANNER, SCENE, ICON]) {
    if (!existsSync(src)) throw new Error(`Missing source art: ${src}`);
  }
  mkdirSync(OUT_DIR, { recursive: true });

  const cover = decodePng(COVER);
  const banner = decodePng(BANNER);
  const scene = decodePng(SCENE);
  const icon = decodePng(ICON);
  const crestCutout = extractCrestCutout(icon);
  // Trim top/bottom HUD edges from gameplay screenshot for clean art-only Hero & backdrops.
  const cleanScene = cropImage(scene, 0, 130, scene.width, scene.height - 230);

  // 1. Main Capsule (1232×706): Atmospheric combat backdrop + full feathered cover centerpiece + gold frame
  const mainCap = makeBlurredBackdrop(cleanScene, 1232, 706, 0.56);
  const mainFgH = 682;
  const mainFgW = Math.round((cover.width / cover.height) * mainFgH);
  const mainFg = resizeBilinear(cover, mainFgW, mainFgH);
  composite(mainCap, mainFg, Math.round((1232 - mainFgW) / 2), Math.round((706 - mainFgH) / 2), 64, 14);
  applyVignette(mainCap, 0.3, 0.14);
  drawGoldFrame(mainCap, 12, 2, 0.58);
  writeFileSync(join(OUT_DIR, 'capsule-main-1232x706.png'), encodePng(mainCap, false));

  // 2. Header Capsule (920×430): Combat scene backdrop + wide banner centerpiece + crisp gold frame
  const headerCap = makeBlurredBackdrop(cleanScene, 920, 430, 0.54);
  const hdrFgW = 896;
  const hdrFgH = Math.round((banner.height / banner.width) * hdrFgW);
  const hdrFg = resizeBilinear(banner, hdrFgW, hdrFgH);
  composite(headerCap, hdrFg, Math.round((920 - hdrFgW) / 2), Math.round((430 - hdrFgH) / 2), 20, 32);
  applyVignette(headerCap, 0.28, 0.12);
  drawGoldFrame(headerCap, 10, 2, 0.58);
  writeFileSync(join(OUT_DIR, 'capsule-header-920x430.png'), encodePng(headerCap, false));

  // 3. Small Capsule (462×174): Tightly framed wide title lockup for high legibility in Steam search rows
  const smallCap = makeBlurredBackdrop(banner, 462, 174, 0.6);
  const smFgW = 454;
  const smFgH = Math.round((banner.height / banner.width) * smFgW);
  const smFg = resizeBilinear(banner, smFgW, smFgH);
  composite(smallCap, smFg, Math.round((462 - smFgW) / 2), Math.round((174 - smFgH) / 2), 6, 12);
  drawGoldFrame(smallCap, 5, 1, 0.55);
  writeFileSync(join(OUT_DIR, 'capsule-small-462x174.png'), encodePng(smallCap, false));

  // 4. Vertical Library Capsule (600×900): Full seamless vertical poster with diorama top + cover centerpiece
  const libCap = makeBlurredBackdrop(cover, 600, 900, 0.52);
  const topDiorama = coverCrop(cleanScene, 576, 390, 0.48);
  composite(libCap, topDiorama, 12, 14, 14, 56);
  const posterCoverW = 584;
  const posterCoverH = Math.round((cover.height / cover.width) * posterCoverW);
  const posterCover = resizeBilinear(cover, posterCoverW, posterCoverH);
  composite(libCap, posterCover, Math.round((600 - posterCoverW) / 2), 900 - posterCoverH - 28, 18, 56);
  const crest = resizeBilinear(crestCutout, 118, 118);
  composite(libCap, crest, Math.round((600 - 118) / 2), 336);
  applyVignette(libCap, 0.34, 0.16);
  drawGoldFrame(libCap, 12, 2, 0.62);
  writeFileSync(join(OUT_DIR, 'library-capsule-600x900.png'), encodePng(libCap, false));

  // 5. Library Hero (3840×1240): Full-bleed text-free atmospheric combat vista (per Valve Hero guidelines)
  const libHero = coverCrop(cleanScene, 3840, 1240, 0.52);
  applyVignette(libHero, 0.36, 0.32);
  writeFileSync(join(OUT_DIR, 'library-hero-3840x1240.png'), encodePng(libHero, false));

  // 6. Transparent RGBA Library Logo (1280×720): Floating golden crest + crisp transparent CRYPT SKIRMISH lockup
  const libLogo = createCanvas(1280, 720, 0, 0, 0, 0);
  const logoCrest = resizeBilinear(crestCutout, 236, 236);
  composite(libLogo, logoCrest, Math.round((1280 - 236) / 2), 70);
  const cutout = extractGoldenTitleCutout(banner);
  const titleW = 1120;
  const titleH = Math.round((cutout.height / cutout.width) * titleW);
  const scaledTitle = resizeBilinear(cutout, titleW, titleH);
  composite(libLogo, scaledTitle, Math.round((1280 - titleW) / 2), 342);
  writeFileSync(join(OUT_DIR, 'library-logo-1280x720.png'), encodePng(libLogo, true));

  return STEAM_CAPSULE_SPECS.map((s) => join(OUT_DIR, s.file));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = generateSteamCapsules();
  for (const f of files) {
    const spec = STEAM_CAPSULE_SPECS.find((s) => f.endsWith(s.file));
    console.log(`steam-capsules: wrote docs/steam/${spec.file} (${spec.width}x${spec.height}${spec.alpha ? ' RGBA' : ' RGB'})`);
  }
}
