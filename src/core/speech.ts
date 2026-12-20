import type { SpeechLanguage } from './types';
import { PRESET_VOICES, isNoveltyVoice, voiceNameMatches, type VoicePreset } from './voice-presets';

/** `label` is the English name; `endonym` is the language's own name, shown in pickers. */
export const SPEECH_LANGUAGES: ReadonlyArray<{
  id: SpeechLanguage;
  label: string;
  endonym: string;
}> = [
  { id: 'en', label: 'English', endonym: 'English' },
  { id: 'es', label: 'Spanish', endonym: 'Español' },
  { id: 'pt-BR', label: 'Portuguese (Brazil)', endonym: 'Português (Brasil)' },
];

export interface ListedVoice {
  voiceURI: string;
  lang: string;
  localService: boolean;
  name: string;
}

export interface SpeechChoice {
  language: SpeechLanguage;
  voice: VoicePreset;
}

export function normalizeSpeechLanguage(value: unknown): SpeechLanguage {
  if (value === 'es' || value === 'pt-BR' || value === 'en') return value;
  return 'en';
}

export function voiceMatchesLanguage(lang: string, language: SpeechLanguage): boolean {
  const value = lang.trim().toLowerCase().replace(/_/g, '-');
  if (language === 'en') return value === 'en' || value.startsWith('en-');
  if (language === 'es') return value === 'es' || value.startsWith('es-');
  return value === 'pt' || value.startsWith('pt-');
}

/** The voice that will speak, and whether it is the kind (woman or man) that was asked for. */
export interface VoiceChoice<T> {
  voice: T | null;
  exact: boolean;
}

/**
 * Picks a local voice for the language: the first installed voice on the chosen preset's
 * list, then one from the other preset, then any other local voice that is not a novelty,
 * then any local voice. Brazilian Portuguese prefers pt-BR voices over other Portuguese.
 * Online voices are never used, so the spoken text stays on this computer.
 */
export function chooseVoice<T extends ListedVoice>(
  voices: readonly T[],
  language: SpeechLanguage,
  preset: VoicePreset,
): VoiceChoice<T> {
  const local = voices.filter(
    (voice) => voice.localService && voiceMatchesLanguage(voice.lang, language),
  );
  const byName = (names: readonly string[]) => {
    for (const name of names) {
      const found = local.find((voice) => voiceNameMatches(voice.name, name));
      if (found) return found;
    }
    return null;
  };
  const exact = byName(PRESET_VOICES[language][preset]);
  if (exact) return { voice: exact, exact: true };
  const other = byName(PRESET_VOICES[language][preset === 'woman' ? 'man' : 'woman']);
  if (other) return { voice: other, exact: false };
  const ranked = [...local].sort((a, b) => regionRank(a, language) - regionRank(b, language));
  const plain = ranked.find((voice) => !isNoveltyVoice(voice.name));
  return { voice: plain ?? ranked[0] ?? null, exact: false };
}

export function selectVoice<T extends ListedVoice>(
  voices: readonly T[],
  language: SpeechLanguage,
  preset: VoicePreset,
): T | null {
  return chooseVoice(voices, language, preset).voice;
}

function regionRank(voice: ListedVoice, language: SpeechLanguage): number {
  if (language !== 'pt-BR') return 0;
  return voice.lang.toLowerCase().replace(/_/g, '-').startsWith('pt-br') ? 0 : 1;
}
