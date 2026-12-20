import { occurrencesForSegment } from './alerts';
import { normalizeArmyVariant } from './army-calls';
import { clone } from './clone';
import { describeBadge, nextDeadlineAt, segmentDurationMs, segmentElapsedMs } from './display';
import { createId } from './id';
import { snapshotConfig, totalWorkMs } from './intervals';
import { formatClock } from './time';
import { normalizeKeepaliveSound, normalizeKeepaliveVolume } from './keepalive';
import { LIMITS } from './limits';
import { createBuiltinPresets, findPreset, freshConfig } from './presets';
import { importSharePayload, importedPresetName } from './share';
import { chooseRecoveredGroup, freshenAudibleGroup } from './recovery';
import { isCall, skipSounds } from './sound-sets';
import { normalizeSpeechLanguage } from './speech';
import { normalizeVoicePreset } from './voice-presets';
import type {
  Action,
  ActiveSession,
  AppState,
  Effect,
  Occurrence,
  PlayEffect,
  Preferences,
  ReduceResult,
  TimerConfig,
} from './types';
import { firstError } from './validate';
import {
  kindRank,
  pickVoice,
  sessionEndPhrase,
  sessionPausePhrase,
  sessionResumePhrase,
} from './voice';

interface DueGroup {
  fireWall: number;
  items: Occurrence[];
}

