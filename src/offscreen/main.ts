import { AlertPlayer } from '../audio/player';
import {
  DEFAULT_KEEPALIVE_VOLUME,
  normalizeKeepaliveSound,
  normalizeKeepaliveVolume,
} from '../core/keepalive';
import { normalizeSpeechLanguage } from '../core/speech';
import { normalizeVoicePreset } from '../core/voice-presets';
import { normalizeBugleTone } from '../platform/playback';
import { loadCustomSound } from '../platform/sound-store';
import type {
  ArmMessage,
  CallPlayedMessage,
  PlaybackMessage,
  PlayMessage,
} from '../platform/protocol';

const player = new AlertPlayer();
let port: chrome.runtime.Port | null = null;
let timer = 0;
let armed: ArmMessage = {
  type: 'ARM',
  deadlineAt: null,
  keepalive: false,
  sessionId: null,
  keepaliveSound: 'silent',
  keepaliveVolume: DEFAULT_KEEPALIVE_VOLUME,
};
let firedToken = '';
let pageGoingAway = false;

window.addEventListener('pagehide', () => {
  pageGoingAway = true;
  window.clearTimeout(timer);
});

function connect(): void {
  if (pageGoingAway) return;
  port = chrome.runtime.connect({ name: 'offscreen' });
  port.onMessage.addListener((message: unknown) => {
    void onPortMessage(message);
  });
  port.onDisconnect.addListener(() => {
    port = null;
    if (!pageGoingAway) window.setTimeout(connect, 300);
  });
}

async function onPortMessage(message: unknown): Promise<void> {
  if (!message || typeof message !== 'object' || !('type' in message)) return;
  const type = message.type;
  if (type === 'ARM') {
    const arm = message as Partial<ArmMessage>;
    armed = {
      type: 'ARM',
      deadlineAt: typeof arm.deadlineAt === 'number' ? arm.deadlineAt : null,
      keepalive: Boolean(arm.keepalive),
      sessionId: typeof arm.sessionId === 'string' ? arm.sessionId : null,
      keepaliveSound: normalizeKeepaliveSound(arm.keepaliveSound),
      keepaliveVolume: normalizeKeepaliveVolume(arm.keepaliveVolume),
    };
    try {
      if (armed.keepalive) {
        await player.startKeepalive({
          sound: armed.keepaliveSound,
          volume: armed.keepaliveVolume,
        });
      } else player.stopKeepalive();
    } finally {
      schedule();
    }
    return;
  }
  if (type === 'SILENCE') {
    player.stopAlerts();
    return;
  }
  if (type === 'PLAY') {
    const play = message as Partial<PlayMessage>;
    const sounds = Array.isArray(play.sounds)
      ? play.sounds.filter((item) => typeof item === 'string')
      : [];
    const voice = typeof play.voice === 'string' ? play.voice : null;
    const volume = typeof play.volume === 'number' ? play.volume : 0.8;
    const id = typeof play.id === 'string' ? play.id : '';
    const status = await player.play(
      sounds,
      voice,
      volume,
      loadCustomSound,
      {
        language: normalizeSpeechLanguage(play.speechLanguage),
        voice: normalizeVoicePreset(play.speechVoice),
      },
      () => reportPlayback(id, 'accepted'),
      { tone: normalizeBugleTone(play.bugleTone), onSound: announceCall },
    );
    reportPlayback(id, status);
    return;
  }
  if (type === 'PREVIEW') {
    const preview = message as { soundId?: unknown; volume?: unknown; bugleTone?: unknown };
    if (typeof preview.soundId !== 'string') return;
    const volume = typeof preview.volume === 'number' ? preview.volume : 0.8;
    await player.play([preview.soundId], null, volume, loadCustomSound, undefined, undefined, {
      tone: normalizeBugleTone(preview.bugleTone),
      onSound: announceCall,
    });
  }
}

function schedule(): void {
  window.clearTimeout(timer);
  const deadlineAt = armed.deadlineAt;
  if (deadlineAt == null) return;
  const remaining = deadlineAt - Date.now();
  if (remaining <= 0) {
    const token = `${armed.sessionId ?? ''}:${deadlineAt}`;
    if (firedToken !== token) {
      firedToken = token;
      try {
        port?.postMessage({ type: 'DEADLINE', sessionId: armed.sessionId, deadlineAt });
      } catch {
        // The service worker backup alarm reconciles if this message is lost.
      }
    }
    return;
  }
  timer = window.setTimeout(
    () => {
      if (armed.keepalive || armed.deadlineAt != null) {
        // A fresh message wakes the worker. The long-lived port can go quiet
        // after the worker sleeps, which left the toolbar time stuck.
        void wakeWorker();
      }
      schedule();
    },
    Math.min(1000, remaining),
  );
}

async function wakeWorker(): Promise<void> {
  try {
    await chrome.runtime.sendMessage({ type: 'TICK' });
  } catch {
    // The badge alarm wakes the worker if this message is lost.
  }
}

/** Lets an open popup pulse the timer. Nobody listening is fine. */
function announceCall(): void {
  chrome.runtime.sendMessage({ type: 'CALL_PLAYED' } satisfies CallPlayedMessage).catch(() => {
    // No popup is open.
  });
}

function reportPlayback(id: string, status: PlaybackMessage['status']): void {
  if (!id) return;
  void sendPlayback({ type: 'PLAYBACK', id, status });
}

async function sendPlayback(message: PlaybackMessage): Promise<void> {
  try {
    await chrome.runtime.sendMessage(message);
  } catch {
    // The worker retries a request the audio document has not accepted.
  }
}

connect();
