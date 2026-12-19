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
  /** An alert still plays if we notice it within this long after it was due. */
  soundGraceMs: 5000,
  /** Session completion still plays after a slightly longer gap, such as a brief sleep. */
  completionGraceMs: 30_000,
  /** The toolbar shows Done for this long after a session finishes, then goes quiet. */
  doneBadgeMs: 5 * 60 * 1000,
  /**
   * A packed Chrome alarm can land about 30 seconds late. When every moment in
   * the timer is at least this long, that delay is still close enough.
   */
  precisionGapMs: 5 * 60 * 1000,
  maxSoundsInBurst: 2,
  maxCustomSounds: 8,
  maxCustomSoundBytes: 1_500_000,
  maxLogEntries: 40,
  maxLoopSteps: 80,
} as const;
