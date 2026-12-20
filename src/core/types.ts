import type { VoicePreset } from './voice-presets';
export const STATE_VERSION = 1 as const;

export const SOUND_IDS = [
  'chime',
  'bell',
  'ding',
  'soft',
  'alarm',
  'success',
  'pop',
  'knock',
  'bugle-start',
  'bugle-interval',
  'bugle-break',
  'bugle-lastmin',
  'bugle-done',
  'bugle-skip',
  'bugle-checkpoint',
  'army-start',
  'army-interval',
  'army-break',
  'army-lastmin',
  'army-done',
  'none',
] as const;

export type BuiltinSoundId = (typeof SOUND_IDS)[number];

export type AlertType = 'percent_remaining' | 'absolute_remaining' | 'elapsed' | 'recurring';

export type AlertScope = 'every_interval' | 'interval' | 'session';

export type IntervalMode = 'equal' | 'manual';

export type ThemePreference = 'system' | 'light' | 'dark';

/** How the Bugle calls sound. Gentle is softer and rounder; Bright has more edge. */
export type BugleTone = 'gentle' | 'bright';

export type BackgroundPrecision = 'precise' | 'saver';

/**
 * What Precise mode loops so background audio keeps running.
 * Silent is the fixed quiet tone. Brown and pink are focus noise.
 */
export type KeepaliveSound = 'silent' | 'brown' | 'pink';

/** Spoken announcements. The rest of the interface stays in English. */
export type SpeechLanguage = 'en' | 'es' | 'pt-BR';

export type Phase = 'idle' | 'running' | 'paused' | 'transitioning' | 'completed';

export interface Interval {
  id: string;
  /** Empty string means the UI shows "Interval N". */
  name: string;
  durationMs: number;
}

export interface AlertRule {
  id: string;
  enabled: boolean;
  type: AlertType;
  /**
   * Percent remaining (0–100) for `percent_remaining`.
   * Milliseconds for every other type.
   */
  value: number;
  scope: AlertScope;
  /** Required when scope is `interval`. */
  intervalId: string | null;
  soundId: string;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}

export interface SoundSettings {
  masterEnabled: boolean;
  /** 0 through 1. */
  volume: number;
  voiceEnabled: boolean;
  announceIntervalStart: boolean;
  sessionStartSoundId: string;
  sessionStartEnabled: boolean;
  /** Spoken "Session started" line. Still needs the master speech switch. */
  sessionStartVoiceEnabled: boolean;
  sessionPauseSoundId: string;
  sessionPauseEnabled: boolean;
  sessionPauseVoiceEnabled: boolean;
  sessionResumeSoundId: string;
  sessionResumeEnabled: boolean;
  sessionResumeVoiceEnabled: boolean;
  intervalStartSoundId: string;
  /** Chime when the next interval starts. Speech uses `announceIntervalStart`. */
  intervalStartEnabled: boolean;
  intervalCompleteSoundId: string;
  intervalCompleteEnabled: boolean;
  intervalCompleteVoiceEnabled: boolean;
  sessionCompleteSoundId: string;
  sessionCompleteEnabled: boolean;
  /** Covers the natural end, Stop, and Skip on the last part. */
  sessionCompleteVoiceEnabled: boolean;
  transitionSoundId: string;
  transitionEnabled: boolean;
  transitionVoiceEnabled: boolean;
}

export interface TimerConfig {
  totalDurationMs: number;
  splitEnabled: boolean;
  intervalMode: IntervalMode;
  intervals: Interval[];
  /** Extra time between intervals. Zero disables the break. */
  transitionMs: number;
  rules: AlertRule[];
  sounds: SoundSettings;
}

export interface Preset {
  id: string;
  /** Stable id for factory presets. Null for presets the user created. */
  builtinId: string | null;
  name: string;
  config: TimerConfig;
}

export interface Preferences {
  theme: ThemePreference;
  notificationsEnabled: boolean;
  notifyOnEveryAlert: boolean;
  backgroundPrecision: BackgroundPrecision;
  /**
   * Precise-mode loop. Existing installs default to the quiet tone.
   * Brown and pink noise use {@link keepaliveVolume}.
   */
  keepaliveSound: KeepaliveSound;
  /** Linear gain for brown and pink noise, from 0 to 1. The quiet tone ignores it. */
  keepaliveVolume: number;
  /** Language of spoken announcements. Existing installs default to English. */
  speechLanguage: SpeechLanguage;
  /** Woman or Man. Each language picks its own installed voice for that choice. */
  speechVoice: VoicePreset;
  /** Newest changelog version the person has opened on the What's New screen. */
  whatsNewSeen: string;
  /** Tone for every Bugle call. One setting shared by the popup, the setup view, and Settings. */
  bugleTone: BugleTone;
  /** Which army's calls the Army calls set plays. "auto" follows `speechLanguage`. */
  armyVariant: 'auto' | SpeechLanguage;
  /** Army calls only: play the end-of-day call (Taps, Silêncio, Silencio) in place of Done. */
  armyEndOfDay: boolean;
}

