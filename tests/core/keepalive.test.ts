import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  hydrate,
  reduce,
  type ArmEffect,
  type Preferences,
} from '../../src/core';
import { singleConfig, testState } from '../helpers';

describe('keepalive preferences', () => {
  it('starts new installs on the quiet tone at 25 percent', () => {
    expect(createInitialState().prefs).toMatchObject({
      keepaliveSound: 'silent',
      keepaliveVolume: 0.25,
    });
  });

  it('fills the focus fields when an older save does not have them', () => {
    const restored = hydrate({
      prefs: { theme: 'dark', backgroundPrecision: 'saver', notificationsEnabled: true },
    });
    expect(restored.prefs.theme).toBe('dark');
    expect(restored.prefs.backgroundPrecision).toBe('saver');
    expect(restored.prefs.keepaliveSound).toBe('silent');
    expect(restored.prefs.keepaliveVolume).toBe(0.25);
    expect(restored.prefs.notificationsEnabled).toBe(true);
  });

  it('keeps a known focus sound and clamps the volume', () => {
    const restored = hydrate({
      prefs: { keepaliveSound: 'brown', keepaliveVolume: 1.4 },
    });
    expect(restored.prefs.keepaliveSound).toBe('brown');
    expect(restored.prefs.keepaliveVolume).toBe(1);
    const quiet = hydrate({ prefs: { keepaliveSound: 'pink', keepaliveVolume: -0.2 } });
    expect(quiet.prefs.keepaliveSound).toBe('pink');
    expect(quiet.prefs.keepaliveVolume).toBe(0);
  });

  it('drops an unknown focus sound and a volume that is not a number', () => {
    const restored = hydrate({
      prefs: { keepaliveSound: 'white', keepaliveVolume: 'loud' },
    });
    expect(restored.prefs.keepaliveSound).toBe('silent');
    expect(restored.prefs.keepaliveVolume).toBe(0.25);
  });

  it('sanitizes a preference update before the running timer uses it', () => {
    const started = reduce(testState(singleConfig(60_000, [])), { type: 'START' }, 1_000);
    const prefs = {
      ...started.state.prefs,
      keepaliveSound: 'tape',
      keepaliveVolume: Number.NaN,
    } as unknown as Preferences;
    const updated = reduce(started.state, { type: 'SET_PREFS', prefs }, 1_500);
    expect(updated.state.prefs.keepaliveSound).toBe('silent');
    expect(updated.state.prefs.keepaliveVolume).toBe(0.25);
    expect(armOf(updated.effects)).toMatchObject({
      keepalive: true,
      keepaliveSound: 'silent',
      keepaliveVolume: 0.25,
    });
  });
});

describe('keepalive lifecycle', () => {
  it('plays brown noise only while a precise session is running or between intervals', () => {
    const config = singleConfig(10_000, [], {
      splitEnabled: true,
      transitionMs: 5_000,
      intervals: [
        { id: 'a', name: 'A', durationMs: 5_000 },
        { id: 'b', name: 'B', durationMs: 5_000 },
      ],
    });
    let state = testState(config, (current) => {
      current.prefs.keepaliveSound = 'brown';
      current.prefs.keepaliveVolume = 0.4;
    });
    const started = reduce(state, { type: 'START' }, 1_000);
    expect(armOf(started.effects)).toMatchObject({
      keepalive: true,
      keepaliveSound: 'brown',
      keepaliveVolume: 0.4,
    });

    const between = reduce(started.state, { type: 'SKIP' }, 2_000);
    expect(between.state.session?.phase).toBe('transitioning');
    expect(armOf(between.effects).keepalive).toBe(true);

    const paused = reduce(between.state, { type: 'PAUSE' }, 3_000);
    expect(paused.state.session?.phase).toBe('paused');
    expect(armOf(paused.effects)).toMatchObject({
      keepalive: false,
      keepaliveSound: 'brown',
      keepaliveVolume: 0.4,
    });

    const resumed = reduce(paused.state, { type: 'RESUME' }, 4_000);
    expect(resumed.state.session?.phase).toBe('transitioning');
    expect(armOf(resumed.effects).keepalive).toBe(true);

    const stopped = reduce(resumed.state, { type: 'CANCEL' }, 5_000);
    expect(stopped.state.session?.phase).toBe('completed');
    expect(armOf(stopped.effects).keepalive).toBe(false);
    state = stopped.state;
  });

  it('stops the loop when the session finishes on its own', () => {
    let state = testState(singleConfig(5_000, []), (current) => {
      current.prefs.keepaliveSound = 'pink';
      current.prefs.keepaliveVolume = 0.3;
    });
    const started = reduce(state, { type: 'START' }, 10_000);
    const finished = reduce(started.state, { type: 'RECONCILE' }, 15_000);
    expect(finished.state.session?.phase).toBe('completed');
    expect(armOf(finished.effects)).toMatchObject({
      keepalive: false,
      keepaliveSound: 'pink',
      keepaliveVolume: 0.3,
    });
    state = finished.state;
  });

  it('remembers pink noise in battery saver without keeping the loop running', () => {
    const state = testState(singleConfig(60_000, []), (current) => {
      current.prefs.backgroundPrecision = 'saver';
      current.prefs.keepaliveSound = 'pink';
      current.prefs.keepaliveVolume = 0.25;
    });
    const started = reduce(state, { type: 'START' }, 0);
    expect(armOf(started.effects)).toMatchObject({
      keepalive: false,
      keepaliveSound: 'pink',
      keepaliveVolume: 0.25,
    });
  });
});

function armOf(effects: readonly { type: string }[]): ArmEffect {
  const found = effects.find((effect): effect is ArmEffect => effect.type === 'arm');
  if (!found) throw new Error('missing arm effect');
  return found;
}
