// Generates Valve Steam Community Items into `docs/steam/community/`:
//   - 5 Trading Cards (`1920×1080` large + `206×184` small PNGs)
//   - 6 Badges (`80×80` RGBA PNGs: Lv 1–5 + Foil)
//   - 2 Profile Backgrounds (`1920×1080` center-darkened Steam profile canvases)
//   - 1 Contact Sheet (`community-sheet.png`)
// Pure zero-dependency Node.js PNG writer.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync, deflateSync } from 'node:zlib';

const ROOT = resolve('.');
const OUT_DIR = join(ROOT, 'docs', 'steam', 'community');
const SHOTS = join(ROOT, 'docs', 'steam', 'screenshots');
const COVER = join(ROOT, 'docs', 'itch', 'cover-1260x1000.png');
const FIREBALL = join(ROOT, 'docs', 'itch', 'screenshot-2-fireball.png');

export const STEAM_TRADING_CARDS = [
  { id: 'card-01-brannoc', title: 'Brannoc the Vanguard', accent: [232, 186, 94], src: '01-combat-tactical.png', crop: [0.18, 0.14] },
  { id: 'card-02-ilsa', title: 'Ilsa the Evoker', accent: [176, 128, 248], src: '03-alchemy-relic-fusion.png', crop: [0.5, 0.45] },
  { id: 'card-03-wren', title: 'Wren the Shadow', accent: [94, 218, 152], src: '04-hero-bonds.png', crop: [0.5, 0.45] },
  { id: 'card-04-maela', title: 'Maela the Lightbringer', accent: [102, 204, 248], src: '02-camp-warband.png', crop: [0.5, 0.65] },
  { id: 'card-05-morvath', title: 'Morvath the Necromancer', accent: [242, 108, 76], src: '05-draft-gauntlet.png', crop: [0.5, 0.5] },
];

export const STEAM_BADGES = [
  { id: 'badge-lv1', label: 'Crypt Initiate', accent: [176, 142, 104], bg: [34, 26, 22], rings: 1 },
  { id: 'badge-lv2', label: 'Torchbearer', accent: [196, 208, 220], bg: [24, 30, 42], rings: 2 },
  { id: 'badge-lv3', label: 'Relic Alchemist', accent: [182, 132, 248], bg: [30, 20, 48], rings: 3 },
  { id: 'badge-lv4', label: 'Sanctum Bane', accent: [244, 198, 86], bg: [46, 30, 18], rings: 4 },
  { id: 'badge-lv5', label: 'Warband Sovereign', accent: [248, 118, 82], bg: [50, 18, 22], rings: 5 },
  { id: 'badge-foil', label: 'Mythic Foil Crest', accent: [130, 232, 255], bg: [18, 34, 52], rings: 6, foil: true },
];

export const STEAM_BACKGROUNDS = [
  { id: 'bg-01-sunken-crypt', source: FIREBALL },
  { id: 'bg-02-hearth-warband', source: COVER },
];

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
  const tb = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
}

function decodePng(filePath) {
  const raw = readFileSync(filePath);
  let width = 0, height = 0, colorType = 2;
  const idat = [];
  let off = 8;
  while (off < raw.length) {
    const len = raw.readUInt32BE(off);
    const type = raw.toString('ascii', off + 4, off + 8);
    const body = raw.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); colorType = body[9]; }
    else if (type === 'IDAT') idat.push(body);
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

function resizeCover(src, dstW, dstH, anchorX = 0.5, anchorY = 0.5) {
  const scale = Math.max(dstW / src.width, dstH / src.height);
  const cw = Math.max(1, Math.round(dstW / scale));
  const ch = Math.max(1, Math.round(dstH / scale));
  const sx0 = Math.max(0, Math.min(src.width - cw, Math.round((src.width - cw) * anchorX)));
  const sy0 = Math.max(0, Math.min(src.height - ch, Math.round((src.height - ch) * anchorY)));
  const out = new Uint8Array(dstW * dstH * 4);
  for (let y = 0; y < dstH; y++) {
    const sy = sy0 + Math.min(ch - 1, Math.floor((y / dstH) * ch));
    for (let x = 0; x < dstW; x++) {
      const sx = sx0 + Math.min(cw - 1, Math.floor((x / dstW) * cw));
      const si = (sy * src.width + sx) * 4;
      const di = (y * dstW + x) * 4;
      out[di] = src.data[si]; out[di + 1] = src.data[si + 1]; out[di + 2] = src.data[si + 2]; out[di + 3] = 255;
    }
  }
  return { width: dstW, height: dstH, data: out };
}

function frameCard(img, accent, thickness = 4) {
  const { width, height, data } = img;
  const [ar, ag, ab] = accent;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
      if (edge >= thickness * 2 && edge < thickness * 3) {
        const i = (y * width + x) * 4;
        data[i] = Math.round(ar * 0.68 + data[i] * 0.32);
        data[i + 1] = Math.round(ag * 0.68 + data[i + 1] * 0.32);
        data[i + 2] = Math.round(ab * 0.68 + data[i + 2] * 0.32);
      }
    }
  }
}

