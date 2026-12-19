/** How long a failed action stays on screen. The banner and disabled Start remain after it goes. */
export const NOTICE_MS = 3000;

export interface Notice {
  text: string;
  token: number;
  at: number;
}

export type NoticeEvent =
  | { type: 'error'; text: string; token: number; at: number }
  | { type: 'success'; writing: boolean }
  | { type: 'expire'; token: number; now: number }
  | { type: 'session'; active: boolean };

/**
 * A repeated refusal must be a new token, or the same sentence would not restart the timer.
 * Draft and preference saves do not clear it. Ending the blocking session clears only that refusal.
 */
export function reduceNotice(current: Notice | null, event: NoticeEvent): Notice | null {
  switch (event.type) {
    case 'error':
      return { text: event.text, token: event.token, at: event.at };
    case 'success':
      return event.writing ? current : null;
    case 'expire': {
      if (!current || current.token !== event.token) return current;
      return event.now - current.at >= NOTICE_MS ? null : current;
    }
    case 'session': {
      if (!current || event.active) return current;
      return current.text.includes('already in progress') ? null : current;
    }
  }
}
