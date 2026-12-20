import { BUGLE_CALLS } from './bugle-calls';
import type { Preferences, SpeechLanguage } from './types';

/**
 * Army calls: short passages (about 1 to 4 s) of real military bugle calls, each ending
 * where a phrase ends.
 *
 * Transcribed only from official scores, never from memory. Each call names its source.
 * A moment with no confirmed score is left out here and plays the matching Bugle call.
 *
 * Notation follows the Bugle synth: written in C (sounds in B-flat), natural notes of the
 * bugle's harmonic series only, `[note, beats]` with one beat = one quarter note.
 * `bpm` is quarter notes per minute. Triplet sixteenths are 1/6 of a beat. Rests before the
 * first note and after the last are not played. Fermatas are played at their written length,
 * except where a call's comment says the hold was shortened.
 */

const THIRD = 1 / 6;

export type ArmyVariant = SpeechLanguage;
export type ArmyVariantChoice = 'auto' | ArmyVariant;
export type ArmyMoment = 'start' | 'interval' | 'break' | 'lastMin' | 'done' | 'endOfDay';

export interface ArmyCall {
  /** The call's own name in its army's language. */
  name: string;
  /** Exact source of the transcription. */
  source: string;
  /** Quarter notes per minute. */
  bpm: number;
  /** Where the tempo comes from, when the score does not print one. */
  tempoNote?: string;
  notes: ReadonlyArray<readonly [string, number]>;
}

export const ARMY_VARIANTS: Record<ArmyVariant, { army: string; language: string }> = {
  en: { army: 'US Army', language: 'English' },
  es: { army: 'Ejército de Tierra', language: 'Español' },
  'pt-BR': { army: 'Exército Brasileiro', language: 'Português (Brasil)' },
};

const BR_C20_5 =
  'Exército Brasileiro, C 20-5 Manual de Toques do Exército, 1ª ed., 1998 (Portaria nº 086-EME, 11 Set 1998)';
const ES_RE7_001 =
  'Ejército de Tierra, RE7-001 Reglamento de Empleo: Toques Militares (MADOC, en vigor 3-4-2006)';
const US_TC_1_19_10 =
  'US Army, TC 1-19.10 Army Ceremonial Music Performance, 7 November 2024, Appendix A Bugle Calls';
const ES_TEMPO =
  'RE7-001 prints no tempo. Played at 120, the regulation quick-march pace (paso ordinario).';

