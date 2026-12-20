import { describe, expect, it } from 'vitest';
import { projectSession, reduce, type AppState, type TimerConfig } from '../../src/core';
import { playEffects, rule, singleConfig, testState } from '../helpers';

const second = 1000;
const minute = 60 * second;

function enableVoice(config: TimerConfig): TimerConfig {
  config.sounds.voiceEnabled = true;
  return config;
}

function start(config: TimerConfig, at: number, patch?: (state: AppState) => void) {
  return reduce(testState(config, patch), { type: 'START' }, at);
}

function warning(durationMs: number): TimerConfig {
  return enableVoice(
    singleConfig(durationMs, [rule({ id: 'five', type: 'absolute_remaining', value: 5 * minute })]),
  );
}

describe('delayed alerts', () => {
  it('plays a 5-minute warning 20 seconds late and speaks the time left now', () => {
    const started = start(warning(10 * minute), 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 5 * minute + 20 * second);
    const play = playEffects(late);
    expect(play).toHaveLength(1);
    expect(play[0]?.sounds).toEqual(['chime']);
    expect(play[0]?.voice).toBe('4 minutes 40 seconds remaining.');
    expect(late.state.session?.phase).toBe('running');
    const again = reduce(late.state, { type: 'RECONCILE' }, 5 * minute + 21 * second);
    expect(playEffects(again)).toEqual([]);
  });

  it('uses the same 20-second warning in Battery saver and speaks Spanish from the clock', () => {
    const started = start(warning(10 * minute), 0, (state) => {
      state.prefs.backgroundPrecision = 'saver';
      state.prefs.speechLanguage = 'es';
    });
    const late = reduce(started.state, { type: 'RECONCILE' }, 5 * minute + 20 * second);
    expect(playEffects(late)[0]?.voice).toBe('Quedan 4 minutos 40 segundos.');
    expect(playEffects(late)[0]?.sounds).toEqual(['chime']);
  });

  it('treats a Precise-mode warning 21 seconds late as missed', () => {
    const started = start(warning(10 * minute), 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 5 * minute + 21 * second);
    expect(playEffects(late)).toEqual([]);
    expect(late.state.session?.phase).toBe('running');
    expect(late.state.session?.recentEvents).toContainEqual(
      expect.objectContaining({ message: '5 minutes remaining.', played: false }),
    );
  });

  it('still plays an ordinary Battery saver alert 45 seconds late, with the current time', () => {
    const started = start(warning(10 * minute), 0, (state) => {
      state.prefs.backgroundPrecision = 'saver';
    });
    const late = reduce(started.state, { type: 'RECONCILE' }, 5 * minute + 45 * second);
    expect(playEffects(late)[0]?.voice).toBe('4 minutes 15 seconds remaining.');
    const precise = start(warning(10 * minute), 0);
    const missed = reduce(precise.state, { type: 'RECONCILE' }, 5 * minute + 45 * second);
    expect(playEffects(missed)).toEqual([]);
  });

  it('treats an ordinary Battery saver alert 61 seconds late as missed', () => {
    const started = start(warning(10 * minute), 0, (state) => {
      state.prefs.backgroundPrecision = 'saver';
    });
    const late = reduce(started.state, { type: 'RECONCILE' }, 5 * minute + 61 * second);
    expect(playEffects(late)).toEqual([]);
    expect(late.state.session?.recentEvents).toContainEqual(
      expect.objectContaining({ message: '5 minutes remaining.', played: false }),
    );
  });

  it('plays only the latest ordinary alert when several are overdue', () => {
    const config = enableVoice(
      singleConfig(10 * minute, [
        rule({ id: 'early', type: 'elapsed', value: 100 * second }),
        rule({ id: 'later', type: 'elapsed', value: 110 * second }),
      ]),
    );
    const started = start(config, 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 115 * second);
    const play = playEffects(late);
    expect(play).toHaveLength(1);
    expect(play[0]?.sounds).toEqual(['chime']);
    expect(play[0]?.voice).toBe('1 minute 55 seconds elapsed.');
    expect(late.state.session?.recentEvents).toContainEqual(
      expect.objectContaining({ message: '1 minute 40 seconds elapsed.', played: false }),
    );
    expect(late.state.session?.fired.filter((key) => key.includes('early'))).toHaveLength(1);
    expect(late.state.session?.fired.filter((key) => key.includes('later'))).toHaveLength(1);
  });

  it('lets an interval completion outrank a later alert that is also inside the window', () => {
    const config = singleConfig(2 * minute, [
      rule({ id: 'ten', type: 'elapsed', value: 10 * second, soundId: 'chime' }),
    ]);
    config.splitEnabled = true;
    config.intervalMode = 'manual';
    config.transitionMs = 0;
    config.intervals = [
      { id: 'a', name: 'First', durationMs: minute },
      { id: 'b', name: 'Second', durationMs: minute },
    ];
    const started = start(config, 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 75 * second);
    expect(playEffects(late).map((effect) => effect.sounds)).toEqual([['bell']]);
    expect(late.state.session?.intervalIndex).toBe(1);
    expect(late.state.session?.phase).toBe('running');
  });

  it('prefers session completion over an earlier warning and does not replay it', () => {
    const config = enableVoice(
      singleConfig(10 * second, [rule({ id: 'half', type: 'percent_remaining', value: 50 })]),
    );
    const started = start(config, 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 12 * second);
    expect(playEffects(late).map((effect) => effect.sounds)).toEqual([['success']]);
    expect(playEffects(late)[0]?.voice).toBe('Session completed.');
    expect(late.state.session?.recentEvents).toContainEqual(
      expect.objectContaining({ message: '5 seconds remaining.', played: false }),
    );
    expect(playEffects(reduce(late.state, { type: 'RECONCILE' }, 13 * second))).toEqual([]);
  });

  it('plays only the Battery saver completion after a 40-second suspension', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    const started = start(config, 0, (state) => {
      state.prefs.backgroundPrecision = 'saver';
      state.prefs.notificationsEnabled = true;
    });
    const late = reduce(started.state, { type: 'RECONCILE' }, 50 * second);
    expect(late.state.session?.phase).toBe('completed');
    expect(playEffects(late).map((effect) => effect.sounds)).toEqual([['success']]);
    expect(late.effects.some((effect) => effect.type === 'notify')).toBe(false);
  });

  it('marks a long suspension complete without replaying the stack', () => {
    for (const precision of ['precise', 'saver'] as const) {
      const config = singleConfig(10 * second, [
        rule({ id: 'half', type: 'percent_remaining', value: 50 }),
      ]);
      const started = start(config, 0, (state) => {
        state.prefs.backgroundPrecision = precision;
        state.prefs.notificationsEnabled = true;
      });
      const late = reduce(started.state, { type: 'RECONCILE' }, 130 * second);
      expect(late.state.session?.phase).toBe('completed');
      expect(late.state.session?.endedAt).toBe(10 * second);
      expect(playEffects(late)).toEqual([]);
      expect(
        late.effects.some(
          (effect) => effect.type === 'notify' && effect.message.includes('suspended'),
        ),
      ).toBe(true);
      expect(playEffects(reduce(late.state, { type: 'RECONCILE' }, 140 * second))).toEqual([]);
    }
  });

  it('speaks the current break second when the boundary cue is a little late', () => {
    const config = enableVoice(singleConfig(20 * second, []));
    config.splitEnabled = true;
    config.intervalMode = 'manual';
    config.transitionMs = 5 * second;
    config.intervals = [
      { id: 'a', name: 'Work', durationMs: 10 * second },
      { id: 'b', name: 'Rest', durationMs: 10 * second },
    ];
    const started = start(config, 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 12 * second + 400);
    const play = playEffects(late);
    expect(play).toHaveLength(1);
    expect(play[0]?.voice).toBe('3');
    expect(play[0]?.sounds).toEqual(['bell', 'pop']);
    expect(late.state.session?.phase).toBe('transitioning');
    expect(playEffects(reduce(late.state, { type: 'RECONCILE' }, 12 * second + 500))).toEqual([]);
  });
});

describe('rapid pause and resume', () => {
  it('keeps the remaining time through a burst of pause and resume', () => {
    const config = singleConfig(minute, []);
    let state = start(config, 0).state;
    state = reduce(state, { type: 'RECONCILE' }, 10 * second).state;
    for (let i = 0; i < 8; i += 1) {
      const at = 10 * second;
      const paused = reduce(state, { type: 'PAUSE' }, at);
      expect(paused.error).toBeNull();
      expect(playEffects(paused)).toEqual([]);
      const resumed = reduce(paused.state, { type: 'RESUME' }, at);
      expect(resumed.error).toBeNull();
      expect(playEffects(resumed)).toEqual([]);
      state = resumed.state;
    }
    expect(state.session?.phase).toBe('running');
    expect(projectSession(state, 10 * second).primaryRemainingMs).toBe(50 * second);
    const finished = reduce(state, { type: 'RECONCILE' }, 10 * second + 50 * second);
    expect(finished.state.session?.phase).toBe('completed');
    expect(playEffects(finished).map((effect) => effect.sounds)).toEqual([['success']]);
  });
});
