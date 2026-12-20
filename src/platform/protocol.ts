import type { VoicePreset } from '../core/voice-presets';
import type { Action, AppState, BugleTone, KeepaliveSound, SpeechLanguage } from '../core';

export interface ClientResponse {
  ok: boolean;
  error: string | null;
  state: AppState | null;
}

export interface PreviewRequest {
  type: 'PREVIEW_SOUND';
}

export interface GetStateRequest {
  type: 'GET_STATE';
}

export type ClientRequest = Action | GetStateRequest | PreviewRequest;

export interface ArmMessage {
  type: 'ARM';
  deadlineAt: number | null;
  keepalive: boolean;
  sessionId: string | null;
  keepaliveSound: KeepaliveSound;
  keepaliveVolume: number;
}

export interface PlayMessage {
  type: 'PLAY';
  id: string;
  sounds: string[];
  voice: string | null;
  volume: number;
  speechLanguage: SpeechLanguage;
  speechVoice: VoicePreset;
  bugleTone: BugleTone;
}

export interface PlaybackMessage {
  type: 'PLAYBACK';
  id: string;
  status: 'accepted' | 'completed' | 'failed' | 'interrupted';
}

export interface SilenceMessage {
  type: 'SILENCE';
}

export interface TickMessage {
  type: 'TICK';
}

export interface PreviewMessage {
  type: 'PREVIEW';
  soundId: string;
  volume: number;
}

/**
 * Sent by the audio document when an alert sound starts, so an open popup can pulse
 * the timer. The worker ignores it.
 */
export interface CallPlayedMessage {
  type: 'CALL_PLAYED';
}

export function isCallPlayedMessage(value: unknown): value is CallPlayedMessage {
  return Boolean(
    value && typeof value === 'object' && 'type' in value && value.type === 'CALL_PLAYED',
  );
}

const ACTION_TYPES = [
  'RECONCILE',
  'SET_DRAFT',
  'SET_PREFS',
  'SELECT_PRESET',
  'SAVE_PRESET',
  'UPDATE_PRESET',
  'DUPLICATE_PRESET',
  'IMPORT_PRESET',
  'DELETE_PRESET',
  'RESET_BUILTIN',
  'RESET_BUILTINS',
  'ADD_CUSTOM_SOUND',
  'DELETE_CUSTOM_SOUND',
  'START',
  'START_PRESET',
  'PAUSE',
  'RESUME',
  'CANCEL',
  'RESTART',
  'SKIP',
  'SEEK',
] as const;

export function isClientRequest(value: unknown): value is ClientRequest {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  const type = value.type;
  if (type === 'GET_STATE') return true;
  if (type === 'PREVIEW_SOUND') return true;
  return typeof type === 'string' && (ACTION_TYPES as readonly string[]).includes(type);
}

export function isTickMessage(value: unknown): value is TickMessage {
  return Boolean(value && typeof value === 'object' && 'type' in value && value.type === 'TICK');
}

export function isPlaybackMessage(value: unknown): value is PlaybackMessage {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  if (value.type !== 'PLAYBACK') return false;
  const message = value as Partial<PlaybackMessage>;
  return (
    typeof message.id === 'string' &&
    (message.status === 'accepted' ||
      message.status === 'completed' ||
      message.status === 'failed' ||
      message.status === 'interrupted')
  );
}
