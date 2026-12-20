/** The Bugle calls. Each one is a built-in sound id. */
export const BUGLE_CALLS = {
  start: 'bugle-start',
  interval: 'bugle-interval',
  break: 'bugle-break',
  lastMin: 'bugle-lastmin',
  done: 'bugle-done',
  skip: 'bugle-skip',
  checkpoint: 'bugle-checkpoint',
} as const;

export type BugleCallName = keyof typeof BUGLE_CALLS;

const CALL_BY_ID: Record<string, BugleCallName> = Object.fromEntries(
  Object.entries(BUGLE_CALLS).map(([name, id]) => [id, name as BugleCallName]),
);

export function bugleCallName(soundId: string): BugleCallName | null {
  return CALL_BY_ID[soundId] ?? null;
}

export function isBugleCall(soundId: string | null | undefined): boolean {
  return soundId != null && soundId in CALL_BY_ID;
}
