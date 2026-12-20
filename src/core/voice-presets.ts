import type { SpeechLanguage } from './types';

/**
 * Spoken alerts offer two choices per language, Woman and Man, instead of the whole list of
 * installed voices. Browsers do not report a voice's gender, so each choice is a ranked list
 * of natural voices whose gender comes from the vendor's own data:
 *
 * - Apple: macOS voice asset catalogs (`com_apple_MobileAsset_VoiceServices_CombinedVocalizerVoices`
 *   and `com_apple_MobileAsset_MacinTalkVoiceAssets`, field `Gender`), and
 *   `AVSpeechSynthesisVoice.gender` for the voices macOS ships installed.
 * - Microsoft: "Appendix A: Supported languages and voices" (Windows Narrator), standard and
 *   natural voice tables, support.microsoft.com.
 *
 * Only local voices are used: an online voice would send the spoken text to a service.
 * Novelty voices (Eddy, Grandma, Bubbles and the like) are never chosen while any other local
 * voice for the language exists.
 */

export type VoicePreset = 'woman' | 'man';

export const VOICE_PRESETS: ReadonlyArray<{ id: VoicePreset; label: string }> = [
  { id: 'woman', label: 'Woman' },
  { id: 'man', label: 'Man' },
];

/** Names, best first. Matched against the start of a voice's name, accents ignored. */
export const PRESET_VOICES: Record<SpeechLanguage, Record<VoicePreset, readonly string[]>> = {
  en: {
    // Apple: Samantha (installed, AVSpeech gender female), Ava, Allison, Susan (catalog,
    // female, en-US); Kate, Serena (en-GB); Karen, Moira, Tessa, Tara, Veena (installed or
    // catalog, female). Microsoft: Zira (en-US), Jenny, Aria (natural), Hazel (en-GB), Sonia.
    woman: [
      'Samantha',
      'Ava',
      'Allison',
      'Susan',
      'Microsoft Zira',
      'Microsoft Jenny',
      'Microsoft Aria',
      'Kate',
      'Serena',
      'Microsoft Hazel',
      'Microsoft Susan',
      'Microsoft Sonia',
      'Karen',
      'Moira',
      'Tessa',
      'Tara',
      'Veena',
    ],
    // Apple: Tom (catalog, male, en-US), Alex (MacinTalk catalog, male), Daniel (installed,
    // male, en-GB), Oliver (en-GB), Lee (en-AU), Rishi, Aman (en-IN). Microsoft: David, Mark
    // (en-US), Guy (natural), George (en-GB), Ryan (natural).
    man: [
      'Tom',
      'Alex',
      'Microsoft David',
      'Microsoft Mark',
      'Microsoft Guy',
      'Daniel',
      'Oliver',
      'Microsoft George',
      'Microsoft Ryan',
      'Lee',
      'Rishi',
      'Aman',
    ],
  },
  es: {
    // Apple: Mónica (installed, female, es-ES), Paulina (installed, female, es-MX), Angelica
    // (catalog, female, es-MX), Soledad (es-CO). Microsoft: Helena, Laura (es-ES), Elvira
    // (natural, es-ES), Sabina (es-MX), Dalia (natural, es-MX).
    woman: [
      'Monica',
      'Microsoft Helena',
      'Microsoft Laura',
      'Microsoft Elvira',
      'Paulina',
      'Angelica',
      'Microsoft Sabina',
      'Microsoft Dalia',
      'Soledad',
    ],
    // Apple: Jorge (catalog, male, es-ES), Juan (male, es-MX), Carlos (male, es-CO).
    // Microsoft: Pablo (es-ES), Alvaro (natural, es-ES), Raul (es-MX), Jorge (natural, es-MX).
    man: [
      'Jorge',
      'Microsoft Pablo',
      'Microsoft Alvaro',
      'Juan',
      'Microsoft Raul',
      'Microsoft Jorge',
      'Carlos',
    ],
  },
  'pt-BR': {
    // Apple: Luciana (installed, female, pt-BR); Joana (installed) and Catarina (catalog),
    // both female, pt-PT. Microsoft: Maria (pt-BR), Francisca (natural), Helia (pt-PT).
    woman: [
      'Luciana',
      'Microsoft Maria',
      'Microsoft Francisca',
      'Joana',
      'Catarina',
      'Microsoft Helia',
    ],
    // Apple: Felipe (catalog, male, pt-BR). Microsoft: Daniel (pt-BR), Antonio (natural).
    man: ['Felipe', 'Microsoft Daniel', 'Microsoft Antonio'],
  },
};

/**
 * Voices that are novelties or effects rather than speech meant for alerts: Apple's
 * Eloquence voices (installed in every language) and the MacinTalk novelty voices.
 */
const NOVELTY = new Set(
  [
    'Eddy',
    'Flo',
    'Grandma',
    'Grandpa',
    'Reed',
    'Rocko',
    'Sandy',
    'Shelley',
    'Albert',
    'Bad News',
    'Bahh',
    'Bells',
    'Boing',
    'Bubbles',
    'Cellos',
    'Wobble',
    'Deranged',
    'Good News',
    'Jester',
    'Hysterical',
    'Junior',
    'Organ',
    'Pipe Organ',
    'Superstar',
    'Princess',
    'Ralph',
    'Trinoids',
    'Whisper',
    'Zarvox',
    'Fred',
    'Kathy',
    'Agnes',
    'Vicki',
    'Bruce',
  ].map(fold),
);

export function normalizeVoicePreset(value: unknown): VoicePreset {
  return value === 'man' ? 'man' : 'woman';
}

/** Lower case, accents removed, so "Mónica" matches "Monica". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** True when `voiceName` is the named voice: "Ava", "Ava (Premium)", "Microsoft Maria - …". */
export function voiceNameMatches(voiceName: string, presetName: string): boolean {
  const name = fold(voiceName);
  const want = fold(presetName);
  if (!name.startsWith(want)) return false;
  const next = name.charAt(want.length);
  return next === '' || !/[a-z0-9]/.test(next);
}

export function isNoveltyVoice(voiceName: string): boolean {
  const name = fold(voiceName).replace(/\s*\(.*$/, '');
  return NOVELTY.has(name);
}

/** Which preset a voice belongs to, or null when it is not on either list. */
export function presetOfVoice(voiceName: string, language: SpeechLanguage): VoicePreset | null {
  for (const preset of ['woman', 'man'] as const) {
    if (PRESET_VOICES[language][preset].some((name) => voiceNameMatches(voiceName, name))) {
      return preset;
    }
  }
  return null;
}
