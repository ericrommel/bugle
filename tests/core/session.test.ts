import { describe, expect, it } from 'vitest';
import {
  badgeClearAt,
  describeBadge,
  hydrate,
  nextDeadlineAt,
  occurrencesForSegment,
  projectSession,
  reduce,
  ruleLogMessage,
  rulePhrase,
} from '../../src/core';
import { LIMITS } from '../../src/core/limits';
import { playEffects, rule, run, singleConfig, testState } from '../helpers';

const second = 1000;

describe('single-session timers', () => {
  it('plays a percentage alert once and then completes', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    const { state, plays, seenAt } = run(config, 0, 10 * second, 250);
    expect(state.session?.phase).toBe('completed');
    expect(seenAt).toEqual([0, 5 * second, 10 * second]);
    expect(plays.map((play) => play.sounds)).toEqual([['pop'], ['chime'], ['success']]);
    expect(plays[2]?.voice).toBeNull();
  });

  it('does not emit the same alert again on later ticks or a repeated reconcile', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    const first = run(config, 0, 10 * second, 250);
    const again = reduce(first.state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(again)).toEqual([]);
    expect(again.state.session?.fired.length).toBe(first.state.session?.fired.length);
  });

  it('speaks the remaining time for a percent alert', () => {
    const config = singleConfig(
      10 * second,
      [rule({ id: 'half', type: 'percent_remaining', value: 50 })],
      {
        sounds: {
          ...singleConfig(1, []).sounds,
          voiceEnabled: true,
        },
      },
    );
    const { state, plays } = run(config, 0, 10 * second, 500);
    expect(plays[0]?.voice).toBe('Session started. 10 seconds.');
    expect(plays[0]?.sounds).toEqual(['pop']);
    expect(plays.find((play) => play.voice === '5 seconds remaining.')?.sounds).toEqual(['chime']);
    expect(
      state.session?.recentEvents.some((entry) => entry.message === '5 seconds remaining.'),
    ).toBe(true);
    expect(plays.at(-1)?.voice).toBe('Session completed.');
  });

  it('turns a percent rule into the time left, including an odd split', () => {
    const twenty = rule({ id: 'p', type: 'percent_remaining', value: 20 });
    const tenMinutes = 10 * 60 * second;
    const atTwenty = Math.round((tenMinutes * 80) / 100);
    expect(rulePhrase(twenty, atTwenty, tenMinutes, 'interval')).toBe('2 minutes remaining.');
    expect(ruleLogMessage(twenty, atTwenty, tenMinutes, 'interval')).toBe('2 minutes remaining.');

    const quarter = rule({ id: 'q', type: 'percent_remaining', value: 25 });
    const sixMinutes = 6 * 60 * second;
    const atQuarter = Math.round((sixMinutes * 75) / 100);
    expect(rulePhrase(quarter, atQuarter, sixMinutes, 'interval')).toBe(
      '1 minute 30 seconds remaining.',
    );

    const done = rule({ id: 'z', type: 'percent_remaining', value: 0 });
    expect(rulePhrase(done, tenMinutes, tenMinutes, 'interval')).toBe('Interval completed.');
    expect(rulePhrase(done, tenMinutes, tenMinutes, 'session')).toBe('Session completed.');
  });

  it('plays absolute, elapsed, and recurring alerts on the session clock', () => {
    const absolute = run(
      singleConfig(10 * second, [
        rule({ id: 'abs', type: 'absolute_remaining', value: 3 * second }),
      ]),
      0,
      10 * second,
      250,
    );
    expect(absolute.seenAt[0]).toBe(0);
    expect(absolute.seenAt.filter((time) => time === 7 * second)).toEqual([7 * second]);

    const elapsed = run(
      singleConfig(10 * second, [rule({ id: 'go', type: 'elapsed', value: 4 * second })]),
      0,
      10 * second,
      250,
    );
    expect(elapsed.seenAt[0]).toBe(0);
    expect(elapsed.seenAt.filter((time) => time === 4 * second)).toEqual([4 * second]);

    const recurring = run(
      singleConfig(20 * second, [rule({ id: 'every', type: 'recurring', value: 5 * second })]),
      0,
      20 * second,
      250,
    );
    expect(recurring.seenAt[0]).toBe(0);
    expect(recurring.seenAt.filter((time) => time > 0).slice(0, 3)).toEqual([
      5 * second,
      10 * second,
      15 * second,
    ]);
    expect(recurring.state.session?.fired.some((key) => key.includes('every'))).toBe(true);
  });

  it('plays one sound when several rules land at the same moment', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50, soundId: 'chime' }),
      rule({ id: 'abs', type: 'absolute_remaining', value: 5 * second, soundId: 'ding' }),
    ]);
    const { plays } = run(config, 0, 10 * second, 250);
    const midpoint = plays.find(
      (play) => play.sounds.includes('chime') || play.sounds.includes('ding'),
    );
    expect(plays[0]?.sounds).toEqual(['pop']);
    expect(midpoint?.sounds).toHaveLength(1);
  });

  it('uses the session-complete sound at the end instead of stacking the 0% alert', () => {
    const config = singleConfig(8 * second, [
      rule({ id: 'done', type: 'percent_remaining', value: 0, soundId: 'alarm' }),
    ]);
    const { plays } = run(config, 0, 8 * second, 250);
    expect(plays.map((play) => play.sounds)).toEqual([['pop'], ['success']]);
  });

  it('falls back to the 0% sound when the session-complete sound is disabled', () => {
    const config = singleConfig(8 * second, [
      rule({ id: 'done', type: 'percent_remaining', value: 0, soundId: 'alarm' }),
    ]);
    config.sounds.sessionCompleteEnabled = false;
    const { plays } = run(config, 0, 8 * second, 250);
    expect(plays.map((play) => play.sounds)).toEqual([['pop'], ['alarm']]);
  });
});

