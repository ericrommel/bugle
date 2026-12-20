import { normalizeSpeechLanguage } from '../core/speech';
import { normalizeVoicePreset, type VoicePreset } from '../core/voice-presets';
import type { BugleTone, SpeechLanguage } from '../core/types';

/** How many times a request may be handed to the audio document. */
export const MAX_PLAYBACK_ATTEMPTS = 3;
/** After this, a request that never finished is obsolete. */
export const PLAYBACK_STALE_MS = 30_000;
/** Wait this long before sending an unaccepted request again. */
export const PLAYBACK_RETRY_MS = 3_000;

export interface PendingPlayback {
  id: string;
  sessionId: string | null;
  sounds: string[];
  voice: string | null;
  volume: number;
  speechLanguage: SpeechLanguage;
  speechVoice: VoicePreset;
  /** Tone for any Bugle call in `sounds`. */
  bugleTone: BugleTone;
  attempts: number;
  /** True once the audio document has started the request. A retry could play twice. */
  accepted: boolean;
  createdAt: number;
  sentAt: number | null;
}

export type PlaybackResultStatus = 'accepted' | 'completed' | 'failed' | 'interrupted' | 'gave-up';

export type PlaybackDecision =
  | { type: 'send'; pending: PendingPlayback }
  | { type: 'wait'; pending: PendingPlayback }
  | { type: 'clear'; record: PlaybackResultStatus | null };

export function createPending(input: {
  id: string;
  sessionId: string | null;
  sounds: string[];
  voice: string | null;
  volume: number;
  speechLanguage: SpeechLanguage;
  speechVoice: VoicePreset;
  bugleTone?: BugleTone;
  now: number;
}): PendingPlayback {
  return {
    id: input.id,
    sessionId: input.sessionId,
    sounds: input.sounds,
    voice: input.voice,
    volume: input.volume,
    speechLanguage: input.speechLanguage,
    speechVoice: normalizeVoicePreset(input.speechVoice),
    bugleTone: normalizeBugleTone(input.bugleTone),
    attempts: 0,
    accepted: false,
    createdAt: input.now,
    sentAt: null,
  };
}

export function markSent(pending: PendingPlayback, now: number): PendingPlayback {
  return { ...pending, attempts: pending.attempts + 1, sentAt: now };
}

export function decideResult(
  pending: PendingPlayback | null,
  result: { id: string; status: Exclude<PlaybackResultStatus, 'gave-up'> },
  now: number,
): PlaybackDecision {
  if (!pending || pending.id !== result.id) {
    return pending ? { type: 'wait', pending } : { type: 'clear', record: null };
  }
  if (result.status === 'accepted') {
    return { type: 'wait', pending: { ...pending, accepted: true } };
  }
  if (result.status === 'completed' || result.status === 'interrupted') {
    return { type: 'clear', record: result.status };
  }
  return failPending(pending, now);
}

export function decideTransportFailure(pending: PendingPlayback, now: number): PlaybackDecision {
  return failPending(pending, now);
}

/**
 * Send again only when the audio document has not accepted the request and the
 * previous attempt is old enough that a second copy is unlikely to overlap.
 */
export function decideResume(
  pending: PendingPlayback | null,
  now: number,
  sessionId: string | null,
): PlaybackDecision {
  if (!pending) return { type: 'clear', record: null };
  if (pending.sessionId && pending.sessionId !== sessionId) {
    return { type: 'clear', record: 'gave-up' };
  }
  if (pending.accepted) {
    const sentAt = pending.sentAt ?? pending.createdAt;
    if (now - sentAt > PLAYBACK_STALE_MS) return { type: 'clear', record: null };
    return { type: 'wait', pending };
  }
  if (!canRetry(pending, now)) return { type: 'clear', record: 'gave-up' };
  if (pending.sentAt != null && now - pending.sentAt < PLAYBACK_RETRY_MS) {
    return { type: 'wait', pending };
  }
  return { type: 'send', pending };
}

export function readPending(value: unknown): PendingPlayback | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || item.id.length === 0 || item.id.length > 80) return null;
  if (!Array.isArray(item.sounds) || !item.sounds.every((sound) => typeof sound === 'string')) {
    return null;
  }
  if (item.voice != null && typeof item.voice !== 'string') return null;
  if (typeof item.volume !== 'number' || !Number.isFinite(item.volume)) return null;
  if (typeof item.attempts !== 'number' || !Number.isInteger(item.attempts) || item.attempts < 0) {
    return null;
  }
  if (typeof item.createdAt !== 'number' || !Number.isFinite(item.createdAt)) return null;
  if (item.sentAt != null && (typeof item.sentAt !== 'number' || !Number.isFinite(item.sentAt))) {
    return null;
  }
  if (item.sessionId != null && typeof item.sessionId !== 'string') return null;
  return {
    id: item.id,
    sessionId: typeof item.sessionId === 'string' ? item.sessionId : null,
    sounds: item.sounds.filter((sound): sound is string => typeof sound === 'string'),
    voice: typeof item.voice === 'string' ? item.voice : null,
    volume: Math.min(1, Math.max(0, item.volume)),
    speechLanguage: normalizeSpeechLanguage(item.speechLanguage),
    speechVoice: normalizeVoicePreset(item.speechVoice),
    bugleTone: normalizeBugleTone(item.bugleTone),
    attempts: item.attempts,
    accepted: item.accepted === true,
    createdAt: item.createdAt,
    sentAt: typeof item.sentAt === 'number' ? item.sentAt : null,
  };
}

function failPending(pending: PendingPlayback, now: number): PlaybackDecision {
  if (pending.accepted || !canRetry(pending, now)) {
    return { type: 'clear', record: pending.accepted ? 'failed' : 'gave-up' };
  }
  return { type: 'wait', pending };
}

function canRetry(pending: PendingPlayback, now: number): boolean {
  return pending.attempts < MAX_PLAYBACK_ATTEMPTS && now - pending.createdAt <= PLAYBACK_STALE_MS;
}

export function normalizeBugleTone(value: unknown): BugleTone {
  return value === 'bright' ? 'bright' : 'gentle';
}
