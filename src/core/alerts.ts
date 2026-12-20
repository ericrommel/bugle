import { effectiveIntervals, intervalLabel, totalWorkMs } from './intervals';
import { LIMITS } from './limits';
import type {
  ActiveSession,
  AlertRule,
  Interval,
  Occurrence,
  Preferences,
  SoundSettings,
  SpeechLanguage,
  TimerConfig,
} from './types';
import { normalizeSpeechLanguage } from './speech';
import {
  breakPhrase,
  intervalCompletePhrase,
  intervalStartingPhrase,
  ruleLogMessage,
  rulePhrase,
  sessionEndPhrase,
  sessionStartPhrase,
  spokenIntervalLabel,
} from './voice';

/** Spoken countdown covers this many whole seconds at the end of a break. */
export const BREAK_COUNT_SECONDS = 5;

/** Times, in elapsed milliseconds, when a rule fires inside a window of `durationMs`. */
export function firePoints(rule: AlertRule, durationMs: number): number[] {
  if (!rule.enabled || durationMs <= 0) return [];
  switch (rule.type) {
    case 'percent_remaining': {
      if (rule.value < 0 || rule.value > 100) return [];
      const elapsed = Math.round((durationMs * (100 - rule.value)) / 100);
      return [Math.min(durationMs, Math.max(0, elapsed))];
    }
    case 'absolute_remaining': {
      if (!Number.isFinite(rule.value) || rule.value < 0 || rule.value > durationMs) return [];
      return [durationMs - Math.round(rule.value)];
    }
    case 'elapsed': {
      if (!Number.isFinite(rule.value) || rule.value < 0 || rule.value > durationMs) return [];
      return [Math.round(rule.value)];
    }
    case 'recurring': {
      if (!Number.isFinite(rule.value) || rule.value < LIMITS.minRecurringMs) return [];
      const step = Math.round(rule.value);
      const points: number[] = [];
      for (let at = step; at <= durationMs && points.length < 10_000; at += step) {
        points.push(at);
      }
      return points;
    }
  }
}

