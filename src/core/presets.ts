import { LATEST_CHANGES_VERSION } from './changelog';
import { clone } from './clone';
import { DEFAULT_KEEPALIVE_VOLUME } from './keepalive';
import { createId } from './id';
import { materializeEqual } from './intervals';
import { ARMY_CALLS } from './army-calls';
import { BUGLE_CALLS, SOUND_SETS, applySoundSet } from './sound-sets';
import type {
  AlertRule,
  AppState,
  CustomSoundMeta,
  Preferences,
  Preset,
  SoundSettings,
  TimerConfig,
} from './types';
import { STATE_VERSION } from './types';

export function defaultSounds(overrides: Partial<SoundSettings> = {}): SoundSettings {
  return {
    masterEnabled: true,
    volume: 0.8,
    voiceEnabled: false,
    announceIntervalStart: true,
    sessionStartEnabled: true,
    sessionStartVoiceEnabled: true,
    sessionPauseEnabled: false,
    sessionPauseVoiceEnabled: false,
    sessionResumeEnabled: false,
    sessionResumeVoiceEnabled: false,
    intervalCompleteEnabled: true,
    intervalCompleteVoiceEnabled: true,
    sessionCompleteEnabled: true,
    sessionCompleteVoiceEnabled: true,
    transitionEnabled: true,
    transitionVoiceEnabled: false,
    // New setups use the Bugle calls. The chime set stays one click away.
    ...SOUND_SETS.bugle.slots,
    ...overrides,
  };
}

export function defaultPreferences(): Preferences {
  return {
    theme: 'system',
    notificationsEnabled: true,
    notifyOnEveryAlert: false,
    backgroundPrecision: 'precise',
    keepaliveSound: 'silent',
    keepaliveVolume: DEFAULT_KEEPALIVE_VOLUME,
    speechLanguage: 'en',
    speechVoice: 'woman',
    // A new install has nothing to catch up on.
    whatsNewSeen: LATEST_CHANGES_VERSION,
    bugleTone: 'gentle',
    armyVariant: 'auto',
    armyEndOfDay: false,
  };
}

export function percentRule(
  id: string,
  percent: number,
  overrides: Partial<AlertRule> = {},
): AlertRule {
  return {
    id,
    enabled: true,
    type: 'percent_remaining',
    value: percent,
    scope: 'every_interval',
    intervalId: null,
    soundId: percent === 0 ? 'bell' : 'chime',
    soundEnabled: true,
    voiceEnabled: true,
    ...overrides,
  };
}

export function timeRule(
  id: string,
  type: Exclude<AlertRule['type'], 'percent_remaining'>,
  valueMs: number,
  overrides: Partial<AlertRule> = {},
): AlertRule {
  return {
    id,
    enabled: true,
    type,
    value: valueMs,
    scope: 'every_interval',
    intervalId: null,
    soundId: 'chime',
    soundEnabled: true,
    voiceEnabled: true,
    ...overrides,
  };
}

const DEFAULT_PERCENTS = [50, 25, 10, 5, 0];

function defaultPercentRules(prefix: string): AlertRule[] {
  return DEFAULT_PERCENTS.map((percent) => percentRule(`${prefix}_p${percent}`, percent));
}

function equalConfig(
  totalDurationMs: number,
  count: number,
  prefix: string,
  rules: AlertRule[],
  sounds: SoundSettings,
  transitionMs: number,
): TimerConfig {
  const skeleton: TimerConfig = {
    totalDurationMs,
    splitEnabled: count > 1,
    intervalMode: 'equal',
    intervals: Array.from({ length: count }, (_, index) => ({
      id: `${prefix}_i${index + 1}`,
      name: '',
      durationMs: 0,
    })),
    transitionMs,
    rules,
    sounds,
  };
  if (count > 1) skeleton.intervals = materializeEqual(skeleton, count);
  else skeleton.intervals = [{ id: `${prefix}_i1`, name: '', durationMs: totalDurationMs }];
  return skeleton;
}