describe('session start announcement', () => {
  it('plays the configured sound and says that the session started', () => {
    const config = singleConfig(60 * second, []);
    config.sounds.voiceEnabled = true;
    config.sounds.sessionStartSoundId = 'ding';
    const started = reduce(testState(config), { type: 'START' }, 0);
    const play = playEffects(started)[0];
    expect(play?.sounds).toEqual(['ding']);
    expect(play?.voice).toBe('Session started. 1 minute.');
    expect(started.state.session?.fired).toContain('session-start');

    const again = reduce(started.state, { type: 'RECONCILE' }, second);
    expect(playEffects(again)).toEqual([]);
  });

  it('follows the sound and speech switches on their own', () => {
    const voiceOnly = singleConfig(60 * second, []);
    voiceOnly.sounds.masterEnabled = false;
    voiceOnly.sounds.voiceEnabled = true;
    const spoken = playEffects(reduce(testState(voiceOnly), { type: 'START' }, 0))[0];
    expect(spoken?.sounds).toEqual([]);
    expect(spoken?.voice).toBe('Session started. 1 minute.');

    const startOff = singleConfig(60 * second, []);
    startOff.sounds.sessionStartEnabled = false;
    startOff.sounds.voiceEnabled = true;
    const spokenWithoutChime = playEffects(reduce(testState(startOff), { type: 'START' }, 0))[0];
    expect(spokenWithoutChime?.sounds).toEqual([]);
    expect(spokenWithoutChime?.voice).toBe('Session started. 1 minute.');

    const chimeOnly = singleConfig(60 * second, []);
    chimeOnly.sounds.voiceEnabled = false;
    const chimed = playEffects(reduce(testState(chimeOnly), { type: 'START' }, 0))[0];
    expect(chimed?.sounds).toEqual(['pop']);
    expect(chimed?.voice).toBeNull();

    const quiet = singleConfig(60 * second, []);
    quiet.sounds.masterEnabled = false;
    quiet.sounds.voiceEnabled = false;
    expect(playEffects(reduce(testState(quiet), { type: 'START' }, 0))).toEqual([]);

    const chimeOff = singleConfig(60 * second, []);
    chimeOff.sounds.sessionStartEnabled = false;
    chimeOff.sounds.voiceEnabled = false;
    expect(playEffects(reduce(testState(chimeOff), { type: 'START' }, 0))).toEqual([]);
  });

  it('names the first part when the session is split', () => {
    const config = singleConfig(10 * second, []);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: 'Warm-up', durationMs: 5 * second },
      { id: 'b', name: 'Work', durationMs: 5 * second },
    ];
    config.sounds.voiceEnabled = true;
    const play = playEffects(reduce(testState(config), { type: 'START' }, 0))[0];
    expect(play?.sounds).toEqual(['pop']);
    expect(play?.voice).toBe('Session started. Warm-up, 5 seconds.');
  });

  it('plays the start cue again after a restart and prefers it over a rule at the same instant', () => {
    const config = singleConfig(60 * second, [
      rule({ id: 'go', type: 'elapsed', value: 0, soundId: 'alarm' }),
    ]);
    config.sounds.voiceEnabled = true;
    const started = reduce(testState(config), { type: 'START' }, 0);
    expect(playEffects(started)[0]?.sounds).toEqual(['pop']);
    expect(playEffects(started)[0]?.voice).toBe('Session started. 1 minute.');

    const restarted = reduce(started.state, { type: 'RESTART' }, 10 * second);
    expect(playEffects(restarted)[0]?.sounds).toEqual(['pop']);
    expect(playEffects(restarted)[0]?.voice).toBe('Session started. 1 minute.');
    expect(restarted.state.session?.id).not.toBe(started.state.session?.id);
  });

  it('turns the start sound on when an older save has no setting for it', () => {
    const stored = JSON.parse(JSON.stringify(testState(singleConfig(60 * second, [])))) as {
      draft: { sounds: Record<string, unknown> };
    };
    delete stored.draft.sounds.sessionStartSoundId;
    delete stored.draft.sounds.sessionStartEnabled;
    delete stored.draft.sounds.sessionPauseEnabled;
    delete stored.draft.sounds.sessionPauseVoiceEnabled;
    delete stored.draft.sounds.sessionStartVoiceEnabled;
    const restored = hydrate(stored);
    // A save without this setting gets today's default: the Bugle start call.
    expect(restored.draft.sounds.sessionStartSoundId).toBe('bugle-start');
    expect(restored.draft.sounds.sessionStartEnabled).toBe(true);
    expect(restored.draft.sounds.sessionStartVoiceEnabled).toBe(true);
    expect(restored.draft.sounds.sessionPauseEnabled).toBe(false);
    expect(restored.draft.sounds.sessionPauseVoiceEnabled).toBe(false);
  });
});

