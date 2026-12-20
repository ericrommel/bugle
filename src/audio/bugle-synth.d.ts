/** Types for the approved synth in bugle-synth.js. */
export type BugleCall = 'start' | 'interval' | 'break' | 'lastMin' | 'done' | 'skip' | 'checkpoint';
export type BugleToneName = 'gentle' | 'bright';

export interface BugleOutput {
  input: GainNode;
  noise: AudioBuffer;
  wave: PeriodicWave;
}

export const CALLS: Record<BugleCall, Array<[string, number]>>;
export const TONES: Record<
  BugleToneName,
  { gain: number; attack: number; bright: number; drive: number; scoop: number; breath: number }
>;

export type BugleTones = typeof TONES;

/** Plays one note at `freq` Hz from time `t` for `dur` seconds. Used by the Army calls. */
export function playNote(
  ctx: BaseAudioContext,
  bugle: BugleOutput,
  freq: number,
  t: number,
  dur: number,
  tone: BugleTones[BugleToneName],
): void;

export function createBugleOutput(ctx: BaseAudioContext, destination: AudioNode): BugleOutput;

/** Plays a call and returns its length in seconds. */
export function playCall(
  ctx: BaseAudioContext,
  bugle: BugleOutput,
  name: BugleCall,
  toneName: BugleToneName,
  when?: number,
): number;