export const ARMY_CALL_SCORES: Record<ArmyVariant, Partial<Record<ArmyMoment, ArmyCall>>> = {
  en: {
    start: {
      name: 'Reveille',
      // TC 1-19.10, Figure A-17 "Reveille", p. 85, quarter = 152, 2/4: pickup, bars 1-2
      // (bar 2 is a repeat of bar 1) and the first note of bar 3.
      source: `${US_TC_1_19_10}, Figure A-17 Reveille, p. 85, pickup to bar 3`,
      bpm: 152,
      notes: [
        ['G4', 0.5],
        ['C5', 0.5],
        ['E5', 0.25],
        ['C5', 0.25],
        ['G4', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['E5', 0.25],
        ['C5', 0.25],
        ['G4', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
      ],
    },
    interval: {
      name: 'Fatigue Call',
      // TC 1-19.10, Figure A-19 "Fatigue Call", p. 86, dotted quarter = 100 in 3/8
      // (quarter = 150): bars 1-4, to the eighth rest.
      source: `${US_TC_1_19_10}, Figure A-19 Fatigue Call, p. 86, bars 1-4`,
      bpm: 150,
      tempoNote: 'Printed dotted quarter = 100 in 3/8 (quarter = 150).',
      notes: [
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['G5', 0.5],
        ['G5', THIRD],
        ['G5', THIRD],
        ['G5', THIRD],
        ['G5', 0.5],
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['G4', 1],
      ],
    },
    break: {
      name: 'Mess Call',
      // TC 1-19.10, Figure A-18 "Mess Call", p. 86, quarter = 152, 2/4: bars 1-4, to the
      // quarter rest.
      source: `${US_TC_1_19_10}, Figure A-18 Mess Call, p. 86, bars 1-4`,
      bpm: 152,
      notes: [
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 1],
        ['C5', 1],
        ['C5', 0.5],
        ['C5', THIRD],
        ['C5', THIRD],
        ['C5', THIRD],
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 1],
      ],
    },
    lastMin: {
      name: 'First Call',
      // TC 1-19.10, Figure A-1 "First Call", p. 81, dotted quarter = 96 in 3/8
      // (quarter = 144): pickup and bars 1-4, ending on the G of bar 4. The triplet in bar 4
      // after the eighth rest is the pickup to the next phrase and is not played.
      source: `${US_TC_1_19_10}, Figure A-1 First Call, p. 81, pickup to bar 4`,
      bpm: 144,
      tempoNote: 'Printed dotted quarter = 96 in 3/8 (quarter = 144).',
      notes: [
        ['G4', THIRD],
        ['C5', THIRD],
        ['E5', THIRD],
        ['G5', 0.5],
        ['G5', THIRD],
        ['G5', THIRD],
        ['G5', THIRD],
        ['G5', 0.5],
        ['E5', 0.5],
        ['E5', THIRD],
        ['E5', THIRD],
        ['E5', THIRD],
        ['E5', 0.5],
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['G4', 0.5],
      ],
    },
    done: {
      name: 'Recall',
      // TC 1-19.10, Figure A-20 "Recall", p. 86, quarter = 132, 2/4: bars 1-2 and the first
      // note of bar 3.
      source: `${US_TC_1_19_10}, Figure A-20 Recall, p. 86, bars 1-2 and first note of bar 3`,
      bpm: 132,
      notes: [
        ['C5', 0.5],
        ['C5', THIRD],
        ['C5', THIRD],
        ['C5', THIRD],
        ['C5', 0.5],
        ['C5', 0.5],
        ['E5', 1],
        ['C5', 0.5],
        ['E5', 0.5],
        ['G5', 0.5],
      ],
    },
    endOfDay: {
      name: 'Taps',
      // TC 1-19.10, Figure A-30 "Taps", p. 89, quarter = 50, 4/4: first phrase (pickup and
      // the dotted half under the fermata). The fermata is shortened to 2 beats (2.4 s).
      source: `${US_TC_1_19_10}, Figure A-30 Taps, p. 89, first phrase`,
      bpm: 50,
      tempoNote: 'Printed quarter = 50. The first fermata is shortened to 2.4 s.',
      notes: [
        ['G4', 0.75],
        ['G4', 0.25],
        ['C5', 2],
      ],
    },
  },

  es: {
    start: {
      name: 'Diana',
      // RE7-001, 2.2.f "Diana" (corneta), p. 2-12: bars 1-2.
      source: `${ES_RE7_001}, 2.2.f Diana, p. 2-12, bars 1-2`,
      bpm: 120,
      tempoNote: ES_TEMPO,
      notes: [
        ['C5', 1],
        ['C5', 0.5],
        ['E5', 0.5],
        ['C5', 1],
        ['C5', 1],
      ],
    },
    break: {
      name: 'Fajina',
      // RE7-001, 2.2.h "Fajina (rancho y provisiones)" (corneta), p. 2-15: pickup and bar 1,
      // plus the first note of bar 2.
      source: `${ES_RE7_001}, 2.2.h Fajina (rancho y provisiones), p. 2-15, pickup to bar 2`,
      bpm: 120,
      tempoNote: ES_TEMPO,
      notes: [
        ['G4', 0.5],
        ['G4', 0.5],
        ['C5', 0.75],
        ['C5', 0.25],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 1],
      ],
    },
    interval: {
      name: 'Llamada',
      // RE7-001, 2.2.i "Llamada" (corneta), p. 2-17, 3/4: bars 1-2 and the first note of
      // bar 3.
      source: `${ES_RE7_001}, 2.2.i Llamada, p. 2-17, bars 1-2 and first note of bar 3`,
      bpm: 120,
      tempoNote: ES_TEMPO,
      notes: [
        ['C5', 1],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['E5', 1],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['G5', 1],
      ],
    },
    lastMin: {
      name: 'Atención',
      // RE7-001, 2.2.c "Atención" (corneta), p. 2-9, 2/4: the complete call (the quarter and
      // eighth rests that open it are not played).
      source: `${ES_RE7_001}, 2.2.c Atención, p. 2-9, complete call`,
      bpm: 120,
      tempoNote: ES_TEMPO,
      notes: [
        ['C5', 0.25],
        ['C5', 0.25],
        ['E5', 2],
      ],
    },
    done: {
      name: 'Retreta',
      // RE7-001, 2.2.s "Retreta" (corneta), p. 2-31: bars 1-2 and the first note of bar 3.
      source: `${ES_RE7_001}, 2.2.s Retreta, p. 2-31, bars 1-2 and first note of bar 3`,
      bpm: 120,
      tempoNote: ES_TEMPO,
      notes: [
        ['C5', 1],
        ['C5', 0.75],
        ['C5', 0.25],
        ['E5', 1],
        ['C5', 1],
        ['E5', 1],
      ],
    },
    endOfDay: {
      name: 'Silencio',
      // RE7-001, 2.2.u "Silencio" (corneta), p. 2-34: bars 1-2 (to the first fermata).
      source: `${ES_RE7_001}, 2.2.u Silencio, p. 2-34, bars 1-2`,
      bpm: 72,
      tempoNote: 'RE7-001 prints no tempo. Played slowly, at 72.',
      notes: [
        ['G4', 1],
        ['C5', 0.75],
        ['E5', 0.25],
        ['G5', 2],
      ],
    },
  },

  'pt-BR': {
    start: {
      name: 'Alvorada',
      // C 20-5, FA-122.1 "Alvorada - 1ª Parte", p. 23, M.M. quarter = 80: bar 1 and the first
      // note of bar 2 (the C half note), held 1.2 s so the call does not stop on the high G.
      source: `${BR_C20_5}, FA-122.1 Alvorada (1ª Parte), p. 23, bar 1 and first note of bar 2`,
      bpm: 80,
      tempoNote:
        'Printed M.M. quarter = 80. The closing C is held 1.2 s instead of a full half note.',
      notes: [
        ['E5', 2],
        ['G5', 1],
        ['C5', 1.6],
      ],
    },
    break: {
      name: 'Rancho',
      // C 20-5, FA-124 "Rancho", p. 23, 6/8, M.M. 108 (read as dotted quarter = 108; the
      // note value of the mark is blurred in the scan): pickup, bar 1, bar 2 up to the
      // last eighth.
      source: `${BR_C20_5}, FA-124 Rancho, p. 23, pickup to bar 2`,
      bpm: 162,
      tempoNote: 'Printed M.M. 108 in 6/8, played as dotted quarter = 108 (quarter = 162).',
      notes: [
        ['E5', 0.5],
        ['G5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['G5', 0.5],
        ['E5', 0.5],
        ['C5', 0.5],
        ['G4', 1],
        ['C5', 0.5],
        ['C5', 1],
      ],
    },
    interval: {
      name: 'Instrução ou Exercício',
      // C 20-5, FA-126 "Instrução ou Exercício", p. 24, 6/8, M.M. dotted quarter = 108
      // (quarter = 162): the complete call (the opening eighth rest is not played).
      source: `${BR_C20_5}, FA-126 Instrução ou Exercício, p. 24, complete call`,
      bpm: 162,
      tempoNote: 'Printed M.M. 108 in 6/8, played as dotted quarter = 108 (quarter = 162).',
      notes: [
        ['G4', 0.25],
        ['G4', 0.25],
        ['G4', 0.5],
        ['C5', 0.5],
        ['E5', 0.5],
        ['G5', 0.5],
        ['E5', 0.5],
        ['G5', 0.5],
        ['C5', 1.5],
      ],
    },
    lastMin: {
      name: 'Revista do Recolher',
      // C 20-5, FA-135.1 "Revista do Recolher - 1ª Parte", p. 25, M.M. quarter = 80:
      // pickup and the first half of bar 1.
      source: `${BR_C20_5}, FA-135.1 Revista do Recolher (1ª Parte), p. 25, pickup to bar 1`,
      bpm: 80,
      notes: [
        ['C4', 0.75],
        ['G4', 0.25],
        ['C5', 1],
        ['C5', 0.75],
        ['C5', 0.25],
        ['C5', 1],
      ],
    },
    done: {
      name: 'Retirar',
      // C 20-5, FA-73 "Retirar", p. 15, 2/4, M.M. quarter = 108: the complete call (pickup
      // and bars 1-2; the closing fermata eighth at its written length).
      source: `${BR_C20_5}, FA-73 Retirar, p. 15, complete call`,
      bpm: 108,
      notes: [
        ['G4', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['G4', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
        ['C5', 0.5],
      ],
    },
    endOfDay: {
      name: 'Silêncio',
      // C 20-5, FA-131 "Silêncio", p. 24, M.M. quarter = 50: bar 1 up to the fermata.
      source: `${BR_C20_5}, FA-131 Silêncio, p. 24, bar 1`,
      bpm: 50,
      notes: [
        ['C4', 0.75],
        ['G4', 0.25],
        ['C5', 0.75],
        ['C5', 0.25],
        ['G4', 1],
      ],
    },
  },
};

/** The sound ids a setup stores. Which army plays is chosen when the call sounds. */
export const ARMY_CALLS = {
  start: 'army-start',
  interval: 'army-interval',
  break: 'army-break',
  lastMin: 'army-lastmin',
  done: 'army-done',
} as const;

type StoredMoment = keyof typeof ARMY_CALLS;

const MOMENT_BY_ID: Record<string, StoredMoment> = Object.fromEntries(
  Object.entries(ARMY_CALLS).map(([moment, id]) => [id, moment as StoredMoment]),
);

export function isArmyCall(soundId: string | null | undefined): boolean {
  return soundId != null && soundId in MOMENT_BY_ID;
}

/** Fixed sound id for one army's call, as played and previewed: `army:pt-BR:start`. */
export function armyCallId(variant: ArmyVariant, moment: ArmyMoment): string {
  return `army:${variant}:${moment}`;
}

export function parseArmyCallId(
  soundId: string,
): { variant: ArmyVariant; moment: ArmyMoment; call: ArmyCall } | null {
  const [prefix, variant, moment] = soundId.split(':');
  if (prefix !== 'army' || !variant || !moment || !(variant in ARMY_CALL_SCORES)) return null;
  const call = ARMY_CALL_SCORES[variant as ArmyVariant][moment as ArmyMoment];
  return call ? { variant: variant as ArmyVariant, moment: moment as ArmyMoment, call } : null;
}

/** Length of a call in seconds, without the release tail. */
export function armyCallSeconds(call: ArmyCall): number {
  return call.notes.reduce((sum, [, beats]) => sum + beats, 0) * (60 / call.bpm);
}

export function normalizeArmyVariant(value: unknown): ArmyVariantChoice {
  return value === 'en' || value === 'es' || value === 'pt-BR' ? value : 'auto';
}

export function resolveArmyVariant(
  choice: ArmyVariantChoice,
  speechLanguage: SpeechLanguage,
): ArmyVariant {
  return choice === 'auto' ? speechLanguage : choice;
}

/**
 * Turns a stored Army call into what plays: that army's call, its end-of-day call in place
 * of `done` when the person opted in, or the matching Bugle call where no score was
 * confirmed. Other sound ids pass through.
 */
export function resolveArmySound(soundId: string, variant: ArmyVariant, endOfDay: boolean): string {
  const moment = MOMENT_BY_ID[soundId];
  if (!moment) return soundId;
  const scores = ARMY_CALL_SCORES[variant];
  if (moment === 'done' && endOfDay && scores.endOfDay) return armyCallId(variant, 'endOfDay');
  if (scores[moment]) return armyCallId(variant, moment);
  return BUGLE_CALLS[moment];
}

/** Resolves every stored Army call in an alert with the person's preferences. */
export function resolveCallSounds(
  sounds: string[],
  prefs: Pick<Preferences, 'armyVariant' | 'armyEndOfDay' | 'speechLanguage'>,
): string[] {
  const variant = resolveArmyVariant(prefs.armyVariant, prefs.speechLanguage);
  const next = sounds.map((id) => resolveArmySound(id, variant, prefs.armyEndOfDay));
  return next.filter((id, index) => next.indexOf(id) === index);
}

/** Every moment in display order, for previews. */
export const ARMY_MOMENTS: ArmyMoment[] = [
  'start',
  'interval',
  'break',
  'lastMin',
  'done',
  'endOfDay',
];

export const ARMY_MOMENT_LABEL: Record<ArmyMoment, string> = {
  start: 'Start',
  interval: 'Interval',
  break: 'Break',
  lastMin: 'Last minute',
  done: 'Done',
  endOfDay: 'End of day',
};