export function reduce(input: AppState, action: Action, now: number): ReduceResult {
  const state = clone(input);
  switch (action.type) {
    case 'RECONCILE':
      return done(step(state, now));
    case 'SET_DRAFT':
      state.draft = clone(action.draft);
      syncSelectedPreset(state);
      return done(plain(state, now));
    case 'SET_PREFS':
      state.prefs = sanitizePrefs(action.prefs);
      return done(plain(state, now));
    case 'SELECT_PRESET': {
      if (!action.presetId) {
        state.selectedPresetId = null;
        return done(plain(state, now));
      }
      const preset = findPreset(state, action.presetId);
      if (!preset) return fail(state, 'That preset could not be found.');
      state.selectedPresetId = preset.id;
      state.draft = clone(preset.config);
      return done(plain(state, now));
    }
    case 'SAVE_PRESET': {
      const name = action.name.trim();
      const nameError = presetNameError(name);
      if (nameError) return fail(state, nameError);
      const invalid = firstError(state.draft);
      if (invalid) return fail(state, invalid);
      const preset = {
        id: createId('preset'),
        builtinId: null,
        name,
        config: clone(state.draft),
      };
      state.presets.push(preset);
      state.selectedPresetId = preset.id;
      return done(plain(state, now));
    }
    case 'UPDATE_PRESET': {
      const preset = findPreset(state, action.presetId);
      if (!preset) return fail(state, 'That preset could not be found.');
      const invalid = firstError(state.draft);
      if (invalid) return fail(state, invalid);
      if (action.name !== undefined) {
        const nameError = presetNameError(action.name.trim());
        if (nameError) return fail(state, nameError);
        preset.name = action.name.trim();
      }
      preset.config = clone(state.draft);
      state.selectedPresetId = preset.id;
      return done(plain(state, now));
    }
    case 'IMPORT_PRESET': {
      const imported = importSharePayload(action.payload);
      if (!imported.ok) {
        return fail(state, imported.errors[0] ?? 'This preset could not be imported.');
      }
      const name = importedPresetName(
        imported.name,
        state.presets.map((preset) => preset.name),
      );
      const preset = {
        id: createId('preset'),
        builtinId: null,
        name,
        config: clone(imported.config),
      };
      state.presets.push(preset);
      state.selectedPresetId = preset.id;
      state.draft = clone(imported.config);
      return done(plain(state, now));
    }
    case 'DUPLICATE_PRESET': {
      const preset = findPreset(state, action.presetId);
      if (!preset) return fail(state, 'That preset could not be found.');
      const name = `Copy of ${preset.name}`.slice(0, LIMITS.maxPresetNameLength);
      const copy = {
        id: createId('preset'),
        builtinId: null,
        name,
        config: freshConfig(preset.config),
      };
      const index = state.presets.findIndex((item) => item.id === preset.id);
      state.presets.splice(index + 1, 0, copy);
      state.selectedPresetId = copy.id;
      state.draft = clone(copy.config);
      return done(plain(state, now));
    }
    case 'DELETE_PRESET': {
      const preset = findPreset(state, action.presetId);
      if (!preset) return fail(state, 'That preset could not be found.');
      if (preset.builtinId && !state.dismissedBuiltinIds.includes(preset.builtinId)) {
        state.dismissedBuiltinIds.push(preset.builtinId);
      }
      state.presets = state.presets.filter((item) => item.id !== preset.id);
      if (state.selectedPresetId === preset.id) state.selectedPresetId = null;
      return done(plain(state, now));
    }
    case 'RESET_BUILTIN': {
      const factory = createBuiltinPresets().find(
        (preset) => preset.builtinId === action.builtinId,
      );
      if (!factory) return fail(state, 'That built-in preset could not be found.');
      state.dismissedBuiltinIds = state.dismissedBuiltinIds.filter(
        (id) => id !== factory.builtinId,
      );
      const existing = state.presets.find((preset) => preset.builtinId === factory.builtinId);
      if (existing) {
        existing.name = factory.name;
        existing.config = clone(factory.config);
        if (state.selectedPresetId === existing.id) state.draft = clone(factory.config);
      } else {
        const restored = clone(factory);
        state.presets.push(restored);
        state.selectedPresetId = restored.id;
        state.draft = clone(restored.config);
      }
      return done(plain(state, now));
    }
    case 'RESET_BUILTINS': {
      for (const factory of createBuiltinPresets()) {
        const existing = state.presets.find((preset) => preset.builtinId === factory.builtinId);
        if (!existing) continue;
        existing.name = factory.name;
        existing.config = clone(factory.config);
        if (state.selectedPresetId === existing.id) state.draft = clone(factory.config);
      }
      return done(plain(state, now));
    }
    case 'ADD_CUSTOM_SOUND': {
      if (state.customSounds.length >= LIMITS.maxCustomSounds) {
        return fail(state, `You can save up to ${LIMITS.maxCustomSounds} custom sounds.`);
      }
      if (state.customSounds.some((sound) => sound.id === action.sound.id)) {
        return fail(state, 'That sound is already saved.');
      }
      state.customSounds.push(clone(action.sound));
      return done(plain(state, now));
    }
    case 'DELETE_CUSTOM_SOUND':
      state.customSounds = state.customSounds.filter((sound) => sound.id !== action.soundId);
      return done(plain(state, now));
    case 'START':
      return done(startSession(state, action.draft ? clone(action.draft) : state.draft, now));
    case 'START_PRESET': {
      const preset = findPreset(state, action.presetId);
      if (!preset) return fail(state, 'That preset could not be found.');
      state.selectedPresetId = preset.id;
      return done(startSession(state, clone(preset.config), now));
    }
    case 'PAUSE':
      return done(pauseSession(state, now));
    case 'RESUME':
      return done(resumeSession(state, now));
    case 'CANCEL':
      return done(stopSession(state, now));
    case 'RESTART': {
      const config = state.session?.config ?? state.draft;
      state.session = null;
      return done(startSession(state, clone(config), now));
    }
    case 'SKIP':
      return done(skipSession(state, now));
    case 'SEEK':
      return done(seekSession(state, action.workMs, now));
    default:
      return fail(state, 'Unknown action.');
  }
}

function startSession(state: AppState, draft: TimerConfig, now: number): Step {
  if (state.session && state.session.phase !== 'completed') {
    return failStep(state, 'A session is already in progress. Stop it before starting another.');
  }
  const invalid = firstError(draft);
  if (invalid) return failStep(state, invalid);
  state.draft = clone(draft);
  state.session = createSession(draft, now);
  return step(state, now);
}

function stopSession(state: AppState, now: number): Step {
  const session = state.session;
  if (!session || session.phase === 'completed') return plain(state, now);
  markFired(session, occurrencesForSegment(session, state.prefs));
  const sounds = session.config.sounds;
  const phrase = sessionEndPhrase('completed', state.prefs.speechLanguage);
  const completion: Occurrence = {
    key: 'session-stopped',
    atMs: 0,
    kind: 'session-complete',
    ruleId: null,
    soundId: sounds.sessionCompleteSoundId,
    soundEnabled:
      sounds.masterEnabled &&
      sounds.sessionCompleteEnabled &&
      sounds.sessionCompleteSoundId !== 'none',
    voice: sounds.voiceEnabled && sounds.sessionCompleteVoiceEnabled ? phrase : null,
    urgency: -1000,
    logMessage: phrase,
    notify: true,
    notificationTitle: 'Session completed',
    notificationMessage: 'Your Bugle session is finished.',
  };
  session.phase = 'completed';
  session.endReason = 'completed';
  session.runningSince = null;
  rememberEnd(session, now);
  session.elapsedMs = segmentDurationMs(session);
  session.completedWorkMs = totalWorkMs(session.config.intervals);
  markFired(session, [completion]);
  const effect = playbackFromItems([completion], state);
  logGroup(session, { fireWall: now, items: [completion] }, audible(effect));
  return {
    state,
    effects: retarget(audibleOrSilence(effect), state, now),
    error: null,
  };
}

