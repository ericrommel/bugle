import { describe, expect, it } from 'vitest';
import {
  LAST_PLAYBACK_KEY,
  LEGACY_STORAGE_KEY,
  PLAYBACK_KEY,
  STORAGE_KEY,
  legacyStorageMove,
} from '../../src/platform/schedule';

describe('moving data saved under the old project name', () => {
  it('uses the Bugle names now', () => {
    expect(STORAGE_KEY).toBe('bugle');
    expect(PLAYBACK_KEY).toBe('bugle-playback');
    expect(LAST_PLAYBACK_KEY).toBe('bugle-last-playback');
  });

  it('copies the old timer state to the new key and removes the old keys', () => {
    const move = legacyStorageMove({
      [LEGACY_STORAGE_KEY]: { version: 1 },
      'splittimer-playback': { id: 'old' },
    });
    expect(move.set).toEqual({ [STORAGE_KEY]: { version: 1 } });
    expect(move.remove).toEqual([LEGACY_STORAGE_KEY, 'splittimer-playback']);
  });

  it('keeps data already under the new key', () => {
    const move = legacyStorageMove({
      [LEGACY_STORAGE_KEY]: { old: true },
      [STORAGE_KEY]: { new: true },
    });
    expect(move.set).toEqual({});
    expect(move.remove).toEqual([LEGACY_STORAGE_KEY]);
  });

  it('does nothing once moved', () => {
    expect(legacyStorageMove({ [STORAGE_KEY]: {} })).toEqual({ set: {}, remove: [] });
  });
});
