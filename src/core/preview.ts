import { projectSession } from './display';
import { normalizeSpeechLanguage } from './speech';
import type { AppState, TimerConfig } from './types';
import { noSessionPhrase, spokenLiveStatus } from './voice';

export interface TestCue {
  sounds: string[];
  voice: string | null;
  volume: number;
}

/**
 * What the Preview button (popup) and the background test should play.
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
  const language = normalizeSpeechLanguage(state.prefs.speechLanguage);
  const display = projectSession(state, now);
  const spoken = active
    ? language === 'en'
      ? display.liveStatus
      : spokenLiveStatus(display, session?.endReason ?? null, language)
    : noSessionPhrase(language);
  return {
    sounds: soundId ? [soundId] : [],
    voice: audio.voiceEnabled ? spoken : null,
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