function pauseSession(state: AppState, now: number): Step {
  const session = state.session;
  if (!session) return failStep(state, 'There is no session to pause.');
  if (session.phase === 'completed') return failStep(state, 'The session is already finished.');
  if (session.phase === 'paused') return plain(state, now);
  if (segmentElapsedMs(session, now) >= segmentDurationMs(session)) return step(state, now);
  const duration = segmentDurationMs(session);
  session.elapsedMs = Math.min(duration, segmentElapsedMs(session, now));
  session.runningSince = null;
  session.phase = 'paused';
  const audio = session.config.sounds;
  return {
    state,
    effects: retarget(
      controlEffects(session, state, now, {
        key: 'session-pause',
        kind: 'session-pause',
        soundId: audio.sessionPauseSoundId,
        soundEnabled: audio.sessionPauseEnabled,
        voiceEnabled: audio.sessionPauseVoiceEnabled,
        phrase: sessionPausePhrase(state.prefs.speechLanguage),
      }),
      state,
      now,
    ),
    error: null,
  };
}

function resumeSession(state: AppState, now: number): Step {
  const session = state.session;
  if (!session) return failStep(state, 'There is no session to resume.');
  if (session.phase === 'completed')
    return failStep(state, 'The session is already finished. Start it again when you are ready.');
  if (session.phase !== 'paused') return plain(state, now);
  session.runningSince = now;
  session.phase = session.segmentKind === 'transition' ? 'transitioning' : 'running';
  const stepped = step(state, now);
  const current = stepped.state.session;
  if (!current || current.phase === 'completed' || current.phase === 'paused') return stepped;
  const dueAlert = stepped.effects.some(
    (effect) => effect.type === 'play' && (effect.sounds.length > 0 || effect.voice),
  );
  if (dueAlert) return stepped;
  const audio = current.config.sounds;
  const announcement = controlEffects(current, stepped.state, now, {
    key: 'session-resume',
    kind: 'session-resume',
    soundId: audio.sessionResumeSoundId,
    soundEnabled: audio.sessionResumeEnabled,
    voiceEnabled: audio.sessionResumeVoiceEnabled,
    phrase: sessionResumePhrase(state.prefs.speechLanguage),
  });
  const rest = stepped.effects.filter((effect) => effect.type !== 'play');
  return {
    state: stepped.state,
    effects: retarget([...announcement, ...rest], stepped.state, now),
    error: null,
  };
}

