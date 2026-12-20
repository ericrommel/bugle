import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[index] = value >>> 0;
}

export const ICON_SIZES = [16, 32, 48, 128];

/**
 * The Bugle mark on a 128-unit grid: an oval coil and a flared bell in brass on a dark
 * rounded square. Strokes are thick so it reads at 16 px, and the mark sits toward the
 * top-left because Chrome's badge covers the bottom-right corner.
 * The SVG source and the PNG files are both drawn from this one description.
 */
export const MARK = {
  background: { color: '#131518', radius: 26 },
  brass: '#D9A441',
  stroke: 13,
  coil: { cx: 46, cy: 58, rx: 29, ry: 18 },
  pipe: { x1: 36, y1: 40, x2: 90, y2: 40 },
  // Bell edges are quadratic curves: from (86, 34) to (116, 14) and (86, 46) to (116, 66).
  bell: { x0: 86, x1: 116, top0: 34, top1: 14, bottom0: 46, bottom1: 66 },
};

export function iconSvg() {
  const { background, brass, stroke, coil, pipe, bell } = MARK;
  const mid = (bell.x0 + bell.x1) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <title>Bugle</title>
  <rect width="128" height="128" rx="${background.radius}" fill="${background.color}"/>
  <g fill="none" stroke="${brass}" stroke-width="${stroke}" stroke-linecap="round">
    <ellipse cx="${coil.cx}" cy="${coil.cy}" rx="${coil.rx}" ry="${coil.ry}"/>
    <line x1="${pipe.x1}" y1="${pipe.y1}" x2="${pipe.x2}" y2="${pipe.y2}"/>
  </g>
  <path fill="${brass}" d="M${bell.x0} ${bell.top0} Q${mid} ${bell.top0} ${bell.x1} ${bell.top1} L${bell.x1} ${bell.bottom1} Q${mid} ${bell.bottom0} ${bell.x0} ${bell.bottom0} Z"/>
</svg>
`;
}

export async function generateIcons(directory) {
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'icon.svg'), iconSvg());
  for (const size of ICON_SIZES) {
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

const BELL_POLYGON = bellPolygon(24);

function drawIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      pixels.set(sample(x, y, size), (y * size + x) * 4);
    }
  }
  return pixels;
}

/** 4x4 supersampling, so small sizes get smooth edges. */
function sample(x, y, size) {
  const steps = 4;
  const total = [0, 0, 0, 0];
  for (let sy = 0; sy < steps; sy += 1) {
    for (let sx = 0; sx < steps; sx += 1) {
      const u = ((x + (sx + 0.5) / steps) / size) * 128;
      const v = ((y + (sy + 0.5) / steps) / size) * 128;
      const color = paint(u, v);
      // Premultiply so transparent corners do not darken the edge.
      total[0] += color[0] * color[3];
      total[1] += color[1] * color[3];
      total[2] += color[2] * color[3];
      total[3] += color[3];
    }
  }
  const alpha = total[3];
  if (alpha === 0) return [0, 0, 0, 0];
  return [
    Math.round(total[0] / alpha),
    Math.round(total[1] / alpha),
    Math.round(total[2] / alpha),
    Math.round(alpha / (steps * steps)),
  ];
}

function paint(u, v) {
  const { background, brass, stroke, coil, pipe } = MARK;
  if (!insideRound(u, v, 128, 128, background.radius)) return [0, 0, 0, 0];
  const half = stroke / 2;
  const onCoil = Math.abs(ellipseDistance(u, v, coil)) <= half;
  const onPipe = segmentDistance(u, v, pipe.x1, pipe.y1, pipe.x2, pipe.y2) <= half;
  const onBell = insidePolygon(u, v, BELL_POLYGON);
  if (onCoil || onPipe || onBell) return [...hex(brass), 255];
  return [...hex(background.color), 255];
}

function hex(color) {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Approximate signed distance from a point to the ellipse outline. */
function ellipseDistance(u, v, { cx, cy, rx, ry }) {
  const dx = u - cx;
  const dy = v - cy;
  const f = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) - 1;
  const gx = (2 * dx) / (rx * rx);
  const gy = (2 * dy) / (ry * ry);
  const gradient = Math.hypot(gx, gy);
  return gradient === 0 ? -Math.min(rx, ry) : f / gradient;
}

function bellPolygon(steps) {
  const { x0, x1, top0, top1, bottom0, bottom1 } = MARK.bell;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push([x0 + (x1 - x0) * t, top0 + (top1 - top0) * t * t]);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    points.push([x0 + (x1 - x0) * t, bottom0 + (bottom1 - bottom0) * t * t]);
  }
  return points;
}

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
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