describe('pause and resume announcements', () => {
  it('stays quiet on pause and resume unless those events are turned on', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    config.sounds.voiceEnabled = true;
    const started = reduce(testState(config), { type: 'START' }, 0);
    const paused = reduce(started.state, { type: 'PAUSE' }, 5 * second);
    expect(playEffects(paused)).toEqual([]);
    expect(paused.effects.some((effect) => effect.type === 'silence')).toBe(true);
    expect(paused.state.session?.phase).toBe('paused');
    expect(paused.state.session?.fired.some((key) => key.includes('half'))).toBe(false);

    const resumed = reduce(paused.state, { type: 'RESUME' }, 5 * second);
    expect(playEffects(resumed).some((play) => play.voice === 'Session resumed.')).toBe(false);
    expect(playEffects(resumed).some((play) => play.sounds.includes('chime'))).toBe(true);
  });

  it('plays the pause and resume lines that were turned on', () => {
    const config = singleConfig(60 * second, []);
    config.sounds.voiceEnabled = true;
    config.sounds.sessionPauseEnabled = true;
    config.sounds.sessionPauseVoiceEnabled = true;
    config.sounds.sessionPauseSoundId = 'soft';
    config.sounds.sessionResumeEnabled = true;
    config.sounds.sessionResumeVoiceEnabled = false;
    config.sounds.sessionResumeSoundId = 'ding';
    const started = reduce(testState(config), { type: 'START' }, 0);
    const paused = reduce(started.state, { type: 'PAUSE' }, 2 * second);
    expect(playEffects(paused)[0]?.sounds).toEqual(['soft']);
    expect(playEffects(paused)[0]?.voice).toBe('Session paused.');
    expect(paused.effects.some((effect) => effect.type === 'silence')).toBe(false);

    const speechOnly = singleConfig(60 * second, []);
    speechOnly.sounds.masterEnabled = false;
    speechOnly.sounds.voiceEnabled = true;
    speechOnly.sounds.sessionPauseVoiceEnabled = true;
    const spoken = reduce(
      reduce(testState(speechOnly), { type: 'START' }, 0).state,
      { type: 'PAUSE' },
      second,
    );
    expect(playEffects(spoken)[0]?.sounds).toEqual([]);
    expect(playEffects(spoken)[0]?.voice).toBe('Session paused.');

    const resumed = reduce(paused.state, { type: 'RESUME' }, 3 * second);
    expect(playEffects(resumed)[0]?.sounds).toEqual(['ding']);
    expect(playEffects(resumed)[0]?.voice).toBeNull();
  });

  it('lets speech for one event stay off while the others speak', () => {
    const config = singleConfig(60 * second, []);
    config.sounds.voiceEnabled = true;
    config.sounds.sessionStartVoiceEnabled = false;
    config.sounds.sessionCompleteVoiceEnabled = false;
    const started = reduce(testState(config), { type: 'START' }, 0);
    expect(playEffects(started)[0]?.sounds).toEqual(['pop']);
    expect(playEffects(started)[0]?.voice).toBeNull();
    const stopped = reduce(started.state, { type: 'CANCEL' }, second);
    expect(playEffects(stopped)[0]?.sounds).toEqual(['success']);
    expect(playEffects(stopped)[0]?.voice).toBeNull();
  });
});

