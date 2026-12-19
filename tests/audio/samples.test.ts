import { describe, expect, it } from 'vitest';
import {
  isBuiltinSound,
  KEEPALIVE_GAIN,
  renderBuiltin,
  renderKeepalive,
} from '../../src/audio/samples';

const ids = ['chime', 'bell', 'ding', 'soft', 'alarm', 'success', 'pop', 'knock'] as const;

describe('built-in sounds', () => {
  it.each(ids)('renders %s as an audible tone', (id) => {
    expect(isBuiltinSound(id)).toBe(true);
    const data = renderBuiltin(id, 8000);
    const stats = signalStats(data);
    expect(data.length).toBeGreaterThan(0);
    expect(stats.rms).toBeGreaterThan(0.01);
    expect(stats.peak).toBeLessThanOrEqual(1);
  });

  it('gives chime and ding different waveforms', () => {
    const chime = renderBuiltin('chime', 8000);
    const ding = renderBuiltin('ding', 8000);
    expect(chime[120]).not.toBe(ding[120]);
  });

  it('renders a keepalive above Chrome silence and below a hiss', () => {
    const data = renderKeepalive(8000);
    const stats = signalStats(data);
    const outputRms = stats.rms * KEEPALIVE_GAIN;
    // Chrome treats roughly -72 dBFS and quieter as silence. -60 dBFS is 0.001.
    expect(outputRms).toBeGreaterThan(0.001);
    expect(stats.peak * KEEPALIVE_GAIN).toBeLessThan(0.003);
    expect(data[0]).toBeCloseTo(0, 5);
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