function skipSession(state: AppState, now: number): Step {
  const session = state.session;
  if (!session) return failStep(state, 'There is no session to skip.');
  if (session.phase === 'completed') return failStep(state, 'The session is already finished.');

  if (session.phase !== 'paused' && segmentElapsedMs(session, now) >= segmentDurationMs(session)) {
    return step(state, now);
  }

  if (session.segmentKind === 'transition') {
    markSegmentFired(session, state.prefs);
    session.intervalIndex += 1;
    session.segmentKind = 'interval';
    session.elapsedMs = 0;
    session.runningSince = now;
    session.phase = 'running';
    pushLog(session, now, 'Skipped the break.', true);
    const starting = occurrencesForSegment(session, state.prefs).filter(
      (item) => item.kind === 'interval-start',
    );
    markFired(session, starting);
    const effect = asSkip(playbackFromItems(starting, state));
    if (effect) logGroup(session, { fireWall: now, items: starting }, audible(effect));
    return {
      state,
      effects: retarget(audibleOrSilence(effect), state, now),
      error: null,
    };
  }

  const items = occurrencesForSegment(session, state.prefs);
  const ending = items.filter(
    (item) =>
      item.kind === 'interval-complete' ||
      item.kind === 'session-complete' ||
      item.kind === 'transition',
  );
  markFired(session, items);
  const duration = segmentDurationMs(session);
  const isLast = session.intervalIndex >= session.config.intervals.length - 1;
  if (isLast) {
    for (const item of ending) {
      if (item.kind !== 'session-complete') continue;
      const phrase = sessionEndPhrase('skipped', state.prefs.speechLanguage);
      item.voice =
        session.config.sounds.voiceEnabled && session.config.sounds.sessionCompleteVoiceEnabled
          ? phrase
          : null;
      item.logMessage = phrase;
      item.notificationTitle = 'Session skipped';
      item.notificationMessage = 'The rest of the session was skipped.';
    }
    session.phase = 'completed';
    session.endReason = 'skipped';
    session.elapsedMs = duration;
    session.runningSince = null;
    rememberEnd(session, now);
    session.completedWorkMs = totalWorkMs(session.config.intervals);
  } else {
    session.completedWorkMs += session.config.intervals[session.intervalIndex]?.durationMs ?? 0;
    if (session.config.transitionMs > 0) {
      session.segmentKind = 'transition';
      session.elapsedMs = 0;
      session.runningSince = now;
      session.phase = 'transitioning';
    } else {
      session.intervalIndex += 1;
      session.segmentKind = 'interval';
      session.elapsedMs = 0;
      session.runningSince = now;
      session.phase = 'running';
    }
  }
  // Skipping the last part ends the session and keeps the `done` call.
  const played = playbackFromItems(ending, state);
  const effect = isLast ? played : asSkip(played);
  logGroup(session, { fireWall: now, items: ending }, audible(effect));
  return {
    state,
    effects: retarget(audibleOrSilence(effect), state, now),
    error: null,
  };
}

/** How close to the end a seek may land, so the session never ends by being dragged. */
export const SEEK_END_GAP_MS = 1_000;

/**
 * Moves a running or paused session to `workMs` of work time, by dragging or arrow keys on
 * the progress bar. Nothing plays. Every alert at or before the new position counts as
 * handled; every alert after it is armed again, so moving back replays what lies ahead.
 * A seek always lands inside an interval, never in a break.
 */
function seekSession(state: AppState, workMs: number, now: number): Step {
  const session = state.session;
  if (!session) return failStep(state, 'There is no session to move.');
  if (session.phase === 'completed') return failStep(state, 'The session is already finished.');
  if (typeof workMs !== 'number' || !Number.isFinite(workMs)) return plain(state, now);
  const intervals = session.config.intervals;
  const total = totalWorkMs(intervals);
  const target = Math.round(Math.max(0, Math.min(workMs, total - SEEK_END_GAP_MS)));

  let index = 0;
  let before = 0;
  while (index < intervals.length - 1 && before + (intervals[index]?.durationMs ?? 0) <= target) {
    before += intervals[index]?.durationMs ?? 0;
    index += 1;
  }
  const offset = Math.min(target - before, intervals[index]?.durationMs ?? 0);

  const fired: string[] = [];
  const add = (items: Occurrence[]) => {
    for (const item of items) if (!fired.includes(item.key)) fired.push(item.key);
  };
  const at = (intervalIndex: number, segmentKind: ActiveSession['segmentKind']) =>
    occurrencesForSegment({ ...session, intervalIndex, segmentKind }, state.prefs);
  for (let past = 0; past < index; past += 1) {
    add(at(past, 'interval'));
    if (session.config.transitionMs > 0) add(at(past, 'transition'));
  }
  add(at(index, 'interval').filter((item) => item.atMs <= offset));

  session.fired = fired;
  session.intervalIndex = index;
  session.segmentKind = 'interval';
  session.elapsedMs = offset;
  session.completedWorkMs = before;
  if (session.phase === 'paused') {
    session.runningSince = null;
  } else {
    session.phase = 'running';
    session.runningSince = now;
  }
  pushLog(session, now, `Moved to ${formatClock(total - target)} left.`, false);
  return plain(state, now);
}

/** A manual skip plays the `skip` call instead of the scheduled interval or break call. */
function asSkip(effect: PlayEffect | null): PlayEffect | null {
  if (!effect) return effect;
  return { ...effect, sounds: skipSounds(effect.sounds) };
}

interface Step {
  state: AppState;
  effects: Effect[];
  error: string | null;
}