export function createBuiltinPresets(): Preset[] {
  const minute = 60_000;
  const gaming = equalConfig(
    60 * minute,
    2,
    'gaming',
    defaultPercentRules('gaming'),
    defaultSounds({ voiceEnabled: true }),
    5000,
  );
  const study = equalConfig(
    50 * minute,
    2,
    'study',
    defaultPercentRules('study'),
    defaultSounds({ voiceEnabled: true }),
    5000,
  );
  const quick = equalConfig(
    15 * minute,
    1,
    'quick',
    defaultPercentRules('quick'),
    defaultSounds(),
    0,
  );
  quick.splitEnabled = false;

  const presentation = equalConfig(
    30 * minute,
    1,
    'presentation',
    [
      timeRule('presentation_10', 'absolute_remaining', 10 * minute, {
        scope: 'session',
        soundId: 'ding',
      }),
      timeRule('presentation_5', 'absolute_remaining', 5 * minute, {
        scope: 'session',
        soundId: 'ding',
      }),
      timeRule('presentation_1', 'absolute_remaining', 1 * minute, {
        scope: 'session',
        soundId: BUGLE_CALLS.lastMin,
      }),
    ],
    defaultSounds({ transitionEnabled: false }),
    0,
  );
  presentation.splitEnabled = false;

  const workoutIntervals = [
    { id: 'workout_warmup', name: 'Warm-up', durationMs: 5 * minute },
    { id: 'workout_work1', name: 'Work', durationMs: 8 * minute },
    { id: 'workout_rest1', name: 'Rest', durationMs: 2 * minute },
    { id: 'workout_work2', name: 'Work', durationMs: 8 * minute },
    { id: 'workout_rest2', name: 'Rest', durationMs: 2 * minute },
    { id: 'workout_cooldown', name: 'Cool-down', durationMs: 5 * minute },
  ];
  const workout: TimerConfig = {
    totalDurationMs: 30 * minute,
    splitEnabled: true,
    intervalMode: 'manual',
    intervals: workoutIntervals,
    transitionMs: 10_000,
    rules: [
      percentRule('workout_p50', 50),
      percentRule('workout_p0', 0),
      timeRule('workout_work1_30', 'absolute_remaining', 30_000, {
        scope: 'interval',
        intervalId: 'workout_work1',
        soundId: BUGLE_CALLS.lastMin,
      }),
      timeRule('workout_work2_30', 'absolute_remaining', 30_000, {
        scope: 'interval',
        intervalId: 'workout_work2',
        soundId: BUGLE_CALLS.lastMin,
      }),
    ],
    sounds: defaultSounds({ voiceEnabled: true }),
  };

  const professional = equalConfig(
    60 * minute,
    1,
    'professional',
    [timeRule('professional_15', 'recurring', 15 * minute, { scope: 'session', soundId: 'soft' })],
    defaultSounds(),
    0,
  );
  professional.splitEnabled = false;

  const children = equalConfig(
    30 * minute,
    1,
    'children',
    [
      percentRule('children_p50', 50),
      percentRule('children_p25', 25),
      percentRule('children_p10', 10),
      percentRule('children_p5', 5),
      timeRule('children_60', 'absolute_remaining', minute, {
        scope: 'session',
        soundId: BUGLE_CALLS.lastMin,
      }),
      percentRule('children_p0', 0),
    ],
    defaultSounds({ voiceEnabled: true, volume: 0.9 }),
    0,
  );
  children.splitEnabled = false;

  const presets: Preset[] = [
    { id: 'preset_gaming', builtinId: 'gaming', name: 'Gaming session', config: gaming },
    { id: 'preset_study', builtinId: 'study', name: 'Study session', config: study },
    { id: 'preset_quick', builtinId: 'quick', name: 'Quick focus session', config: quick },
    {
      id: 'preset_presentation',
      builtinId: 'presentation',
      name: 'Presentation',
      config: presentation,
    },
    { id: 'preset_workout', builtinId: 'workout', name: 'Workout', config: workout },
    {
      id: 'preset_professional',
      builtinId: 'professional',
      name: 'Professional task',
      config: professional,
    },
    {
      id: 'preset_children',
      builtinId: 'children',
      name: "Children's screen time",
      config: children,
    },
  ];
  // Every built-in uses Bugle calls throughout: events, checkpoints, and the last minute.
  return presets.map((preset) => ({ ...preset, config: applySoundSet(preset.config, 'bugle') }));
}

