import { describe, expect, it } from 'vitest';
import { NOTICE_MS, reduceNotice, type Notice } from '../../src/ui/notice';

const refusal = 'A session is already in progress. Stop it before starting another.';

function shown(text: string, token = 1, at = 0): Notice {
  return { text, token, at };
}

describe('action notices', () => {
  it('replaces a notice even when the sentence is the same', () => {
    const first = reduceNotice(null, { type: 'error', text: refusal, token: 1, at: 0 });
    const second = reduceNotice(first, { type: 'error', text: refusal, token: 2, at: 1000 });
    expect(second).toEqual({ text: refusal, token: 2, at: 1000 });
  });

  it('keeps the notice until the timeout and then drops it', () => {
    const current = shown(refusal, 4, 1_000);
    expect(reduceNotice(current, { type: 'expire', token: 4, now: 1_000 + NOTICE_MS - 1 })).toBe(
      current,
    );
    expect(reduceNotice(current, { type: 'expire', token: 4, now: 1_000 + NOTICE_MS })).toBeNull();
  });

  it('ignores an older timeout after a newer refusal', () => {
    const newer = shown(refusal, 5, 2_000);
    expect(reduceNotice(newer, { type: 'expire', token: 4, now: 9_000 })).toBe(newer);
  });

  it('leaves the refusal up while the session is still blocking', () => {
    const current = shown(refusal);
    expect(reduceNotice(current, { type: 'session', active: true })).toBe(current);
  });

  it('clears the refusal as soon as that session is no longer blocking', () => {
    expect(reduceNotice(shown(refusal), { type: 'session', active: false })).toBeNull();
  });

  it('keeps a different error when the session ends', () => {
    const current = shown('Give the preset a name.');
    expect(reduceNotice(current, { type: 'session', active: false })).toBe(current);
  });

  it('does not clear a notice when a draft or preference save succeeds', () => {
    const current = shown(refusal);
    expect(reduceNotice(current, { type: 'success', writing: true })).toBe(current);
  });

  it('clears a notice when another action succeeds', () => {
    expect(reduceNotice(shown(refusal), { type: 'success', writing: false })).toBeNull();
  });
});
