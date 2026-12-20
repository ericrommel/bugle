import { describe, expect, it } from 'vitest';
import { NOISE_PEAK, renderBrownNoise, renderPinkNoise } from '../../src/audio/noise';

describe('focus noise', () => {
  it('renders brown and pink loops at a bounded level', () => {
    for (const render of [renderBrownNoise, renderPinkNoise]) {
      const data = render(8000, 1, 7);
      expect(data.length).toBe(8000);
      const stats = signalStats(data);
      expect(stats.peak).toBeCloseTo(NOISE_PEAK, 5);
      expect(stats.rms).toBeGreaterThan(0.01);
      expect(Math.abs((data[0] ?? 0) - (data[data.length - 1] ?? 0))).toBeLessThan(NOISE_PEAK);
    }
  });

  it('keeps the same buffer for the same seed', () => {
    const first = renderPinkNoise(4000, 0.5, 3);
    const second = renderPinkNoise(4000, 0.5, 3);
    expect(Array.from(first)).toEqual(Array.from(second));
    expect(renderPinkNoise(4000, 0.5, 4)[100]).not.toBe(first[100]);
  });

  it('makes brown noise change more slowly than pink noise', () => {
    const brown = zeroCrossingRate(renderBrownNoise(16000, 1, 11));
    const pink = zeroCrossingRate(renderPinkNoise(16000, 1, 11));
    expect(brown).toBeLessThan(pink * 0.5);
    expect(brown).toBeGreaterThan(0);
  });
});

function signalStats(data: Float32Array): { rms: number; peak: number } {
  let sum = 0;
  let peak = 0;
  for (const sample of data) {
    sum += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  return { rms: Math.sqrt(sum / data.length), peak };
}

function zeroCrossingRate(data: Float32Array): number {
  let crossings = 0;
  for (let index = 1; index < data.length; index += 1) {
    const previous = data[index - 1] ?? 0;
    const current = data[index] ?? 0;
    if ((previous >= 0 && current < 0) || (previous < 0 && current >= 0)) crossings += 1;
  }
  return crossings / data.length;
}
