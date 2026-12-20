import { describe, expect, it } from 'vitest';
import {
  BADGE_COLORS,
  BADGE_TITLE_MS,
  badgeChangeInMs,
  badgeWrites,
  describeBadge,
  reduce,
  type AppliedBadge,
} from '../../src/core';
import { rule, singleConfig, testState } from '../helpers';

const minute = 60_000;

function running(durationMs: number) {
  const config = singleConfig(durationMs, [
    rule({ id: 'x', type: 'percent_remaining', value: 50 }),
  ]);
  return reduce(testState(config), { type: 'START' }, 0).state;
}

describe('toolbar badge', () => {
  it('is clear with a Ready title when idle', () => {
    const badge = describeBadge(testState(singleConfig(minute, [])), 0);
    expect(badge.text).toBe('');
    expect(badge.title).toBe('Bugle · Ready');
  });

  it('shows minutes left in brass with dark text while running', () => {
    const state = running(25 * minute);
    const badge = describeBadge(state, 6 * minute + 18_000);
    expect(badge.text).toBe('19');
    expect(badge.color).toBe(BADGE_COLORS.brass);
    expect(badge.textColor).toBe(BADGE_COLORS.text);
    expect(badge.title).toBe('Bugle · 18:42 left · Running');
  });

  it('turns copper in the final minute', () => {
    const badge = describeBadge(running(5 * minute), 4 * minute + 20_000);
    expect(badge.text).toBe('1');
    expect(badge.color).toBe(BADGE_COLORS.copper);
  });

  it('is muted grey while paused', () => {
    const state = reduce(running(10 * minute), { type: 'PAUSE' }, 2 * minute).state;
    const badge = describeBadge(state, 3 * minute);
    expect(badge.text).toBe('8');
    expect(badge.color).toBe(BADGE_COLORS.muted);
    expect(badge.title).toBe('Bugle · Paused');
  });

  it('wakes the worker when the minute flips, not every second', () => {
    const state = running(25 * minute);
    expect(badgeChangeInMs(state, 0)).toBe(minute + 50);
    expect(badgeChangeInMs(state, 6 * minute + 18_000)).toBe(42_050);
  });

  it('updates the title on a state change at once and otherwise about once a minute', () => {
    const shown: AppliedBadge = {
      text: '19',
      color: BADGE_COLORS.brass,
      textColor: BADGE_COLORS.text,
      title: 'Bugle · 18:42 left · Running',
      status: 'running',
      titleAt: 0,
    };
    const later = { ...shown, title: 'Bugle · 18:30 left · Running' };
    expect(badgeWrites(shown, later, 12_000)).toEqual({ text: false, colors: false, title: false });
    expect(badgeWrites(shown, later, BADGE_TITLE_MS).title).toBe(true);
    expect(badgeWrites(shown, { ...later, status: 'paused' }, 1_000).title).toBe(true);
    expect(badgeWrites(shown, { ...later, text: '18' }, 1_000).text).toBe(true);
    expect(badgeWrites(null, later, 0)).toEqual({ text: true, colors: true, title: true });
  });
});