export function occurrencesForSegment(session: ActiveSession, prefs: Preferences): Occurrence[] {
  const language = normalizeSpeechLanguage(prefs.speechLanguage);
  if (session.segmentKind === 'transition') return transitionCountdown(session);
  const interval = session.config.intervals[session.intervalIndex];
  if (!interval) return [];
  const durationMs = interval.durationMs;
  const isLast = session.intervalIndex === session.config.intervals.length - 1;
  const items: Occurrence[] = [];
  const sounds = session.config.sounds;

  if (session.intervalIndex === 0) {
    const phrase = sessionStartPhrase(
      durationMs,
      session.config.splitEnabled ? spokenIntervalLabel(interval, 0, language) : null,
      language,
    );
    items.push({
      key: 'session-start',
      atMs: 0,
      kind: 'session-start',
      ruleId: null,
      soundId: sounds.sessionStartSoundId,
      soundEnabled:
        sounds.masterEnabled && sounds.sessionStartEnabled && sounds.sessionStartSoundId !== 'none',
      voice: speaks(sounds, sounds.sessionStartVoiceEnabled, phrase),
      urgency: 0,
      logMessage: phrase,
      notify: false,
      notificationTitle: '',
      notificationMessage: '',
    });
  }

  const nextIntervalSound =
    sounds.masterEnabled && sounds.intervalStartEnabled && sounds.intervalStartSoundId !== 'none';
  const startLabel = spokenIntervalLabel(interval, session.intervalIndex, language);
  const nextIntervalVoice = speaks(sounds, sounds.announceIntervalStart, `${startLabel}.`);
  if (
    session.intervalIndex > 0 &&
    session.config.transitionMs > 0 &&
    (nextIntervalSound || nextIntervalVoice)
  ) {
    items.push({
      key: `interval-start:${session.intervalIndex}`,
      atMs: 0,
      kind: 'interval-start',
      ruleId: null,
      soundId: sounds.intervalStartSoundId,
      soundEnabled: nextIntervalSound,
      voice: nextIntervalVoice,
      urgency: 0,
      logMessage: intervalStartingPhrase(startLabel, language),
      notify: false,
      notificationTitle: '',
      notificationMessage: '',
    });
  }

  for (const rule of session.config.rules) {
    for (const point of pointsInThisInterval(rule, session, interval, durationMs)) {
      const scope = rule.scope === 'session' ? 'session' : 'interval';
      const voiceOn = session.config.sounds.voiceEnabled && rule.voiceEnabled;
      const phrase = rulePhrase(rule, point.atMs, durationMs, scope, language);
      const logged = ruleLogMessage(rule, point.atMs, durationMs, scope, language);
      items.push({
        key: `rule:${rule.id}:${rule.scope}:${session.intervalIndex}:${point.ordinal}`,
        atMs: point.atMs,
        kind: 'rule',
        ruleId: rule.id,
        soundId: rule.soundId,
        soundEnabled:
          session.config.sounds.masterEnabled && rule.soundEnabled && rule.soundId !== 'none',
        voice: voiceOn ? phrase : null,
        urgency: Math.max(0, durationMs - point.atMs),
        logMessage: logged,
        notify: prefs.notifyOnEveryAlert,
        notificationTitle: 'Bugle',
        notificationMessage: logged,
      });
    }
  }

  if (isLast) {
    items.push({
      key: 'session-complete',
      atMs: durationMs,
      kind: 'session-complete',
      ruleId: null,
      soundId: sounds.sessionCompleteSoundId,
      soundEnabled:
        sounds.masterEnabled &&
        sounds.sessionCompleteEnabled &&
        sounds.sessionCompleteSoundId !== 'none',
      voice: speaks(
        sounds,
        sounds.sessionCompleteVoiceEnabled,
        sessionEndPhrase('completed', language),
      ),
      urgency: -1000,
      logMessage: sessionEndPhrase('completed', language),
      notify: true,
      notificationTitle: 'Session completed',
      notificationMessage: 'Your Bugle session is finished.',
    });
  } else {
    const name = intervalLabel(interval, session.intervalIndex);
    const finished = intervalCompletePhrase(interval, session.intervalIndex, language);
    // The first countdown word shares this instant with the 0% alert. It rides
    // the interval-complete item so that one line wins over the percent phrase.
    const boundaryVoice = breakBoundaryVoice(sounds, session.config.transitionMs, language);
    items.push({
      key: `interval-complete:${session.intervalIndex}`,
      atMs: durationMs,
      kind: 'interval-complete',
      ruleId: null,
      soundId: sounds.intervalCompleteSoundId,
      soundEnabled:
        sounds.masterEnabled &&
        sounds.intervalCompleteEnabled &&
        sounds.intervalCompleteSoundId !== 'none',
      voice: boundaryVoice ?? speaks(sounds, sounds.intervalCompleteVoiceEnabled, finished),
      urgency: -500,
      logMessage: finished,
      notify: true,
      notificationTitle: 'Interval completed',
      notificationMessage:
        session.config.transitionMs > 0
          ? `${name} is done. The next interval starts after a short break.`
          : `${name} is done. The next interval is starting.`,
    });
    const breakSound =
      sounds.masterEnabled && sounds.transitionEnabled && sounds.transitionSoundId !== 'none';
    if (session.config.transitionMs > 0 && breakSound) {
      items.push({
        key: `transition-sound:${session.intervalIndex}`,
        atMs: durationMs,
        kind: 'transition',
        ruleId: null,
        soundId: sounds.transitionSoundId,
        soundEnabled: breakSound,
        voice: null,
        urgency: -400,
        logMessage: breakPhrase(language),
        notify: false,
        notificationTitle: '',
        notificationMessage: '',
      });
    }
  }

  return items.sort((a, b) => a.atMs - b.atMs || a.urgency - b.urgency);
}

