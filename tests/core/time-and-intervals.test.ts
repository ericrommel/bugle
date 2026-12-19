import { describe, expect, it } from 'vitest';
import {
  formatBadge,
  formatClock,
  formatWords,
  setIntervalCount,
  setSplitEnabled,
  setTotalDuration,
  splitEqual,
  updateInterval,
} from '../../src/core';
import { singleConfig } from '../helpers';

describe('time formatting', () => {
  it('rounds the countdown up to the next second and clamps at zero', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(1)).toBe('0:01');
    expect(formatClock(1000)).toBe('0:01');
    expect(formatClock(1001)).toBe('0:02');
    expect(formatClock(59_000)).toBe('0:59');
    expect(formatClock(60_000)).toBe('1:00');
    expect(formatClock(3_661_000)).toBe('1:01:01');
  });

  it('fits the toolbar badge into about four characters', () => {
    expect(formatBadge(5_000)).toBe('0:05');
    expect(formatBadge(9 * 60_000 + 59_000)).toBe('9:59');
    expect(formatBadge(15 * 60_000)).toBe('15m');
    expect(formatBadge(2 * 60 * 60_000)).toBe('2h');
  });

  it('speaks durations in words', () => {
    expect(formatWords(90_000)).toBe('1 minute 30 seconds');
    expect(formatWords(60_000)).toBe('1 minute');
    expect(formatWords(3_600_000)).toBe('1 hour');
  });
});

describe('equal intervals', () => {
  it('splits whole seconds and gives leftover seconds to the final intervals', () => {
    expect(splitEqual(100_000, 3)).toEqual([33_000, 33_000, 34_000]);
    expect(splitEqual(60 * 60_000, 2)).toEqual([30 * 60_000, 30 * 60_000]);
    expect(splitEqual(50 * 60_000, 2)).toEqual([25 * 60_000, 25 * 60_000]);
    expect(splitEqual(60 * 60_000, 2).reduce((sum, value) => sum + value, 0)).toBe(60 * 60_000);
  });

  it('keeps names when the total duration changes in equal mode', () => {
    const config = setSplitEnabled(singleConfig(60_000, []), true);
    config.intervals[0]!.name = 'First';
    const next = setTotalDuration(config, 120_000);
    expect(next.intervals.map((interval) => interval.durationMs)).toEqual([60_000, 60_000]);
    expect(next.intervals[0]!.name).toBe('First');
  });

  it('switches a custom duration edit to manual mode', () => {
    const config = setIntervalCount(setSplitEnabled(singleConfig(60_000, []), true), 2);
    expect(config.intervalMode).toBe('equal');
    const first = config.intervals[0];
    expect(first).toBeTruthy();
    const manual = updateInterval(config, first!.id, { durationMs: 20_000 });
    expect(manual.intervalMode).toBe('manual');
    expect(manual.intervals.map((interval) => interval.durationMs)).toEqual([20_000, 30_000]);
  });
});
