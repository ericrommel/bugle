import { intervalLabel } from './intervals';
import { speakDuration } from './time';
import type { AlertRule, Interval, Occurrence } from './types';

export function sessionEndPhrase(reason: 'completed' | 'skipped'): string {
  return reason === 'skipped' ? 'Session skipped.' : 'Session completed.';
}

export function sessionStartPhrase(durationMs: number, intervalName: string | null): string {
  const length = speakDuration(durationMs);
  if (intervalName) return `Session started. ${intervalName}, ${length}.`;
  return `Session started. ${length}.`;
}

export function sessionPausePhrase(): string {
  return 'Session paused.';
}

export function sessionResumePhrase(): string {
  return 'Session resumed.';
}

export function rulePhrase(
  rule: AlertRule,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
): string {
  if (rule.type === 'percent_remaining') return percentPhrase(rule.value, atMs, durationMs, scope);
  if (rule.type === 'absolute_remaining') {
    return `${speakDuration(rule.value)} remaining.`;
  }
  const elapsed = rule.type === 'recurring' ? atMs : rule.value;
  const spoken = speakDuration(elapsed);
  if (scope === 'session') return `${spoken} of the session elapsed.`;
  return `${spoken} elapsed.`;
}

export function intervalCompletePhrase(interval: Interval, index: number): string {
  return `${intervalLabel(interval, index)} completed.`;
}

export function ruleLogMessage(
  rule: AlertRule,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
): string {
  if (rule.type === 'percent_remaining') return percentPhrase(rule.value, atMs, durationMs, scope);
  if (rule.type === 'absolute_remaining') return `${speakDuration(rule.value)} remaining.`;
  if (rule.type === 'elapsed') return `${speakDuration(rule.value)} elapsed.`;
  return `Recurring reminder at ${speakDuration(atMs)}.`;
}

/** A percent rule is spoken as the time still left. The end itself stays a completion line. */
function percentPhrase(
  percent: number,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
): string {
  const remaining = Math.max(0, durationMs - atMs);
  if (percent === 0 || remaining < 1000) {
    return scope === 'session' ? 'Session completed.' : 'Interval completed.';
  }
  return `${speakDuration(remaining)} remaining.`;
}

export function pickVoice(group: Occurrence[]): string | null {
  const speakers = group
    .filter((item) => item.voice)
    .sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || a.urgency - b.urgency);
  return speakers[0]?.voice ?? null;
}

export function kindRank(kind: Occurrence['kind']): number {
  switch (kind) {
    case 'session-complete':
      return 0;
    case 'interval-complete':
      return 1;
    case 'session-start':
      return 2;
    case 'session-pause':
      return 3;
    case 'session-resume':
      return 4;
    case 'rule':
      return 5;
    case 'transition':
      return 6;
    case 'interval-start':
      return 7;
  }
}
