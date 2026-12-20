import {
  badgeChangeInMs,
  badgeClearAt,
  badgeWrites,
  describeBadge,
  hydrate,
  reduce,
  resolveCallSounds,
  stableStringify,
  testCue,
  type Action,
  type AppliedBadge,
  type AppState,
  type BadgeModel,
  type Effect,
  type PlayEffect,
} from '../core';
import { DEFAULT_KEEPALIVE_VOLUME } from '../core/keepalive';
import { normalizeSpeechLanguage } from '../core/speech';
import { normalizeVoicePreset } from '../core/voice-presets';
import {
  PLAYBACK_RETRY_MS,
  createPending,
  decideResult,
  decideResume,
  decideTransportFailure,
  markSent,
  readPending,
  type PendingPlayback,
  type PlaybackDecision,
  type PlaybackResultStatus,
} from '../platform/playback';
import {
  isClientRequest,
  isPlaybackMessage,
  isTickMessage,
  type ArmMessage,
  type ClientRequest,
  type ClientResponse,
  type PlaybackMessage,
  type PlayMessage,
  type SilenceMessage,
} from '../platform/protocol';
import {
  BADGE_ALARM,
  BADGE_TICK_ALARM,
  DEADLINE_ALARM,
  IMMEDIATE_DEADLINE_LIMIT,
  LAST_PLAYBACK_KEY,
  LEGACY_ALARMS,
  PLAYBACK_ALARM,
  PLAYBACK_KEY,
  STORAGE_KEY,
  WATCHDOG_ALARM,
  advanceBurst,
  alarmWhen,
  legacyStorageMove,
} from '../platform/schedule';

/**
 * Timer state lives in chrome.storage.local. The variables below are only the
 * live connection to the audio document and a guard against a past-deadline loop.
 * Both are rebuilt if the service worker is stopped.
 */
let chain: Promise<void> = Promise.resolve();
let offscreenPort: chrome.runtime.Port | null = null;
let creatingOffscreen: Promise<void> | null = null;
let pastDeadlineBurst = 0;
/** Keeps the audio document up while a test clip plays and no session is running. */
let audioHoldUntil = 0;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task, task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

chrome.runtime.onInstalled.addListener(() => {
  void enqueue(async () => {
    const state = await reconcile();
    await resumePlayback(state);
  });
});

chrome.runtime.onStartup.addListener(() => {
  void enqueue(async () => {
    const state = await reconcile();
    await resumePlayback(state);
  });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === PLAYBACK_ALARM) {
    void enqueue(async () => {
      await resumePlayback(await loadState());
    });
    return;
  }
  if (alarm.name === BADGE_TICK_ALARM) {
    void enqueue(() => refreshRunningBadge());
    return;
  }
  if (alarm.name === BADGE_ALARM) {
    void enqueue(() => clearFinishedBadge());
    return;
  }
  if (alarm.name !== DEADLINE_ALARM && alarm.name !== WATCHDOG_ALARM) return;
  void enqueue(() => reconcile());
});

