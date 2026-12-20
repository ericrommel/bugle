import { describe, expect, it } from 'vitest';
import { createInitialState, reduce, testCue } from '../../src/core';
import { rule, singleConfig, testState } from '../helpers';

const second = 1000;

describe('test sound', () => {
  it('plays the configured alert and says that nothing is running', () => {
    const state = createInitialState();
    state.draft.sounds.masterEnabled = true;
    state.draft.sounds.voiceEnabled = true;
    state.draft.sounds.sessionCompleteSoundId = 'success';
    const cue = testCue(state, 0);
    expect(cue.sounds).toEqual(['success']);
    expect(cue.voice).toBe('No session is active.');
  });

  it('describes the session that is running', () => {
    const config = singleConfig(10 * 60 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    config.sounds.voiceEnabled = true;
    config.sounds.sessionCompleteEnabled = false;
    config.rules[0]!.soundId = 'chime';
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    const running = testCue(state, 0);
    expect(running.sounds).toEqual(['chime']);
    expect(running.voice).toMatch(/^Running\./);

    state = reduce(state, { type: 'PAUSE' }, 5 * second).state;
    expect(testCue(state, 5 * second).voice).toMatch(/^Paused\./);

    state = reduce(state, { type: 'CANCEL' }, 6 * second).state;
    expect(testCue(state, 6 * second).voice).toBe('No session is active.');
  });

  it('follows the sound switch and the voice switch separately', () => {
    const state = createInitialState();
    state.draft.sounds.masterEnabled = false;
    state.draft.sounds.voiceEnabled = true;
    expect(testCue(state, 0).sounds).toEqual([]);
    expect(testCue(state, 0).voice).toBe('No session is active.');

    state.draft.sounds.masterEnabled = true;
    state.draft.sounds.voiceEnabled = false;
    expect(testCue(state, 0).sounds).toEqual(['bugle-done']);
    expect(testCue(state, 0).voice).toBeNull();

    state.draft.sounds.masterEnabled = false;
    expect(testCue(state, 0)).toMatchObject({ sounds: [], voice: null });
  });
});
