import { describe, expect, it } from 'vitest';
import { KEEPALIVE_GAIN } from '../../src/audio/samples';
import {
  DUCK_DOWN_SEC,
  DUCK_RATIO,
  DUCK_UP_SEC,
  duckRampSec,
  keepaliveGain,
  renderedKeepalive,
} from '../../src/audio/soundscape';

describe('focus sound gain', () => {
  it('leaves the quiet tone at its fixed level', () => {
    expect(renderedKeepalive('silent', 0.25)).toBe('silent');
    expect(keepaliveGain('silent', 0.25, true)).toBe(KEEPALIVE_GAIN);
    expect(keepaliveGain('silent', 0.25, false)).toBe(KEEPALIVE_GAIN);
  });

  it('uses the quiet tone when focus noise is turned all the way down', () => {
    expect(renderedKeepalive('brown', 0)).toBe('silent');
    expect(keepaliveGain('pink', 0, true)).toBe(KEEPALIVE_GAIN);
  });

  it('ducks brown and pink noise to a fifth of the slider level', () => {
    expect(renderedKeepalive('brown', 0.5)).toBe('brown');
    expect(keepaliveGain('brown', 0.5, false)).toBeCloseTo(0.5);
    expect(keepaliveGain('brown', 0.5, true)).toBeCloseTo(0.5 * DUCK_RATIO);
    expect(keepaliveGain('pink', 1.5, true)).toBeCloseTo(DUCK_RATIO);
  });

  it('ramps down faster than it ramps back up', () => {
    expect(duckRampSec(true)).toBe(DUCK_DOWN_SEC);
    expect(duckRampSec(false)).toBe(DUCK_UP_SEC);
    expect(DUCK_DOWN_SEC).toBeCloseTo(0.15);
    expect(DUCK_UP_SEC).toBeCloseTo(0.4);
  });
});
