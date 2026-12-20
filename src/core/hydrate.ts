import { clone } from './clone';
import { normalizeArmyVariant } from './army-calls';
import { normalizeSpeechLanguage } from './speech';
import { presetOfVoice, type VoicePreset } from './voice-presets';
import { normalizeKeepaliveSound, normalizeKeepaliveVolume } from './keepalive';
import { createInitialState, defaultPreferences, mergeMissingBuiltins } from './presets';
import { migrateToBugleCalls } from './sound-sets';
import type {
  ActiveSession,
  AlertRule,
  AppState,
  CustomSoundMeta,
  Interval,
  Preferences,
  Preset,
  SoundSettings,
  TimerConfig,
} from './types';
import { STATE_VERSION } from './types';

export function hydrate(raw: unknown): AppState {
  const base = createInitialState();
  if (!isRecord(raw)) return base;
  const draft = sanitizeConfig(raw.draft, base.draft);
  const presets = sanitizePresets(raw.presets);
  const next: AppState = {
    version: STATE_VERSION,
    draft,
    selectedPresetId: typeof raw.selectedPresetId === 'string' ? raw.selectedPresetId : null,
    presets: presets.length > 0 ? presets : base.presets,
    dismissedBuiltinIds: stringList(raw.dismissedBuiltinIds),
    session: sanitizeSession(raw.session),
    prefs: sanitizePrefs(raw.prefs, base.prefs),
    customSounds: sanitizeSounds(raw.customSounds),
    bugleCallsMigrated: true,
  };
  if (raw.bugleCallsMigrated !== true) {
    next.draft = migrateToBugleCalls(next.draft);
    next.presets = next.presets.map((preset) => ({
      ...preset,
      config: migrateToBugleCalls(preset.config),
    }));
  }
  if (
    next.selectedPresetId &&
    !next.presets.some((preset) => preset.id === next.selectedPresetId)
  ) {
    next.selectedPresetId = null;
  }
  return mergeMissingBuiltins(next);
}

function sanitizeConfig(value: unknown, fallback: TimerConfig): TimerConfig {
  if (!isRecord(value)) return clone(fallback);
  const intervals = sanitizeIntervals(value.intervals);
  const rules = sanitizeRules(value.rules);
  const sounds = sanitizeSoundsSettings(value.sounds, fallback.sounds);
  const total = finite(value.totalDurationMs, fallback.totalDurationMs);
  const transition = finite(value.transitionMs, fallback.transitionMs);
  const splitEnabled = value.splitEnabled === true;
  const intervalMode = value.intervalMode === 'manual' ? 'manual' : 'equal';
  if (intervals.length === 0) return clone(fallback);
  return {
    totalDurationMs: total,
    splitEnabled,
    intervalMode,
    intervals,
    transitionMs: transition,
    rules,
    sounds,
  };
}

function sanitizeIntervals(value: unknown): Interval[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string') return [];
    return [
      {
        id: item.id,
        name: typeof item.name === 'string' ? item.name : '',
        durationMs: finite(item.durationMs, 0),
      },
    ];
  });
}

function sanitizeRules(value: unknown): AlertRule[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string') return [];
    const type = alertType(item.type);
    const scope =
      item.scope === 'interval' || item.scope === 'session' ? item.scope : 'every_interval';
    if (!type) return [];
    return [
      {
        id: item.id,
        enabled: item.enabled !== false,
        type,
        value: finite(item.value, 0),
        scope,
        intervalId: typeof item.intervalId === 'string' ? item.intervalId : null,
        soundId: typeof item.soundId === 'string' ? item.soundId : 'chime',
        soundEnabled: item.soundEnabled !== false,
        voiceEnabled: item.voiceEnabled !== false,
      },
    ];
  });
}

function sanitizeSoundsSettings(value: unknown, fallback: SoundSettings): SoundSettings {
  if (!isRecord(value)) return clone(fallback);
  return {
    masterEnabled: value.masterEnabled !== false,
    volume: Math.min(1, Math.max(0, finite(value.volume, fallback.volume))),
    voiceEnabled: value.voiceEnabled === true,
    announceIntervalStart: value.announceIntervalStart !== false,
    sessionStartSoundId: text(value.sessionStartSoundId, fallback.sessionStartSoundId),
    sessionStartEnabled: value.sessionStartEnabled !== false,
    sessionStartVoiceEnabled: value.sessionStartVoiceEnabled !== false,
    sessionPauseSoundId: text(value.sessionPauseSoundId, fallback.sessionPauseSoundId),
    sessionPauseEnabled: value.sessionPauseEnabled === true,
    sessionPauseVoiceEnabled: value.sessionPauseVoiceEnabled === true,
    sessionResumeSoundId: text(value.sessionResumeSoundId, fallback.sessionResumeSoundId),
    sessionResumeEnabled: value.sessionResumeEnabled === true,
    sessionResumeVoiceEnabled: value.sessionResumeVoiceEnabled === true,
    intervalStartSoundId: text(value.intervalStartSoundId, fallback.intervalStartSoundId),
    intervalStartEnabled: value.intervalStartEnabled === true,
    intervalCompleteSoundId: text(value.intervalCompleteSoundId, fallback.intervalCompleteSoundId),
    intervalCompleteEnabled: value.intervalCompleteEnabled !== false,
    intervalCompleteVoiceEnabled: value.intervalCompleteVoiceEnabled !== false,
    sessionCompleteSoundId: text(value.sessionCompleteSoundId, fallback.sessionCompleteSoundId),
    sessionCompleteEnabled: value.sessionCompleteEnabled !== false,
    sessionCompleteVoiceEnabled: value.sessionCompleteVoiceEnabled !== false,
    transitionSoundId: text(value.transitionSoundId, fallback.transitionSoundId),
    transitionEnabled: value.transitionEnabled !== false,
    transitionVoiceEnabled: value.transitionVoiceEnabled === true,
  };
}

