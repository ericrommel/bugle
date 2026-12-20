import { describe, expect, it } from 'vitest';
import {
  createBuiltinPresets,
  precisionNotice,
  shortestMomentMs,
  type BackgroundPrecision,
  type TimerConfig,
} from '../../src/core';
import { rule, singleConfig } from '../helpers';

const minute = 60_000;

function notice(config: TimerConfig, precision: BackgroundPrecision = 'precise') {
  return precisionNotice(config, precision);
}

describe('precision advice', () => {
  it('asks for Precise mode when a moment is under 5 minutes', () => {
    const gaming = createBuiltinPresets().find((preset) => preset.builtinId === 'gaming');
    const presentation = createBuiltinPresets().find(
      (preset) => preset.builtinId === 'presentation',
    );
    expect(gaming).toBeTruthy();
    expect(presentation).toBeTruthy();
    expect(shortestMomentMs(gaming!.config)).toBe(5_000);
    expect(shortestMomentMs(presentation!.config)).toBe(minute);
    expect(notice(gaming!.config).recommended).toBe('precise');
    expect(notice(gaming!.config).actionLabel).toBeNull();
    expect(notice(gaming!.config, 'saver').actionLabel).toBe('Switch to Precise');
    expect(notice(singleConfig(2 * minute, []), 'saver').message).toContain('2 minutes');
  });

  it('accepts Battery saver when every moment is at least 5 minutes', () => {
    const professional = createBuiltinPresets().find(
      (preset) => preset.builtinId === 'professional',
    );
    expect(professional).toBeTruthy();
    expect(shortestMomentMs(professional!.config)).toBe(15 * minute);
    const advice = notice(professional!.config, 'precise');
    expect(advice.recommended).toBe('saver');
    expect(advice.actionLabel).toBe('Switch to Battery saver');
    expect(notice(professional!.config, 'saver').actionLabel).toBeNull();
    expect(notice(singleConfig(60 * minute, [])).recommended).toBe('saver');
  });

  it('ignores a disabled short alert and a zero-length overlap', () => {
    const config = singleConfig(60 * minute, [
      rule({ id: 'late', type: 'absolute_remaining', value: 10_000, enabled: false }),
      rule({ id: 'quarter', type: 'elapsed', value: 15 * minute }),
      rule({ id: 'same', type: 'elapsed', value: 15 * minute }),
    ]);
    expect(shortestMomentMs(config)).toBe(15 * minute);
    expect(notice(config).recommended).toBe('saver');
  });

  it('counts a short alert on one interval of a long session', () => {
    const config: TimerConfig = {
      ...singleConfig(60 * minute, []),
      splitEnabled: true,
      intervalMode: 'manual',
      transitionMs: 0,
      intervals: [
        { id: 'a', name: 'Work', durationMs: 50 * minute },
        { id: 'b', name: 'Finish', durationMs: 10 * minute },
      ],
      rules: [
        rule({
          id: 'soon',
          type: 'absolute_remaining',
          value: 30_000,
          scope: 'interval',
          intervalId: 'b',
        }),
      ],
    };
    expect(shortestMomentMs(config)).toBe(30_000);
    expect(notice(config, 'saver').actionLabel).toBe('Switch to Precise');
  });
});
