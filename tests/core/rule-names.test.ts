import { describe, expect, it } from 'vitest';
import { ruleNames } from '../../src/core';
import { rule, singleConfig } from '../helpers';

const minute = 60_000;

describe('alert names', () => {
  it('names each alert by what it does', () => {
    const config = singleConfig(30 * minute, [
      rule({ id: 'a', type: 'percent_remaining', value: 50 }),
      rule({ id: 'b', type: 'absolute_remaining', value: minute }),
      rule({ id: 'c', type: 'absolute_remaining', value: 5 * minute }),
      rule({ id: 'd', type: 'elapsed', value: 10 * minute }),
      rule({ id: 'e', type: 'recurring', value: 15 * minute }),
      rule({ id: 'f', type: 'percent_remaining', value: 25 }),
    ]);
    expect(ruleNames(config)).toEqual([
      'Halfway',
      'Last minute',
      '5 minutes left',
      'After 10 minutes',
      'Every 15 minutes',
      '25% left',
    ]);
  });

  it('says where it applies in a split session, and numbers repeats', () => {
    const config = singleConfig(20 * minute, [
      rule({ id: 'a', type: 'percent_remaining', value: 50 }),
      rule({ id: 'b', type: 'percent_remaining', value: 50 }),
      rule({ id: 'c', type: 'absolute_remaining', value: minute, scope: 'session' }),
      rule({ id: 'd', type: 'elapsed', value: minute, scope: 'interval', intervalId: 'y' }),
    ]);
    config.splitEnabled = true;
    config.intervals = [
      { id: 'x', name: 'Work', durationMs: 10 * minute },
      { id: 'y', name: '', durationMs: 10 * minute },
    ];
    expect(ruleNames(config)).toEqual([
      'Halfway · each interval',
      'Halfway · each interval (2)',
      'Last minute · whole session',
      'After 1 minute · Interval 2',
    ]);
  });
});
