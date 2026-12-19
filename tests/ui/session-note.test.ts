import { describe, expect, it } from 'vitest';
import { sessionNote } from '../../src/ui/session-note';

const kept = 'This session keeps the settings it started with. Edits apply next time.';

describe('session note', () => {
  it('names the phase and the time still on the clock', () => {
    expect(sessionNote('running', 1_450_000)).toBe(`Running · 24:10 left. ${kept}`);
    expect(sessionNote('paused', 1_450_000)).toBe(`Paused · 24:10 left. ${kept}`);
    expect(sessionNote('transitioning', 5_000)).toBe(
      `Between intervals · 0:05 until the next part. ${kept}`,
    );
  });

  it('is absent when nothing is blocking a new start', () => {
    expect(sessionNote('idle', 0)).toBeNull();
    expect(sessionNote('completed', 0)).toBeNull();
  });
});
