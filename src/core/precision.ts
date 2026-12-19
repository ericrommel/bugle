import { firePoints } from './alerts';
import { effectiveIntervals, totalWorkMs } from './intervals';
import { LIMITS } from './limits';
import { formatWords } from './time';
import type { AlertRule, BackgroundPrecision, TimerConfig } from './types';

export interface PrecisionNotice {
  recommended: BackgroundPrecision;
  shortestMs: number;
  message: string;
  /** Present when the saved mode is not the one this timer needs. */
  actionLabel: string | null;
}

/** Shortest positive gap between the start, each enabled alert, and the end of a window. */
export function shortestMomentMs(config: TimerConfig): number {
  const intervals = effectiveIntervals(config);
  const gaps: number[] = [];
  const shared = config.rules.filter((rule) => rule.enabled && rule.scope === 'every_interval');
  for (const interval of intervals) {
    const own = config.rules.filter(
      (rule) => rule.enabled && rule.scope === 'interval' && rule.intervalId === interval.id,
    );
    gaps.push(windowGap(interval.durationMs, [...shared, ...own]));
  }
  const sessionRules = config.rules.filter((rule) => rule.enabled && rule.scope === 'session');
  if (sessionRules.length > 0) {
    gaps.push(windowGap(totalWorkMs(intervals), sessionRules));
  }
  if (config.splitEnabled && intervals.length > 1 && config.transitionMs > 0) {
    gaps.push(config.transitionMs);
  }
  const positive = gaps.filter((gap) => gap > 0);
  if (positive.length === 0) return 0;
  return Math.min(...positive);
}

export function precisionNotice(
  config: TimerConfig,
  precision: BackgroundPrecision,
): PrecisionNotice {
  const shortestMs = shortestMomentMs(config);
  if (shortestMs <= 0) {
    return {
      recommended: precision,
      shortestMs,
      message: 'Set a session length to see whether Precise mode or Battery saver fits this timer.',
      actionLabel: null,
    };
  }
  const length = formatWords(shortestMs);
  const needsPrecise = shortestMs < LIMITS.precisionGapMs;
  const recommended: BackgroundPrecision = needsPrecise ? 'precise' : 'saver';
  if (needsPrecise) {
    return {
      recommended,
      shortestMs,
      message:
        precision === 'precise'
          ? `Precise mode is on. This timer has a moment of ${length}, so a delay of about 30 seconds would matter.`
          : `Turn on Precise mode for this timer. Its shortest moment is ${length}, and Battery saver can deliver that about 30 seconds late after a Chrome Web Store install.`,
      actionLabel: precision === 'precise' ? null : 'Use Precise mode',
    };
  }
  return {
    recommended,
    shortestMs,
    message:
      precision === 'saver'
        ? `Battery saver is on. This timer's shortest moment is ${length}, so an alert about 30 seconds late would still be close.`
        : `Battery saver fits this timer. Its shortest moment is ${length}, so sounding about 30 seconds late would still be close.`,
    actionLabel: precision === 'saver' ? null : 'Use Battery saver',
  };
}

function windowGap(durationMs: number, rules: AlertRule[]): number {
  if (durationMs <= 0) return 0;
  const points = [0, durationMs];
  for (const rule of rules) points.push(...firePoints(rule, durationMs));
  points.sort((left, right) => left - right);
  let shortest = durationMs;
  for (let index = 1; index < points.length; index += 1) {
    const current = points[index];
    const previous = points[index - 1];
    if (current == null || previous == null) continue;
    const gap = current - previous;
    if (gap > 0 && gap < shortest) shortest = gap;
  }
  return shortest;
}