function sanitizePresets(value: unknown): Preset[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') return [];
    const fallback = createInitialState().draft;
    const config = sanitizeConfig(item.config, fallback);
    return [
      {
        id: item.id,
        builtinId: typeof item.builtinId === 'string' ? item.builtinId : null,
        name: item.name,
        config,
      },
    ];
  });
}

function sanitizeSession(value: unknown): ActiveSession | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null;
  const phase = value.phase;
  if (
    phase !== 'running' &&
    phase !== 'paused' &&
    phase !== 'transitioning' &&
    phase !== 'completed'
  )
    return null;
  const fallback = createInitialState().draft;
  const config = sanitizeConfig(value.config, fallback);
  const intervalIndex = Math.max(0, Math.floor(finite(value.intervalIndex, 0)));
  if (intervalIndex >= config.intervals.length) return null;
  const segmentKind = value.segmentKind === 'transition' ? 'transition' : 'interval';
  const runningSince = typeof value.runningSince === 'number' ? value.runningSince : null;
  const safePhase =
    (phase === 'running' || phase === 'transitioning') && runningSince == null ? 'paused' : phase;
  return {
    id: value.id,
    phase: safePhase,
    config,
    intervalIndex,
    segmentKind,
    elapsedMs: Math.max(0, finite(value.elapsedMs, 0)),
    runningSince: safePhase === 'paused' || safePhase === 'completed' ? null : runningSince,
    completedWorkMs: Math.max(0, finite(value.completedWorkMs, 0)),
    fired: stringList(value.fired),
    recentEvents: sanitizeLog(value.recentEvents),
    startedAt: finite(value.startedAt, Date.now()),
    endedAt:
      safePhase === 'completed' &&
      typeof value.endedAt === 'number' &&
      Number.isFinite(value.endedAt)
        ? value.endedAt
        : null,
    endReason:
      value.endReason === 'skipped' ? 'skipped' : safePhase === 'completed' ? 'completed' : null,
  };
}

function sanitizeLog(value: unknown): ActiveSession['recentEvents'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.message !== 'string')
      return [];
    return [
      { id: item.id, at: finite(item.at, 0), message: item.message, played: item.played === true },
    ];
  });
}

function sanitizeSounds(value: unknown): CustomSoundMeta[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') return [];
    return [
      {
        id: item.id,
        name: item.name,
        mimeType: text(item.mimeType, 'audio/mpeg'),
        byteLength: Math.max(0, finite(item.byteLength, 0)),
      },
    ];
  });
}

function sanitizePrefs(value: unknown, fallback: Preferences): Preferences {
  if (!isRecord(value)) return clone(fallback);
  const base = defaultPreferences();
  const theme =
    value.theme === 'light' || value.theme === 'dark' || value.theme === 'system'
      ? value.theme
      : base.theme;
  return {
    theme,
    notificationsEnabled: value.notificationsEnabled !== false,
    notifyOnEveryAlert: value.notifyOnEveryAlert === true,
    backgroundPrecision: value.backgroundPrecision === 'saver' ? 'saver' : 'precise',
    keepaliveSound: normalizeKeepaliveSound(value.keepaliveSound),
    keepaliveVolume: normalizeKeepaliveVolume(value.keepaliveVolume),
    speechLanguage:
      value.speechLanguage === 'es' || value.speechLanguage === 'pt-BR'
        ? value.speechLanguage
        : 'en',
    speechVoice: hydrateVoicePreset(value),
    // A save from before the What's New screen has not seen the latest changes.
    whatsNewSeen:
      typeof value.whatsNewSeen === 'string' && value.whatsNewSeen.length <= 20
        ? value.whatsNewSeen
        : '',
    bugleTone: value.bugleTone === 'bright' ? 'bright' : 'gentle',
    armyVariant: normalizeArmyVariant(value.armyVariant),
    armyEndOfDay: value.armyEndOfDay === true,
  };
}

function alertType(value: unknown): AlertRule['type'] | null {
  if (
    value === 'percent_remaining' ||
    value === 'absolute_remaining' ||
    value === 'elapsed' ||
    value === 'recurring'
  ) {
    return value;
  }
  return null;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

/**
 * Woman or Man. Saves from before the presets kept one voice by name; that voice keeps its
 * kind when it is on a preset list, and anything else starts as Woman.
 */
function hydrateVoicePreset(value: Record<string, unknown>): VoicePreset {
  if (value.speechVoice === 'woman' || value.speechVoice === 'man') return value.speechVoice;
  const language = normalizeSpeechLanguage(value.speechLanguage);
  const saved = typeof value.speechVoiceURI === 'string' ? value.speechVoiceURI : '';
  return (saved && presetOfVoice(saved, language)) || 'woman';
}
