import { describe, expect, it } from 'vitest';
import { projectSession, reduce, SEEK_END_GAP_MS } from '../../src/core';
import type { AppState } from '../../src/core';
import { playEffects, rule, singleConfig, testState } from '../helpers';

const second = 1000;

function started(config = singleConfig(60 * second, [])): AppState {
  return reduce(testState(config), { type: 'START' }, 0).state;
}

function halfAndLast() {
  return singleConfig(60 * second, [
    rule({ id: 'half', type: 'percent_remaining', value: 50 }),
    rule({ id: 'last', type: 'absolute_remaining', value: 10 * second }),
  ]);
}

describe('moving along the progress bar', () => {
  it('jumps forward without playing the alerts it passes, then plays the ones ahead', () => {
    const moved = reduce(started(halfAndLast()), { type: 'SEEK', workMs: 40 * second }, 1 * second);
    expect(playEffects(moved)).toEqual([]);
    expect(projectSession(moved.state, 1 * second).sessionRemainingMs).toBe(20 * second);

    // The halfway alert (at 30 s) was passed: it never plays.
    const soon = reduce(moved.state, { type: 'RECONCILE' }, 5 * second);
    expect(playEffects(soon)).toEqual([]);
    // The last-10-seconds alert (at 50 s, 10 s after the move) still plays.
    const last = reduce(soon.state, { type: 'RECONCILE' }, 11 * second);
    expect(playEffects(last)[0]?.sounds).toEqual(['chime']);
  });

  it('moving back arms the alerts ahead again', () => {
    let state = started(halfAndLast());
    state = reduce(state, { type: 'RECONCILE' }, 31 * second).state;
    expect(state.session?.fired.some((key) => key.includes('half'))).toBe(true);
    const back = reduce(state, { type: 'SEEK', workMs: 20 * second }, 31 * second);
    expect(playEffects(back)).toEqual([]);
    expect(back.state.session?.fired.some((key) => key.includes('half'))).toBe(false);
    const again = reduce(back.state, { type: 'RECONCILE' }, 41 * second);
    expect(playEffects(again)[0]?.sounds).toEqual(['chime']);
  });

  it('never replays the start and never ends the session by being dragged to the end', () => {
    const moved = reduce(started(), { type: 'SEEK', workMs: 10 * 60 * second }, 1 * second);
    expect(playEffects(moved)).toEqual([]);
    expect(moved.state.session?.phase).toBe('running');
    expect(projectSession(moved.state, 1 * second).sessionRemainingMs).toBe(SEEK_END_GAP_MS);
    const home = reduce(moved.state, { type: 'SEEK', workMs: -5 }, 2 * second);
    expect(playEffects(home)).toEqual([]);
    expect(home.state.session?.fired).toContain('session-start');
  });

  it('crosses intervals and breaks silently and lands inside an interval', () => {
    const config = halfAndLast();
    config.splitEnabled = true;
    config.intervals = [
      { id: 'a', name: 'A', durationMs: 30 * second },
      { id: 'b', name: 'B', durationMs: 30 * second },
    ];
    config.transitionMs = 5 * second;
    const moved = reduce(started(config), { type: 'SEEK', workMs: 45 * second }, 1 * second);
    expect(playEffects(moved)).toEqual([]);
    const session = moved.state.session!;
    expect(session.intervalIndex).toBe(1);
    expect(session.segmentKind).toBe('interval');
    expect(session.elapsedMs).toBe(15 * second);
    expect(session.completedWorkMs).toBe(30 * second);
    // Interval B's own halfway alert sits exactly at the new position, so it counts as passed.
    const later = reduce(moved.state, { type: 'RECONCILE' }, 5 * second);
    expect(playEffects(later)).toEqual([]);
  });

  it('keeps a paused session paused at the new position', () => {
    let state = started(halfAndLast());
    state = reduce(state, { type: 'PAUSE' }, 5 * second).state;
    const moved = reduce(state, { type: 'SEEK', workMs: 40 * second }, 6 * second);
    expect(moved.state.session?.phase).toBe('paused');
    expect(projectSession(moved.state, 60 * second).sessionRemainingMs).toBe(20 * second);
  });

  it('refuses a finished session and ignores a position that is not a number', () => {
    const state = started();
    const odd = reduce(state, { type: 'SEEK', workMs: Number.NaN }, 1 * second);
    expect(odd.state.session?.elapsedMs).toBe(0);
    const finished = reduce(state, { type: 'RECONCILE' }, 61 * second).state;
    expect(reduce(finished, { type: 'SEEK', workMs: 0 }, 62 * second).error).toBeTruthy();
  });
});
