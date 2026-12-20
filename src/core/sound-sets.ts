import type { SoundSettings, TimerConfig } from './types';

import { BUGLE_CALLS, isBugleCall } from './bugle-calls';
import { ARMY_CALLS, isArmyCall } from './army-calls';

export { BUGLE_CALLS, bugleCallName, isBugleCall, type BugleCallName } from './bugle-calls';

/** True for any call the synth plays: a Bugle call or an Army call. */
export function isCall(soundId: string | null | undefined): boolean {
  return isBugleCall(soundId) || isArmyCall(soundId);
}

export type SoundSetId = 'bugle' | 'army' | 'chime';

/** "custom" means the event sounds were picked one by one and match neither set. */
export type SoundSetChoice = SoundSetId | 'custom';

type SetSlots = Pick<
  SoundSettings,
  | 'sessionStartSoundId'
  | 'sessionPauseSoundId'
  | 'sessionResumeSoundId'
  | 'intervalStartSoundId'
  | 'intervalStartEnabled'
  | 'intervalCompleteSoundId'
  | 'sessionCompleteSoundId'
  | 'transitionSoundId'
>;

/**
 * Each set fills the event slots. Bugle calls also turn on the call at the end of a
 * break, so a new work interval always gets the `interval` call.
 */
export const SOUND_SETS: Record<SoundSetId, { name: string; slots: SetSlots }> = {
  bugle: {
    name: 'Bugle calls',
    slots: {
      sessionStartSoundId: BUGLE_CALLS.start,
      sessionPauseSoundId: BUGLE_CALLS.break,
      sessionResumeSoundId: BUGLE_CALLS.start,
      intervalStartSoundId: BUGLE_CALLS.interval,
      intervalStartEnabled: true,
      intervalCompleteSoundId: BUGLE_CALLS.interval,
      sessionCompleteSoundId: BUGLE_CALLS.done,
      transitionSoundId: BUGLE_CALLS.break,
    },
  },
  army: {
    name: 'Army calls',
    slots: {
      sessionStartSoundId: ARMY_CALLS.start,
      sessionPauseSoundId: ARMY_CALLS.break,
      sessionResumeSoundId: ARMY_CALLS.start,
      intervalStartSoundId: ARMY_CALLS.interval,
      intervalStartEnabled: true,
      intervalCompleteSoundId: ARMY_CALLS.interval,
      sessionCompleteSoundId: ARMY_CALLS.done,
      transitionSoundId: ARMY_CALLS.break,
    },
  },
  chime: {
    name: 'Chimes',
    slots: {
      sessionStartSoundId: 'pop',
      sessionPauseSoundId: 'soft',
      sessionResumeSoundId: 'soft',
      intervalStartSoundId: 'pop',
      intervalStartEnabled: false,
      intervalCompleteSoundId: 'bell',
      sessionCompleteSoundId: 'success',
      transitionSoundId: 'pop',
    },
  },
};

const SLOT_IDS = [
  'sessionStartSoundId',
  'intervalCompleteSoundId',
  'sessionCompleteSoundId',
  'transitionSoundId',
] as const;

/** Which set the event sounds match. Alert rules keep their own sounds and do not count. */
export function detectSoundSet(sounds: SoundSettings): SoundSetChoice {
  for (const id of ['bugle', 'army', 'chime'] as const) {
    const slots = SOUND_SETS[id].slots;
    if (SLOT_IDS.every((key) => sounds[key] === slots[key])) return id;
  }
  return 'custom';
}

/** True when any event or rule plays a Bugle or Army call, so the tone setting matters. */
export function usesBugleCalls(config: TimerConfig): boolean {
  const s = config.sounds;
  const events = [
    s.sessionStartSoundId,
    s.sessionPauseSoundId,
    s.sessionResumeSoundId,
    s.intervalStartSoundId,
    s.intervalCompleteSoundId,
    s.sessionCompleteSoundId,
    s.transitionSoundId,
  ];
  return events.some(isCall) || config.rules.some((rule) => isCall(rule.soundId));
}

/** Sound ids the timer itself provides. Anything else is a file the person added. */
const BUILTIN_RULE_SOUNDS = new Set([
  'chime',
  'bell',
  'ding',
  'soft',
  'alarm',
  'success',
  'pop',
  'knock',
  ...Object.values(BUGLE_CALLS),
  ...Object.values(ARMY_CALLS),
]);

/** A rule that fires with one minute or less to go. It gets the `lastMin` call. */
function isLastMinuteRule(rule: TimerConfig['rules'][number]): boolean {
  return rule.type === 'absolute_remaining' && rule.value > 0 && rule.value <= 60_000;
}

/**
 * Switch every sound to a set, so a set never mixes with another one.
 * Rules with one minute or less to go get `lastMin` (or the alarm in Chimes); the other
 * alert rules get `checkpoint` (or the chime). A file the person added to a rule stays.
 * "Silent" stays silent.
 */
export function applySoundSet(config: TimerConfig, set: SoundSetId): TimerConfig {
  const lastMinute = { bugle: BUGLE_CALLS.lastMin, army: ARMY_CALLS.lastMin, chime: 'alarm' }[set];
  // Army calls have no short progress call of their own; they share Bugle's checkpoint.
  const checkpoint = set === 'chime' ? 'chime' : BUGLE_CALLS.checkpoint;
  return {
    ...config,
    sounds: { ...config.sounds, ...SOUND_SETS[set].slots },
    rules: config.rules.map((rule) => {
      if (rule.soundId === 'none' || !BUILTIN_RULE_SOUNDS.has(rule.soundId)) return rule;
      return { ...rule, soundId: isLastMinuteRule(rule) ? lastMinute : checkpoint };
    }),
  };
}

/**
 * Calls a manual Skip replaces with the `skip` call, so it does not sound scheduled.
 * Army calls use Bugle's own skip call in every language.
 */
const SKIPPABLE = new Set<string>([
  BUGLE_CALLS.interval,
  BUGLE_CALLS.break,
  ARMY_CALLS.interval,
  ARMY_CALLS.break,
]);

export function skipSounds(sounds: string[]): string[] {
  const next = sounds.map((id) => (SKIPPABLE.has(id) ? BUGLE_CALLS.skip : id));
  return next.filter((id, index) => next.indexOf(id) === index);
}

/**
 * One-time move for saved setups that still use the old default chimes (the event
 * sounds match the Chimes set exactly). Hand-picked setups do not match and stay.
 */
export function migrateToBugleCalls(config: TimerConfig): TimerConfig {
  return detectSoundSet(config.sounds) === 'chime' ? applySoundSet(config, 'bugle') : config;
}
