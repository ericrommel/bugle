import { describe, expect, it } from 'vitest';
import { ARMY_NOTES, playArmyCall } from '../../src/audio/army-synth';
import { createBugleOutput } from '../../src/audio/bugle-synth';
import { ARMY_CALL_SCORES, armyCallSeconds } from '../../src/core';
import { fakeContext } from './fake-audio';

describe('Army call synth', () => {
  it('plays each call note by note at its own tempo', () => {
    const { ctx, counts } = fakeContext();
    const bugle = createBugleOutput(ctx, ctx.destination);
    const call = ARMY_CALL_SCORES['pt-BR'].start!;
    const before = counts.oscillator ?? 0;
    const length = playArmyCall(ctx, bugle, call, 'gentle', 0);
    expect(length).toBeCloseTo(armyCallSeconds(call));
    expect(length).toBeCloseTo(4.6 * (60 / 80));
    // One oscillator per note, plus a vibrato oscillator on held notes.
    expect((counts.oscillator ?? 0) - before).toBeGreaterThanOrEqual(call.notes.length);
  });

  it('knows every note the scores use', () => {
    for (const variant of Object.values(ARMY_CALL_SCORES)) {
      for (const call of Object.values(variant)) {
        for (const [note] of call!.notes) expect(ARMY_NOTES).toContain(note);
      }
    }
  });
});
