import type { SpeechLanguage } from './types';

export const SPEECH_LANGUAGES: ReadonlyArray<{ id: SpeechLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Spanish' },
  { id: 'pt-BR', label: 'Portuguese (Brazil)' },
];

export interface ListedVoice {
  voiceURI: string;
  lang: string;
  localService: boolean;
  name: string;
}

export interface SpeechChoice {
  language: SpeechLanguage;
  voiceURI: string;
}

export function normalizeSpeechLanguage(value: unknown): SpeechLanguage {
  if (value === 'es' || value === 'pt-BR' || value === 'en') return value;
  return 'en';
}

export function normalizeVoiceURI(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return '';
  return trimmed;
}

export function voiceMatchesLanguage(lang: string, language: SpeechLanguage): boolean {
  const value = lang.trim().toLowerCase().replace(/_/g, '-');
  if (language === 'en') return value === 'en' || value.startsWith('en-');
  if (language === 'es') return value === 'es' || value.startsWith('es-');
  return value === 'pt' || value.startsWith('pt-');
}

/**
 * Prefer the saved voice when it is still installed and speaks this language.
 * Otherwise prefer a local voice, and for Brazilian Portuguese a pt-BR voice
 * ahead of a generic Portuguese voice. A missing voice is not an error.
 */
export function selectVoice<T extends ListedVoice>(
  voices: readonly T[],
  language: SpeechLanguage,
  voiceURI: string,
): T | null {
  const compatible = voices.filter((voice) => voiceMatchesLanguage(voice.lang, language));
  const saved = voiceURI ? compatible.find((voice) => voice.voiceURI === voiceURI) : undefined;
  if (saved) return saved;
  if (language === 'pt-BR') {
    const localBrazilian = compatible.find(
      (voice) =>
        voice.localService && voice.lang.toLowerCase().replace(/_/g, '-').startsWith('pt-br'),
    );
    if (localBrazilian) return localBrazilian;
    const brazilian = compatible.find((voice) =>
      voice.lang.toLowerCase().replace(/_/g, '-').startsWith('pt-br'),
    );
    if (brazilian) return brazilian;
  }
  return compatible.find((voice) => voice.localService) ?? compatible[0] ?? null;
}
