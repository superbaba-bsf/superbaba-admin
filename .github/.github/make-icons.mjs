// Generates the three PWA icons with no dependencies (pure Node zlib).
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const GREEN = [16, 61, 59], WHITE = [255, 255, 255], ORANGE = [232, 114, 12];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Draws the mark on a `size` canvas; box is [x0,y0,x1,y1] as fractions of the canvas.
function draw(size, box) {
  const W = size, H = size;
  const px = Buffer.alloc(W * H * 3);
  const put = (x, y, c) => { const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const bx = f => Math.round((box[0] + f * (box[2] - box[0])) * W);
  const by = f => Math.round((box[1] + f * (box[3] - box[1])) * H);
  const bs = f => Math.max(1, Math.round(f * (box[2] - box[0]) * W));

  const roundRect = (x0, y0, w, h, r, c) => {
    const xa = Math.max(0, Math.round(x0)), ya = Math.max(0, Math.round(y0));
    const xb = Math.min(W, Math.round(x0 + w)), yb = Math.min(H, Math.round(y0 + h));
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      let inside = true;
      const cx = x < xa + r ? xa + r : x >= xb - r ? xb - r - 1 : x;
      const cy = y < ya + r ? ya + r : y >= yb - r ? yb - r - 1 : y;
      if (cx !== x || cy !== y) {
        const dx = x - cx, dy = y - cy;
        inside = dx * dx + dy * dy <= r * r;
      }
      if (inside) put(x, y, c);
    }
  };

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, GREEN);

  // white card
  roundRect(bx(0.25), by(0.20), bs(0.50), bs(0.60), bs(0.055), WHITE);
  // header lines
  for (const [y, w] of [[0.27, 0.34], [0.33, 0.28], [0.39, 0.32]]) {
    roundRect(bx(0.30), by(y), bs(w), bs(0.030), bs(0.015), GREEN);
  }
  // orange bars
  const base = 0.735;
  [0.09, 0.15, 0.21].forEach((h, i) => {
    roundRect(bx(0.305 + i * 0.062), by(base - h), bs(0.042), bs(h), bs(0.010), ORANGE);
  });
  return { px, W, H };
}

const full = [0, 0, 1, 1];
const big = draw(512, full);
writeFileSync('icon-512.png', png(512, 512, big.px));
const small = draw(192, full);
writeFileSync('icon-192.png', png(192, 192, small.px));

// maskable: glyph inside the safe zone (centre 80%)
const mk = draw(512, [0.14, 0.14, 0.86, 0.86]);
writeFileSync('icon-maskable-512.png', png(512, 512, mk.px));
console.log('wrote 3 icons');
