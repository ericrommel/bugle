import { describe, expect, it } from 'vitest';
import {
  ARMY_CALLS,
  ARMY_CALL_SCORES,
  BUGLE_CALLS,
  SOUND_IDS,
  applySoundSet,
  armyCallSeconds,
  detectSoundSet,
  hydrate,
  parseArmyCallId,
  resolveArmySound,
  resolveCallSounds,
  skipSounds,
  usesBugleCalls,
  type ArmyVariant,
} from '../../src/core';
import { percentRule } from '../../src/core/presets';
import { singleConfig } from '../helpers';

const NATURAL_HARMONICS = new Set(['C4', 'G4', 'C5', 'E5', 'G5', 'C6', 'D6', 'E6']);
const minute = 60_000;

function allCalls() {
  return (Object.keys(ARMY_CALL_SCORES) as ArmyVariant[]).flatMap((variant) =>
    Object.entries(ARMY_CALL_SCORES[variant]).map(([moment, call]) => ({ variant, moment, call })),
  );
}

describe('Army call scores', () => {
  it('uses only natural notes of the bugle harmonic series', () => {
    for (const { call } of allCalls()) {
      for (const [note, beats] of call!.notes) {
        expect(NATURAL_HARMONICS.has(note), `${call!.name}: ${note}`).toBe(true);
        expect(beats).toBeGreaterThan(0);
      }
    }
  });

  it('names an official source for every call', () => {
    for (const { call } of allCalls()) {
      expect(call!.source).toMatch(/C 20-5|RE7-001|TC 1-19\.10/);
      expect(call!.name.length).toBeGreaterThan(0);
    }
  });

  it('keeps every call short: from the 1.25 s Atención to under 4 s', () => {
    for (const { call } of allCalls()) {
      const seconds = armyCallSeconds(call!);
      expect(seconds, call!.name).toBeGreaterThanOrEqual(1.2);
      expect(seconds, call!.name).toBeLessThanOrEqual(3.7);
    }
  });

  it('has a call for every moment in every army', () => {
    const moments = ['break', 'done', 'endOfDay', 'interval', 'lastMin', 'start'];
    for (const variant of ['en', 'es', 'pt-BR'] as const) {
      expect(Object.keys(ARMY_CALL_SCORES[variant]).sort()).toEqual(moments);
    }
    const names = (variant: ArmyVariant) =>
      moments.map((moment) => ARMY_CALL_SCORES[variant][moment as 'start']?.name);
    expect(names('en')).toEqual([
      'Mess Call',
      'Recall',
      'Taps',
      'Fatigue Call',
      'First Call',
      'Reveille',
    ]);
    expect(names('es')).toEqual(['Fajina', 'Retreta', 'Silencio', 'Llamada', 'Atención', 'Diana']);
    expect(names('pt-BR')).toEqual([
      'Rancho',
      'Retirar',
      'Silêncio',
      'Instrução ou Exercício',
      'Revista do Recolher',
      'Alvorada',
    ]);
  });

  it('ends Alvorada on the held C, and shortens the Taps fermata to 2.4 s', () => {
    expect(ARMY_CALL_SCORES['pt-BR'].start!.notes.at(-1)).toEqual(['C5', 1.6]);
    const taps = ARMY_CALL_SCORES.en.endOfDay!;
    expect(taps.notes.at(-1)![1] * (60 / taps.bpm)).toBeCloseTo(2.4);
  });
});