export function ruleCanFire(
  rule: AlertRule,
  config: Pick<TimerConfig, 'intervals' | 'splitEnabled' | 'totalDurationMs'>,
): boolean {
  if (!rule.enabled) return false;
  const intervals = effectiveIntervals(config);
  if (rule.scope === 'session') return firePoints(rule, totalWorkMs(intervals)).length > 0;
  if (rule.scope === 'every_interval') {
    return intervals.some((interval) => firePoints(rule, interval.durationMs).length > 0);
  }
  const target = intervals.find((interval) => interval.id === rule.intervalId);
  return target ? firePoints(rule, target.durationMs).length > 0 : false;
}

function speaks(sounds: SoundSettings, enabled: boolean, phrase: string): string | null {
  return sounds.voiceEnabled && enabled ? phrase : null;
}

function breakSpeechEnabled(sounds: SoundSettings): boolean {
  return (
    sounds.voiceEnabled && (sounds.transitionVoiceEnabled || sounds.intervalCompleteVoiceEnabled)
  );
}

function breakBoundaryVoice(
  sounds: SoundSettings,
  transitionMs: number,
  language: SpeechLanguage,
): string | null {
  if (!breakSpeechEnabled(sounds) || transitionMs <= 0) return null;
  const seconds = Math.round(transitionMs / 1000);
  if (seconds <= 0) return null;
  if (seconds > BREAK_COUNT_SECONDS) return breakPhrase(language);
  return String(seconds);
}

function transitionCountdown(session: ActiveSession): Occurrence[] {
  const sounds = session.config.sounds;
  if (!breakSpeechEnabled(sounds)) return [];
  const duration = session.config.transitionMs;
  const seconds = Math.round(duration / 1000);
  if (seconds <= 1) return [];
  const last = Math.min(BREAK_COUNT_SECONDS, seconds);
  const startFrom = seconds <= BREAK_COUNT_SECONDS ? last - 1 : last;
  const items: Occurrence[] = [];
  for (let remaining = startFrom; remaining >= 1; remaining -= 1) {
    const atMs = duration - remaining * 1000;
    if (atMs <= 0) continue;
    items.push({
      key: `break-count:${session.intervalIndex}:${remaining}`,
      atMs,
      kind: 'transition',
      ruleId: null,
      soundId: 'none',
      soundEnabled: false,
      voice: String(remaining),
      urgency: remaining,
      logMessage: String(remaining),
      notify: false,
      notificationTitle: '',
      notificationMessage: '',
    });
  }
  return items;
}

function pointsInThisInterval(
  rule: AlertRule,
  session: ActiveSession,
  interval: Interval,
  durationMs: number,
): Array<{ atMs: number; ordinal: number }> {
  if (!rule.enabled) return [];
  if (rule.scope === 'interval' && rule.intervalId !== interval.id) return [];
  if (rule.scope === 'every_interval' || rule.scope === 'interval') {
    return firePoints(rule, durationMs).map((atMs, ordinal) => ({ atMs, ordinal }));
  }
  const intervals = session.config.intervals;
  const total = totalWorkMs(intervals);
  const start = workOffset(intervals, session.intervalIndex);
  const end = start + durationMs;
  return firePoints(rule, total)
    .map((workMs, ordinal) => ({ workMs, ordinal }))
    .filter(({ workMs }) => containsWorkTime(workMs, session.intervalIndex, start, end))
    .map(({ workMs, ordinal }) => ({ atMs: workMs - start, ordinal }));
}

function workOffset(intervals: Interval[], index: number): number {
  let sum = 0;
  for (let i = 0; i < index; i += 1) sum += intervals[i]?.durationMs ?? 0;
  return sum;
}

function containsWorkTime(workMs: number, index: number, start: number, end: number): boolean {
  if (index === 0) return workMs >= start && workMs <= end;
  return workMs > start && workMs <= end;
}
