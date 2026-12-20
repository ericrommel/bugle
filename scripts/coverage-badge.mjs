import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeBadge } from 'badge-maker';

const summaryPath = process.argv[2];
const outputPath = process.argv[3];
const label = process.argv[4];
if (!summaryPath || !outputPath || !label) {
  console.error('Usage: node scripts/coverage-badge.mjs <summary.json> <out.svg> <label>');
  process.exit(1);
}

const summary = JSON.parse(await readFile(summaryPath, 'utf8'));
const lines = summary?.total?.lines;
const pct = Number(lines?.pct);
const total = Number(lines?.total);
const covered = Number(lines?.covered);
if (!Number.isFinite(pct) || !Number.isFinite(total) || total <= 0 || pct < 0 || pct > 100) {
  console.error(`Coverage summary ${summaryPath} has no usable line total.`);
  process.exit(1);
}

const shown = Math.round(pct);
const svg = makeBadge({
  label,
  message: `${shown}%`,
  color: colorFor(shown),
  labelColor: '555',
  style: 'flat',
});
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, svg.endsWith('\n') ? svg : `${svg}\n`);
const fraction = Number.isFinite(covered) ? ` (${covered}/${total} lines)` : '';
console.log(`${label}: ${shown}%${fraction}.`);

function colorFor(percent) {
  if (percent >= 90) return 'brightgreen';
  if (percent >= 80) return 'green';
  if (percent >= 70) return 'yellowgreen';
  if (percent >= 60) return 'yellow';
  return 'red';
}
