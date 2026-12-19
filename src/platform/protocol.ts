import type { Action, AppState } from '../core';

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
}

export interface PlayMessage {
  type: 'PLAY';
  sounds: string[];
  voice: string | null;
  volume: number;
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

const ACTION_TYPES = [
  'RECONCILE',
  'SET_DRAFT',
  'SET_PREFS',
  'SELECT_PRESET',
  'SAVE_PRESET',
  'UPDATE_PRESET',
  'DUPLICATE_PRESET',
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
