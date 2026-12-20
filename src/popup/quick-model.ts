import type { DisplayModel, Phase } from '../core';

/** Colour state for the timer and the progress bar. */
export type ClockState = 'idle' | 'running' | 'break' | 'final' | 'paused';

export function clockState(display: DisplayModel): ClockState {
  if (display.phase === 'transitioning') return 'break';
  if (display.phase === 'paused') return 'paused';
  if (display.phase === 'running') {
    return display.primaryRemainingMs <= 60_000 ? 'final' : 'running';
  }
  return 'idle';
}

/** A session that owns the clock: running, between intervals, or paused. */
export function isLive(phase: Phase): boolean {
  return phase === 'running' || phase === 'transitioning' || phase === 'paused';
}

export type PrimaryAction = 'start' | 'pause' | 'resume';

export function primaryAction(phase: Phase): PrimaryAction {
  if (phase === 'running' || phase === 'transitioning') return 'pause';
  if (phase === 'paused') return 'resume';
  return 'start';
}

export const PRIMARY_LABEL: Record<PrimaryAction, string> = {
  start: 'Start',
  pause: 'Pause',
  resume: 'Resume',
};

/**
 * One plain line under the setup name. It replaces the old "Completed" pill, which
 * looked like a radio button and only repeated the phase. Idle says nothing: the
 * Start button already says what happens next. Bugle keeps no history, so there is
 * no "sessions today" count to show without storing more data.
 */
export function statusLine(
  display: DisplayModel,
  endReason: 'completed' | 'skipped' | null,
): string {
  const position =
    display.intervalCount > 1 ? `${display.intervalIndex + 1} of ${display.intervalCount}` : '';
  switch (display.phase) {
    case 'idle':
      return '';
    case 'running':
      if (!position) return 'Running';
      // An unnamed interval is called "Interval N", which the position already says.
      return display.intervalName === `Interval ${display.intervalIndex + 1}`
        ? position
        : `${display.intervalName} · ${position}`;
    case 'paused':
      return position ? `Paused · ${position}` : 'Paused';
    case 'transitioning':
      return display.nextIntervalName ? `Break · Next: ${display.nextIntervalName}` : 'Break';
    case 'completed':
      return endReason === 'skipped' ? 'Session skipped' : '✓ Session done';
  }
}

/** Short label for the slim status strip in the setup view. */
export function stripLabel(phase: Phase): string {
  if (phase === 'transitioning') return 'Break';
  if (phase === 'paused') return 'Paused';
  return 'Running';
}
