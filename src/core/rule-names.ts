import { intervalLabel } from './intervals';
import { formatWords } from './time';
import type { AlertRule, TimerConfig } from './types';

/**
 * A name for an alert that says what it does: "Halfway", "Last minute", "5 minutes left",
 * "After 10 minutes", "Every 15 minutes". In a split session the name also says where it
 * applies. Two alerts with the same name get a number: "Halfway (2)".
 */
export function ruleNames(
  config: Pick<TimerConfig, 'rules' | 'intervals' | 'splitEnabled'>,
): string[] {
  const base = config.rules.map((rule) => ruleName(rule, config));
  const seen = new Map<string, number>();
  return base.map((name) => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name} (${count})`;
  });
}

export function ruleName(
  rule: AlertRule,
  config: Pick<TimerConfig, 'intervals' | 'splitEnabled'>,
): string {
  const when = whenName(rule);
  if (!config.splitEnabled || config.intervals.length < 2) return when;
  if (rule.scope === 'session') return `${when} · whole session`;
  if (rule.scope === 'interval') {
    const index = config.intervals.findIndex((interval) => interval.id === rule.intervalId);
    const interval = config.intervals[index];
    return interval ? `${when} · ${intervalLabel(interval, index)}` : when;
  }
  return `${when} · each interval`;
}

function whenName(rule: AlertRule): string {
  switch (rule.type) {
    case 'percent_remaining':
      if (rule.value === 50) return 'Halfway';
      if (rule.value <= 0) return 'At the end';
      if (rule.value >= 100) return 'At the start';
      return `${rule.value}% left`;
    case 'absolute_remaining':
      if (rule.value === 60_000) return 'Last minute';
      return `${formatWords(rule.value)} left`;
    case 'elapsed':
      return `After ${formatWords(rule.value)}`;
    case 'recurring':
      return `Every ${formatWords(rule.value)}`;
    default:
      return 'Alert';
  }
}
