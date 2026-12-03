// Renders every character to PNG (no dependencies: tiny PNG encoder on top of node:zlib).
//   node tools/preview-sprites.js            → assets/characters/{player,developer}/<id>.png + contact sheet
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSprite, SPRITE_SIZE } from '../js/sprites.js';
import { PLAYER_PERSONALITIES, DEVELOPER_PERSONALITIES } from '../js/personalities.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
export function encodePNG(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const parseColor = (c) => {
  if (c.startsWith('#')) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255);
  const m = c.match(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/);
  return [+m[1], +m[2], +m[3], Math.round(+m[4] * 255)];
};

function paint(buf, bw, id, ox, oy, scale, bg) {
  const grid = getSprite(id);
  for (let r = 0; r < SPRITE_SIZE; r++)
    for (let c = 0; c < SPRITE_SIZE; c++) {
      const color = grid[r][c];
      if (!color) continue;
      const [R, G, B, A] = parseColor(color);
      const a = A / 255;
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const i = ((oy + r * scale + dy) * bw + ox + c * scale + dx) * 4;
          const base = bg ? [buf[i], buf[i + 1], buf[i + 2]] : [0, 0, 0];
          buf[i] = Math.round(R * a + base[0] * (1 - a));
          buf[i + 1] = Math.round(G * a + base[1] * (1 - a));
          buf[i + 2] = Math.round(B * a + base[2] * (1 - a));
          buf[i + 3] = bg ? 255 : Math.max(buf[i + 3], A);
        }
    }
}

const scale = 8;
const size = SPRITE_SIZE * scale;
const groups = { player: PLAYER_PERSONALITIES, developer: DEVELOPER_PERSONALITIES };
for (const [group, list] of Object.entries(groups)) {
  mkdirSync(join(root, 'assets/characters', group), { recursive: true });
  for (const p of list) {
    const buf = Buffer.alloc(size * size * 4);
    paint(buf, size, p.id, 0, 0, scale, false);
    writeFileSync(join(root, 'assets/characters', group, `${p.id}.png`), encodePNG(size, size, buf));
  }
}

// contact sheet: 6 columns x 2 rows on the app background colour
const s = 6;
const cell = SPRITE_SIZE * s + 20;
const W = cell * 6;
const H = cell * 2;
const sheet = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) sheet.set([0x1b, 0x1b, 0x1b, 255], i * 4);
[...PLAYER_PERSONALITIES, ...DEVELOPER_PERSONALITIES].forEach((p, i) => {
  paint(sheet, W, p.id, (i % 6) * cell + 10, Math.floor(i / 6) * cell + 10, s, true);
});
const out = process.argv[2] ?? join(root, 'assets/characters/contact-sheet.png');
writeFileSync(out, encodePNG(W, H, sheet));
console.log('wrote', out);