function step(state: AppState, now: number): Step {
  const before = state.session?.phase ?? null;
  const groups = state.session ? walk(state.session, state.prefs, now) : [];
  const chosen = chooseRecoveredGroup(groups, now, state.prefs.backgroundPrecision);
  if (chosen && state.session) {
    freshenAudibleGroup(state.session, chosen, now, state.prefs.speechLanguage);
  }
  const play = chosen ? playbackFromItems(chosen.items, state) : null;
  const announced = Boolean(play && (play.sounds.length > 0 || play.voice));
  if (state.session) {
    for (const group of groups) logGroup(state.session, group, announced && group === chosen);
  }
  const effects: Effect[] = [];
  if (play && (play.sounds.length > 0 || play.voice || play.notification)) effects.push(play);
  const completionGroup = groups.find((group) =>
    group.items.some((item) => item.kind === 'session-complete'),
  );
  const completionAudible = chosen?.items.some((item) => item.kind === 'session-complete') ?? false;
  if (
    completionGroup &&
    !completionAudible &&
    before !== 'completed' &&
    state.session?.phase === 'completed' &&
    state.prefs.notificationsEnabled
  ) {
    effects.push({
      type: 'notify',
      title: 'Session finished',
      message: 'Your session ended while the timer was suspended. It has been marked complete.',
    });
  }
  return { state, effects: retarget(effects, state, now), error: null };
}

function walk(session: ActiveSession, prefs: Preferences, now: number): DueGroup[] {
  const groups: DueGroup[] = [];
  let steps = 0;
  while (
    (session.phase === 'running' || session.phase === 'transitioning') &&
    steps < LIMITS.maxLoopSteps
  ) {
    steps += 1;
    if (session.runningSince == null) break;
    const duration = segmentDurationMs(session);
    if (duration <= 0) {
      session.phase = 'completed';
      session.endReason = 'completed';
      session.runningSince = null;
      rememberEnd(session, now);
      break;
    }
    const startWall = session.runningSince - session.elapsedMs;
    const elapsed = session.elapsedMs + Math.max(0, now - session.runningSince);
    const reached = Math.min(elapsed, duration);
    const due = occurrencesForSegment(session, prefs)
      .filter((item) => !session.fired.includes(item.key) && item.atMs <= reached)
      .sort((a, b) => a.atMs - b.atMs);
    const grouped = new Map<number, Occurrence[]>();
    for (const item of due) {
      const bucket = grouped.get(item.atMs) ?? [];
      bucket.push(item);
      grouped.set(item.atMs, bucket);
      session.fired.push(item.key);
    }
    for (const [atMs, items] of [...grouped.entries()].sort((a, b) => a[0] - b[0])) {
      groups.push({ fireWall: startWall + atMs, items });
    }
    if (elapsed < duration) break;
    completeSegment(session, startWall + duration);
  }
  return groups;
}

function completeSegment(session: ActiveSession, boundaryWall: number): void {
  const intervals = session.config.intervals;
  if (session.segmentKind === 'transition') {
    session.intervalIndex += 1;
    session.segmentKind = 'interval';
    session.elapsedMs = 0;
    session.runningSince = boundaryWall;
    session.phase = 'running';
    return;
  }
  const current = intervals[session.intervalIndex];
  const isLast = session.intervalIndex >= intervals.length - 1;
  if (isLast) {
    session.phase = 'completed';
    session.endReason = 'completed';
    session.elapsedMs = current?.durationMs ?? session.elapsedMs;
    session.runningSince = null;
    session.completedWorkMs = totalWorkMs(intervals);
    rememberEnd(session, boundaryWall);
    return;
  }
  session.completedWorkMs += current?.durationMs ?? 0;
  if (session.config.transitionMs > 0) {
    session.segmentKind = 'transition';
    session.elapsedMs = 0;
    session.runningSince = boundaryWall;
    session.phase = 'transitioning';
    return;
  }
  session.intervalIndex += 1;
  session.segmentKind = 'interval';
  session.elapsedMs = 0;
  session.runningSince = boundaryWall;
  session.phase = 'running';
}

