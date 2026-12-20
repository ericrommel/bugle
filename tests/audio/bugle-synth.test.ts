import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { CALLS, TONES, createBugleOutput, playCall } from '../../src/audio/bugle-synth';
import { fakeContext } from './fake-audio';

describe('Bugle call synth', () => {
  it('has the calls and two tones', () => {
    expect(Object.keys(CALLS)).toEqual([
      'start',
      'interval',
      'break',
      'lastMin',
      'done',
      'skip',
      'checkpoint',
    ]);
    expect(CALLS.skip).toEqual([
      ['E5', 0.6],
      ['G5', 1.4],
    ]);
    expect(CALLS.checkpoint).toEqual([['G5', 1]]);
    expect(Object.keys(TONES)).toEqual(['gentle', 'bright']);
  });

  it('keeps every call around 1.5 seconds or less', () => {
    const { ctx } = fakeContext();
    const bugle = createBugleOutput(ctx, ctx.destination);
    const lengths = Object.fromEntries(
      (Object.keys(CALLS) as Array<keyof typeof CALLS>).map((name) => [
        name,
        playCall(ctx, bugle, name, 'gentle'),
      ]),
    );
    expect(lengths.interval).toBeCloseTo(5 * 0.22);
    for (const length of Object.values(lengths)) expect(length).toBeLessThanOrEqual(1.5);
  });

  it('builds the reverb once per output, not once per note', () => {
    const { ctx, counts } = fakeContext();
    const bugle = createBugleOutput(ctx, ctx.destination);
    playCall(ctx, bugle, 'done', 'bright');
    playCall(ctx, bugle, 'start', 'gentle');
    expect(counts.convolver).toBe(1);
  });

  it('keeps the approved code apart from its export keywords', async () => {
    const source = await readFile('src/audio/bugle-synth.js', 'utf8');
    expect(source).toContain('const KEY = 2 ** (-2 / 12); // C -> B-flat');
    expect(source).toContain(
      "lastMin:  [['G5', .8], ['G5', .8], ['G5', .8]],            // repeated, urgent",
    );
  });
});
