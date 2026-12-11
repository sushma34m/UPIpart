// Generates the PWA PNG icons without any dependency, using a tiny PNG encoder.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const lerp = (a, b, t) => a + (b - a) * t;

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size * 0.46;
  const ringOuter = size * 0.235;
  const ringInner = size * 0.145;
  const ss = 3;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const px = x + (sx + 0.5) / ss;
          const py = y + (sy + 0.5) / ss;
          // Rounded square background.
          const radius = size * 0.22;
          const dx = Math.abs(px - size / 2) - (size / 2 - radius);
          const dy = Math.abs(py - size / 2) - (size / 2 - radius);
          const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
          if (outside > 0) continue;

          // Blue gradient.
          const t = (px / size + py / size) / 2;
          let pr = lerp(0x42, 0x1a, t);
          let pg = lerp(0x85, 0x73, t);
          let pb = lerp(0xf4, 0xe8, t);

          // White coin ring.
          const d = Math.hypot(px - cx, py - cy);
          if (d < ringOuter && d > ringInner) {
            pr = 255;
            pg = 255;
            pb = 255;
          } else if (d <= ringInner) {
            pr = lerp(0x2a, 0x1a, t);
            pg = lerp(0x89, 0x73, t);
            pb = lerp(0xf0, 0xe8, t);
          }

          // White bar at the bottom.
          if (px > size * 0.3 && px < size * 0.7 && py > size * 0.74 && py < size * 0.8) {
            pr = 255;
            pg = 255;
            pb = 255;
          }

          r += pr;
          g += pg;
          b += pb;
          a += 255;
        }
      }
      const samples = ss * ss;
      const i = (y * size + x) * 4;
      buf[i] = Math.round(r / samples);
      buf[i + 1] = Math.round(g / samples);
      buf[i + 2] = Math.round(b / samples);
      buf[i + 3] = Math.round(a / samples);
    }
  }
  return encodePng(size, buf);
}

const outDir = path.resolve('client/public');
fs.mkdirSync(outDir, { recursive: true });
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), drawIcon(size));
  console.log(`wrote client/public/icon-${size}.png`);
}
