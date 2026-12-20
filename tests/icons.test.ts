import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../public/manifest.json';
import { ICON_SIZES, generateIcons, iconSvg } from '../scripts/generate-icons.mjs';

describe('extension icons', () => {
  it('writes png files at the sizes Chrome expects', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'bugle-icons-'));
    await generateIcons(directory);
    expect(ICON_SIZES).toEqual([16, 32, 48, 128]);
    for (const size of ICON_SIZES) {
      const bytes = await readFile(path.join(directory, `icon-${size}.png`));
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
      expect(bytes.readUInt32BE(16)).toBe(size);
      expect(bytes.readUInt32BE(20)).toBe(size);
    }
    const svg = await readFile(path.join(directory, 'icon.svg'), 'utf8');
    expect(svg).toBe(iconSvg());
  });

  it('draws the brass bugle on the dark square', () => {
    const svg = iconSvg();
    expect(svg).toContain('fill="#131518"');
    expect(svg).toContain('#D9A441');
    expect(svg).toContain('<ellipse');
  });

  it('lists every generated size in the manifest', () => {
    for (const size of ICON_SIZES) {
      const file = `icons/icon-${size}.png`;
      expect(manifest.icons[String(size) as keyof typeof manifest.icons]).toBe(file);
      expect(manifest.action.default_icon[String(size) as keyof typeof manifest.icons]).toBe(file);
    }
    expect(manifest.action.default_popup).toBe('popup.html');
  });
});
