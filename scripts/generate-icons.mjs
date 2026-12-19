import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[index] = value >>> 0;
}

export async function generateIcons(directory) {
  await mkdir(directory, { recursive: true });
  for (const size of [16, 48, 128]) {
    const png = encodePng(size, drawIcon(size));
    await writeFile(path.join(directory, `icon-${size}.png`), png);
  }
}

export function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    rgba.copy(raw, row + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(8 + body.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 4 + body.length);
  return out;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function drawIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const radius = size * 0.22;
  const center = (size - 1) / 2;
  const face = size * 0.3;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const color = sample(x, y, size, radius, center, face);
      pixels.set(color, (y * size + x) * 4);
    }
  }
  return pixels;
}

function sample(x, y, size, radius, center, face) {
  let red = 0;
  let green = 0;
  let blue = 0;
  let alpha = 0;
  for (const ox of [0.25, 0.75]) {
    for (const oy of [0.25, 0.75]) {
      const color = paint(x + ox, y + oy, size, radius, center, face);
      red += color[0];
      green += color[1];
      blue += color[2];
      alpha += color[3];
    }
  }
  return [Math.round(red / 4), Math.round(green / 4), Math.round(blue / 4), Math.round(alpha / 4)];
}

function paint(x, y, size, radius, center, face) {
  if (!insideRound(x, y, size, size, radius)) return [0, 0, 0, 0];
  const dx = x - center;
  const dy = y - center;
  let color = [14, 107, 100, 255];
  if (dx * dx + dy * dy <= face * face) color = [244, 239, 228, 255];
  const handWidth = Math.max(0.7, size * 0.04);
  if (segmentDistance(dx, dy, 0, 0, 0, -face * 0.72) <= handWidth) color = [14, 70, 66, 255];
  const hour = face * 0.46;
  if (
    segmentDistance(dx, dy, 0, 0, Math.cos(Math.PI / 6) * hour, Math.sin(Math.PI / 6) * hour) <=
    handWidth + 0.2
  ) {
    color = [154, 52, 18, 255];
  }
  if (dx * dx + dy * dy <= Math.max(1.1, size * 0.045) ** 2) color = [14, 70, 66, 255];
  return color;
}

function insideRound(x, y, width, height, radius) {
  const nearestX = Math.min(Math.max(x, radius), width - radius);
  const nearestY = Math.min(Math.max(y, radius), height - radius);
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

function segmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((px - x1) * dx + (py - y1) * dy) / length));
  const qx = x1 + t * dx - px;
  const qy = y1 + t * dy - py;
  return Math.hypot(qx, qy);
}

const invoked = process.argv[1] && process.argv[1].endsWith('generate-icons.mjs');
if (invoked) {
  const directory = path.resolve('public/icons');
  await generateIcons(directory);
  console.log(`Wrote icons to ${directory}`);
}
