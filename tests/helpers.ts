import { SOUND_SETS, createInitialState, defaultSounds, reduce } from '../src/core';
import type { AlertRule, AppState, PlayEffect, ReduceResult, TimerConfig } from '../src/core';

export function testState(config: TimerConfig, patch?: (state: AppState) => void): AppState {
  const state = createInitialState();
  state.draft = structuredClone(config);
  state.prefs.notificationsEnabled = false;
  state.prefs.notifyOnEveryAlert = false;
  patch?.(state);
  return state;
}

export function singleConfig(
  durationMs: number,
  rules: AlertRule[],
  extras?: Partial<TimerConfig>,
): TimerConfig {
  return {
    totalDurationMs: durationMs,
    splitEnabled: false,
    intervalMode: 'equal',
    intervals: [{ id: 'only', name: 'Focus', durationMs }],
    transitionMs: 0,
    rules,
    sounds: chimeSounds({ voiceEnabled: false }),
    ...extras,
  };
}

export function playEffects(result: ReduceResult): PlayEffect[] {
  return result.effects.filter((effect): effect is PlayEffect => effect.type === 'play');
}

export function run(
  config: TimerConfig,
  from: number,
  to: number,
  stepMs: number,
  patch?: (state: AppState) => void,
) {
  let state = testState(config, patch);
  const started = reduce(state, { type: 'START' }, from);
  state = started.state;
  const plays = playEffects(started);
  const seenAt: number[] = [];
  if (plays.length > 0) seenAt.push(from);
  for (let now = from + stepMs; now <= to; now += stepMs) {
    const result = reduce(state, { type: 'RECONCILE' }, now);
    if (result.error) throw new Error(result.error);
    state = result.state;
    const nextPlays = playEffects(result);
    if (nextPlays.length > 0) {
      plays.push(...nextPlays);
      seenAt.push(now);
    }
  }
  return { state, plays, seenAt };
}

export function rule(
  partial: Partial<AlertRule> & Pick<AlertRule, 'id' | 'type' | 'value'>,
): AlertRule {
  return {
    enabled: true,
    scope: 'every_interval',
    intervalId: null,
    soundId: 'chime',
    soundEnabled: true,
    voiceEnabled: true,
    ...partial,
  };
}

/**
 * The chime set. Timing tests were written against these sounds and pin them,
 * so they keep testing timing rather than the default sound set.
 */
export function chimeSounds(overrides: Parameters<typeof defaultSounds>[0] = {}) {
  return defaultSounds({ ...SOUND_SETS.chime.slots, ...overrides });
}