function renderBadge80(badge) {
  const size = 80;
  const data = new Uint8Array(size * size * 4);
  const [ar, ag, ab] = badge.accent;
  const [br, bg, bb] = badge.bg;
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const oi = (y * size + x) * 4;
      if (r > 0.96) continue;
      const alpha = r < 0.9 ? 1 : Math.max(0, (0.96 - r) / 0.06);
      const ang = Math.atan2(ny, nx);
      const star = 0.28 + 0.16 * Math.cos(ang * (badge.rings + 3));
      let cr = br * (1.2 - r * 0.5);
      let cg = bg * (1.2 - r * 0.5);
      let cb = bb * (1.2 - r * 0.5);
      if (r > 0.78) {
        const sheen = 0.78 + 0.32 * (-ny * 0.6 - nx * 0.4);
        cr = ar * sheen; cg = ag * sheen; cb = ab * sheen;
      } else if (r < star) {
        const prism = badge.foil ? (Math.sin(nx * 6 + ny * 4) * 35) : 0;
        cr = Math.min(255, ar + 24 + prism);
        cg = Math.min(255, ag + 20);
        cb = Math.min(255, ab + 24 - prism);
      }
      data[oi] = Math.max(0, Math.min(255, Math.round(cr)));
      data[oi + 1] = Math.max(0, Math.min(255, Math.round(cg)));
      data[oi + 2] = Math.max(0, Math.min(255, Math.round(cb)));
      data[oi + 3] = Math.round(alpha * 255);
    }
  }
  return { width: size, height: size, data };
}

function renderSteamBackground(srcImg) {
  const bg = resizeCover(srcImg, 1920, 1080, 0.5, 0.48);
  // Valve Profile Background best practice: darken center 960px column so Steam profile text pops.
  for (let y = 0; y < 1080; y++) {
    for (let x = 0; x < 1920; x++) {
      const distFromCenter = Math.abs(x - 960) / 520;
      const centerMask = distFromCenter < 1 ? (0.34 + 0.66 * distFromCenter * distFromCenter) : 1;
      const botFade = y > 760 ? 1 - ((y - 760) / 320) * 0.55 : 1;
      const mul = Math.max(0.18, centerMask * botFade);
      const i = (y * 1920 + x) * 4;
      bg.data[i] = Math.round(bg.data[i] * mul);
      bg.data[i + 1] = Math.round(bg.data[i + 1] * mul);
      bg.data[i + 2] = Math.round(bg.data[i + 2] * mul);
    }
  }
  return bg;
}

export function generateSteamCommunityItems() {
  mkdirSync(OUT_DIR, { recursive: true });
  const smallCards = [];
  for (const card of STEAM_TRADING_CARDS) {
    const srcPath = join(SHOTS, card.src);
    if (!existsSync(srcPath)) throw new Error(`Missing card source: ${srcPath}`);
    const src = decodePng(srcPath);
    const large = resizeCover(src, 1920, 1080, card.crop[0], card.crop[1]);
    frameCard(large, card.accent, 6);
    writeFileSync(join(OUT_DIR, `${card.id}-1920x1080.png`), encodePng(large, false));

    const small = resizeCover(src, 206, 184, card.crop[0], card.crop[1]);
    frameCard(small, card.accent, 2);
    writeFileSync(join(OUT_DIR, `${card.id}-206x184.png`), encodePng(small, false));
    smallCards.push(small);
  }

  const badgeImgs = [];
  for (const badge of STEAM_BADGES) {
    const img = renderBadge80(badge);
    writeFileSync(join(OUT_DIR, `${badge.id}-80x80.png`), encodePng(img, true));
    badgeImgs.push(img);
  }

  for (const bgSpec of STEAM_BACKGROUNDS) {
    if (!existsSync(bgSpec.source)) throw new Error(`Missing background source: ${bgSpec.source}`);
    const bg = renderSteamBackground(decodePng(bgSpec.source));
    writeFileSync(join(OUT_DIR, `${bgSpec.id}-1920x1080.png`), encodePng(bg, false));
  }

  // Visual contact sheet (5 cards on top row + 6 badges on bottom row)
  const sw = 5 * 206 + 6 * 14;
  const sh = 184 + 80 + 44;
  const sheet = { width: sw, height: sh, data: new Uint8Array(sw * sh * 4) };
  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 14; sheet.data[i + 1] = 15; sheet.data[i + 2] = 24; sheet.data[i + 3] = 255;
  }
  smallCards.forEach((c, idx) => {
    const ox = 14 + idx * (206 + 14);
    for (let y = 0; y < c.height; y++) {
      sheet.data.set(c.data.subarray(y * c.width * 4, (y + 1) * c.width * 4), ((14 + y) * sw + ox) * 4);
    }
  });
  badgeImgs.forEach((b, idx) => {
    const ox = Math.round((sw - (6 * 80 + 5 * 28)) / 2) + idx * (80 + 28);
    const oy = 14 + 184 + 16;
    for (let y = 0; y < b.height; y++) {
      for (let x = 0; x < b.width; x++) {
        const si = (y * b.width + x) * 4;
        const a = b.data[si + 3] / 255;
        if (!a) continue;
        const di = ((oy + y) * sw + ox + x) * 4;
        sheet.data[di] = Math.round(b.data[si] * a + sheet.data[di] * (1 - a));
        sheet.data[di + 1] = Math.round(b.data[si + 1] * a + sheet.data[di + 1] * (1 - a));
        sheet.data[di + 2] = Math.round(b.data[si + 2] * a + sheet.data[di + 2] * (1 - a));
      }
    }
  });
  writeFileSync(join(OUT_DIR, 'community-sheet.png'), encodePng(sheet, false));
  return { cards: STEAM_TRADING_CARDS.length, badges: STEAM_BADGES.length, backgrounds: STEAM_BACKGROUNDS.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = generateSteamCommunityItems();
  console.log(`steam-community: generated ${res.cards} Trading Cards (large+small), ${res.badges} Badges, ${res.backgrounds} Profile Backgrounds, and community-sheet.png`);
}
