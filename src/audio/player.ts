import { normalizeKeepaliveSound, normalizeKeepaliveVolume } from '../core/keepalive';
import { parseArmyCallId, resolveArmySound } from '../core/army-calls';
import { bugleCallName } from '../core/sound-sets';
import { selectVoice, type SpeechChoice } from '../core/speech';
import type { BugleTone, KeepaliveSound } from '../core/types';
import { playArmyCall } from './army-synth';
import { createBugleOutput, playCall, type BugleOutput } from './bugle-synth';
import { renderBrownNoise, renderPinkNoise } from './noise';
import { isBuiltinSound, renderBuiltin, renderKeepalive } from './samples';
import { duckRampSec, keepaliveGain, renderedKeepalive, type KeepaliveSpec } from './soundscape';

type LoadCustom = (id: string) => Promise<ArrayBuffer | null>;

export type PlaybackStatus = 'completed' | 'failed' | 'interrupted';

const DEFAULT_SPEECH: SpeechChoice = { language: 'en', voice: 'woman' };

/** Extra choices for one alert. */
export interface PlayExtras {
  /** Tone for any Bugle call in the request. Gentle by default. */
  tone?: BugleTone;
  /** Runs when the first alert sound starts. The popup uses it for the timer pulse. */
  onSound?: () => void;
}

/** Reverb tail after the last note of a call, in seconds. */
const CALL_TAIL_SEC = 0.15;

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
  /**
   * One Bugle output per AudioContext (createBugleOutput builds a reverb and noise once).
   * Calls go through `gate`, which carries the volume and is cut when an alert is interrupted.
   */
  private bugle: { ctx: AudioContext; gate: GainNode; output: BugleOutput } | null = null;
  private callEndsAt = 0;
  private releaseCall: (() => void) | null = null;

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
    extras: PlayExtras = {},
  ): Promise<PlaybackStatus> {
    this.interruptAlerts();
    const token = this.token;
    const level = clampVolume(volume);
    const tone = extras.tone === 'bright' ? 'bright' : 'gentle';
    this.duck();
    try {
      await this.prepare();
      if (this.token !== token) return 'interrupted';
      onAccepted?.();
      let announced = false;
      for (const soundId of sounds) {
        if (token !== this.token) return 'interrupted';
        if (!announced && soundId !== 'none') {
          announced = true;
          extras.onSound?.();
        }
        await this.playOne(soundId, level, loadCustom, tone);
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
    this.releaseCall?.();
    this.releaseCall = null;
    this.cutBugleCall();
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

  private async playOne(
    soundId: string,
    volume: number,
    loadCustom: LoadCustom,
    tone: BugleTone,
  ): Promise<void> {
    if (soundId === 'none') return;
    const ctx = await this.prepare();
    // A stored Army call should arrive resolved; if not, play its Bugle fallback.
    const id = resolveArmySound(soundId, 'en', false);
    const call = bugleCallName(id);
    if (call) {
      await this.playCallWith(ctx, volume, (output) => playCall(ctx, output, call, tone));
      return;
    }
    const army = parseArmyCallId(id);
    if (army) {
      await this.playCallWith(ctx, volume, (output) => playArmyCall(ctx, output, army.call, tone));
      return;
    }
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

  private bugleFor(ctx: AudioContext): { gate: GainNode; output: BugleOutput } {
    if (this.bugle && this.bugle.ctx === ctx) return this.bugle;
    const gate = ctx.createGain();
    gate.connect(ctx.destination);
    this.bugle = { ctx, gate, output: createBugleOutput(ctx, gate) };
    return this.bugle;
  }

  /** Plays one call and resolves when it has finished, so speech follows it. */
  private playCallWith(
    ctx: AudioContext,
    volume: number,
    schedule: (output: BugleOutput) => number,
  ): Promise<void> {
    const { gate, output } = this.bugleFor(ctx);
    gate.gain.setValueAtTime(volume, ctx.currentTime);
    const length = schedule(output);
    this.callEndsAt = ctx.currentTime + length + CALL_TAIL_SEC + 0.2;
    return new Promise((resolve) => {
      let timer = 0;
      const finish = () => {
        window.clearTimeout(timer);
        if (this.releaseCall === finish) this.releaseCall = null;
        resolve();
      };
      this.releaseCall = finish;
      timer = window.setTimeout(finish, (length + CALL_TAIL_SEC) * 1000);
    });
  }

  /**
   * Notes of a call are scheduled ahead and cannot be reached one by one. To stop a call
   * that is still sounding, mute and drop its output; the next call builds a fresh one.
   * This only happens on an interruption, so normally one output serves the whole context.
   */
  private cutBugleCall(): void {
    const bugle = this.bugle;
    if (!bugle || bugle.ctx.currentTime >= this.callEndsAt) return;
    bugle.gate.gain.cancelScheduledValues(bugle.ctx.currentTime);
    bugle.gate.gain.setValueAtTime(0, bugle.ctx.currentTime);
    bugle.gate.disconnect();
    this.bugle = null;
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
      speech.voice,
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
