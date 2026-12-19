const BUILTIN_IDS = ['chime', 'bell', 'ding', 'soft', 'alarm', 'success', 'pop', 'knock'] as const;

export type RenderableSoundId = (typeof BUILTIN_IDS)[number];

export function isBuiltinSound(id: string): id is RenderableSoundId {
  return (BUILTIN_IDS as readonly string[]).includes(id);
}

/** Original tones synthesized in the extension. No third-party audio is bundled. */
export function renderBuiltin(id: string, sampleRate = 44100): Float32Array {
  switch (id) {
    case 'bell':
      return bell(sampleRate);
    case 'ding':
      return ding(sampleRate);
    case 'soft':
      return soft(sampleRate);
    case 'alarm':
      return alarm(sampleRate);
    case 'success':
      return success(sampleRate);
    case 'pop':
      return pop(sampleRate);
    case 'knock':
      return knock(sampleRate);
    case 'chime':
    default:
      return chime(sampleRate);
  }
}

/**
 * Output gain for {@link renderKeepalive}. The buffer level is the level
 * that reaches the speakers. Do not raise it: this signal is only there so
 * Chrome still counts the document as playing audio.
 */
export const KEEPALIVE_GAIN = 1;

/**
 * A 40 Hz tone just above Chrome's silence floor (about -72 dBFS).
 * At this level a low tone is not something a person hears, while white
 * noise at the old level was a hiss for the whole session.
 */
export function renderKeepalive(sampleRate = 44100): Float32Array {
  const data = new Float32Array(sampleRate);
  const peak = 0.002;
  for (let index = 0; index < data.length; index += 1) {
    const time = index / sampleRate;
    data[index] = Math.sin(2 * Math.PI * 40 * time) * peak;
  }
  return data;
}

function chime(sampleRate: number): Float32Array {
  return render(0.7, sampleRate, (time) => {
    const first = Math.sin(2 * Math.PI * 880 * time) * envelope(time, 0.005, 0.45);
    const second =
      Math.sin(2 * Math.PI * 1320 * Math.max(0, time)) * envelope(time - 0.12, 0.005, 0.4);
    return 0.34 * first + 0.24 * second;
  });
}

function bell(sampleRate: number): Float32Array {
  return render(0.9, sampleRate, (time) => {
    const fundamental = Math.sin(2 * Math.PI * 660 * time);
    const partial = Math.sin(2 * Math.PI * 1320 * time) * 0.35;
    return (fundamental + partial) * envelope(time, 0.004, 0.35) * 0.4;
  });
}

function ding(sampleRate: number): Float32Array {
  return render(
    0.35,
    sampleRate,
    (time) => Math.sin(2 * Math.PI * 1760 * time) * envelope(time, 0.002, 0.12) * 0.35,
  );
}

function soft(sampleRate: number): Float32Array {
  return render(
    0.55,
    sampleRate,
    (time) => Math.sin(2 * Math.PI * 520 * time) * envelope(time, 0.04, 0.28) * 0.32,
  );
}

function alarm(sampleRate: number): Float32Array {
  return render(0.42, sampleRate, (time) => 0.38 * (beep(time, 0) + beep(time, 0.18)));
}

function success(sampleRate: number): Float32Array {
  const notes = [523.25, 659.25, 783.99];
  return render(0.7, sampleRate, (time) =>
    notes.reduce((sum, frequency, index) => {
      return (
        sum +
        Math.sin(2 * Math.PI * frequency * time) * envelope(time - index * 0.14, 0.008, 0.16) * 0.28
      );
    }, 0),
  );
}

function pop(sampleRate: number): Float32Array {
  return render(0.18, sampleRate, (time) => {
    if (time > 0.16) return 0;
    const frequency = 480 - 340 * Math.min(1, time / 0.12);
    return Math.sin(2 * Math.PI * frequency * time) * (1 - time / 0.16) * 0.45;
  });
}

function knock(sampleRate: number): Float32Array {
  const data = render(0.22, sampleRate, () => 0);
  let seed = 99;
  for (let index = 0; index < data.length; index += 1) {
    const time = index / sampleRate;
    seed = (seed * 16807 + 11) % 2147483647;
    const noise = (seed / 2147483647) * 2 - 1;
    data[index] = noise * envelope(time, 0.001, 0.045) * 0.45;
  }
  return finish(data, sampleRate);
}

function beep(time: number, start: number): number {
  const local = time - start;
  if (local < 0 || local > 0.12) return 0;
  return Math.sin(2 * Math.PI * 740 * local) * envelope(local, 0.004, 0.06);
}

function render(
  seconds: number,
  sampleRate: number,
  sampleAt: (time: number) => number,
): Float32Array {
  const data = new Float32Array(Math.floor(seconds * sampleRate));
  for (let index = 0; index < data.length; index += 1) {
    data[index] = sampleAt(index / sampleRate);
  }
  return finish(data, sampleRate);
}

function finish(data: Float32Array, sampleRate: number): Float32Array {
  let peak = 0;
  for (const sample of data) peak = Math.max(peak, Math.abs(sample));
  if (peak > 0.95) {
    const scale = 0.95 / peak;
    for (let index = 0; index < data.length; index += 1) data[index] = (data[index] ?? 0) * scale;
  }
  const fadeLength = Math.min(data.length, Math.floor(sampleRate * 0.008));
  for (let index = 0; index < fadeLength; index += 1) {
    const gain = index / fadeLength;
    data[index] = (data[index] ?? 0) * gain;
    const end = data.length - 1 - index;
    data[end] = (data[end] ?? 0) * gain;
  }
  return data;
}

function envelope(time: number, attack: number, release: number): number {
  if (time < 0) return 0;
  if (attack > 0 && time < attack) return time / attack;
  return Math.exp(-(time - attack) / release);
}
