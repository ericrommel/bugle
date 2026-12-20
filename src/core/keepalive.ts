import type { KeepaliveSound } from './types';

/** Starting level for brown and pink noise. The quiet tone does not use it. */
export const DEFAULT_KEEPALIVE_VOLUME = 0.25;

export const KEEPALIVE_SOUNDS: ReadonlyArray<{ id: KeepaliveSound; label: string }> = [
  { id: 'silent', label: 'Silent keepalive (40 Hz)' },
  { id: 'brown', label: 'Brown noise' },
  { id: 'pink', label: 'Pink noise' },
];

export function normalizeKeepaliveSound(value: unknown): KeepaliveSound {
  if (value === 'brown' || value === 'pink' || value === 'silent') return value;
  return 'silent';
}

/** A missing or non-finite value becomes the default. Numbers clamp to 0–1. */
export function normalizeKeepaliveVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_KEEPALIVE_VOLUME;
  return Math.min(1, Math.max(0, value));
}
