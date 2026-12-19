import { AlertPlayer } from '../audio/player';
import { loadCustomSound } from '../platform/sound-store';
import type { ArmMessage } from '../platform/protocol';

const player = new AlertPlayer();
let port: chrome.runtime.Port | null = null;
let timer = 0;
let armed: ArmMessage = { type: 'ARM', deadlineAt: null, keepalive: false, sessionId: null };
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
    };
    try {
      if (armed.keepalive) await player.startKeepalive();
      else player.stopKeepalive();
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
    const play = message as { sounds?: unknown; voice?: unknown; volume?: unknown };
    const sounds = Array.isArray(play.sounds)
      ? play.sounds.filter((item) => typeof item === 'string')
      : [];
    const voice = typeof play.voice === 'string' ? play.voice : null;
    const volume = typeof play.volume === 'number' ? play.volume : 0.8;
    await player.play(sounds, voice, volume, loadCustomSound);
    return;
  }
  if (type === 'PREVIEW') {
    const preview = message as { soundId?: unknown; volume?: unknown };
    if (typeof preview.soundId !== 'string') return;
    const volume = typeof preview.volume === 'number' ? preview.volume : 0.8;
    await player.play([preview.soundId], null, volume, loadCustomSound);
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
        void chrome.runtime.sendMessage({ type: 'TICK' }).catch(() => undefined);
      }
      schedule();
    },
    Math.min(1000, remaining),
  );
}

connect();
