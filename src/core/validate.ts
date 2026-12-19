import { ruleCanFire } from './alerts';
import { totalWorkMs } from './intervals';
import { LIMITS } from './limits';
import { formatWords } from './time';
import type { TimerConfig, ValidationIssue, ValidationResult } from './types';

export function validateConfig(config: TimerConfig): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!Number.isInteger(config.totalDurationMs)) {
    errors.push({
      path: 'totalDurationMs',
      message: 'Session length must be a whole number of milliseconds.',
    });
  } else if (config.totalDurationMs < LIMITS.minDurationMs) {
    errors.push({ path: 'totalDurationMs', message: 'Session length must be at least 1 second.' });
  } else if (config.totalDurationMs > LIMITS.maxDurationMs) {
    errors.push({ path: 'totalDurationMs', message: 'Session length must be 24 hours or less.' });
  }

  if (!Number.isInteger(config.transitionMs) || config.transitionMs < 0) {
    errors.push({
      path: 'transitionMs',
      message: 'The break between intervals cannot be negative.',
    });
  } else if (config.transitionMs > LIMITS.maxTransitionMs) {
    errors.push({
      path: 'transitionMs',
      message: 'The break between intervals must be 10 minutes or less.',
    });
  }

  if (config.sounds.volume < 0 || config.sounds.volume > 1 || Number.isNaN(config.sounds.volume)) {
    errors.push({ path: 'sounds.volume', message: 'Volume must be between 0 and 100 percent.' });
  }

  if (config.splitEnabled) {
    if (config.intervals.length < LIMITS.minIntervals) {
      errors.push({ path: 'intervals', message: 'A split session needs at least two intervals.' });
    }
    if (config.intervals.length > LIMITS.maxIntervals) {
      errors.push({
        path: 'intervals',
        message: `A session can have at most ${LIMITS.maxIntervals} intervals.`,
      });
    }
    config.intervals.forEach((interval, index) => {
      if (!interval.name.trim()) return;
      if (interval.name.trim().length > LIMITS.maxNameLength) {
        errors.push({
          path: `intervals.${index}.name`,
          message: `Interval names must be ${LIMITS.maxNameLength} characters or fewer.`,
        });
      }
    });
    config.intervals.forEach((interval, index) => {
      if (!Number.isInteger(interval.durationMs) || interval.durationMs < LIMITS.minDurationMs) {
        errors.push({
          path: `intervals.${index}.durationMs`,
          message: `Interval ${index + 1} must be at least 1 second.`,
        });
      }
    });
    if (
      config.intervalMode === 'manual' &&
      config.intervals.every((interval) => interval.durationMs >= LIMITS.minDurationMs)
    ) {
      const sum = totalWorkMs(config.intervals);
      if (sum !== config.totalDurationMs) {
        errors.push({
          path: 'intervals',
          message: `Intervals add up to ${formatWords(sum)}, but the session is ${formatWords(config.totalDurationMs)}. Make them match before starting.`,
        });
      }
    }
  }

  if (config.rules.length > LIMITS.maxRules) {
    errors.push({ path: 'rules', message: `You can have at most ${LIMITS.maxRules} alert rules.` });
  }

  const seen = new Set<string>();
  config.rules.forEach((rule, index) => {
    if (seen.has(rule.id)) {
      errors.push({ path: `rules.${index}.id`, message: 'Two alert rules share the same id.' });
    }
    seen.add(rule.id);
    if (!rule.enabled) return;
    if (rule.type === 'percent_remaining' && (rule.value < 0 || rule.value > 100)) {
      errors.push({
        path: `rules.${index}.value`,
        message: 'A percentage alert must be between 0 and 100.',
      });
    }
    if (rule.type === 'absolute_remaining' && (!Number.isFinite(rule.value) || rule.value < 0)) {
      errors.push({
        path: `rules.${index}.value`,
        message: 'Time remaining must be zero or more.',
      });
    }
    if (rule.type === 'elapsed' && (!Number.isFinite(rule.value) || rule.value < 0)) {
      errors.push({ path: `rules.${index}.value`, message: 'Elapsed time must be zero or more.' });
    }
    if (rule.type === 'recurring') {
      if (!Number.isFinite(rule.value) || rule.value < LIMITS.minRecurringMs) {
        errors.push({
          path: `rules.${index}.value`,
          message: 'A repeating alert must be at least 5 seconds apart.',
        });
      }
    }
    if (rule.scope === 'interval') {
      if (
        !rule.intervalId ||
        !config.intervals.some((interval) => interval.id === rule.intervalId)
      ) {
        errors.push({
          path: `rules.${index}.scope`,
          message: 'This alert points at an interval that no longer exists.',
        });
      }
    }
    if (!rule.soundId) {
      errors.push({ path: `rules.${index}.soundId`, message: 'Choose a sound for this alert.' });
    }
    if (rule.enabled && !ruleCanFire(rule, config)) {
      warnings.push({
        path: `rules.${index}`,
        message: 'This alert is outside the timer length, so it will not play.',
      });
    }
    if (rule.type === 'recurring' && rule.value >= LIMITS.minRecurringMs) {
      const window =
        rule.scope === 'session'
          ? config.totalDurationMs
          : Math.max(...config.intervals.map((item) => item.durationMs), 0);
      const count = Math.floor(window / rule.value);
      if (count > 200) {
        warnings.push({
          path: `rules.${index}`,
          message: `This repeating alert would chime about ${count} times. Consider a longer gap.`,
        });
      }
    }
  });

  return { errors, warnings };
}

export function isStartable(config: TimerConfig): boolean {
  return validateConfig(config).errors.length === 0;
}

export function firstError(config: TimerConfig): string | null {
  return validateConfig(config).errors[0]?.message ?? null;
}
