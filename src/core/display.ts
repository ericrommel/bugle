import { intervalLabel, totalWorkMs } from './intervals';
import { LIMITS } from './limits';
import { formatClock, formatWords } from './time';
import type { ActiveSession, AppState, DisplayModel, Phase } from './types';

export function segmentDurationMs(session: ActiveSession): number {
  if (session.segmentKind === 'transition') return session.config.transitionMs;
  return session.config.intervals[session.intervalIndex]?.durationMs ?? 0;
}

export function segmentElapsedMs(session: ActiveSession, now: number): number {
  if (session.runningSince == null) return session.elapsedMs;
  return session.elapsedMs + Math.max(0, now - session.runningSince);
}

export function workElapsedMs(session: ActiveSession, now: number): number {
  if (session.phase === 'completed') return totalWorkMs(session.config.intervals);
  if (session.segmentKind === 'transition') return session.completedWorkMs;
  const interval = session.config.intervals[session.intervalIndex];
  const elapsed = Math.min(segmentElapsedMs(session, now), interval?.durationMs ?? 0);
  return session.completedWorkMs + elapsed;
}

export function projectSession(state: AppState, now: number): DisplayModel {
  const session = state.session;
  if (!session) return idleDisplay(state);
  const total = totalWorkMs(session.config.intervals);
  const work = Math.min(total, workElapsedMs(session, now));
  const interval = session.config.intervals[session.intervalIndex];
  const intervalDuration = interval?.durationMs ?? 0;
  const intervalElapsed =
    session.segmentKind === 'interval'
      ? Math.min(intervalDuration, segmentElapsedMs(session, now))
      : intervalDuration;
  const transitionRemaining =
    session.segmentKind === 'transition'
      ? Math.max(0, session.config.transitionMs - segmentElapsedMs(session, now))
      : 0;
  const intervalRemaining =
    session.phase === 'completed' ? 0 : Math.max(0, intervalDuration - intervalElapsed);
  const sessionRemaining = Math.max(0, total - work);
  const name = interval ? intervalLabel(interval, session.intervalIndex) : 'Interval';
  const next = session.config.intervals[session.intervalIndex + 1];
  const phase: Phase = session.phase;

  let headline = formatClock(intervalRemaining);
  let segmentLabel = name;
  let segmentProgress = intervalDuration === 0 ? 0 : intervalElapsed / intervalDuration;
  let primary = intervalRemaining;

  if (phase === 'transitioning') {
    headline = formatClock(transitionRemaining);
    segmentLabel = 'Between intervals';
    segmentProgress =
      session.config.transitionMs === 0 ? 1 : 1 - transitionRemaining / session.config.transitionMs;
    primary = transitionRemaining;
  } else if (phase === 'completed') {
    headline = '0:00';
    segmentLabel = session.endReason === 'skipped' ? 'Session skipped' : 'Session finished';
    segmentProgress = 1;
    primary = 0;
  }

  const statusLabel =
    phase === 'completed' && session.endReason === 'skipped' ? 'Skipped' : statusFor(phase);
  const count = session.config.intervals.length;
  const position = `${session.intervalIndex + 1} of ${count}`;
  const liveRemaining = formatWords(primary);

  let liveStatus = `${statusLabel}. ${liveRemaining} remaining.`;
  if (phase === 'transitioning') {
    liveStatus = `Break. ${liveRemaining} remaining.`;
  } else if (phase === 'completed') {
    liveStatus = session.endReason === 'skipped' ? 'Session skipped.' : 'Session completed.';
  } else if (count > 1) {
    liveStatus = `${statusLabel}. ${liveRemaining} remaining in ${name}, interval ${position}.`;
  }

  return {
    phase,
    headline,
    statusLabel,
    liveStatus,
    primaryRemainingMs: primary,
    sessionRemainingMs: sessionRemaining,
    sessionElapsedMs: work,
    sessionDurationMs: total,
    intervalRemainingMs: intervalRemaining,
    intervalDurationMs: intervalDuration,
    intervalElapsedMs: intervalElapsed,
    intervalIndex: session.intervalIndex,
    intervalCount: count,
    intervalName: name,
    nextIntervalName: next ? intervalLabel(next, session.intervalIndex + 1) : null,
    sessionProgress: total === 0 ? 0 : work / total,
    segmentProgress: clamp01(segmentProgress),
    segmentLabel,
    showSessionSecondary: count > 1 || phase === 'transitioning',
  };
}

