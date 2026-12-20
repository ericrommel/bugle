import { describe, expect, it } from 'vitest';
import {
  BUGLE_CALLS,
  SOUND_IDS,
  applySoundSet,
  bugleCallName,
  createInitialState,
  decodeShareCode,
  defaultPreferences,
  defaultSounds,
  detectSoundSet,
  encodeShareCode,
  hydrate,
  reduce,
  soundCatalog,
  usesBugleCalls,
} from '../../src/core';
import { playEffects, rule, singleConfig, testState } from '../helpers';

const second = 1000;

function bugleParts() {
  const config = applySoundSet(
    singleConfig(20 * second, [
      rule({ id: 'zero', type: 'percent_remaining', value: 0, soundId: 'chime' }),
    ]),
    'bugle',
  );
  config.splitEnabled = true;
  config.intervals = [
    { id: 'a', name: 'Work', durationMs: 10 * second },
    { id: 'b', name: 'Work', durationMs: 10 * second },
  ];
  return config;
}

describe('Bugle calls sound set', () => {
  it('is the default for new setups and the tone starts Gentle', () => {
    expect(detectSoundSet(defaultSounds())).toBe('bugle');
    expect(detectSoundSet(createInitialState().draft.sounds)).toBe('bugle');
    expect(defaultPreferences().bugleTone).toBe('gentle');
  });

  it('maps each timer moment to its call', () => {
    const sounds = defaultSounds();
    expect(sounds.sessionStartSoundId).toBe('bugle-start');
    expect(sounds.intervalStartSoundId).toBe('bugle-interval');
    expect(sounds.intervalStartEnabled).toBe(true);
    expect(sounds.intervalCompleteSoundId).toBe('bugle-interval');
    expect(sounds.transitionSoundId).toBe('bugle-break');
    expect(sounds.sessionCompleteSoundId).toBe('bugle-done');
  });

  it('lists every call as a built-in sound that can be previewed', () => {
    for (const id of Object.values(BUGLE_CALLS)) {
      expect(SOUND_IDS).toContain(id);
      expect(soundCatalog([]).some((item) => item.id === id && item.builtin)).toBe(true);
    }
    expect(bugleCallName('bugle-lastmin')).toBe('lastMin');
    expect(bugleCallName('chime')).toBeNull();
  });

  it('switches between Bugle calls and chimes, and spots a custom mix', () => {
    const base = createInitialState().draft;
    const chimes = applySoundSet(base, 'chime');
    expect(detectSoundSet(chimes.sounds)).toBe('chime');
    expect(usesBugleCalls(chimes)).toBe(false);
    const back = applySoundSet(chimes, 'bugle');
    expect(detectSoundSet(back.sounds)).toBe('bugle');
    expect(usesBugleCalls(back)).toBe(true);
    const mixed = { ...back, sounds: { ...back.sounds, sessionStartSoundId: 'knock' } };
    expect(detectSoundSet(mixed.sounds)).toBe('custom');
  });

  it('never mixes sets: last-minute rules get lastMin, other alerts get checkpoint', () => {
    const config = singleConfig(10 * 60 * second, [
      rule({ id: 'one', type: 'absolute_remaining', value: 60 * second, soundId: 'alarm' }),
      rule({ id: 'half', type: 'percent_remaining', value: 50, soundId: 'chime' }),
      rule({ id: 'mine', type: 'percent_remaining', value: 25, soundId: 'sound_upload1' }),
      rule({ id: 'quiet', type: 'percent_remaining', value: 10, soundId: 'none' }),
    ]);
    const bugle = applySoundSet(config, 'bugle');
    expect(bugle.rules.map((item) => item.soundId)).toEqual([
      'bugle-lastmin',
      'bugle-checkpoint',
      'sound_upload1',
      'none',
    ]);
    const chimes = applySoundSet(bugle, 'chime');
    expect(chimes.rules.map((item) => item.soundId)).toEqual([
      'alarm',
      'chime',
      'sound_upload1',
      'none',
    ]);
  });

  it('uses Bugle calls for every sound in the built-in presets', () => {
    for (const preset of createInitialState().presets) {
      expect(detectSoundSet(preset.config.sounds)).toBe('bugle');
      for (const item of preset.config.rules) expect(item.soundId).toMatch(/^bugle-/);
    }
  });

  it('plays the skip call when Skip lands on a break or the next interval', () => {
    const withBreak = bugleParts();
    withBreak.transitionMs = 5 * second;
    const started = reduce(testState(withBreak), { type: 'START' }, 0);
    const skipped = reduce(started.state, { type: 'SKIP' }, 2 * second);
    expect(playEffects(skipped)[0]?.sounds).toEqual(['bugle-skip']);
    const pastBreak = reduce(skipped.state, { type: 'SKIP' }, 3 * second);
    expect(playEffects(pastBreak)[0]?.sounds).toEqual(['bugle-skip']);
    const last = reduce(pastBreak.state, { type: 'SKIP' }, 4 * second);
    expect(playEffects(last)[0]?.sounds).toEqual(['bugle-done']);

    const noBreak = bugleParts();
    noBreak.transitionMs = 0;
    const run = reduce(testState(noBreak), { type: 'START' }, 0);
    expect(playEffects(reduce(run.state, { type: 'SKIP' }, second))[0]?.sounds).toEqual([
      'bugle-skip',
    ]);
  });

  it('keeps the chime on Skip when the setup uses Chimes', () => {
    const config = applySoundSet(bugleParts(), 'chime');
    config.transitionMs = 5 * second;
    const started = reduce(testState(config), { type: 'START' }, 0);
    expect(playEffects(reduce(started.state, { type: 'SKIP' }, second))[0]?.sounds).toEqual([
      'bell',
      'pop',
    ]);
  });

  it('moves saved setups with the old default chimes to Bugle calls once', () => {
    const state = createInitialState();
    const old = applySoundSet(state.draft, 'chime');
    const custom = { ...old, sounds: { ...old.sounds, sessionStartSoundId: 'knock' } };
    const saved = {
      ...state,
      draft: old,
      presets: [
        { ...state.presets[0]!, config: old },
        { ...state.presets[1]!, config: custom },
      ],
    } as Record<string, unknown>;
    delete saved.bugleCallsMigrated;
    const moved = hydrate(saved);
    expect(moved.bugleCallsMigrated).toBe(true);
    expect(detectSoundSet(moved.draft.sounds)).toBe('bugle');
    expect(detectSoundSet(moved.presets[0]!.config.sounds)).toBe('bugle');
    expect(moved.presets[1]!.config.sounds.sessionStartSoundId).toBe('knock');
    // Once moved, choosing Chimes again sticks.
    const chosen = hydrate({ ...moved, draft: old });
    expect(detectSoundSet(chosen.draft.sounds)).toBe('chime');
  });

  it('plays only the break call when a break starts, then the interval call after it', () => {
    const config = bugleParts();
    config.transitionMs = 5 * second;
    const started = reduce(testState(config), { type: 'START' }, 0);
    expect(playEffects(started)[0]?.sounds).toEqual(['bugle-start']);
    const boundary = reduce(started.state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(boundary)[0]?.sounds).toEqual(['bugle-break']);
    const next = reduce(boundary.state, { type: 'RECONCILE' }, 15 * second);
    expect(playEffects(next)[0]?.sounds).toEqual(['bugle-interval']);
    const done = reduce(next.state, { type: 'RECONCILE' }, 25 * second);
    expect(playEffects(done)[0]?.sounds).toEqual(['bugle-done']);
  });

  it('plays the interval call when the next interval starts without a break', () => {
    const config = bugleParts();
    config.transitionMs = 0;
    const started = reduce(testState(config), { type: 'START' }, 0);
    const boundary = reduce(started.state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(boundary)[0]?.sounds).toEqual(['bugle-interval']);
  });

  it('keeps Bugle calls in a share code', async () => {
    const config = createInitialState().draft;
    const code = await encodeShareCode({ name: 'Calls', config });
    const decoded = await decodeShareCode(code);
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    expect(detectSoundSet(decoded.config.sounds)).toBe('bugle');
  });

  it('stores the tone and falls back to Gentle', () => {
    const state = createInitialState();
    expect(
      hydrate({ ...state, prefs: { ...state.prefs, bugleTone: 'bright' } }).prefs.bugleTone,
    ).toBe('bright');
    expect(
      hydrate({ ...state, prefs: { ...state.prefs, bugleTone: 'loud' } }).prefs.bugleTone,
    ).toBe('gentle');
    const saved = reduce(
      state,
      {
        type: 'SET_PREFS',
        prefs: { ...state.prefs, bugleTone: 'bright' },
      },
      0,
    );
    expect(saved.state.prefs.bugleTone).toBe('bright');
  });
});
