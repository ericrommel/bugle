import { normalizeKeepaliveSound, normalizeKeepaliveVolume } from '../core/keepalive';
import { selectVoice, type SpeechChoice } from '../core/speech';
import type { KeepaliveSound } from '../core/types';
import { renderBrownNoise, renderPinkNoise } from './noise';
import { isBuiltinSound, renderBuiltin, renderKeepalive } from './samples';
import { duckRampSec, keepaliveGain, renderedKeepalive, type KeepaliveSpec } from './soundscape';

type LoadCustom = (id: string) => Promise<ArrayBuffer | null>;

export type PlaybackStatus = 'completed' | 'failed' | 'interrupted';

const DEFAULT_SPEECH: SpeechChoice = { language: 'en', voiceURI: '' };

/**
 * Plays alert sounds and an optional local voice announcement in sequence.
 * A quiet loop can stay running so Chrome keeps this document alive between alerts.
 * The returned status says whether this document accepted and finished the request.
 * It cannot tell whether a speaker made the sound audible.
 */
export class AlertPlayer {
  private context: AudioContext | null = null;
  private keepaliveSource: AudioBufferSourceNode | null = null;
  private keepaliveGain: GainNode | null = null;
  private keepaliveSpec: KeepaliveSpec | null = null;
  private renderedSound: KeepaliveSound | null = null;
  private ducked = false;
  private previewStop = 0;
  private previewToken = 0;
  private keepaliveGeneration = 0;
  private releaseSpeech: (() => void) | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private token = 0;

  async startKeepalive(spec: KeepaliveSpec = { sound: 'silent', volume: 0 }): Promise<void> {
    const next = {
      sound: normalizeKeepaliveSound(spec.sound),
      volume: normalizeKeepaliveVolume(spec.volume),
    };
    const rendered = renderedKeepalive(next.sound, next.volume);
    if (rendered === 'silent') this.ducked = false;
    this.keepaliveSpec = next;
    if (this.keepaliveSource && this.renderedSound === rendered) {
      this.applyKeepaliveGain(false);
      return;
    }
    const generation = this.keepaliveGeneration + 1;
    this.keepaliveGeneration = generation;
    const ctx = await this.prepare();
    if (generation !== this.keepaliveGeneration) return;
    this.haltKeepaliveSource();
    const samples =
      rendered === 'brown'
        ? renderBrownNoise(ctx.sampleRate)
        : rendered === 'pink'
          ? renderPinkNoise(ctx.sampleRate)
          : renderKeepalive(ctx.sampleRate);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.bufferFrom(samples, ctx);
    source.loop = true;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    if (generation !== this.keepaliveGeneration) {
      try {
        source.stop();
      } catch {
        // Stop won the race and the buffer never became the live loop.
      }
      source.disconnect();
      gain.disconnect();
      return;
    }
    this.keepaliveSource = source;
    this.keepaliveGain = gain;
    this.renderedSound = rendered;
    this.keepaliveSpec = next;
    this.applyKeepaliveGain(true);
  }

  /** Hear the current focus loop for a few seconds. A running timer uses the audio document instead. */
  previewKeepalive(spec: KeepaliveSpec, holdMs = 4000): void {
    window.clearTimeout(this.previewStop);
    this.previewToken += 1;
    const token = this.previewToken;
    void this.startKeepalive(spec)
      .then(() => {
        if (token !== this.previewToken) return;
        this.previewStop = window.setTimeout(() => {
          if (token === this.previewToken) this.stopKeepalive();
        }, holdMs);
      })
      .catch(() => undefined);
  }

  stopKeepalive(): void {
    this.previewToken += 1;
    this.keepaliveGeneration += 1;
    window.clearTimeout(this.previewStop);
    this.previewStop = 0;
    this.haltKeepaliveSource();
    this.keepaliveSpec = null;
    this.ducked = false;
  }

