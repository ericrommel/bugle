import { describe, expect, it } from 'vitest';
import { projectSession, reduce } from '../../src/core';
import { clockState, isLive, primaryAction, statusLine } from '../../src/popup/quick-model';
import { singleConfig, testState } from '../helpers';

const minute = 60_000;

describe('popup quick view', () => {
  it('colours the timer by state', () => {
    const idle = testState(singleConfig(5 * minute, []));
    expect(clockState(projectSession(idle, 0))).toBe('idle');
    const started = reduce(idle, { type: 'START' }, 0).state;
    expect(clockState(projectSession(started, minute))).toBe('running');
    expect(clockState(projectSession(started, 4.5 * minute))).toBe('final');
    const paused = reduce(started, { type: 'PAUSE' }, minute).state;
    expect(clockState(projectSession(paused, 2 * minute))).toBe('paused');
  });

  it('uses one primary button: Start, then Pause, then Resume', () => {
    expect(primaryAction('idle')).toBe('start');
    expect(primaryAction('completed')).toBe('start');
    expect(primaryAction('running')).toBe('pause');
    expect(primaryAction('transitioning')).toBe('pause');
    expect(primaryAction('paused')).toBe('resume');
    expect(isLive('paused')).toBe(true);
    expect(isLive('completed')).toBe(false);
  });

  it('shows a plain status line instead of a Completed pill', () => {
    const idle = testState(singleConfig(5 * minute, []));
    expect(statusLine(projectSession(idle, 0), null)).toBe('');
    const started = reduce(idle, { type: 'START' }, 0).state;
    expect(statusLine(projectSession(started, minute), null)).toBe('Running');
    const done = reduce(started, { type: 'RECONCILE' }, 6 * minute).state;
    expect(statusLine(projectSession(done, 6 * minute), 'completed')).toBe('✓ Session done');
  });
});