export function createInitialState(): AppState {
  const presets = createBuiltinPresets();
  const gaming = presets[0];
  if (!gaming) throw new Error('Missing built-in presets.');
  return {
    version: STATE_VERSION,
    draft: clone(gaming.config),
    selectedPresetId: gaming.id,
    presets,
    dismissedBuiltinIds: [],
    session: null,
    prefs: defaultPreferences(),
    customSounds: [],
    bugleCallsMigrated: true,
  };
}

export function mergeMissingBuiltins(state: AppState): AppState {
  const next = clone(state);
  const factory = createBuiltinPresets();
  for (const preset of factory) {
    if (!preset.builtinId) continue;
    const exists = next.presets.some((item) => item.builtinId === preset.builtinId);
    const dismissed = next.dismissedBuiltinIds.includes(preset.builtinId);
    if (!exists && !dismissed) next.presets.push(clone(preset));
  }
  return next;
}

export function freshConfig(config: TimerConfig): TimerConfig {
  const copy = clone(config);
  const idMap = new Map<string, string>();
  copy.intervals = copy.intervals.map((interval) => {
    const id = createId('interval');
    idMap.set(interval.id, id);
    return { ...interval, id };
  });
  copy.rules = copy.rules.map((rule) => ({
    ...rule,
    id: createId('rule'),
    intervalId: rule.intervalId ? (idMap.get(rule.intervalId) ?? null) : null,
  }));
  return copy;
}

export function configSummary(config: TimerConfig): string {
  const minutes = Math.round(config.totalDurationMs / 60_000);
  const length =
    minutes >= 60
      ? `${Math.floor(minutes / 60)} hr ${minutes % 60 ? `${minutes % 60} min` : ''}`.trim()
      : `${minutes} min`;
  if (!config.splitEnabled) return `${length} · single session`;
  if (config.intervalMode === 'equal') {
    return `${length} · ${config.intervals.length} equal intervals`;
  }
  return `${length} · ${config.intervals.length} custom intervals`;
}

export function findPreset(state: AppState, presetId: string): Preset | null {
  return state.presets.find((preset) => preset.id === presetId) ?? null;
}

export function soundCatalog(
  customSounds: CustomSoundMeta[],
): Array<{ id: string; name: string; builtin: boolean }> {
  const builtins = [
    ['chime', 'Chime'],
    ['bell', 'Bell'],
    ['ding', 'Ding'],
    ['soft', 'Soft'],
    ['alarm', 'Alarm'],
    ['success', 'Success'],
    ['pop', 'Pop'],
    ['knock', 'Knock'],
    [BUGLE_CALLS.start, 'Bugle call: Start'],
    [BUGLE_CALLS.interval, 'Bugle call: Interval'],
    [BUGLE_CALLS.break, 'Bugle call: Break'],
    [BUGLE_CALLS.lastMin, 'Bugle call: Last minute'],
    [BUGLE_CALLS.done, 'Bugle call: Done'],
    [BUGLE_CALLS.skip, 'Bugle call: Skip'],
    [BUGLE_CALLS.checkpoint, 'Bugle call: Checkpoint'],
    [ARMY_CALLS.start, 'Army call: Start'],
    [ARMY_CALLS.interval, 'Army call: Interval'],
    [ARMY_CALLS.break, 'Army call: Break'],
    [ARMY_CALLS.lastMin, 'Army call: Last minute'],
    [ARMY_CALLS.done, 'Army call: Done'],
    ['none', 'Silent'],
  ] as const;
  return [
    ...builtins.map(([id, name]) => ({ id, name, builtin: true })),
    ...customSounds.map((sound) => ({ id: sound.id, name: sound.name, builtin: false })),
  ];
}
