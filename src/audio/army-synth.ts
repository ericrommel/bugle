import type { ArmyCall } from '../core/army-calls';
import type { BugleTone } from '../core/types';
import { TONES, playNote, type BugleOutput } from './bugle-synth';

/**
 * Plays Army calls with the approved Bugle synth (`playNote`), note by note the same way
 * `playCall` does, with each call's own tempo.
 *
 * Written notes are in C; the sound is in B-flat. The same equal-tempered values as the
 * synth's NOTES, extended up the bugle's harmonic series (8th, 9th and 10th harmonics).
 */
const NOTES: Record<string, number> = {
  C4: 261.63,
  G4: 392.0,
  C5: 523.25,
  E5: 659.25,
  G5: 783.99,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
};
const KEY = 2 ** (-2 / 12); // C -> B-flat, as in bugle-synth.js
const TONGUE = 0.035; // gap between notes, as in bugle-synth.js

/** Plays an Army call and returns its length in seconds. */
export function playArmyCall(
  ctx: BaseAudioContext,
  bugle: BugleOutput,
  call: ArmyCall,
  toneName: BugleTone,
  when = ctx.currentTime + 0.02,
): number {
  const beat = 60 / call.bpm;
  const tone = TONES[toneName];
  let t = when;
  for (const [note, beats] of call.notes) {
    const freq = NOTES[note];
    const dur = beats * beat;
    if (freq) playNote(ctx, bugle, freq * KEY, t, dur - TONGUE, tone);
    t += dur;
  }
  return t - when;
}

export const ARMY_NOTES = Object.keys(NOTES);