export function describeBadge(
  state: AppState,
  now: number,
): { text: string; title: string; color: string } {
  const display = projectSession(state, now);
  if (display.phase === 'idle') {
    return { text: '', title: 'Bugle', color: '#0F766E' };
  }
  if (display.phase === 'completed') {
    if (badgeClearAt(state, now) == null) {
      return { text: '', title: 'Bugle', color: '#0F766E' };
    }
    const skipped = state.session?.endReason === 'skipped';
    return {
      text: 'Done',
      title: skipped ? 'Session skipped' : 'Session completed',
      color: '#166534',
    };
  }
  if (display.phase === 'paused') {
    return {
      text: 'Hold',
      title: `Paused, ${formatClock(display.primaryRemainingMs)} remaining`,
      color: '#9A3412',
    };
  }
  if (display.phase === 'transitioning') {
    return {
      text: formatBadgeSafe(display.primaryRemainingMs),
      title: `Between intervals, next in ${formatClock(display.primaryRemainingMs)}`,
      color: '#5B21B6',
    };
  }
  return {
    text: formatBadgeSafe(display.primaryRemainingMs),
    title: `${formatClock(display.primaryRemainingMs)} remaining · ${display.intervalName}`,
    color: '#0F766E',
  };
}

/** When the Done badge should clear. Null once that time has passed, or if the end time was never stored. */
export function badgeClearAt(state: AppState, now: number): number | null {
  const session = state.session;
  if (!session || session.phase !== 'completed' || session.endedAt == null) return null;
  const clearAt = session.endedAt + LIMITS.doneBadgeMs;
  if (now >= clearAt) return null;
  return clearAt;
}

function idleDisplay(state: AppState): DisplayModel {
  const total = state.draft.splitEnabled
    ? state.draft.intervals.reduce((sum, interval) => sum + Math.max(0, interval.durationMs), 0) ||
      state.draft.totalDurationMs
    : state.draft.totalDurationMs;
  const firstInterval = state.draft.splitEnabled ? state.draft.intervals[0] : undefined;
  const first = firstInterval?.durationMs ?? total;
  const name = firstInterval ? intervalLabel(firstInterval, 0) : 'Session';
  return {
    phase: 'idle',
    headline: formatClock(state.draft.splitEnabled ? first : total),
    statusLabel: 'Ready',
    liveStatus: `Ready. Session length ${formatWords(state.draft.totalDurationMs)}.`,
    primaryRemainingMs: state.draft.splitEnabled ? first : total,
    sessionRemainingMs: state.draft.totalDurationMs,
    sessionElapsedMs: 0,
    sessionDurationMs: state.draft.totalDurationMs,
    intervalRemainingMs: state.draft.splitEnabled ? first : total,
    intervalDurationMs: state.draft.splitEnabled ? first : total,
    intervalElapsedMs: 0,
    intervalIndex: 0,
    intervalCount: state.draft.splitEnabled ? state.draft.intervals.length : 1,
    intervalName: name,
    nextIntervalName: null,
    sessionProgress: 0,
    segmentProgress: 0,
    segmentLabel: name,
    showSessionSecondary: state.draft.splitEnabled,
  };
}

function statusFor(phase: Phase): string {
  switch (phase) {
    case 'idle':
      return 'Ready';
    case 'running':
      return 'Running';
    case 'paused':
      return 'Paused';
    case 'transitioning':
      return 'Between intervals';
    case 'completed':
      return 'Completed';
  }
}

function formatBadgeSafe(ms: number): string {
  const total = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours >= 1) return `${hours}h`;
  if (minutes >= 10) return `${minutes}m`;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function nextDeadlineAt(
  session: ActiveSession,
  now: number,
  occurrencesAt: (session: ActiveSession) => Array<{ key: string; atMs: number }>,
): number | null {
  if (session.phase !== 'running' && session.phase !== 'transitioning') return null;
  if (session.runningSince == null) return null;
  const elapsed = segmentElapsedMs(session, now);
  const duration = segmentDurationMs(session);
  const startWall = session.runningSince - session.elapsedMs;
  const pending = occurrencesAt(session).filter((item) => !session.fired.includes(item.key));
  if (pending.some((item) => item.atMs <= elapsed)) return now;
  const future = pending.map((item) => item.atMs).filter((at) => at >= elapsed);
  const nextMs = Math.min(duration, ...future);
  if (!Number.isFinite(nextMs)) return null;
  return startWall + nextMs;
}
