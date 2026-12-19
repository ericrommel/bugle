import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateIcons } from '../scripts/generate-icons.mjs';

describe('extension icons', () => {
  it('writes png files at the sizes Chrome expects', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'splittimer-icons-'));
    await generateIcons(directory);
    for (const size of [16, 48, 128]) {
      const bytes = await readFile(path.join(directory, `icon-${size}.png`));
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
      expect(bytes.readUInt32BE(16)).toBe(size);
      expect(bytes.readUInt32BE(20)).toBe(size);
    }
  });
});
