export const LIMITS = {
  minDurationMs: 1000,
  maxDurationMs: 24 * 60 * 60 * 1000,
  maxTransitionMs: 10 * 60 * 1000,
  minIntervals: 2,
  maxIntervals: 24,
  maxRules: 40,
  minRecurringMs: 5000,
  maxNameLength: 40,
  maxPresetNameLength: 60,
  /**
   * Precise mode still plays an ordinary alert noticed within this long.
   * The offscreen timer should land well inside the window. The window covers
   * a service-worker restart. A longer gap is a missed alert, not a delay.
   */
  preciseSoundGraceMs: 20_000,
  /**
   * Battery saver still plays an ordinary alert noticed within this long.
   * Chrome alarms are specified to fire at most once a second and may be
   * delayed further. This window is product policy, not a Chrome guarantee.
   */
  saverSoundGraceMs: 60_000,
  /** Interval, break, and next-interval cues in Precise mode. */
  preciseBoundaryGraceMs: 30_000,
  /** Interval, break, and next-interval cues in Battery saver. */
  saverBoundaryGraceMs: 90_000,
  /** Session completion still plays in Precise mode inside this window. */
  completionGraceMs: 30_000,
  /** Session completion still plays in Battery saver inside this window. */
  saverCompletionGraceMs: 90_000,
  /** The toolbar shows Done for this long after a session finishes, then goes quiet. */
  doneBadgeMs: 5 * 60 * 1000,
  /**
   * Product threshold for recommending Battery saver. A historical packed
   * Chrome alarm could land about 30 seconds late. When every moment is at
   * least this long, that kind of delay is still close. Current Chrome
   * documentation allows a longer delay, so this is not a precision promise.
   */
  precisionGapMs: 5 * 60 * 1000,
  maxSoundsInBurst: 2,
  maxCustomSounds: 8,
  maxCustomSoundBytes: 1_500_000,
  maxLogEntries: 40,
  maxLoopSteps: 80,
} as const;
