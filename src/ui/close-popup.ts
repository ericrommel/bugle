import type { AppState } from '../core';

/** Close after a popup Start or Restart that actually began a session. */
export function closeIfNewSession(
  previousId: string | null,
  response: { ok: boolean; state: AppState | null },
): void {
  const next = response.state?.session;
  if (!response.ok || !next || next.phase === 'completed') return;
  if (next.id === previousId) return;
  window.close();
}
