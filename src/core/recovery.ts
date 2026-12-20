import { BREAK_COUNT_SECONDS } from './alerts';
import { segmentElapsedMs, workElapsedMs } from './display';
import { totalWorkMs } from './intervals';
import { LIMITS } from './limits';
import type {
  ActiveSession,
  AlertRule,
  BackgroundPrecision,
  Occurrence,
  SpeechLanguage,
} from './types';
import {
  breakPhrase,
  intervalCompletePhrase,
  liveElapsedPhrase,
  liveRemainingPhrase,
} from './voice';

/**
 * What happens to an alert that was due before this reconcile.
 *
 * Recovered: noticed inside the grace window for its kind and mode, and chosen
 * as the one sound to play. A late reminder speaks the time left now.
 * Superseded: also inside a grace window, but a more important or more recent
 * alert is the one that plays. It is marked fired and stays quiet.
 * Missed: outside the grace window, including after sleep or a long suspension.
 * It is marked fired so it cannot pile up later. Session completion outside
 * the window still posts one notification when that setting is on.
 *
 * Precise windows are short because the offscreen timer should already have
 * fired. Battery saver windows are longer because Chrome alarms can arrive
 * late. Neither window is a promise that Chrome will deliver on time.
 */
export interface TimedGroup {
  fireWall: number;
  items: Occurrence[];
}

export type AlertFate = 'recovered' | 'superseded' | 'missed';

export function recoveryGraceMs(kind: Occurrence['kind'], precision: BackgroundPrecision): number {
  const saver = precision === 'saver';
  if (kind === 'session-complete') {
    return saver ? LIMITS.saverCompletionGraceMs : LIMITS.completionGraceMs;
  }
  if (kind === 'interval-complete' || kind === 'transition' || kind === 'interval-start') {
    return saver ? LIMITS.saverBoundaryGraceMs : LIMITS.preciseBoundaryGraceMs;
  }
  return saver ? LIMITS.saverSoundGraceMs : LIMITS.preciseSoundGraceMs;
}

export function groupGraceMs(items: Occurrence[], precision: BackgroundPrecision): number {
  let grace = 0;
  for (const item of items) grace = Math.max(grace, recoveryGraceMs(item.kind, precision));
  return grace;
}

export function withinGrace(
  group: TimedGroup,
  now: number,
  precision: BackgroundPrecision,
): boolean {
  return group.fireWall >= now - groupGraceMs(group.items, precision);
}

/**
 * One audible group. Session completion wins, then the latest interval
 * completion, then the latest remaining cue. Earlier in-window groups are
 * superseded. Groups outside the window are missed.
 */
export function chooseRecoveredGroup<T extends TimedGroup>(
  groups: readonly T[],
  now: number,
  precision: BackgroundPrecision,
): T | null {
  const eligible = groups.filter((group) => withinGrace(group, now, precision));
  if (eligible.length === 0) return null;
  const sessionDone = eligible.filter((group) =>
    group.items.some((item) => item.kind === 'session-complete'),
  );
  if (sessionDone.length > 0) return sessionDone[sessionDone.length - 1] ?? null;
  const intervalDone = eligible.filter((group) =>
    group.items.some((item) => item.kind === 'interval-complete'),
  );
  if (intervalDone.length > 0) return intervalDone[intervalDone.length - 1] ?? null;
  return eligible[eligible.length - 1] ?? null;
}

export function alertFate(
  group: TimedGroup,
  chosen: TimedGroup | null,
  now: number,
  precision: BackgroundPrecision,
): AlertFate {
  if (!withinGrace(group, now, precision)) return 'missed';
  if (group === chosen) return 'recovered';
  return 'superseded';
}

/** Rewrite a late reminder so it speaks the clock at `now`, not the scheduled instant. */
export function freshenAudibleGroup(
  session: ActiveSession,
  group: TimedGroup,
  now: number,
  language: SpeechLanguage,
): void {
  if (now - group.fireWall < 1000) return;
  for (const item of group.items) {
    if (item.kind === 'rule') freshenRule(session, item, now, language);
    else if (item.kind === 'interval-complete' || item.kind === 'transition') {
      freshenBreakCue(session, item, now, language);
    }
  }
}

function freshenRule(
  session: ActiveSession,
  item: Occurrence,
  now: number,
  language: SpeechLanguage,
): void {
  const rule = session.config.rules.find((candidate) => candidate.id === item.ruleId);
  if (!rule) return;
  const clock = ruleClock(session, item, rule, now);
  const phrase =
    rule.type === 'elapsed' || rule.type === 'recurring'
      ? liveElapsedPhrase(clock.elapsed, clock.scope, language)
      : liveRemainingPhrase(clock.remaining, clock.scope, language);
  if (item.voice) item.voice = phrase;
  item.logMessage = phrase;
  if (item.notify) item.notificationMessage = phrase;
}

function freshenBreakCue(
  session: ActiveSession,
  item: Occurrence,
  now: number,
  language: SpeechLanguage,
): void {
  if (!isBreakCue(item.voice)) return;
  const onBreak = session.phase === 'transitioning' && session.segmentKind === 'transition';
  if (!onBreak) {
    if (item.kind === 'interval-complete' && item.voice) {
      const index = intervalIndexFromKey(item.key) ?? session.intervalIndex;
      const interval = session.config.intervals[index];
      if (interval) item.voice = intervalCompletePhrase(interval, index, language);
    } else if (item.voice && /^\d+$/.test(item.voice)) item.voice = null;
    return;
  }
  const leftMs = Math.max(0, session.config.transitionMs - segmentElapsedMs(session, now));
  const seconds = Math.ceil(leftMs / 1000);
  if (seconds >= 1 && seconds <= BREAK_COUNT_SECONDS) {
    item.voice = String(seconds);
    item.logMessage = String(seconds);
    return;
  }
  if (seconds > BREAK_COUNT_SECONDS) {
    const phrase = breakPhrase(language);
    item.voice = phrase;
    item.logMessage = phrase;
  }
}

function ruleClock(
  session: ActiveSession,
  item: Occurrence,
  rule: AlertRule,
  now: number,
): { elapsed: number; remaining: number; scope: 'interval' | 'session' } {
  if (rule.scope === 'session') {
    const total = totalWorkMs(session.config.intervals);
    const elapsed = Math.min(total, Math.max(0, workElapsedMs(session, now)));
    return { elapsed, remaining: Math.max(0, total - elapsed), scope: 'session' };
  }
  const index = intervalIndexFromKey(item.key) ?? session.intervalIndex;
  const duration = session.config.intervals[index]?.durationMs ?? 0;
  const here =
    session.segmentKind === 'interval' &&
    session.intervalIndex === index &&
    session.phase !== 'completed';
  if (!here) return { elapsed: duration, remaining: 0, scope: 'interval' };
  const elapsed = Math.min(duration, Math.max(0, segmentElapsedMs(session, now)));
  return { elapsed, remaining: Math.max(0, duration - elapsed), scope: 'interval' };
}

function intervalIndexFromKey(key: string): number | null {
  const parts = key.split(':');
  if (parts[0] === 'interval-complete' && parts.length >= 2) {
    const index = Number(parts[1]);
    return Number.isInteger(index) ? index : null;
  }
  if (parts[0] !== 'rule' || parts.length < 5) return null;
  const index = Number(parts[3]);
  return Number.isInteger(index) ? index : null;
}

function isBreakCue(voice: string | null): boolean {
  if (!voice) return false;
  if (/^\d+$/.test(voice)) return true;
  return voice === 'Break.' || voice === 'Pausa.';
}
