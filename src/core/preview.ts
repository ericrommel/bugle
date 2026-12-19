import { projectSession } from './display';
import type { AppState, TimerConfig } from './types';

export interface TestCue {
  sounds: string[];
  voice: string | null;
  volume: number;
}

/**
 * What Test sound should play.
 * The chime follows the sound switches. Speech follows the voice switch.
 * A running, paused, or between-intervals session is described out loud.
 * Anything else says that no session is active.
 */
export function testCue(state: AppState, now: number): TestCue {
  const session = state.session;
  const active = session != null && session.phase !== 'completed';
  const config = active ? session.config : state.draft;
  const audio = config.sounds;
  const soundId = audio.masterEnabled ? configuredAlertSound(config) : null;
  return {
    sounds: soundId ? [soundId] : [],
    voice: audio.voiceEnabled
      ? active
        ? projectSession(state, now).liveStatus
        : 'No session is active.'
      : null,
    volume: audio.volume,
  };
}

function configuredAlertSound(config: TimerConfig): string | null {
  const audio = config.sounds;
  if (audio.sessionCompleteEnabled && audio.sessionCompleteSoundId !== 'none') {
    return audio.sessionCompleteSoundId;
  }
  const rule = config.rules.find(
    (item) => item.enabled && item.soundEnabled && item.soundId !== 'none',
  );
  if (rule) return rule.soundId;
  if (audio.intervalCompleteEnabled && audio.intervalCompleteSoundId !== 'none') {
    return audio.intervalCompleteSoundId;
  }
  if (audio.transitionEnabled && audio.transitionSoundId !== 'none') return audio.transitionSoundId;
  return null;
}