chrome.commands.onCommand.addListener((command) => {
  void enqueue(() => runCommand(command));
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'offscreen') return;
  offscreenPort = port;
  port.onDisconnect.addListener(() => {
    if (offscreenPort === port) offscreenPort = null;
  });
  port.onMessage.addListener((message) => {
    onPortMessage(message);
  });
  void enqueue(async () => {
    const state = await reconcile();
    await resumePlayback(state);
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (isPlaybackMessage(message)) {
    void enqueue(() => handlePlayback(message));
    return false;
  }
  if (isTickMessage(message)) {
    void (async () => {
      try {
        await enqueue(() => refreshBadge());
        sendResponse({ ok: true });
      } catch {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }
  if (!isClientRequest(message)) return false;
  void (async () => {
    try {
      sendResponse(await enqueue(() => handleClient(message)));
    } catch (error) {
      sendResponse({ ok: false, error: messageOf(error), state: null } satisfies ClientResponse);
    }
  })();
  return true;
});

function onPortMessage(message: unknown): void {
  if (!message || typeof message !== 'object' || !('type' in message)) return;
  if (message.type === 'DEADLINE') void enqueue(() => reconcile());
}

async function handleClient(request: ClientRequest): Promise<ClientResponse> {
  if (request.type === 'GET_STATE') {
    const state = await reconcile();
    return { ok: true, error: null, state };
  }
  if (request.type === 'PREVIEW_SOUND') {
    await previewSound();
    return { ok: true, error: null, state: await loadState() };
  }
  return applyAction(request);
}

async function runCommand(command: string): Promise<void> {
  const state = await loadState();
  if (command === 'toggle-pause') {
    const phase = state.session?.phase;
    if (!state.session || phase === 'completed') return;
    await applyAction(phase === 'paused' ? { type: 'RESUME' } : { type: 'PAUSE' });
    return;
  }
  if (command === 'skip-interval') {
    await applyAction({ type: 'SKIP' });
    return;
  }
  if (command === 'cancel-session') await applyAction({ type: 'CANCEL' });
}

async function applyAction(action: Action): Promise<ClientResponse> {
  const previous = await loadState();
  let result;
  try {
    result = reduce(previous, action, Date.now());
  } catch (error) {
    await noteFailure(error);
    return { ok: false, error: 'The timer could not apply that change.', state: previous };
  }
  if (result.error) return { ok: false, error: result.error, state: previous };
  const state = await commit(previous, result.state, result.effects);
  return { ok: true, error: null, state };
}

async function reconcile(): Promise<AppState> {
  const previous = await loadState();
  let result;
  try {
    result = reduce(previous, { type: 'RECONCILE' }, Date.now());
  } catch (error) {
    await noteFailure(error);
    return previous;
  }
  if (result.error) return previous;
  return commit(previous, result.state, result.effects);
}

async function commit(previous: AppState, next: AppState, effects: Effect[]): Promise<AppState> {
  if (stableStringify(previous) !== stableStringify(next)) await saveState(next);
  await applyEffects(effects, next);
  await syncBadgeAlarm(next);
  await syncBadgeTick(next);
  return next;
}

async function applyEffects(effects: Effect[], state: AppState): Promise<void> {
  await retireForeignPlayback(state.session?.id ?? null);
  let played = false;
  for (const effect of effects) {
    if (effect.type === 'silence') await silencePlayback();
  }
  for (const effect of effects) {
    if (effect.type !== 'play') continue;
    await playEffect(effect, state);
    if (effect.sounds.length > 0 || effect.voice) played = true;
    if (effect.notification) await notify(effect.notification.title, effect.notification.message);
  }
  for (const effect of effects) {
    if (effect.type === 'notify') await notify(effect.title, effect.message);
  }
  const arm = lastOf(effects, 'arm');
  if (arm) await armScheduler(arm, played);
  const badge = lastOf(effects, 'badge');
  if (badge) await applyBadge(badge);
}

async function silencePlayback(): Promise<void> {
  const pending = await loadPending();
  if (pending) await applyDecision({ type: 'clear', record: 'interrupted' }, pending.id);
  await postSilence();
}

async function postSilence(): Promise<void> {
  if (!(await hasOffscreen())) return;
  const port = offscreenPort ?? (await waitForPort(500));
  if (!port) return;
  try {
    port.postMessage({ type: 'SILENCE' } satisfies SilenceMessage);
  } catch (error) {
    await noteFailure(error);
  }
}

async function playEffect(effect: PlayEffect, state: AppState): Promise<void> {
  const pending = createPending({
    id: newPlaybackId(),
    sessionId: state.session?.id ?? null,
    sounds: resolveCallSounds(effect.sounds, state.prefs),
    voice: effect.voice,
    volume: effect.volume,
    speechLanguage: normalizeSpeechLanguage(state.prefs.speechLanguage),
    speechVoice: normalizeVoicePreset(state.prefs.speechVoice),
    bugleTone: state.prefs.bugleTone,
    now: Date.now(),
  });
  await deliver(pending);
}

async function previewSound(): Promise<void> {
  const state = await loadState();
  const cue = testCue(state, Date.now());
  if (cue.sounds.length === 0 && !cue.voice) return;
  audioHoldUntil = Date.now() + 20_000;
  await playEffect(
    { type: 'play', sounds: cue.sounds, voice: cue.voice, volume: cue.volume, notification: null },
    state,
  );
}

async function deliver(pending: PendingPlayback): Promise<void> {
  const sent = markSent(pending, Date.now());
  await savePending(sent);
  try {
    await ensureOffscreen();
    const port = await waitForPort();
    if (!port) throw new Error('The audio player did not connect.');
    port.postMessage(toPlayMessage(sent));
  } catch (error) {
    await noteFailure(error);
    const decision = decideTransportFailure(sent, Date.now());
    if (decision.type === 'clear') await applyDecision(decision, sent.id);
    else await savePending(decision.type === 'wait' ? decision.pending : sent);
  }
  const current = await loadPending();
  if (!current || current.id !== sent.id || current.accepted) return;
  try {
    await chrome.alarms.create(PLAYBACK_ALARM, { when: Date.now() + PLAYBACK_RETRY_MS });
  } catch (error) {
    await noteFailure(error);
  }
}

async function handlePlayback(message: PlaybackMessage): Promise<void> {
  const pending = await loadPending();
  const decision = decideResult(pending, message, Date.now());
  await applyDecision(decision, message.id);
}

async function resumePlayback(state: AppState): Promise<void> {
  const pending = await loadPending();
  const decision = decideResume(pending, Date.now(), state.session?.id ?? null);
  await applyDecision(decision, pending?.id ?? '');
}

async function retireForeignPlayback(sessionId: string | null): Promise<void> {
  const pending = await loadPending();
  if (!pending?.sessionId || pending.sessionId === sessionId) return;
  await applyDecision({ type: 'clear', record: 'gave-up' }, pending.id);
  await postSilence();
}

async function applyDecision(decision: PlaybackDecision, id: string): Promise<void> {
  if (decision.type === 'send') {
    await deliver(decision.pending);
    return;
  }
  if (decision.type === 'wait') {
    await savePending(decision.pending);
    if (decision.pending.accepted) {
      await clearPlaybackAlarm();
      await writeLast('accepted', decision.pending.id);
    }
    return;
  }
  await clearPlaybackAlarm();
  await chrome.storage.local.remove(PLAYBACK_KEY);
  if (decision.record && id) await writeLast(decision.record, id);
}

function toPlayMessage(pending: PendingPlayback): PlayMessage {
  return {
    type: 'PLAY',
    id: pending.id,
    sounds: pending.sounds,
    voice: pending.voice,
    volume: pending.volume,
    speechLanguage: pending.speechLanguage,
    speechVoice: pending.speechVoice,
    bugleTone: pending.bugleTone,
  };
}

function newPlaybackId(): string {
  return `play_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function loadPending(): Promise<PendingPlayback | null> {
  try {
    const stored = await chrome.storage.local.get(PLAYBACK_KEY);
    return readPending(stored[PLAYBACK_KEY]);
  } catch (error) {
    await noteFailure(error);
    return null;
  }
}

async function savePending(pending: PendingPlayback): Promise<void> {
  await chrome.storage.local.set({ [PLAYBACK_KEY]: pending });
}

async function clearPlaybackAlarm(): Promise<void> {
  try {
    await chrome.alarms.clear(PLAYBACK_ALARM);
  } catch (error) {
    await noteFailure(error);
  }
}

async function writeLast(status: PlaybackResultStatus, id: string): Promise<void> {
  try {
    await chrome.storage.local.set({
      [LAST_PLAYBACK_KEY]: { id, status, at: Date.now() },
    });
  } catch (error) {
    await noteFailure(error);
  }
}

async function armScheduler(
  arm: Extract<Effect, { type: 'arm' }>,
  keepDocument: boolean,
): Promise<void> {
  const now = Date.now();
  pastDeadlineBurst = advanceBurst(pastDeadlineBurst, arm.deadlineAt, now);
  const deadlineAt = pastDeadlineBurst > IMMEDIATE_DEADLINE_LIMIT ? null : arm.deadlineAt;
  const active = arm.keepalive || deadlineAt != null;
  await syncAlarms(deadlineAt, active);
  await syncOffscreen(
    {
      type: 'ARM',
      deadlineAt,
      keepalive: arm.keepalive,
      sessionId: arm.sessionId,
      keepaliveSound: arm.keepaliveSound,
      keepaliveVolume: arm.keepaliveVolume,
    },
    keepDocument,
  );
}

async function syncBadgeAlarm(state: AppState): Promise<void> {
  try {
    const clearAt = badgeClearAt(state, Date.now());
    if (clearAt == null) {
      await chrome.alarms.clear(BADGE_ALARM);
      return;
    }
    await chrome.alarms.create(BADGE_ALARM, { when: alarmWhen(clearAt, Date.now()) });
  } catch (error) {
    await noteFailure(error);
  }
}

async function syncBadgeTick(state: AppState): Promise<void> {
  try {
    const phase = state.session?.phase;
    if (phase !== 'running' && phase !== 'transitioning') {
      await chrome.alarms.clear(BADGE_TICK_ALARM);
      return;
    }
    // The badge shows whole minutes, so the worker only needs to wake when one flips.
    const now = Date.now();
    await chrome.alarms.create(BADGE_TICK_ALARM, { when: now + badgeChangeInMs(state, now) });
  } catch (error) {
    await noteFailure(error);
  }
}

async function refreshRunningBadge(): Promise<void> {
  let state: AppState | null = null;
  try {
    state = await loadState();
    await applyBadge(describeBadge(state, Date.now()));
  } catch (error) {
    await noteFailure(error);
  }
  if (state) await syncBadgeTick(state);
}

async function clearFinishedBadge(): Promise<void> {
  const state = await loadState();
  await applyBadge(describeBadge(state, Date.now()));
  await syncBadgeAlarm(state);
}

async function syncAlarms(deadlineAt: number | null, active: boolean): Promise<void> {
  try {
    if (!active) {
      await chrome.alarms.clear(DEADLINE_ALARM);
      await chrome.alarms.clear(WATCHDOG_ALARM);
      return;
    }
    if (deadlineAt == null) await chrome.alarms.clear(DEADLINE_ALARM);
    else await chrome.alarms.create(DEADLINE_ALARM, { when: alarmWhen(deadlineAt, Date.now()) });
    const existing = await chrome.alarms.get(WATCHDOG_ALARM);
    if (!existing) await chrome.alarms.create(WATCHDOG_ALARM, { periodInMinutes: 0.5 });
  } catch (error) {
    await noteFailure(error);
  }
}

async function syncOffscreen(arm: ArmMessage, keepDocument: boolean): Promise<void> {
  const needsDocument =
    Date.now() < audioHoldUntil || keepDocument || arm.keepalive || arm.deadlineAt != null;
  if (!needsDocument) {
    postToOffscreen({
      type: 'ARM',
      deadlineAt: null,
      keepalive: false,
      sessionId: null,
      keepaliveSound: 'silent',
      keepaliveVolume: DEFAULT_KEEPALIVE_VOLUME,
    });
    await closeOffscreen();
    return;
  }
  try {
    await ensureOffscreen();
  } catch (error) {
    await noteFailure(error);
    return;
  }
  const port = await waitForPort();
  if (!port) {
    await noteFailure(new Error('The audio player did not connect.'));
    return;
  }
  port.postMessage(arm);
}

function postToOffscreen(message: ArmMessage): void {
  try {
    offscreenPort?.postMessage(message);
  } catch (error) {
    void noteFailure(error);
  }
}

async function ensureOffscreen(): Promise<void> {
  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  if (await hasOffscreen()) return;
  creatingOffscreen = createOffscreen().finally(() => {
    creatingOffscreen = null;
  });
  await creatingOffscreen;
}

async function createOffscreen(): Promise<void> {
  try {
    // AUDIO_PLAYBACK is the only offscreen reason: alert sounds and optional focus noise.
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Play timer alerts and ambient focus noise while the popup is closed.',
    });
  } catch (error) {
    const message = messageOf(error).toLowerCase();
    if (!message.includes('single offscreen') && !message.includes('only a single offscreen'))
      throw error;
  }
}

async function hasOffscreen(): Promise<boolean> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });
  return contexts.length > 0;
}

async function closeOffscreen(): Promise<void> {
  try {
    if (!(await hasOffscreen())) return;
    await chrome.offscreen.closeDocument();
  } catch (error) {
    await noteFailure(error);
  } finally {
    offscreenPort = null;
  }
}

async function waitForPort(timeoutMs = 2000): Promise<chrome.runtime.Port | null> {
  const start = Date.now();
  while (!offscreenPort && Date.now() - start < timeoutMs) {
    await delay(50);
  }
  return offscreenPort;
}

async function refreshBadge(): Promise<void> {
  try {
    const state = await loadState();
    await applyBadge(describeBadge(state, Date.now()));
  } catch (error) {
    await noteFailure(error);
  }
}

/** What the toolbar shows now. Lost when the worker stops, and then written again in full. */
let appliedBadge: AppliedBadge | null = null;

async function applyBadge(badge: BadgeModel): Promise<void> {
  const now = Date.now();
  const writes = badgeWrites(appliedBadge, badge, now);
  try {
    if (writes.text) await chrome.action.setBadgeText({ text: badge.text });
    if (writes.colors && badge.text) {
      await chrome.action.setBadgeBackgroundColor({ color: badge.color });
      await chrome.action.setBadgeTextColor({ color: badge.textColor });
    }
    if (writes.title) await chrome.action.setTitle({ title: badge.title });
    appliedBadge = {
      text: badge.text,
      color: writes.colors && !badge.text ? (appliedBadge?.color ?? '') : badge.color,
      textColor: badge.textColor,
      title: writes.title ? badge.title : (appliedBadge?.title ?? badge.title),
      status: writes.title ? badge.status : (appliedBadge?.status ?? badge.status),
      titleAt: writes.title ? now : (appliedBadge?.titleAt ?? now),
    };
  } catch (error) {
    appliedBadge = null;
    await noteFailure(error);
  }
}

async function notify(title: string, message: string): Promise<void> {
  try {
    const id = `bugle-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    await chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
      title,
      message,
    });
  } catch (error) {
    await noteFailure(error);
  }
}

let migration: Promise<void> | null = null;

/** Moves data saved under the project's old name. Runs once per worker start. */
async function migrateLegacyStorage(): Promise<void> {
  try {
    const stored = await chrome.storage.local.get(null);
    const move = legacyStorageMove(stored);
    if (Object.keys(move.set).length > 0) await chrome.storage.local.set(move.set);
    if (move.remove.length > 0) await chrome.storage.local.remove(move.remove);
    for (const name of LEGACY_ALARMS) await chrome.alarms.clear(name);
  } catch (error) {
    migration = null;
    await noteFailure(error);
  }
}

async function loadState(): Promise<AppState> {
  await (migration ??= migrateLegacyStorage());
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return hydrate(stored[STORAGE_KEY]);
}

async function saveState(state: AppState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

async function noteFailure(error: unknown): Promise<void> {
  const message = messageOf(error);
  console.error('Bugle:', message);
  try {
    await chrome.storage.local.set({ diagnostics: { message, at: Date.now() } });
  } catch {
    // The original failure is already logged.
  }
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function lastOf<T extends Effect['type']>(
  effects: Effect[],
  type: T,
): Extract<Effect, { type: T }> | null {
  for (let index = effects.length - 1; index >= 0; index -= 1) {
    const effect = effects[index];
    if (effect?.type === type) return effect as Extract<Effect, { type: T }>;
  }
  return null;
}