describe('resolving Army calls', () => {
  it('plays the army call when there is one, and the Bugle call otherwise', () => {
    expect(resolveArmySound(ARMY_CALLS.start, 'pt-BR', false)).toBe('army:pt-BR:start');
    expect(resolveArmySound(ARMY_CALLS.interval, 'pt-BR', false)).toBe('army:pt-BR:interval');
    expect(resolveArmySound(ARMY_CALLS.start, 'en', false)).toBe('army:en:start');
    expect(resolveArmySound('chime', 'es', true)).toBe('chime');
  });

  it('replaces Done with the end-of-day call only when opted in and available', () => {
    expect(resolveArmySound(ARMY_CALLS.done, 'es', false)).toBe('army:es:done');
    expect(resolveArmySound(ARMY_CALLS.done, 'es', true)).toBe('army:es:endOfDay');
    expect(resolveArmySound(ARMY_CALLS.done, 'en', true)).toBe('army:en:endOfDay');
  });

  it('follows the voice language unless an army is chosen', () => {
    const prefs = {
      speechLanguage: 'es' as const,
      armyVariant: 'auto' as const,
      armyEndOfDay: false,
    };
    expect(resolveCallSounds([ARMY_CALLS.lastMin], prefs)).toEqual(['army:es:lastMin']);
    expect(resolveCallSounds([ARMY_CALLS.lastMin], { ...prefs, armyVariant: 'pt-BR' })).toEqual([
      'army:pt-BR:lastMin',
    ]);
  });

  it('uses English (US Army) calls when the voice language is English', () => {
    const prefs = {
      speechLanguage: 'en' as const,
      armyVariant: 'auto' as const,
      armyEndOfDay: false,
    };
    expect(resolveCallSounds([ARMY_CALLS.start, ARMY_CALLS.done], prefs)).toEqual([
      'army:en:start',
      'army:en:done',
    ]);
  });

  it('drops a repeat when one alert resolves to the same call twice', () => {
    const prefs = {
      speechLanguage: 'es' as const,
      armyVariant: 'auto' as const,
      armyEndOfDay: false,
    };
    expect(resolveCallSounds([ARMY_CALLS.interval, ARMY_CALLS.interval], prefs)).toEqual([
      'army:es:interval',
    ]);
  });

  it('reads played ids back, and rejects unknown ones', () => {
    expect(parseArmyCallId('army:pt-BR:endOfDay')?.call.name).toBe('Silêncio');
    expect(parseArmyCallId('army:en:endOfDay')?.call.name).toBe('Taps');
    expect(parseArmyCallId('army:xx:start')).toBeNull();
    expect(parseArmyCallId('bugle-start')).toBeNull();
  });
});

describe('Army calls sound set', () => {
  it('fills every slot with Army calls and never mixes in chimes', () => {
    const base = singleConfig(10 * minute, [
      percentRule('half', 50),
      { ...percentRule('last', 0), type: 'absolute_remaining', value: minute, soundId: 'alarm' },
    ]);
    const army = applySoundSet(base, 'army');
    expect(detectSoundSet(army.sounds)).toBe('army');
    expect(army.sounds.sessionStartSoundId).toBe(ARMY_CALLS.start);
    expect(army.sounds.sessionCompleteSoundId).toBe(ARMY_CALLS.done);
    expect(army.rules.map((rule) => rule.soundId)).toEqual([
      BUGLE_CALLS.checkpoint,
      ARMY_CALLS.lastMin,
    ]);
    expect(usesBugleCalls(army)).toBe(true);
  });

  it('uses Bugle skip for a manual skip in every language', () => {
    expect(skipSounds([ARMY_CALLS.interval])).toEqual([BUGLE_CALLS.skip]);
    expect(skipSounds([ARMY_CALLS.break, ARMY_CALLS.interval])).toEqual([BUGLE_CALLS.skip]);
  });

  it('stores Army call ids as built-in sounds, so share codes keep them', () => {
    for (const id of Object.values(ARMY_CALLS)) expect(SOUND_IDS).toContain(id);
  });

  it('is not the default, and its preferences start off', () => {
    const state = hydrate(undefined);
    expect(detectSoundSet(state.draft.sounds)).toBe('bugle');
    expect(state.prefs.armyVariant).toBe('auto');
    expect(state.prefs.armyEndOfDay).toBe(false);
    const odd = hydrate({ prefs: { armyVariant: 'fr', armyEndOfDay: 'yes' } });
    expect(odd.prefs.armyVariant).toBe('auto');
    expect(odd.prefs.armyEndOfDay).toBe(false);
  });
});
