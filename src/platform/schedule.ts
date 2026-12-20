export const STORAGE_KEY = 'bugle';
export const DEADLINE_ALARM = 'bugle-deadline';
export const WATCHDOG_ALARM = 'bugle-watchdog';
export const BADGE_ALARM = 'bugle-badge';
/** Wakes the worker while a session is running so the toolbar time keeps moving. */
export const BADGE_TICK_ALARM = 'bugle-badge-tick';
/** Retries an alert the audio document has not accepted yet. */
export const PLAYBACK_ALARM = 'bugle-playback';
/** In-flight alert request. Separate from timer state so a retry does not replay the session. */
export const PLAYBACK_KEY = 'bugle-playback';
/** Latest audio-document result. Local diagnostics for tests and support. */
export const LAST_PLAYBACK_KEY = 'bugle-last-playback';

/**
 * Names used before the project was called Bugle. The worker moves stored data
 * to the new keys once and clears the old alarms. See migrateLegacyStorage().
 */
export const LEGACY_STORAGE_KEY = 'splittimer';
export const LEGACY_LOCAL_KEYS = ['splittimer-playback', 'splittimer-last-playback'] as const;
export const LEGACY_ALARMS = [
  'splittimer-deadline',
  'splittimer-watchdog',
  'splittimer-badge',
  'splittimer-badge-tick',
  'splittimer-playback',
] as const;

/**
 * What to write and remove so the old timer state moves under the new key.
 * The new key wins when both exist, so running this twice changes nothing.
 */
export function legacyStorageMove(stored: Record<string, unknown>): {
  set: Record<string, unknown>;
  remove: string[];
} {
  const set: Record<string, unknown> = {};
  const remove: string[] = [];
  const legacy = stored[LEGACY_STORAGE_KEY];
  if (legacy !== undefined) {
    if (stored[STORAGE_KEY] === undefined) set[STORAGE_KEY] = legacy;
    remove.push(LEGACY_STORAGE_KEY);
  }
  for (const key of LEGACY_LOCAL_KEYS) {
    if (stored[key] !== undefined) remove.push(key);
  }
  return { set, remove };
}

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
