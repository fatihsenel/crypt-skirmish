// Generates 3 looping 600×338 animated GIF89a showcases for the Steam "About This Game" store page
// into `docs/steam/gifs/` (< 3 MB each, infinite loop, pure Node.js LZW GIF89a encoder — zero external binaries).

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const ROOT = resolve('.');
const OUT_DIR = join(ROOT, 'docs', 'steam', 'gifs');
const SHOTS = join(ROOT, 'docs', 'steam', 'screenshots');
const FIREBALL = join(ROOT, 'docs', 'itch', 'screenshot-2-fireball.png');

export const STEAM_GIF_SPECS = [
  { file: '01-tactical-combat.gif', width: 600, height: 338 },
  { file: '02-relic-alchemy.gif', width: 600, height: 338 },
  { file: '03-bonds-gauntlet.gif', width: 600, height: 338 },
];

// --- Minimal PNG decoder ---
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
  const rgb = new Uint8Array(width * height * 3);
  if (bpp === 3) rgb.set(recon);
  else {
    for (let i = 0, j = 0; i < recon.length; i += 4, j += 3) {
      rgb[j] = recon[i]; rgb[j + 1] = recon[i + 1]; rgb[j + 2] = recon[i + 2];
    }
  }
  return { width, height, data: rgb };
}

/** Sample a zoomed/panned RGB frame from two source images with smooth crossfade & subtle golden rim. */
function samplePanFrame(imgA, imgB, w, h, zoom, panX, panY, mixB) {
  const out = new Uint8Array(w * h * 3);
  const sampleOne = (img, x, y) => {
    const sx = Math.max(0, Math.min(img.width - 1, Math.round(x * img.width)));
    const sy = Math.max(0, Math.min(img.height - 1, Math.round(y * img.height)));
    const i = (sy * img.width + sx) * 3;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const invZ = 1 / zoom;
  const x0 = (1 - invZ) * (0.5 + panX);
  const y0 = (1 - invZ) * (0.5 + panY);
  for (let y = 0; y < h; y++) {
    const v = y0 + (y / h) * invZ;
    const isBorder = y < 2 || y >= h - 2;
    for (let x = 0; x < w; x++) {
      const u = x0 + (x / w) * invZ;
      const oi = (y * w + x) * 3;
      if (isBorder || x < 2 || x >= w - 2) {
        out[oi] = 212; out[oi + 1] = 175; out[oi + 2] = 92;
        continue;
      }
      const [ar, ag, ab] = sampleOne(imgA, u, v);
      if (mixB <= 0.001) {
        out[oi] = ar; out[oi + 1] = ag; out[oi + 2] = ab;
      } else if (mixB >= 0.999) {
        const [br, bg, bb] = sampleOne(imgB, u, v);
        out[oi] = br; out[oi + 1] = bg; out[oi + 2] = bb;
      } else {
        const [br, bg, bb] = sampleOne(imgB, u, v);
        const ia = 1 - mixB;
        out[oi] = Math.round(ar * ia + br * mixB);
        out[oi + 1] = Math.round(ag * ia + bg * mixB);
        out[oi + 2] = Math.round(ab * ia + bb * mixB);
      }
    }
  }
  return out;
}

// --- Pure Node.js GIF89a Encoder (6×6×6 RGB cube + 40-step warm/neutral ramp = 256 colors) ---

const PALETTE = (() => {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx++] = Math.round((r * 255) / 5);
        pal[idx++] = Math.round((g * 255) / 5);
        pal[idx++] = Math.round((b * 255) / 5);
      }
    }
  }
  // 40 extra dark-dungeon / gold-slate tones (indices 216..255)
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 240);
    pal[idx++] = v;
    pal[idx++] = Math.max(0, Math.round(v * 0.94));
    pal[idx++] = Math.max(0, Math.round(v * 0.86));
  }
  return pal;
})();

function quantizeFrame(rgb, w, h) {
  const out = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < rgb.length; i += 3, p++) {
    const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2];
    const ri = Math.round((r * 5) / 255);
    const gi = Math.round((g * 5) / 255);
    const bi = Math.round((b * 5) / 255);
    out[p] = ri * 36 + gi * 6 + bi;
  }
  return out;
}

