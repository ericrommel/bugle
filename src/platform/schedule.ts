export const STORAGE_KEY = 'splittimer';
export const DEADLINE_ALARM = 'splittimer-deadline';
export const WATCHDOG_ALARM = 'splittimer-watchdog';
export const BADGE_ALARM = 'splittimer-badge';
/** Wakes the worker while a session is running so the toolbar time keeps moving. */
export const BADGE_TICK_ALARM = 'splittimer-badge-tick';
/** Retries an alert the audio document has not accepted yet. */
export const PLAYBACK_ALARM = 'splittimer-playback';
/** In-flight alert request. Separate from timer state so a retry does not replay the session. */
export const PLAYBACK_KEY = 'splittimer-playback';
/** Latest audio-document result. Local diagnostics for tests and support. */
export const LAST_PLAYBACK_KEY = 'splittimer-last-playback';

/** Stop re-arming a deadline that is still in the past after this many tries. */
export const IMMEDIATE_DEADLINE_LIMIT = 5;

/** Chrome rejects an alarm scheduled at or before the current time. */
export function alarmWhen(deadlineAt: number, now: number): number {
  return Math.max(now + 100, deadlineAt);
}

export function advanceBurst(burst: number, deadlineAt: number | null, now: number): number {
  if (deadlineAt != null && deadlineAt <= now) return burst + 1;
  return 0;
}
