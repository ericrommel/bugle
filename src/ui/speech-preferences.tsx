import { useEffect, useState } from 'preact/hooks';
import {
  SPEECH_LANGUAGES,
  normalizeSpeechLanguage,
  voiceMatchesLanguage,
  voicePreviewPhrase,
  type ListedVoice,
} from '../core';
import type { Preferences, SpeechLanguage } from '../core';

/**
 * Language is three choices, so each one is a radio. The voice list comes from
 * this computer and can be long, so it stays a native select.
 */
export function SpeechPreferences({
  prefs,
  onChange,
  onPreview,
}: {
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
  onPreview: () => void;
}) {
  const voices = useLocalVoices();
  const language = normalizeSpeechLanguage(prefs.speechLanguage);
  const compatible = voices.filter((voice) => voiceMatchesLanguage(voice.lang, language));
  const savedMissing =
    prefs.speechVoiceURI !== '' &&
    compatible.every((voice) => voice.voiceURI !== prefs.speechVoiceURI);

  function chooseLanguage(speechLanguage: SpeechLanguage): void {
    const stillThere = voices.some(
      (voice) =>
        voice.voiceURI === prefs.speechVoiceURI && voiceMatchesLanguage(voice.lang, speechLanguage),
    );
    onChange({
      ...prefs,
      speechLanguage,
      speechVoiceURI: stillThere ? prefs.speechVoiceURI : '',
    });
  }

  return (
    <fieldset class="field">
      <legend>Announcement language</legend>
      {SPEECH_LANGUAGES.map((item) => (
        <label class="check-line" key={item.id}>
          <input
            type="radio"
            name="speech-language"
            checked={language === item.id}
            onChange={() => chooseLanguage(item.id)}
          />
          {item.label}
        </label>
      ))}
      <div class="choice">
        <label for="speech-voice">Voice</label>
        <select
          id="speech-voice"
          value={savedMissing ? '' : prefs.speechVoiceURI}
          onChange={(event) => onChange({ ...prefs, speechVoiceURI: event.currentTarget.value })}
        >
          <option value="">
            {compatible.length === 0 ? 'No matching voice installed' : 'Automatic'}
          </option>
          {compatible.map((voice) => (
            <option key={voice.voiceURI} value={voice.voiceURI}>
              {voice.name} ({voice.lang})
            </option>
          ))}
        </select>
      </div>
      <button type="button" onClick={onPreview}>
        Preview voice
      </button>
      <p class="hint">
        Preview speaks “{voicePreviewPhrase(language)}” with a voice already installed on this
        computer. The alert sound still plays when speech is unavailable. This choice applies
        immediately, including to a session that is already running.
      </p>
      {savedMissing ? (
        <p class="hint">
          The saved voice is not on this computer. Bugle uses another {languageLabel(language)}{' '}
          voice until you pick a new one.
        </p>
      ) : null}
    </fieldset>
  );
}

function languageLabel(language: SpeechLanguage): string {
  return SPEECH_LANGUAGES.find((item) => item.id === language)?.label ?? 'matching';
}

function useLocalVoices(): ListedVoice[] {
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