export interface CustomSoundMeta {
  id: string;
  name: string;
  mimeType: string;
  byteLength: number;
}

export interface SessionLogEntry {
  id: string;
  at: number;
  message: string;
  played: boolean;
}

export interface ActiveSession {
  id: string;
  phase: Exclude<Phase, 'idle'>;
  /** Snapshot taken when the session started. Later draft edits do not affect it. */
  config: TimerConfig;
  intervalIndex: number;
  segmentKind: 'interval' | 'transition';
  /** Time already spent in this segment, excluding the open running stretch. */
  elapsedMs: number;
  /** Wall-clock ms when the open stretch started. Null while paused or completed. */
  runningSince: number | null;
  /** Sum of interval durations that have fully finished. Transitions are not included. */
  completedWorkMs: number;
  fired: string[];
  recentEvents: SessionLogEntry[];
  startedAt: number;
  /** Wall-clock ms when the session finished. Null until then. */
  endedAt: number | null;
  /** Set when the session ends. Skip uses a different announcement from Stop. */
  endReason: 'completed' | 'skipped' | null;
}

export interface AppState {
  version: typeof STATE_VERSION;
  draft: TimerConfig;
  selectedPresetId: string | null;
  presets: Preset[];
  /** Builtin ids the user deleted and does not want re-seeded. */
  dismissedBuiltinIds: string[];
  session: ActiveSession | null;
  prefs: Preferences;
  customSounds: CustomSoundMeta[];
  /**
   * True once saved setups that still used the old chime defaults were moved to
   * Bugle calls. Runs one time per install; setups changed by hand are left alone.
   */
  bugleCallsMigrated: boolean;
}

export interface Occurrence {
  key: string;
  /** Offset from the start of the current segment. */
  atMs: number;
  kind:
    | 'rule'
    | 'interval-complete'
    | 'session-complete'
    | 'session-start'
    | 'session-pause'
    | 'session-resume'
    | 'transition'
    | 'interval-start';
  ruleId: string | null;
  soundId: string | null;
  soundEnabled: boolean;
  voice: string | null;
  /** Smaller values win when several things happen together. */
  urgency: number;
  logMessage: string;
  notify: boolean;
  notificationTitle: string;
  notificationMessage: string;
}

export interface PlayEffect {
  type: 'play';
  sounds: string[];
  voice: string | null;
  volume: number;
  notification: { title: string; message: string } | null;
}

export interface NotifyEffect {
  type: 'notify';
  title: string;
  message: string;
}

export interface SilenceEffect {
  type: 'silence';
}

export interface ArmEffect {
  type: 'arm';
  deadlineAt: number | null;
  keepalive: boolean;
  sessionId: string | null;
  keepaliveSound: KeepaliveSound;
  keepaliveVolume: number;
}

export interface BadgeEffect {
  type: 'badge';
  text: string;
  title: string;
  color: string;
  textColor: string;
  status: string;
}

export type Effect = PlayEffect | NotifyEffect | SilenceEffect | ArmEffect | BadgeEffect;

export type Action =
  | { type: 'RECONCILE' }
  | { type: 'SET_DRAFT'; draft: TimerConfig }
  | { type: 'SET_PREFS'; prefs: Preferences }
  | { type: 'SELECT_PRESET'; presetId: string }
  | { type: 'SAVE_PRESET'; name: string }
  | { type: 'UPDATE_PRESET'; presetId: string; name?: string }
  | { type: 'DUPLICATE_PRESET'; presetId: string }
  | { type: 'IMPORT_PRESET'; payload: unknown }
  | { type: 'DELETE_PRESET'; presetId: string }
  | { type: 'RESET_BUILTIN'; builtinId: string }
  | { type: 'RESET_BUILTINS' }
  | { type: 'ADD_CUSTOM_SOUND'; sound: CustomSoundMeta }
  | { type: 'DELETE_CUSTOM_SOUND'; soundId: string }
  | { type: 'START'; draft?: TimerConfig }
  | { type: 'START_PRESET'; presetId: string }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'CANCEL' }
  | { type: 'RESTART' }
  | { type: 'SKIP' }
  /** Move to this much work time into the session. Alerts on the way are not played. */
  | { type: 'SEEK'; workMs: number };

export interface ReduceResult {
  state: AppState;
  effects: Effect[];
  error: string | null;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface DisplayModel {
  phase: Phase;
  headline: string;
  statusLabel: string;
  /** Polite text for assistive tech. Changes by minute or phase, not every second. */
  liveStatus: string;
  primaryRemainingMs: number;
  sessionRemainingMs: number;
  sessionElapsedMs: number;
  sessionDurationMs: number;
  intervalRemainingMs: number;
  intervalDurationMs: number;
  intervalElapsedMs: number;
  intervalIndex: number;
  intervalCount: number;
  intervalName: string;
  nextIntervalName: string | null;
  sessionProgress: number;
  segmentProgress: number;
  segmentLabel: string;
  showSessionSecondary: boolean;
}