  async play(
    sounds: string[],
    voice: string | null,
    volume: number,
    loadCustom: LoadCustom,
    speech: SpeechChoice = DEFAULT_SPEECH,
    onAccepted?: () => void,
  ): Promise<PlaybackStatus> {
    this.interruptAlerts();
    const token = this.token;
    const level = clampVolume(volume);
    this.duck();
    try {
      await this.prepare();
      if (this.token !== token) return 'interrupted';
      onAccepted?.();
      for (const soundId of sounds) {
        if (token !== this.token) return 'interrupted';
        await this.playOne(soundId, level, loadCustom);
      }
      if (token !== this.token) return 'interrupted';
      if (voice) await this.speak(voice, level, token, speech);
      if (token !== this.token) return 'interrupted';
      return 'completed';
    } catch {
      return this.token === token ? 'failed' : 'interrupted';
    } finally {
      if (this.token === token) this.unduck();
    }
  }

  stopAlerts(): void {
    this.interruptAlerts();
    this.unduck();
  }

  private interruptAlerts(): void {
    this.token += 1;
    this.releaseSpeech?.();
    this.releaseSpeech = null;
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

  private haltKeepaliveSource(): void {
    try {
      this.keepaliveSource?.stop();
    } catch {
      // The loop may already have stopped.
    }
    this.keepaliveSource?.disconnect();
    this.keepaliveGain?.disconnect();
    this.keepaliveSource = null;
    this.keepaliveGain = null;
    this.renderedSound = null;
  }

  private duck(): void {
    if (!this.keepaliveSpec) return;
    if (renderedKeepalive(this.keepaliveSpec.sound, this.keepaliveSpec.volume) === 'silent') return;
    this.ducked = true;
    this.applyKeepaliveGain(false);
  }

  private unduck(): void {
    if (!this.ducked) return;
    this.ducked = false;
    this.applyKeepaliveGain(false);
  }

  private applyKeepaliveGain(immediate: boolean): void {
    const node = this.keepaliveGain;
    const ctx = this.context;
    const spec = this.keepaliveSpec;
    if (!node || !ctx || !spec) return;
    const target = keepaliveGain(spec.sound, spec.volume, this.ducked);
    const now = ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    if (immediate) {
      node.gain.setValueAtTime(target, now);
      return;
    }
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(target, now + duckRampSec(this.ducked));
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

  private async speak(
    text: string,
    volume: number,
    token: number,
    speech: SpeechChoice,
  ): Promise<void> {
    const synth = window.speechSynthesis;
    if (!synth || token !== this.token) return;
    const voices = await loadVoices(synth);
    if (token !== this.token) return;
    const voice = selectVoice(
      voices.map((item) => ({
        voiceURI: item.voiceURI,
        lang: item.lang,
        localService: item.localService,
        name: item.name,
      })),
      speech.language,
      speech.voiceURI,
    );
    if (!voice) return;
    const match = voices.find((item) => item.voiceURI === voice.voiceURI);
    if (!match) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = match;
    utterance.volume = volume;
    utterance.rate = 1;
    utterance.lang = match.lang || speech.language;
    return await new Promise<void>((resolve) => {
      let settled = false;
      let cap = 0;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(cap);
        if (this.releaseSpeech === finish) this.releaseSpeech = null;
        resolve();
      };
      this.releaseSpeech = finish;
      utterance.onend = finish;
      utterance.onerror = finish;
      cap = window.setTimeout(finish, Math.min(12_000, 800 + text.length * 70));
      synth.speak(utterance);
      if (token !== this.token) finish();
    });
  }

  private async prepare(): Promise<AudioContext> {
    if (!this.context || this.context.state === 'closed') this.context = new AudioContext();
    if (this.context.state === 'suspended') {
      await Promise.race([
        this.context.resume(),
        rejectAfter(1500, 'Audio context stayed suspended.'),
      ]);
    }
    if (this.context.state !== 'running') throw new Error('Audio context stayed suspended.');
    return this.context;
  }
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.8;
  return Math.min(1, Math.max(0, volume));
}

function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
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

function rejectAfter(ms: number, message: string): Promise<never> {
  return new Promise((_, reject) => {
    window.setTimeout(() => reject(new Error(message)), ms);
  });
}