function lzwEncode(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict = new Map();

  const bytes = [];
  let bitBuf = 0;
  let bitCount = 0;
  const emit = (code) => {
    bitBuf |= (code << bitCount);
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  emit(clearCode);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
    } else {
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emit(prefix);
  emit(eoiCode);
  if (bitCount > 0) bytes.push(bitBuf & 0xff);

  // Pack into GIF 255-byte sub-blocks
  const blocks = [Buffer.from([minCodeSize])];
  for (let i = 0; i < bytes.length; i += 255) {
    const slice = bytes.slice(i, i + 255);
    blocks.push(Buffer.from([slice.length, ...slice]));
  }
  blocks.push(Buffer.from([0]));
  return Buffer.concat(blocks);
}

function encodeAnimatedGif(frames, width, height, delayCs = 12) {
  const parts = [];
  // Header + Logical Screen Descriptor (Global Color Table = 256 entries)
  const hdr = Buffer.alloc(13);
  hdr.write('GIF89a', 0, 6, 'ascii');
  hdr.writeUInt16LE(width, 6);
  hdr.writeUInt16LE(height, 8);
  hdr[10] = 0xf7; // GCT flag + 8-bit color res + 256 colors
  hdr[11] = 0;
  hdr[12] = 0;
  parts.push(hdr, Buffer.from(PALETTE));

  // Netscape 2.0 Infinite Loop Application Extension
  parts.push(Buffer.from([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
  ]));

  for (const rgb of frames) {
    // Graphic Control Extension
    const gce = Buffer.alloc(8);
    gce[0] = 0x21; gce[1] = 0xf9; gce[2] = 0x04; gce[3] = 0x00;
    gce.writeUInt16LE(delayCs, 4);
    gce[6] = 0x00; gce[7] = 0x00;
    parts.push(gce);

    // Image Descriptor
    const desc = Buffer.alloc(10);
    desc[0] = 0x2c;
    desc.writeUInt16LE(0, 1);
    desc.writeUInt16LE(0, 3);
    desc.writeUInt16LE(width, 5);
    desc.writeUInt16LE(height, 7);
    desc[9] = 0x00;
    parts.push(desc);

    parts.push(lzwEncode(quantizeFrame(rgb, width, height), 8));
  }

  parts.push(Buffer.from([0x3b])); // GIF Trailer
  return Buffer.concat(parts);
}

function buildShowcaseGif(imgA, imgB, width, height, numFrames = 14) {
  const frames = [];
  for (let i = 0; i < numFrames; i++) {
    const t = i / numFrames;
    const wave = Math.sin(t * Math.PI * 2);
    const zoom = 1.04 + 0.06 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
    const panX = wave * 0.28;
    const panY = Math.cos(t * Math.PI * 2) * 0.14;
    // Smooth back-and-forth crossfade between Scene A and Scene B
    const mixB = Math.max(0, Math.min(1, (Math.sin(t * Math.PI * 2 - Math.PI / 2) + 1) * 0.5));
    const sharpMix = mixB < 0.25 ? 0 : mixB > 0.75 ? 1 : (mixB - 0.25) * 2;
    frames.push(samplePanFrame(imgA, imgB, width, height, zoom, panX, panY, sharpMix));
  }
  return encodeAnimatedGif(frames, width, height, 18);
}

export function generateSteamGifs() {
  const s1 = join(SHOTS, '01-combat-tactical.png');
  const s2 = join(SHOTS, '02-camp-warband.png');
  const s3 = join(SHOTS, '03-alchemy-relic-fusion.png');
  const s4 = join(SHOTS, '04-hero-bonds.png');
  const s5 = join(SHOTS, '05-draft-gauntlet.png');
  for (const p of [s1, s2, s3, s4, s5, FIREBALL]) {
    if (!existsSync(p)) throw new Error(`Missing screenshot source: ${p}`);
  }
  mkdirSync(OUT_DIR, { recursive: true });

  const img1 = decodePng(s1);
  const img2 = decodePng(s2);
  const img3 = decodePng(s3);
  const img4 = decodePng(s4);
  const img5 = decodePng(s5);
  const imgFire = decodePng(FIREBALL);

  const pairs = [
    ['01-tactical-combat.gif', img1, imgFire],
    ['02-relic-alchemy.gif', img3, img2],
    ['03-bonds-gauntlet.gif', img4, img5],
  ];

  const out = [];
  for (const [file, a, b] of pairs) {
    const buf = buildShowcaseGif(a, b, 600, 338, 12);
    const dest = join(OUT_DIR, file);
    writeFileSync(dest, buf);
    out.push({ file, bytes: buf.length });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = generateSteamGifs();
  for (const r of res) {
    console.log(`steam-gifs: wrote docs/steam/gifs/${r.file} (${(r.bytes / 1024).toFixed(0)} KB, 600x338)`);
  }
}
