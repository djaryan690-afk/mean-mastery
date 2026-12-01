import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public');

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function renderIconPng(size, outPath) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = size * 0.22;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const nx = x / size;
      const ny = y / size;

      // Rounded rect mask
      const cx = Math.min(Math.max(x, radius), size - 1 - radius);
      const cy = Math.min(Math.max(y, radius), size - 1 - radius);
      const cornerDist = Math.hypot(x - cx, y - cy);
      if (cornerDist > radius + 1) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      // Purple -> Blue -> Cyan gradient
      const t = (nx + ny) / 2;
      let r, g, b;
      if (t < 0.5) {
        const u = t * 2;
        r = lerp(124, 37, u);
        g = lerp(58, 99, u);
        b = lerp(237, 235, u);
      } else {
        const u = (t - 0.5) * 2;
        r = lerp(37, 6, u);
        g = lerp(99, 182, u);
        b = lerp(235, 212, u);
      }

      // Draw x-bar symbol in white
      const barDist = distToSegment(nx, ny, 0.34, 0.28, 0.66, 0.28);
      const d1 = distToSegment(nx, ny, 0.35, 0.40, 0.65, 0.72);
      const d2 = distToSegment(nx, ny, 0.35, 0.72, 0.65, 0.40);
      const dotDist = Math.hypot(nx - 0.76, ny - 0.28);

      if (barDist < 0.032 || d1 < 0.038 || d2 < 0.038) {
        r = 255;
        g = 255;
        b = 255;
      } else if (dotDist < 0.044) {
        r = 34;
        g = 211;
        b = 238;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.writeFileSync(outPath, png);
}

fs.mkdirSync(publicDir, { recursive: true });
renderIconPng(192, path.join(publicDir, 'pwa-192x192.png'));
renderIconPng(512, path.join(publicDir, 'pwa-512x512.png'));
console.log('Generated public/pwa-192x192.png and public/pwa-512x512.png');