describe('intervals and transitions', () => {
  it('divides a session into equal intervals and alerts inside each one', () => {
    const config = singleConfig(20 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    config.splitEnabled = true;
    config.intervalMode = 'equal';
    config.intervals = [
      { id: 'a', name: 'First', durationMs: 10 * second },
      { id: 'b', name: 'Second', durationMs: 10 * second },
    ];
    config.transitionMs = 0;
    const { state, seenAt } = run(config, 0, 20 * second, 250);
    expect(seenAt).toEqual([0, 5 * second, 10 * second, 15 * second, 20 * second]);
    expect(state.session?.phase).toBe('completed');
    expect(state.session?.completedWorkMs).toBe(20 * second);
  });

  it('keeps unequal intervals and fires interval-specific alerts only in that interval', () => {
    const config = singleConfig(20 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50, scope: 'every_interval' }),
      rule({
        id: 'late',
        type: 'absolute_remaining',
        value: 2 * second,
        scope: 'interval',
        intervalId: 'b',
        soundId: 'alarm',
      }),
    ]);
    config.splitEnabled = true;
    config.intervalMode = 'manual';
    config.intervals = [
      { id: 'a', name: 'Warm-up', durationMs: 5 * second },
      { id: 'b', name: 'Work', durationMs: 15 * second },
    ];
    const { seenAt, plays } = run(config, 0, 20 * second, 250);
    expect(seenAt).toContain(2.5 * second);
    expect(seenAt).toContain(5 * second + 7.5 * second);
    expect(seenAt).toContain(18 * second);
    expect(plays.some((play) => play.sounds[0] === 'alarm')).toBe(true);
  });

  it('adds the break between intervals without shortening the next interval', () => {
    const config = singleConfig(20 * second, []);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: '', durationMs: 10 * second },
      { id: 'b', name: '', durationMs: 10 * second },
    ];
    config.transitionMs = 5 * second;
    let state = testState(config);
    state = reduce(state, { type: 'START' }, 0).state;

    state = reduce(state, { type: 'RECONCILE' }, 10 * second).state;
    expect(state.session?.phase).toBe('transitioning');
    expect(state.session?.completedWorkMs).toBe(10 * second);
    let display = projectSession(state, 12 * second);
    expect(display.phase).toBe('transitioning');
    expect(display.primaryRemainingMs).toBe(3 * second);
    expect(display.liveStatus).toBe('Break. 3 seconds remaining.');
    expect(display.sessionRemainingMs).toBe(10 * second);

    state = reduce(state, { type: 'RECONCILE' }, 15 * second).state;
    expect(state.session?.phase).toBe('running');
    expect(state.session?.intervalIndex).toBe(1);
    display = projectSession(state, 15 * second);
    expect(display.intervalRemainingMs).toBe(10 * second);

    state = reduce(state, { type: 'RECONCILE' }, 25 * second).state;
    expect(state.session?.phase).toBe('completed');
    expect(state.session?.completedWorkMs).toBe(20 * second);
  });

  it('plays the interval sound and the transition sound together without duplicating either', () => {
    const config = singleConfig(20 * second, [
      rule({ id: 'zero', type: 'percent_remaining', value: 0, soundId: 'alarm' }),
    ]);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: 'Round', durationMs: 10 * second },
      { id: 'b', name: '', durationMs: 10 * second },
    ];
    config.transitionMs = 5 * second;
    const crossed = reduce(testState(config), { type: 'START' }, 0);
    const atBoundary = reduce(crossed.state, { type: 'RECONCILE' }, 10 * second);
    const play = playEffects(atBoundary)[0];
    expect(play?.sounds).toEqual(['bell', 'pop']);
    expect(play?.voice).toBeNull();
  });

  it('counts a short break in step with the clock and names the next part when it starts', () => {
    const config = voicedParts(5 * second);
    config.rules = [rule({ id: 'zero', type: 'percent_remaining', value: 0, soundId: 'alarm' })];
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    const boundary = reduce(state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(boundary)[0]?.sounds).toEqual(['bell', 'pop']);
    expect(playEffects(boundary)[0]?.voice).toBe('5');
    expect(
      boundary.state.session?.recentEvents.some((entry) => /starts in/i.test(entry.message)),
    ).toBe(false);
    expect(boundary.state.session?.recentEvents.map((entry) => entry.message)).toContain(
      'Work completed.',
    );
    const session = boundary.state.session;
    expect(session).toBeTruthy();
    if (session) {
      expect(
        nextDeadlineAt(session, 10 * second, (current) =>
          occurrencesForSegment(current, boundary.state.prefs),
        ),
      ).toBe(11 * second);
    }

    state = boundary.state;
    const voices: Array<string | null | undefined> = [];
    for (const now of [11, 12, 13, 14].map((tick) => tick * second)) {
      const step = reduce(state, { type: 'RECONCILE' }, now);
      state = step.state;
      voices.push(playEffects(step)[0]?.voice);
      expect(playEffects(step)[0]?.sounds ?? []).toEqual([]);
    }
    expect(voices).toEqual(['4', '3', '2', '1']);

    const next = reduce(state, { type: 'RECONCILE' }, 15 * second);
    expect(next.state.session?.phase).toBe('running');
    expect(next.state.session?.intervalIndex).toBe(1);
    expect(playEffects(next)[0]?.voice).toBe('Rest.');
  });

  it('counts only the last five seconds of a longer break', () => {
    const config = voicedParts(30 * second);
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    const boundary = reduce(state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(boundary)[0]?.sounds).toEqual(['bell', 'pop']);
    expect(playEffects(boundary)[0]?.voice).toBe('Break.');

    const mid = reduce(boundary.state, { type: 'RECONCILE' }, 20 * second);
    expect(playEffects(mid)).toEqual([]);

    state = mid.state;
    const voices: string[] = [];
    for (let tick = 21; tick <= 40; tick += 1) {
      const step = reduce(state, { type: 'RECONCILE' }, tick * second);
      state = step.state;
      const voice = playEffects(step)[0]?.voice;
      if (voice) voices.push(voice);
    }
    expect(voices).toEqual(['5', '4', '3', '2', '1', 'Rest.']);
  });

  it('speaks the current countdown second after a gap, not the ones already missed', () => {
    const config = voicedParts(5 * second);
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    state = reduce(state, { type: 'RECONCILE' }, 10 * second).state;
    const inside = reduce(state, { type: 'RECONCILE' }, 13 * second);
    expect(playEffects(inside).map((play) => play.voice)).toEqual(['2']);

    const finished = reduce(inside.state, { type: 'RECONCILE' }, 15 * second);
    expect(playEffects(finished).map((play) => play.voice)).toEqual(['Rest.']);
  });

  it('keeps the break chimes and skips the countdown when speech is off', () => {
    const config = voicedParts(5 * second);
    config.sounds.voiceEnabled = false;
    const started = reduce(testState(config), { type: 'START' }, 0).state;
    const boundary = reduce(started, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(boundary)[0]?.sounds).toEqual(['bell', 'pop']);
    expect(playEffects(boundary)[0]?.voice).toBeNull();
    const during = reduce(boundary.state, { type: 'RECONCILE' }, 13 * second);
    expect(playEffects(during)).toEqual([]);

    const flagsOff = voicedParts(5 * second);
    flagsOff.sounds.intervalCompleteVoiceEnabled = false;
    flagsOff.sounds.transitionVoiceEnabled = false;
    const quietBoundary = reduce(
      reduce(testState(flagsOff), { type: 'START' }, 0).state,
      { type: 'RECONCILE' },
      10 * second,
    );
    expect(playEffects(quietBoundary)[0]?.sounds).toEqual(['bell', 'pop']);
    expect(playEffects(quietBoundary)[0]?.voice).toBeNull();
    expect(playEffects(reduce(quietBoundary.state, { type: 'RECONCILE' }, 13 * second))).toEqual(
      [],
    );
  });

  it('evaluates a session-wide alert on total work time, not on each interval', () => {
    const config = singleConfig(20 * second, [
      rule({ id: 'mark', type: 'elapsed', value: 15 * second, scope: 'session', soundId: 'ding' }),
    ]);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: '', durationMs: 10 * second },
      { id: 'b', name: '', durationMs: 10 * second },
    ];
    const { seenAt } = run(config, 0, 20 * second, 250);
    expect(seenAt.filter((time) => time === 15 * second)).toEqual([15 * second]);
    expect(seenAt).not.toContain(5 * second);
  });
});

