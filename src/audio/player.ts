import { isBuiltinSound, KEEPALIVE_GAIN, renderBuiltin, renderKeepalive } from './samples';

type LoadCustom = (id: string) => Promise<ArrayBuffer | null>;

/**
 * Plays alert sounds and an optional local voice announcement in sequence.
 * A quiet loop can stay running so Chrome keeps this document alive between alerts.
 */
export class AlertPlayer {
  private context: AudioContext | null = null;
  private keepaliveSource: AudioBufferSourceNode | null = null;
  private keepaliveGain: GainNode | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private token = 0;

  async startKeepalive(): Promise<void> {
    const ctx = await this.prepare();
    if (this.keepaliveSource) return;
    const buffer = this.bufferFrom(renderKeepalive(ctx.sampleRate), ctx);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = KEEPALIVE_GAIN;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    this.keepaliveSource = source;
    this.keepaliveGain = gain;
  }

  stopKeepalive(): void {
    this.keepaliveSource?.stop();
    this.keepaliveSource?.disconnect();
    this.keepaliveGain?.disconnect();
    this.keepaliveSource = null;
    this.keepaliveGain = null;
  }

  async play(
    sounds: string[],
    voice: string | null,
    volume: number,
    loadCustom: LoadCustom,
  ): Promise<void> {
    this.stopAlerts();
    const token = this.token;
    const level = clampVolume(volume);
    for (const soundId of sounds) {
      if (token !== this.token) return;
      await this.playOne(soundId, level, loadCustom);
    }
    if (token === this.token && voice) await this.speak(voice, level, token);
  }

  stopAlerts(): void {
    this.token += 1;
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // The source may already have ended.
      }
      source.disconnect();
    }
    this.activeSources = [];
    window.speechSynthesis?.cancel();
  }

  private async playOne(soundId: string, volume: number, loadCustom: LoadCustom): Promise<void> {
    if (soundId === 'none') return;
    const ctx = await this.prepare();
    let buffer: AudioBuffer;
    if (isBuiltinSound(soundId)) {
      buffer = this.bufferFrom(renderBuiltin(soundId, ctx.sampleRate), ctx);
    } else {
      const bytes = await loadCustom(soundId);
      if (!bytes) buffer = this.bufferFrom(renderBuiltin('chime', ctx.sampleRate), ctx);
      else {
        try {
          buffer = await ctx.decodeAudioData(bytes.slice(0));
        } catch {
          buffer = this.bufferFrom(renderBuiltin('chime', ctx.sampleRate), ctx);
        }
      }
    }
    await this.playBuffer(buffer, volume);
  }

  private playBuffer(buffer: AudioBuffer, volume: number): Promise<void> {
    const ctx = this.context;
    if (!ctx) return Promise.resolve();
    return new Promise((resolve) => {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);
      this.activeSources.push(source);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        this.activeSources = this.activeSources.filter((item) => item !== source);
        resolve();
      };
      source.start();
    });
  }

  private bufferFrom(samples: Float32Array, ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }

  private async speak(text: string, volume: number, token: number): Promise<void> {
    const synth = window.speechSynthesis;
    if (!synth || token !== this.token) return;
    const voices = await englishVoices(synth);
    if (token !== this.token) return;
    const voice = voices.find((item) => item.localService && /^en/i.test(item.lang));
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.volume = volume;
    utterance.rate = 1;
    utterance.lang = voice.lang;
    synth.speak(utterance);
  }

  private async prepare(): Promise<AudioContext> {
    if (!this.context) this.context = new AudioContext();
    if (this.context.state === 'suspended') await this.context.resume();
    return this.context;
  }
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.8;
  return Math.min(1, Math.max(0, volume));
}

function englishVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const ready = synth.getVoices();
  if (ready.length > 0) return Promise.resolve(ready);
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', finish);
    synth.getVoices();
    window.setTimeout(finish, 500);
  });
}
