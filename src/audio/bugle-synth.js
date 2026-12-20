// Bugle calls, synthesized with the Web Audio API. No audio files are bundled or downloaded.
//
// Everything below the line is the approved synth, kept exactly as it was listened to and
// signed off. Changes since then: the `export` keyword on CALLS, TONES, createBugleOutput,
// playNote and playCall, and two calls the owner added to CALLS: `skip` and `checkpoint`.
// Prettier skips this file (see .prettierignore) so the code stays as approved.
// Wiring (one AudioContext, volume, interruption) lives in player.ts.
// ---------------------------------------------------------------------------------------

// Written notes are in C, like bugle sheet music; the sound is in B-flat, like a real bugle.
const NOTES = { C4: 261.63, G4: 392.0, C5: 523.25, E5: 659.25, G5: 783.99 };
const KEY = 2 ** (-2 / 12); // C -> B-flat

// Each call: [note, beats]. One beat = 0.22 s. Keep each call around 1.5 s or less.
export const CALLS = {
  start:    [['G4', 1], ['C5', 3]],                          // rising, "go"
  interval: [['C5', 1], ['E5', 1], ['G5', 3]],               // bright, clear
  break:    [['G5', 1], ['E5', 1], ['C5', 4]],               // falling, relaxed
  lastMin:  [['G5', .8], ['G5', .8], ['G5', .8]],            // repeated, urgent
  done:     [['G4', 1], ['C5', 1], ['E5', 1], ['G5', 3.5]],  // rising, held finish
  skip: [['E5', .6], ['G5', 1.4]],   // quick hop up, "next"
  checkpoint: [['G5', 1]],           // one short note, a progress mark
};

export const TONES = {
  gentle: { gain: 0.30, attack: 0.06,  bright: 5,  drive: 1.2, scoop: 60, breath: 0.05 },
  bright: { gain: 0.32, attack: 0.035, bright: 10, drive: 2.8, scoop: 90, breath: 0.08 },
};

// Create once per AudioContext: a small room reverb, breath noise and a brass waveform.
export function createBugleOutput(ctx, destination) {
  const input = ctx.createGain();
  const dry = ctx.createGain(); dry.gain.value = 0.85;
  const wet = ctx.createGain(); wet.gain.value = 0.28;
  const room = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.8);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.5;
  }
  room.buffer = ir;
  input.connect(dry).connect(destination);
  input.connect(room).connect(wet).connect(destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // Brass spectrum: strong 2nd-3rd harmonics, then a slow roll-off.
  const n = 24, real = new Float32Array(n), imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = k <= 3 ? [0, 0.8, 1, 0.85][k] : 0.85 / (k - 2) ** 0.9;

  return { input, noise, wave: ctx.createPeriodicWave(real, imag) };
}

export function playNote(ctx, bugle, freq, t, dur, tone) {
  const end = t + dur;

  const osc = ctx.createOscillator();
  osc.setPeriodicWave(bugle.wave);
  osc.frequency.value = freq;
  // Lips "scoop" up into the pitch, overshoot slightly, then settle.
  osc.detune.setValueAtTime(-tone.scoop, t);
  osc.detune.linearRampToValueAtTime(8, t + tone.attack);
  osc.detune.linearRampToValueAtTime(0, t + tone.attack * 2.2);
  if (dur > 0.45) { // vibrato that grows on held notes
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, t + 0.2);
    depth.gain.linearRampToValueAtTime(7, end);
    lfo.connect(depth).connect(osc.detune);
    lfo.start(t); lfo.stop(end + 0.2);
  }

  // Loudness drives a soft saturator: louder = brighter, like real brass.
  const env = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(tone.drive * x) / Math.tanh(tone.drive);
  }
  shaper.curve = curve; shaper.oversample = '2x';
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.Q.value = 0.7;
  const post = ctx.createGain(); post.gain.value = tone.gain;
  osc.connect(env).connect(shaper).connect(filt).connect(post).connect(bugle.input);

  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(1, t + tone.attack);
  env.gain.exponentialRampToValueAtTime(0.8, t + tone.attack + 0.08);
  env.gain.setValueAtTime(0.8, end - 0.03);
  env.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);

  filt.frequency.setValueAtTime(freq * 1.5, t);
  filt.frequency.exponentialRampToValueAtTime(freq * tone.bright, t + tone.attack);
  filt.frequency.exponentialRampToValueAtTime(freq * tone.bright * 0.75, end);
  filt.frequency.exponentialRampToValueAtTime(freq * 1.2, end + 0.12);

  // Breath: a puff of air at the start, a little air throughout.
  const air = ctx.createBufferSource(); air.buffer = bugle.noise; air.loop = true;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = freq * 2; band.Q.value = 1;
  const airGain = ctx.createGain();
  airGain.gain.setValueAtTime(0, t);
  airGain.gain.linearRampToValueAtTime(tone.breath, t + 0.015);
  airGain.gain.linearRampToValueAtTime(tone.breath * 0.25, t + 0.08);
  airGain.gain.setValueAtTime(tone.breath * 0.25, end);
  airGain.gain.linearRampToValueAtTime(0, end + 0.05);
  air.connect(band).connect(airGain).connect(bugle.input);

  osc.start(t); osc.stop(end + 0.2);
  air.start(t); air.stop(end + 0.15);
}

// Plays a call; returns its length in seconds.
export function playCall(ctx, bugle, name, toneName, when = ctx.currentTime + 0.02) {
  const beat = 0.22, tongue = 0.035, tone = TONES[toneName];
  let t = when;
  for (const [note, beats] of CALLS[name]) {
    const dur = beats * beat;
    playNote(ctx, bugle, NOTES[note] * KEY, t, dur - tongue, tone);
    t += dur;
  }
  return t - when;
}