describe('pause, resume, skip, restart, and cancel', () => {
  it('freezes remaining time and does not replay an alert after resume', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    let state = testState(config);
    state = reduce(state, { type: 'START' }, 0).state;
    state = reduce(state, { type: 'RECONCILE' }, 6 * second).state;
    const paused = reduce(state, { type: 'PAUSE' }, 7 * second);
    expect(paused.error).toBeNull();
    expect(paused.state.session?.phase).toBe('paused');
    expect(paused.state.session?.elapsedMs).toBe(7 * second);

    const whilePaused = reduce(paused.state, { type: 'RECONCILE' }, 30 * second);
    expect(playEffects(whilePaused)).toEqual([]);
    expect(whilePaused.state.session?.elapsedMs).toBe(7 * second);

    const resumed = reduce(whilePaused.state, { type: 'RESUME' }, 30 * second);
    const later = reduce(resumed.state, { type: 'RECONCILE' }, 31 * second);
    expect(playEffects(later)).toEqual([]);
    expect(later.state.session?.phase).toBe('running');
    const display = projectSession(later.state, 31 * second);
    expect(display.primaryRemainingMs).toBe(2 * second);
  });

  it('pauses during a transition and resumes the break with time left', () => {
    const config = singleConfig(20 * second, []);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: '', durationMs: 10 * second },
      { id: 'b', name: '', durationMs: 10 * second },
    ];
    config.transitionMs = 5 * second;
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    state = reduce(state, { type: 'RECONCILE' }, 12 * second).state;
    state = reduce(state, { type: 'PAUSE' }, 12 * second).state;
    expect(state.session?.phase).toBe('paused');
    expect(state.session?.segmentKind).toBe('transition');
    expect(state.session?.elapsedMs).toBe(2 * second);
    state = reduce(state, { type: 'RESUME' }, 40 * second).state;
    state = reduce(state, { type: 'RECONCILE' }, 43 * second).state;
    expect(state.session?.phase).toBe('running');
    expect(state.session?.intervalIndex).toBe(1);
  });

  it('skips to the next interval, drops alerts that were not reached, and can finish early', () => {
    const config = singleConfig(20 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: 'A', durationMs: 10 * second },
      { id: 'b', name: 'B', durationMs: 10 * second },
    ];
    config.transitionMs = 5 * second;
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    const skipped = reduce(state, { type: 'SKIP' }, 3 * second);
    expect(skipped.state.session?.phase).toBe('transitioning');
    expect(skipped.state.session?.fired.some((key) => key.includes('half'))).toBe(true);
    expect(playEffects(skipped)[0]?.sounds).toEqual(['bell', 'pop']);

    state = reduce(skipped.state, { type: 'RECONCILE' }, 8 * second).state;
    expect(state.session?.intervalIndex).toBe(1);
    if (state.session) state.session.config.sounds.voiceEnabled = true;
    const finished = reduce(state, { type: 'SKIP' }, 9 * second);
    expect(finished.state.session?.phase).toBe('completed');
    expect(finished.state.session?.endReason).toBe('skipped');
    expect(playEffects(finished)[0]?.sounds).toEqual(['success']);
    expect(playEffects(finished)[0]?.voice).toBe('Session skipped.');
  });

  it('restarts from the beginning and cancel clears the session', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    let state = reduce(testState(config), { type: 'START' }, 0).state;
    state = reduce(state, { type: 'RECONCILE' }, 6 * second).state;
    const restarted = reduce(state, { type: 'RESTART' }, 6 * second);
    expect(restarted.state.session?.elapsedMs).toBe(0);
    expect(restarted.state.session?.fired).toEqual(['session-start']);
    expect(restarted.state.session?.id).not.toBe(state.session?.id);

    state = reduce(
      restarted.state,
      { type: 'SET_DRAFT', draft: singleConfig(99 * second, []) },
      7 * second,
    ).state;
    expect(state.session?.config.totalDurationMs).toBe(10 * second);

    if (state.session) state.session.config.sounds.voiceEnabled = true;
    const cancelled = reduce(state, { type: 'CANCEL' }, 7 * second);
    expect(cancelled.state.session?.phase).toBe('completed');
    expect(cancelled.state.session?.endReason).toBe('completed');
    expect(playEffects(cancelled)[0]?.sounds).toEqual(['success']);
    expect(playEffects(cancelled)[0]?.voice).toBe('Session completed.');
    expect(cancelled.state.session?.endedAt).toBe(7 * second);
    expect(describeBadge(cancelled.state, 7 * second).text).toBe('Done');
    expect(describeBadge(cancelled.state, 7 * second + LIMITS.doneBadgeMs).text).toBe('');
    expect(playEffects(cancelled).some((effect) => effect.sounds.includes('chime'))).toBe(false);
  });

  it('refuses to start an invalid configuration or a second session', () => {
    const bad = reduce(testState(singleConfig(0, [])), { type: 'START' }, 0);
    expect(bad.error).toMatch(/at least 1 second/i);
    expect(bad.state.session).toBeNull();

    const running = reduce(testState(singleConfig(10 * second, [])), { type: 'START' }, 0);
    const blocked = reduce(running.state, { type: 'START' }, 1 * second);
    expect(blocked.error).toMatch(/already in progress/i);
    expect(blocked.error).toMatch(/Stop it before starting another/);
    expect(blocked.state.session?.id).toBe(running.state.session?.id);
  });
});

