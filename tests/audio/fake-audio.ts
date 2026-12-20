/** Just enough of an AudioContext to run the synth and count the nodes it makes. */
export function fakeContext() {
  const counts: Record<string, number> = {};
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  });
  const node = (kind: string, extra: object = {}) => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    const value = {
      gain: param(),
      frequency: param(),
      detune: param(),
      Q: param(),
      connect: (target: unknown) => target,
      start() {},
      stop() {},
      setPeriodicWave() {},
      ...extra,
    };
    return value;
  };
  const ctx = {
    sampleRate: 8000,
    currentTime: 0,
    destination: node('destination'),
    createGain: () => node('gain'),
    createConvolver: () => node('convolver'),
    createOscillator: () => node('oscillator'),
    createWaveShaper: () => node('shaper'),
    createBiquadFilter: () => node('filter'),
    createBufferSource: () => node('bufferSource'),
    createPeriodicWave: () => ({}),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (index: number) => data[index] };
    },
  };
  return { ctx: ctx as unknown as AudioContext, counts };
}
