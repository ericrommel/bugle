import type { KeepaliveSound } from '../core/types';
import { KEEPALIVE_GAIN } from './samples';

/** Brown and pink noise drop to this fraction of the slider level during an alert. */
export const DUCK_RATIO = 0.2;

/** Attack of the duck, in seconds. */
export const DUCK_DOWN_SEC = 0.15;

/** Release after the alert or announcement finishes, in seconds. */
export const DUCK_UP_SEC = 0.4;

export interface KeepaliveSpec {
  sound: KeepaliveSound;
  volume: number;
}

/**
 * A focus loop at zero gain would look like silence to Chrome.
 * The quiet 40 Hz tone keeps the document awake in that case.
 */
export function renderedKeepalive(sound: KeepaliveSound, volume: number): KeepaliveSound {
  if (sound !== 'silent' && volume <= 0) return 'silent';
  return sound;
}

export function keepaliveGain(sound: KeepaliveSound, volume: number, ducked: boolean): number {
  if (renderedKeepalive(sound, volume) === 'silent') return KEEPALIVE_GAIN;
  const base = Math.min(1, Math.max(0, volume));
  return ducked ? base * DUCK_RATIO : base;
}

export function duckRampSec(ducked: boolean): number {
  return ducked ? DUCK_DOWN_SEC : DUCK_UP_SEC;
}
