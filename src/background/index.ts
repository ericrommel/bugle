import {
  badgeClearAt,
  describeBadge,
  hydrate,
  reduce,
  stableStringify,
  testCue,
  type Action,
  type AppState,
  type Effect,
  type PlayEffect,
} from '../core';
import {
  BADGE_ALARM,
  BADGE_TICK_ALARM,
  DEADLINE_ALARM,
  IMMEDIATE_DEADLINE_LIMIT,
  STORAGE_KEY,
  WATCHDOG_ALARM,
  advanceBurst,
  alarmWhen,
} from '../platform/schedule';
import {
  isClientRequest,
  isTickMessage,
  type ArmMessage,
  type ClientRequest,
  type ClientResponse,
  type PlayMessage,
  type SilenceMessage,
} from '../platform/protocol';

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
  void enqueue(() => reconcile());
});

chrome.runtime.onStartup.addListener(() => {
  void enqueue(() => reconcile());
});

chrome.alarms.onAlarm.addListener((alarm) => {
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
  void enqueue(() => reconcile());
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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
  await applyEffects(effects);
  await syncBadgeAlarm(next);
  await syncBadgeTick(next);
  return next;
}

async function applyEffects(effects: Effect[]): Promise<void> {
  let played = false;
  for (const effect of effects) {
    if (effect.type === 'silence') await silencePlayback();
  }
  for (const effect of effects) {
    if (effect.type !== 'play') continue;
    await playEffect(effect);
    if (effect.sounds.length > 0 || effect.voice) played = true;
    if (effect.notification) await notify(effect.notification.title, effect.notification.message);
  }
  for (const effect of effects) {
    if (effect.type === 'notify') await notify(effect.title, effect.message);
  }
  const arm = lastOf(effects, 'arm');
  if (arm) await armScheduler(arm, played);
  const badge = lastOf(effects, 'badge');
  if (badge) await applyBadge(badge.text, badge.title, badge.color);
}

async function silencePlayback(): Promise<void> {
  if (!(await hasOffscreen())) return;
  const port = offscreenPort ?? (await waitForPort(500));
  if (!port) return;
  try {
    port.postMessage({ type: 'SILENCE' } satisfies SilenceMessage);
  } catch (error) {
    await noteFailure(error);
  }
}

async function playEffect(effect: PlayEffect): Promise<void> {
  await ensureOffscreen();
  const port = await waitForPort();
  if (!port) {
    await noteFailure(new Error('The audio player did not connect.'));
    return;
  }
  port.postMessage({
    type: 'PLAY',
    sounds: effect.sounds,
    voice: effect.voice,
    volume: effect.volume,
  });
}

async function previewSound(): Promise<void> {
  const cue = testCue(await loadState(), Date.now());
  if (cue.sounds.length === 0 && !cue.voice) return;
  audioHoldUntil = Date.now() + 20_000;
  await ensureOffscreen();
  const port = await waitForPort();
  if (!port) {
    await noteFailure(new Error('The audio player did not connect.'));
    return;
  }
  port.postMessage({
    type: 'PLAY',
    sounds: cue.sounds,
    voice: cue.voice,
    volume: cue.volume,
  } satisfies PlayMessage);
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
    { type: 'ARM', deadlineAt, keepalive: arm.keepalive, sessionId: arm.sessionId },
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
    await chrome.alarms.create(BADGE_TICK_ALARM, { when: Date.now() + 1000 });
  } catch (error) {
    await noteFailure(error);
  }
}

async function refreshRunningBadge(): Promise<void> {
  let state: AppState | null = null;
  try {
    state = await loadState();
    const badge = describeBadge(state, Date.now());
    await applyBadge(badge.text, badge.title, badge.color);
  } catch (error) {
    await noteFailure(error);
  }
  if (state) await syncBadgeTick(state);
}

async function clearFinishedBadge(): Promise<void> {
  const state = await loadState();
  const badge = describeBadge(state, Date.now());
  await applyBadge(badge.text, badge.title, badge.color);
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
    postToOffscreen({ type: 'ARM', deadlineAt: null, keepalive: false, sessionId: null });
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
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Play timer alerts while the popup is closed.',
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
    const badge = describeBadge(state, Date.now());
    await applyBadge(badge.text, badge.title, badge.color);
  } catch (error) {
    await noteFailure(error);
  }
}

async function applyBadge(text: string, title: string, color: string): Promise<void> {
  try {
    await chrome.action.setBadgeText({ text });
    await chrome.action.setTitle({ title });
    if (text) await chrome.action.setBadgeBackgroundColor({ color });
  } catch (error) {
    await noteFailure(error);
  }
}

async function notify(title: string, message: string): Promise<void> {
  try {
    const id = `splittimer-${Date.now()}-${Math.random().toString(16).slice(2)}`;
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

async function loadState(): Promise<AppState> {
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
