import { createId } from './id';
import { LIMITS } from './limits';
import type { Interval, TimerConfig } from './types';

/**
 * Split a duration into `count` parts that add up exactly.
 * When the total is a whole number of seconds, every part is whole seconds.
 * Leftover seconds go to the final intervals.
 */
export function splitEqual(totalMs: number, count: number): number[] {
  if (count <= 0) return [];
  const safeTotal = Math.max(0, Math.round(totalMs));
  if (safeTotal % 1000 === 0) {
    const totalSec = safeTotal / 1000;
    const base = Math.floor(totalSec / count);
    const remainder = totalSec - base * count;
    return Array.from({ length: count }, (_, index) => {
      const extra = index >= count - remainder ? 1 : 0;
      return (base + extra) * 1000;
    });
  }
  const base = Math.floor(safeTotal / count);
  const remainder = safeTotal - base * count;
  return Array.from({ length: count }, (_, index) => base + (index >= count - remainder ? 1 : 0));
}

export function totalWorkMs(intervals: Interval[]): number {
  return intervals.reduce((sum, interval) => sum + interval.durationMs, 0);
}

/** Intervals that will actually run. With splitting off, that is one interval of the full session. */
export function effectiveIntervals(
  config: Pick<TimerConfig, 'intervals' | 'splitEnabled' | 'totalDurationMs'>,
): Interval[] {
  if (config.splitEnabled) return config.intervals;
  const existing = config.intervals[0];
  return [
    {
      id: existing?.id ?? 'session',
      name: existing?.name ?? '',
      durationMs: config.totalDurationMs,
    },
  ];
}

export function intervalLabel(interval: Interval, index: number): string {
  const name = interval.name.trim();
  return name || `Interval ${index + 1}`;
}

export function materializeEqual(config: TimerConfig, count = config.intervals.length): Interval[] {
  const safeCount = clampCount(count);
  const durations = splitEqual(config.totalDurationMs, safeCount);
  return durations.map((durationMs, index) => ({
    id: config.intervals[index]?.id ?? createId('interval'),
    name: config.intervals[index]?.name ?? '',
    durationMs,
  }));
}

export function setTotalDuration(config: TimerConfig, totalDurationMs: number): TimerConfig {
  const next: TimerConfig = {
    ...config,
    totalDurationMs,
    intervals: config.intervals.map(copyInterval),
  };
  if (next.splitEnabled && next.intervalMode === 'equal') {
    next.intervals = materializeEqual(next);
  }
  return next;
}

export function setSplitEnabled(config: TimerConfig, splitEnabled: boolean): TimerConfig {
  const next: TimerConfig = {
    ...config,
    splitEnabled,
    intervals: config.intervals.map(copyInterval),
  };
  if (splitEnabled && next.intervals.length < LIMITS.minIntervals) {
    next.intervalMode = 'equal';
    next.intervals = materializeEqual(next, LIMITS.minIntervals);
  } else if (splitEnabled && next.intervalMode === 'equal') {
    next.intervals = materializeEqual(next);
  }
  return next;
}

export function setIntervalMode(
  config: TimerConfig,
  intervalMode: TimerConfig['intervalMode'],
): TimerConfig {
  const next: TimerConfig = {
    ...config,
    intervalMode,
    intervals: config.intervals.map(copyInterval),
  };
  if (intervalMode === 'equal') {
    const count = Math.max(LIMITS.minIntervals, next.intervals.length);
    next.intervals = materializeEqual(next, count);
  }
  return next;
}

export function setIntervalCount(config: TimerConfig, count: number): TimerConfig {
  const safeCount = clampCount(count);
  const intervals = config.intervals.slice(0, safeCount).map(copyInterval);
  while (intervals.length < safeCount) {
    intervals.push({ id: createId('interval'), name: '', durationMs: 60_000 });
  }
  const next: TimerConfig = { ...config, intervals };
  if (next.intervalMode === 'equal') next.intervals = materializeEqual(next, safeCount);
  return next;
}

export function updateInterval(
  config: TimerConfig,
  intervalId: string,
  patch: Partial<Pick<Interval, 'name' | 'durationMs'>>,
): TimerConfig {
  return {
    ...config,
    intervalMode: patch.durationMs === undefined ? config.intervalMode : 'manual',
    intervals: config.intervals.map((interval) =>
      interval.id === intervalId ? { ...interval, ...patch } : { ...interval },
    ),
  };
}

export function snapshotConfig(config: TimerConfig): TimerConfig {
  const copy = structuredClone(config);
  copy.sounds.volume = clampVolume(copy.sounds.volume);
  if (!copy.splitEnabled) {
    const existing = copy.intervals[0];
    copy.intervals = [
      {
        id: existing?.id ?? createId('interval'),
        name: existing?.name ?? '',
        durationMs: copy.totalDurationMs,
      },
    ];
    return copy;
  }
  if (copy.intervalMode === 'equal') {
    copy.intervals = materializeEqual(copy);
  }
  return copy;
}

function copyInterval(interval: Interval): Interval {
  return { ...interval };
}

function clampCount(count: number): number {
  if (!Number.isFinite(count)) return LIMITS.minIntervals;
  return Math.min(LIMITS.maxIntervals, Math.max(LIMITS.minIntervals, Math.round(count)));
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.8;
  return Math.min(1, Math.max(0, volume));
}
