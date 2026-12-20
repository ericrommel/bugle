import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYBACK_ATTEMPTS,
  PLAYBACK_RETRY_MS,
  PLAYBACK_STALE_MS,
  createPending,
  decideResult,
  decideResume,
  decideTransportFailure,
  markSent,
  readPending,
  type PendingPlayback,
} from '../../src/platform/playback';

function pending(overrides: Partial<PendingPlayback> = {}): PendingPlayback {
  return {
    ...createPending({
      id: 'play_1',
      sessionId: 'session_1',
      sounds: ['chime'],
      voice: '5 minutes remaining.',
      volume: 0.8,
      speechLanguage: 'en',
      speechVoiceURI: '',
      now: 1_000,
    }),
    ...overrides,
  };
}

describe('playback acknowledgements', () => {
  it('counts a send and then accepts without scheduling another copy', () => {
    const sent = markSent(pending(), 1_100);
    expect(sent.attempts).toBe(1);
    expect(sent.sentAt).toBe(1_100);
    const accepted = decideResult(sent, { id: 'play_1', status: 'accepted' }, 1_200);
    expect(accepted).toEqual({ type: 'wait', pending: { ...sent, accepted: true } });
    expect(decideResume(sent, 1_100 + PLAYBACK_RETRY_MS, 'session_1').type).toBe('send');
    const acceptedPending = { ...sent, accepted: true };
    expect(decideResume(acceptedPending, 1_100 + PLAYBACK_RETRY_MS, 'session_1')).toEqual({
      type: 'wait',
      pending: acceptedPending,
    });
  });

  it('retries a failure until the attempt or age limit, and not after acceptance', () => {
    const sent = markSent(pending(), 1_100);
    expect(decideResult(sent, { id: 'play_1', status: 'failed' }, 1_200)).toEqual({
      type: 'wait',
      pending: sent,
    });
    expect(decideTransportFailure(sent, 1_200)).toEqual({ type: 'wait', pending: sent });

    const exhausted = markSent(
      pending({ attempts: MAX_PLAYBACK_ATTEMPTS - 1, sentAt: 1_000 }),
      2_000,
    );
    expect(exhausted.attempts).toBe(MAX_PLAYBACK_ATTEMPTS);
    expect(decideResult(exhausted, { id: 'play_1', status: 'failed' }, 2_100)).toEqual({
      type: 'clear',
      record: 'gave-up',
    });

    const stale = pending({ attempts: 1, sentAt: 1_100 });
    expect(
      decideResult(stale, { id: 'play_1', status: 'failed' }, 1_000 + PLAYBACK_STALE_MS + 1),
    ).toEqual({
      type: 'clear',
      record: 'gave-up',
    });

    const accepted = pending({ attempts: 1, sentAt: 1_100, accepted: true });
    expect(decideResult(accepted, { id: 'play_1', status: 'failed' }, 1_200)).toEqual({
      type: 'clear',
      record: 'failed',
    });
    expect(decideResume(accepted, 1_000 + PLAYBACK_STALE_MS, 'session_1')).toEqual({
      type: 'wait',
      pending: accepted,
    });
    expect(decideResume(accepted, 1_100 + PLAYBACK_STALE_MS + 1, 'session_1')).toEqual({
      type: 'clear',
      record: null,
    });
  });

  it('clears a finished or interrupted request and ignores a result for a replaced one', () => {
    const current = pending();
    expect(decideResult(current, { id: 'play_1', status: 'completed' }, 2_000)).toEqual({
      type: 'clear',
      record: 'completed',
    });
    expect(decideResult(current, { id: 'play_1', status: 'interrupted' }, 2_000)).toEqual({
      type: 'clear',
      record: 'interrupted',
    });
    expect(decideResult(current, { id: 'play_old', status: 'interrupted' }, 2_000)).toEqual({
      type: 'wait',
      pending: current,
    });
    expect(decideResult(null, { id: 'play_old', status: 'completed' }, 2_000)).toEqual({
      type: 'clear',
      record: null,
    });
  });

  it('drops a request whose session was replaced and waits out the retry gap', () => {
    const sent = markSent(pending(), 5_000);
    expect(decideResume(sent, 5_000 + PLAYBACK_RETRY_MS - 1, 'session_1')).toEqual({
      type: 'wait',
      pending: sent,
    });
    expect(decideResume(sent, 5_000 + PLAYBACK_RETRY_MS, 'session_1').type).toBe('send');
    expect(decideResume(sent, 5_000 + PLAYBACK_RETRY_MS, 'session_2')).toEqual({
      type: 'clear',
      record: 'gave-up',
    });
    expect(decideResume(null, 5_000, 'session_1')).toEqual({ type: 'clear', record: null });
    const preview = pending({ sessionId: null, attempts: 1, sentAt: 5_000 });
    expect(decideResume(preview, 5_000 + PLAYBACK_RETRY_MS, 'session_9').type).toBe('send');
  });

  it('reads a stored request and rejects a damaged one', () => {
    const stored = readPending({
      id: 'play_9',
      sessionId: 'session_9',
      sounds: ['bell'],
      voice: 'Hola',
      volume: 2,
      speechLanguage: 'es',
      speechVoiceURI: '  es-voice  ',
      attempts: 1,
      accepted: true,
      createdAt: 50,
      sentAt: 80,
    });
    expect(stored).toMatchObject({
      id: 'play_9',
      sounds: ['bell'],
      volume: 1,
      speechLanguage: 'es',
      speechVoiceURI: 'es-voice',
      accepted: true,
    });
    expect(readPending(null)).toBeNull();
    expect(readPending({ id: '', sounds: [], volume: 1, attempts: 0, createdAt: 1 })).toBeNull();
    expect(readPending({ ...pending(), sounds: 'chime' })).toBeNull();
    expect(readPending({ ...pending(), sounds: ['bell', 4] })).toBeNull();
  });
});
