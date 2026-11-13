import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function createSubwooferPNG(size, paddingFactor = 0.1) {
  const width = size;
  const height = size;
  // RGBA buffer
  const rgba = Buffer.alloc(width * height * 4);

  const cx = width / 2;
  const cy = height / 2;
  const maxR = (size / 2) * (1 - paddingFactor);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Default background: dark obsidian #0a0a0a
      let r = 10;
      let g = 10;
      let b = 10;
      let a = 255;

      if (dist <= maxR) {
        const norm = dist / maxR;
        // Outer rim (amber ring)
        if (norm > 0.90) {
          r = 245; g = 158; b = 11;
        } else if (norm > 0.82) {
          // Basket dark rim
          r = 30; g = 30; b = 30;
        } else if (norm > 0.65) {
          // Rubber surround (smooth gradient)
          const grad = (norm - 0.65) / 0.17;
          const v = Math.floor(18 + Math.sin(grad * Math.PI) * 25);
          r = v; g = v; b = v;
        } else if (norm > 0.32) {
          // Subwoofer cone
          const coneGrad = (norm - 0.32) / 0.33;
          r = Math.floor(15 + coneGrad * 20);
          g = Math.floor(15 + coneGrad * 20);
          b = Math.floor(15 + coneGrad * 20);
        } else {
          // Dust cap (amber center)
          r = 245; g = 158; b = 11;
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  // Encode as PNG
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // IDAT chunk
  // Raw scanlines: 1 filter byte (0) + width * 4 bytes per scanline
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (1 + width * 4);
    scanlines[rowOffset] = 0; // Filter type 0 (None)
    rgba.copy(scanlines, rowOffset + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(scanlines);
  const idatChunk = makeChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function makeChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(4 + 4 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const crcBuffer = chunk.subarray(4, 8 + len);
  const crc = crc32(crcBuffer);
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// Standard CRC32 table
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), createSubwooferPNG(192));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), createSubwooferPNG(512));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), createSubwooferPNG(512, 0.2));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), createSubwooferPNG(180));

console.log('PWA icons created successfully in /public');
