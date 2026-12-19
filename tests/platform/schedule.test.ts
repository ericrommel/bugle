import { describe, expect, it } from 'vitest';
import { IMMEDIATE_DEADLINE_LIMIT, advanceBurst, alarmWhen } from '../../src/platform/schedule';

describe('alarm scheduling', () => {
  it('never schedules an alarm in the past', () => {
    expect(alarmWhen(1_000, 5_000)).toBe(5_100);
    expect(alarmWhen(9_000, 5_000)).toBe(9_000);
  });

  it('counts immediate deadlines and resets when the next one is in the future', () => {
    let burst = 0;
    for (let step = 0; step < IMMEDIATE_DEADLINE_LIMIT; step += 1)
      burst = advanceBurst(burst, 100, 200);
    expect(burst).toBe(IMMEDIATE_DEADLINE_LIMIT);
    expect(advanceBurst(burst, 500, 200)).toBe(0);
    expect(advanceBurst(2, null, 200)).toBe(0);
  });
});
