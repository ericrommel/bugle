import { describe, expect, it } from 'vitest';
import { firePoints, firstError, isStartable, validateConfig } from '../../src/core';
import { rule, singleConfig } from '../helpers';

describe('alert fire times', () => {
  const halfHour = 30 * 60_000;

  it('places default percentage alerts on a 30 minute interval', () => {
    expect(firePoints(rule({ id: 'p', type: 'percent_remaining', value: 50 }), halfHour)).toEqual([
      15 * 60_000,
    ]);
    expect(firePoints(rule({ id: 'p', type: 'percent_remaining', value: 25 }), halfHour)).toEqual([
      22.5 * 60_000,
    ]);
    expect(firePoints(rule({ id: 'p', type: 'percent_remaining', value: 10 }), halfHour)).toEqual([
      27 * 60_000,
    ]);
    expect(firePoints(rule({ id: 'p', type: 'percent_remaining', value: 5 }), halfHour)).toEqual([
      28.5 * 60_000,
    ]);
    expect(firePoints(rule({ id: 'p', type: 'percent_remaining', value: 0 }), halfHour)).toEqual([
      halfHour,
    ]);
  });

  it('places absolute, elapsed, and recurring alerts on the interval clock', () => {
    const duration = 60 * 60_000;
    expect(
      firePoints(rule({ id: 'a', type: 'absolute_remaining', value: 10 * 60_000 }), duration),
    ).toEqual([50 * 60_000]);
    expect(firePoints(rule({ id: 'e', type: 'elapsed', value: 5 * 60_000 }), duration)).toEqual([
      5 * 60_000,
    ]);
    expect(firePoints(rule({ id: 'r', type: 'recurring', value: 15 * 60_000 }), duration)).toEqual([
      15 * 60_000,
      30 * 60_000,
      45 * 60_000,
      60 * 60_000,
    ]);
  });

  it('does not fire a time alert that is longer than its window', () => {
    expect(firePoints(rule({ id: 'a', type: 'absolute_remaining', value: 5_000 }), 4_000)).toEqual(
      [],
    );
    expect(firePoints(rule({ id: 'e', type: 'elapsed', value: 5_000 }), 4_000)).toEqual([]);
    expect(firePoints(rule({ id: 'r', type: 'recurring', value: 1_000 }), 60_000)).toEqual([]);
  });
});

describe('validation', () => {
  it('rejects an empty session, a bad percentage, and a too-frequent repeat', () => {
    expect(firstError(singleConfig(0, []))).toMatch(/at least 1 second/i);
    expect(
      firstError(singleConfig(5_000, [rule({ id: 'p', type: 'percent_remaining', value: 150 })])),
    ).toMatch(/between 0 and 100/i);
    expect(
      firstError(singleConfig(60_000, [rule({ id: 'r', type: 'recurring', value: 1_000 })])),
    ).toMatch(/at least 5 seconds/i);
  });

  it('requires manual intervals to add up to the session', () => {
    const config = singleConfig(10_000, []);
    config.splitEnabled = true;
    config.intervalMode = 'manual';
    config.intervals = [
      { id: 'a', name: '', durationMs: 4_000 },
      { id: 'b', name: '', durationMs: 4_000 },
    ];
    expect(isStartable(config)).toBe(false);
    expect(firstError(config)).toMatch(/add up/i);
  });

  it('accepts a matching manual split and warns when an alert can never fire', () => {
    const config = singleConfig(10_000, [rule({ id: 'late', type: 'elapsed', value: 20_000 })]);
    config.splitEnabled = true;
    config.intervalMode = 'manual';
    config.intervals = [
      { id: 'a', name: 'Warm-up', durationMs: 4_000 },
      { id: 'b', name: '', durationMs: 6_000 },
    ];
    const result = validateConfig(config);
    expect(result.errors).toEqual([]);
    expect(result.warnings.some((warning) => warning.message.match(/will not play/i))).toBe(true);
  });

  it('rejects a split with a single interval', () => {
    const config = singleConfig(10_000, []);
    config.splitEnabled = true;
    config.intervals = [{ id: 'only', name: '', durationMs: 10_000 }];
    expect(firstError(config)).toMatch(/at least two intervals/i);
  });
});