function playbackFromItems(items: Occurrence[], state: AppState): PlayEffect | null {
  if (items.length === 0) return null;
  const sounds = chooseSounds(items);
  const voice = pickVoice(items);
  const notifyItem = [...items]
    .filter((item) => item.notify && item.notificationTitle)
    .sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || a.urgency - b.urgency)[0];
  const notification =
    state.prefs.notificationsEnabled && notifyItem
      ? { title: notifyItem.notificationTitle, message: notifyItem.notificationMessage }
      : null;
  if (sounds.length === 0 && !voice && !notification) return null;
  const volume = state.session?.config.sounds.volume ?? state.draft.sounds.volume;
  return { type: 'play', sounds, voice, volume, notification };
}

function chooseSounds(items: Occurrence[]): string[] {
  const sounds: string[] = [];
  const push = (id: string | null, enabled: boolean) => {
    if (!enabled || !id || id === 'none') return;
    if (sounds.includes(id) || sounds.length >= LIMITS.maxSoundsInBurst) return;
    sounds.push(id);
  };
  const sessionDone = items.find((item) => item.kind === 'session-complete');
  const intervalDone = items.find((item) => item.kind === 'interval-complete');
  const sessionStart = items.find((item) => item.kind === 'session-start');
  const sessionPause = items.find((item) => item.kind === 'session-pause');
  const sessionResume = items.find((item) => item.kind === 'session-resume');
  const intervalStart = items.find((item) => item.kind === 'interval-start');
  const transition = items.find((item) => item.kind === 'transition');
  const rules = items
    .filter((item) => item.kind === 'rule' && item.soundEnabled)
    .sort((a, b) => a.urgency - b.urgency);

  // A break gets one clear call. The interval call is for a new work interval, so it
  // waits for the end of the break instead of ringing right before the break call.
  const breakCall = transition != null && transition.soundEnabled && isCall(transition.soundId);

  if (sessionDone) push(sessionDone.soundId, sessionDone.soundEnabled);
  else if (intervalDone && breakCall && isCall(intervalDone.soundId)) {
    // The break call below covers this moment.
  } else if (intervalDone) push(intervalDone.soundId, intervalDone.soundEnabled);
  else if (sessionStart) push(sessionStart.soundId, sessionStart.soundEnabled);
  else if (sessionPause) push(sessionPause.soundId, sessionPause.soundEnabled);
  else if (sessionResume) push(sessionResume.soundId, sessionResume.soundEnabled);
  else if (intervalStart) push(intervalStart.soundId, intervalStart.soundEnabled);
  else if (rules[0]) push(rules[0].soundId, true);

  if (sounds.length === 0 && !breakCall) {
    const fallback = items.find(
      (item) => item.kind === 'rule' && item.soundEnabled && item.soundId,
    );
    if (fallback) push(fallback.soundId, true);
  }
  if (transition) push(transition.soundId, transition.soundEnabled);
  return sounds;
}

function logGroup(session: ActiveSession, group: DueGroup, played: boolean): void {
  for (const item of group.items) {
    if (item.kind === 'transition') continue;
    pushLog(session, group.fireWall, item.logMessage, played);
  }
}

function pushLog(session: ActiveSession, at: number, message: string, played: boolean): void {
  session.recentEvents.push({ id: createId('log'), at, message, played });
  if (session.recentEvents.length > LIMITS.maxLogEntries) {
    session.recentEvents.splice(0, session.recentEvents.length - LIMITS.maxLogEntries);
  }
}

function markSegmentFired(session: ActiveSession, prefs: Preferences): void {
  markFired(session, occurrencesForSegment(session, prefs));
}

function markFired(session: ActiveSession, items: Occurrence[]): void {
  for (const item of items) {
    if (!session.fired.includes(item.key)) session.fired.push(item.key);
  }
}

function createSession(config: TimerConfig, now: number): ActiveSession {
  return {
    id: createId('session'),
    phase: 'running',
    config: snapshotConfig(config),
    intervalIndex: 0,
    segmentKind: 'interval',
    elapsedMs: 0,
    runningSince: now,
    completedWorkMs: 0,
    fired: [],
    recentEvents: [],
    startedAt: now,
    endedAt: null,
    endReason: null,
  };
}

function rememberEnd(session: ActiveSession, endedAt: number): void {
  if (session.endedAt == null) session.endedAt = endedAt;
}

function plain(state: AppState, now: number): Step {
  return { state, effects: chromeEffects(state, now), error: null };
}

function failStep(state: AppState, error: string): Step {
  return { state, effects: [], error };
}

