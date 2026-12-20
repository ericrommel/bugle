/** Peak of a generated focus loop at full slider volume. */
export const NOISE_PEAK = 0.5;

const DEFAULT_SECONDS = 2;
const DEFAULT_SEED = 0x1a2b3c4d;

/**
 * Brown noise from a leaky integrator over white noise.
 * The buffer loops. No audio file is stored.
 */
export function renderBrownNoise(
  sampleRate = 44100,
  seconds = DEFAULT_SECONDS,
  seed = DEFAULT_SEED,
): Float32Array {
  let last = 0;
  return loopedNoise(sampleRate, seconds, seed, (white) => {
    last = (last + 0.02 * white) / 1.02;
    return last * 3.5;
  });
}

/**
 * Pink noise from Paul Kellet's economy filter.
 * The buffer loops. No audio file is stored.
 */
export function renderPinkNoise(
  sampleRate = 44100,
  seconds = DEFAULT_SECONDS,
  seed = DEFAULT_SEED,
): Float32Array {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  return loopedNoise(sampleRate, seconds, seed, (white) => {
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    return pink * 0.11;
  });
}

function loopedNoise(
  sampleRate: number,
  seconds: number,
  seed: number,
  next: (white: number) => number,
): Float32Array {
  const length = Math.max(1, Math.floor(Math.max(0.05, seconds) * sampleRate));
  const fade = Math.min(Math.floor(length / 4), Math.floor(sampleRate * 0.05));
  const random = mulberry32(seed);
  const raw = new Float32Array(length + fade);
  for (let index = 0; index < raw.length; index += 1) {
    raw[index] = next(random() * 2 - 1);
  }
  const data = raw.slice(0, length);
  for (let index = 0; index < fade; index += 1) {
    const mix = fade === 0 ? 1 : index / fade;
    const head = data[index] ?? 0;
    const tail = raw[length + index] ?? 0;
    data[index] = head * mix + tail * (1 - mix);
  }
  return normalizePeak(data, NOISE_PEAK);
}

function normalizePeak(data: Float32Array, peakTarget: number): Float32Array {
  let peak = 0;
  for (const sample of data) peak = Math.max(peak, Math.abs(sample));
  if (peak === 0) return data;
  const scale = peakTarget / peak;
  for (let index = 0; index < data.length; index += 1) {
    data[index] = (data[index] ?? 0) * scale;
  }
  return data;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
