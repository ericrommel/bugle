import { useEffect, useState } from 'preact/hooks';
import {
  PRESET_VOICES,
  SPEECH_LANGUAGES,
  VOICE_PRESETS,
  chooseVoice,
  normalizeSpeechLanguage,
  type ListedVoice,
  type VoicePreset,
} from '../core';
import type { Preferences, SpeechLanguage } from '../core';

/**
 * Voice language is one preference shown in two places (General and Sounds), so it is a
 * native select that can grow. Each option is written in its own
 * language so a Spanish or Portuguese speaker spots it.
 */
export function LanguageSelect({
  id,
  prefs,
  onChange,
  className,
  ariaLabel,
  describedBy,
}: {
  id: string;
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
  className?: string;
  ariaLabel?: string;
  describedBy?: string;
}) {
  const language = normalizeSpeechLanguage(prefs.speechLanguage);
  return (
    <select
      id={id}
      class={className}
      value={language}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      onChange={(event) =>
        onChange({ ...prefs, speechLanguage: normalizeSpeechLanguage(event.currentTarget.value) })
      }
    >
      {SPEECH_LANGUAGES.map((item) => (
        <option key={item.id} value={item.id} lang={item.id}>
          {item.endonym}
        </option>
      ))}
    </select>
  );
}

/** Woman or Man for spoken alerts. Each language finds its own voice for that choice. */
export function VoicePresetChoice({
  prefs,
  onChange,
  describedBy,
}: {
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
  describedBy?: string;
}) {
  return (
    <fieldset class="segmented" id="speech-voice" aria-describedby={describedBy}>
      <legend class="sr-only">Voice</legend>
      {VOICE_PRESETS.map((option) => (
        <label key={option.id}>
          <input
            type="radio"
            name="speech-voice"
            value={option.id}
            checked={prefs.speechVoice === option.id}
            onChange={() => onChange({ ...prefs, speechVoice: option.id })}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Names the voice that will speak, or says why another one does and how to add the missing
 * one. Null until the browser has listed its voices.
 */
export function useVoiceStatus(prefs: Preferences | null): string | null {
  const voices = useLocalVoices();
  if (!prefs || voices.length === 0) return null;
  const language = normalizeSpeechLanguage(prefs.speechLanguage);
  const preset = prefs.speechVoice;
  const { voice, exact } = chooseVoice(voices, language, preset);
  const endonym = SPEECH_LANGUAGES.find((item) => item.id === language)?.endonym ?? language;
  if (voice && exact) return `Speaks with ${displayVoiceName(voice.name)}.`;
  const kind = preset === 'man' ? 'man’s' : 'woman’s';
  const howTo = addVoiceHint(language, preset);
  if (voice) {
    return `No ${kind} voice for ${endonym} is installed, so ${displayVoiceName(voice.name)} speaks. ${howTo}`;
  }
  return `No ${endonym} voice is installed on this computer, so only the sound plays. ${howTo}`;
}

/** "Microsoft Maria - Portuguese (Brazil)" reads as "Microsoft Maria". */
function displayVoiceName(name: string): string {
  return name.split(' - ')[0]?.trim() || name;
}

function addVoiceHint(language: SpeechLanguage, preset: VoicePreset): string {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const names = PRESET_VOICES[language][preset];
  if (/Mac/.test(agent)) {
    const suggestion = names.find((name) => !name.startsWith('Microsoft '));
    return `Add one such as ${suggestion} in System Settings → Accessibility → Spoken Content → System voice → Manage Voices, then reopen Chrome.`;
  }
  if (/Windows/.test(agent)) {
    const suggestion = names.find((name) => name.startsWith('Microsoft '));
    return `Add one such as ${suggestion} in Settings → Time & language → Speech → Add voices, then reopen Chrome.`;
  }
  return 'Add one in your system’s speech settings, then reopen Chrome.';
}

export function useLocalVoices(): ListedVoice[] {
  const [voices, setVoices] = useState<ListedVoice[]>([]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return undefined;
    const load = () => {
      setVoices(
        synth.getVoices().map((voice) => ({
          voiceURI: voice.voiceURI,
          lang: voice.lang,
          localService: voice.localService,
          name: voice.name,
        })),
      );
    };
    load();
    synth.addEventListener('voiceschanged', load);
    return () => synth.removeEventListener('voiceschanged', load);
  }, []);
  return voices;
}
