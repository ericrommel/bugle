import { formatClock, type Phase } from '../core';

const KEPT = 'This session keeps the settings it started with. Edits apply next time.';

/** Sentence for a session that still owns the clock. Idle and completed return null. */
export function sessionNote(phase: Phase, remainingMs: number): string | null {
  const left = formatClock(remainingMs);
  if (phase === 'running') return `Running · ${left} left. ${KEPT}`;
  if (phase === 'paused') return `Paused · ${left} left. ${KEPT}`;
  if (phase === 'transitioning') {
    return `Between intervals · ${left} until the next part. ${KEPT}`;
  }
  return null;
}
