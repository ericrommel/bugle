import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

export default async function setup() {
  if (process.env.COVERAGE !== '1') return;
  const root = path.resolve('e2e-coverage');
  await rm(root, { recursive: true, force: true });
  await mkdir(path.join(root, 'raw'), { recursive: true });
}