describe('suspension, fast-forward, and persistence', () => {
  it('catches up after a long gap without replaying every missed sound', () => {
    const config = singleConfig(10 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    const started = reduce(
      testState(config, (state) => {
        state.prefs.notificationsEnabled = true;
      }),
      { type: 'START' },
      0,
    );
    const jumped = reduce(started.state, { type: 'RECONCILE' }, 50 * second);
    expect(jumped.state.session?.phase).toBe('completed');
    expect(jumped.state.session?.endedAt).toBe(10 * second);
    expect(describeBadge(jumped.state, 50 * second).text).toBe('Done');
    expect(jumped.state.session?.fired.some((key) => key.includes('half'))).toBe(true);
    expect(jumped.state.session?.fired).toContain('session-complete');
    expect(playEffects(jumped)).toEqual([]);
    expect(jumped.effects.some((effect) => effect.type === 'notify')).toBe(true);
    const clearAt = 10 * second + LIMITS.doneBadgeMs;
    expect(badgeClearAt(jumped.state, 50 * second)).toBe(clearAt);
    expect(describeBadge(jumped.state, clearAt - 1).text).toBe('Done');
    expect(describeBadge(jumped.state, clearAt).text).toBe('');
    expect(badgeClearAt(jumped.state, clearAt)).toBeNull();
  });

  it('does not bring Done back when the session ended before the badge window', () => {
    const started = reduce(testState(singleConfig(10 * second, [])), { type: 'START' }, 0);
    const late = reduce(started.state, { type: 'RECONCILE' }, 10 * second + LIMITS.doneBadgeMs);
    expect(late.state.session?.endedAt).toBe(10 * second);
    expect(describeBadge(late.state, 10 * second + LIMITS.doneBadgeMs).text).toBe('');
  });

  it('treats a finished session saved without an end time as past the Done badge', () => {
    const started = reduce(testState(singleConfig(10 * second, [])), { type: 'START' }, 0);
    const finished = reduce(started.state, { type: 'CANCEL' }, 5 * second);
    const raw = JSON.parse(JSON.stringify(finished.state)) as { session: { endedAt?: number } };
    delete raw.session.endedAt;
    const restored = hydrate(raw);
    expect(restored.session?.endedAt).toBeNull();
    expect(describeBadge(restored, 5 * second).text).toBe('');
  });

  it('still plays a session completion that happened a few seconds ago', () => {
    const config = singleConfig(10 * second, []);
    const started = reduce(testState(config), { type: 'START' }, 0);
    const jumped = reduce(started.state, { type: 'RECONCILE' }, 12 * second);
    expect(playEffects(jumped)[0]?.sounds).toEqual(['success']);
  });

  it('restores a paused session from stored JSON and keeps the remaining time', () => {
    const config = singleConfig(30 * second, [
      rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    ]);
    let state = reduce(testState(config), { type: 'START' }, 1_000).state;
    state = reduce(state, { type: 'RECONCILE' }, 1_000 + 16 * second).state;
    state = reduce(state, { type: 'PAUSE' }, 1_000 + 18 * second).state;
    const restored = hydrate(JSON.parse(JSON.stringify(state)));
    expect(restored.session?.phase).toBe('paused');
    expect(restored.session?.elapsedMs).toBe(18 * second);
    const resumed = reduce(restored, { type: 'RESUME' }, 9_000);
    const after = reduce(resumed.state, { type: 'RECONCILE' }, 9_000 + second);
    expect(playEffects(after)).toEqual([]);
    expect(projectSession(after.state, 9_000 + second).primaryRemainingMs).toBe(11 * second);
  });

  it('does not move backward when the clock jumps back', () => {
    const config = singleConfig(10 * second, []);
    const started = reduce(testState(config), { type: 'START' }, 10_000);
    const backward = reduce(started.state, { type: 'RECONCILE' }, 9_000);
    expect(backward.state.session?.phase).toBe('running');
    expect(projectSession(backward.state, 9_000).primaryRemainingMs).toBe(10 * second);
  });
});

function voicedParts(transitionMs: number) {
  const config = singleConfig(20 * second, []);
  config.splitEnabled = true;
  config.intervals = [
    { id: 'a', name: 'Work', durationMs: 10 * second },
    { id: 'b', name: 'Rest', durationMs: 10 * second },
  ];
  config.transitionMs = transitionMs;
  config.sounds.voiceEnabled = true;
  return config;
}