function done(stepResult: Step): ReduceResult {
  return stepResult;
}

function fail(state: AppState, error: string): ReduceResult {
  return { state, effects: [], error };
}

function retarget(effects: Effect[], state: AppState, now: number): Effect[] {
  const kept = effects.filter(
    (effect) => effect.type === 'play' || effect.type === 'notify' || effect.type === 'silence',
  );
  return [...kept, ...chromeEffects(state, now)];
}

function audible(effect: PlayEffect | null): boolean {
  return Boolean(effect && (effect.sounds.length > 0 || effect.voice));
}

function audibleOrSilence(effect: PlayEffect | null): Effect[] {
  const effects: Effect[] = [];
  if (!audible(effect)) effects.push({ type: 'silence' });
  if (effect) effects.push(effect);
  return effects;
}

function controlEffects(
  session: ActiveSession,
  state: AppState,
  now: number,
  cue: {
    key: string;
    kind: 'session-pause' | 'session-resume';
    soundId: string;
    soundEnabled: boolean;
    voiceEnabled: boolean;
    phrase: string;
  },
): Effect[] {
  const audio = session.config.sounds;
  const item: Occurrence = {
    key: cue.key,
    atMs: 0,
    kind: cue.kind,
    ruleId: null,
    soundId: cue.soundId,
    soundEnabled: audio.masterEnabled && cue.soundEnabled && cue.soundId !== 'none',
    voice: audio.voiceEnabled && cue.voiceEnabled ? cue.phrase : null,
    urgency: 0,
    logMessage: cue.phrase,
    notify: false,
    notificationTitle: '',
    notificationMessage: '',
  };
  const effect = playbackFromItems([item], state);
  if (!effect || (effect.sounds.length === 0 && !effect.voice)) return [{ type: 'silence' }];
  pushLog(session, now, cue.phrase, true);
  return [effect];
}

function chromeEffects(state: AppState, now: number): Effect[] {
  const session = state.session;
  const active = session?.phase === 'running' || session?.phase === 'transitioning';
  const badge = describeBadge(state, now);
  const deadline =
    session && active
      ? nextDeadlineAt(session, now, (current) => occurrencesForSegment(current, state.prefs))
      : null;
  return [
    {
      type: 'arm',
      deadlineAt: deadline,
      keepalive: Boolean(active && state.prefs.backgroundPrecision === 'precise'),
      sessionId: session?.id ?? null,
      keepaliveSound: state.prefs.keepaliveSound,
      keepaliveVolume: state.prefs.keepaliveVolume,
    },
    { type: 'badge', ...badge },
  ];
}

function sanitizePrefs(prefs: Preferences): Preferences {
  const theme =
    prefs.theme === 'light' || prefs.theme === 'dark' || prefs.theme === 'system'
      ? prefs.theme
      : 'system';
  const backgroundPrecision = prefs.backgroundPrecision === 'saver' ? 'saver' : 'precise';
  return {
    theme,
    notificationsEnabled: Boolean(prefs.notificationsEnabled),
    notifyOnEveryAlert: Boolean(prefs.notifyOnEveryAlert),
    backgroundPrecision,
    keepaliveSound: normalizeKeepaliveSound(prefs.keepaliveSound),
    keepaliveVolume: normalizeKeepaliveVolume(prefs.keepaliveVolume),
    speechLanguage: normalizeSpeechLanguage(prefs.speechLanguage),
    speechVoice: normalizeVoicePreset(prefs.speechVoice),
    whatsNewSeen: typeof prefs.whatsNewSeen === 'string' ? prefs.whatsNewSeen.slice(0, 20) : '',
    bugleTone: prefs.bugleTone === 'bright' ? 'bright' : 'gentle',
    armyVariant: normalizeArmyVariant(prefs.armyVariant),
    armyEndOfDay: prefs.armyEndOfDay === true,
  };
}

function syncSelectedPreset(state: AppState): void {
  if (!state.selectedPresetId) return;
  const selected = findPreset(state, state.selectedPresetId);
  if (!selected) {
    state.selectedPresetId = null;
    return;
  }
  selected.config = clone(state.draft);
}

function presetNameError(name: string): string | null {
  if (!name) return 'Give the preset a name.';
  if (name.length > LIMITS.maxPresetNameLength) {
    return `Preset names must be ${LIMITS.maxPresetNameLength} characters or fewer.`;
  }
  return null;
}
