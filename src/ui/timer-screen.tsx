import { useEffect, useRef } from 'preact/hooks';
import {
  configSummary,
  findPreset,
  formatClock,
  setIntervalCount,
  setSplitEnabled,
  setTotalDuration,
  validateConfig,
} from '../core';
import { LIMITS } from '../core/limits';
import { DurationFields } from './duration-fields';
import { PrecisionNotice } from './precision-notice';
import { sendToBackground } from './messages';
import { sessionNote } from './session-note';
import { closeIfNewSession } from './close-popup';
import { ResetPresets } from './reset-presets';
import { ThemeSwitch } from './theme-switch';
import type { AppController } from './use-app';

export function TimerScreen({ app, onBack }: { app: AppController; onBack?: () => void }) {
  const { state, error, display, liveStatus, updateDraft, updatePrefs, dispatch } = app;
  const primaryRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('input, textarea, select, button, a, summary')) return;
      event.preventDefault();
      primaryRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!state || !display) {
    return (
      <main class="app">
        <h1>Bugle</h1>
        <p>Loading timer…</p>
      </main>
    );
  }

  const draft = state.draft;
  const validation = validateConfig(draft);
  const summary = validation.errors[0]?.message ?? null;
  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  const session = state.session;
  const primary = primaryLabel(display.phase);
  const note = sessionNote(display.phase, display.primaryRemainingMs);
  const startBlocked = primary === 'Start' && validation.errors.length > 0;
  const stopDisabled = !session || session.phase === 'completed';
  primaryRef.current = () => {
    void runPrimary();
  };

  async function runPrimary(): Promise<void> {
    if (!state || !display) return;
    if (display.phase === 'running' || display.phase === 'transitioning') {
      await dispatch({ type: 'PAUSE' });
      return;
    }
    if (display.phase === 'paused') {
      await dispatch({ type: 'RESUME' });
      return;
    }
    if (validateConfig(state.draft).errors.length > 0) return;
    const previousId = state.session?.id ?? null;
    const response = await dispatch({ type: 'START', draft: state.draft });
    closeIfNewSession(previousId, response);
  }

  async function restart(): Promise<void> {
    if (!state?.session) return;
    const previousId = state.session.id;
    const response = await dispatch({ type: 'RESTART' });
    closeIfNewSession(previousId, response);
  }

  return (
    <main class="app">
      {onBack ? (
        <button id="back-to-controls" class="view-back" type="button" onClick={onBack}>
          Quick controls
        </button>
      ) : null}
      <div class="top">
        <h1>Bugle</h1>
        <div class="top-actions">
          <ThemeSwitch
            theme={state.prefs.theme}
            onChange={(theme) => updatePrefs({ ...state.prefs, theme })}
          />
          <button type="button" onClick={() => chrome.runtime.openOptionsPage()}>
            Settings
          </button>
        </div>
      </div>
      <p id="status" class="status" data-phase={display.phase}>
        {display.statusLabel}
      </p>
      <p id="clock" class="clock" aria-hidden="true">
        {display.headline}
      </p>
      <p class="sr-only" role="status">
        {liveStatus}
      </p>
      <p class="segment">
        {display.segmentLabel}
        {display.intervalCount > 1 &&
        display.phase !== 'transitioning' &&
        display.phase !== 'completed'
          ? ` · ${display.intervalIndex + 1} of ${display.intervalCount}`
          : ''}
      </p>
      {display.phase === 'transitioning' && display.nextIntervalName ? (
        <p class="secondary">Next: {display.nextIntervalName}</p>
      ) : null}
      <div class="progress-field">
        <label for="session-progress">Session progress</label>
        <progress
          id="session-progress"
          max={100}
          value={Math.round(display.sessionProgress * 100)}
        />
      </div>
      {display.showSessionSecondary ? (
        <p class="secondary">Session time left: {formatClock(display.sessionRemainingMs)}</p>
      ) : null}
      <PrecisionNotice
        config={draft}
        precision={state.prefs.backgroundPrecision}
        onApply={(backgroundPrecision) => updatePrefs({ ...state.prefs, backgroundPrecision })}
      />
      <div class="controls">
        <button
          id="primary"
          class="primary"
          type="button"
          disabled={startBlocked}
          aria-describedby={startBlocked ? 'draft-problem' : undefined}
          onClick={() => void runPrimary()}
        >
          {primary}
        </button>
        <button
          type="button"
          onClick={() => void dispatch({ type: 'CANCEL' })}
          disabled={stopDisabled}
          title={stopDisabled ? 'Available while a session is running.' : undefined}
        >
          Stop
        </button>
        <button
          type="button"
          onClick={() => void dispatch({ type: 'SKIP' })}
          disabled={stopDisabled}
          title={stopDisabled ? 'Available while a session is running.' : undefined}
        >
          Skip
        </button>
        <button
          type="button"
          onClick={() => void restart()}
          disabled={!session}
          title={!session ? 'Available after a session has started.' : undefined}
        >
          Restart
        </button>
      </div>
      {summary ? (
        <p class="hint warn" id="draft-problem">
          {summary}
        </p>
      ) : null}
      {error ? (
        <p class="alert" role="alert">
          {error}
        </p>
      ) : null}
      {note ? (
        <p class="banner" id="session-banner">
          {note}
        </p>
      ) : null}
      <details class="presets" id="preset">
        <summary>
          <span class="preset-kicker">{note ? 'Next session' : 'Preset'}</span>{' '}
          <span class="preset-name">{preset?.name ?? 'Custom setup'}</span>
        </summary>
        <fieldset class="preset-choices">
          <legend class="sr-only">Preset for the next session</legend>
          <label class="check-line">
            <input
              type="radio"
              name="preset-choice"
              value=""
              checked={state.selectedPresetId == null}
              onChange={() => {
                if (state.selectedPresetId == null) return;
                void dispatch({ type: 'SELECT_PRESET', presetId: '' });
              }}
            />
            <span>
              Custom setup
              <span class="hint">A setup of its own. It does not change a saved preset.</span>
            </span>
          </label>
          {state.presets.map((item) => (
            <label class="check-line" key={item.id}>
              <input
                type="radio"
                name="preset-choice"
                value={item.id}
                checked={state.selectedPresetId === item.id}
                onChange={() => {
                  if (state.selectedPresetId === item.id) return;
                  void dispatch({ type: 'SELECT_PRESET', presetId: item.id });
                }}
              />
              <span>
                {item.name}
                <span class="hint">{configSummary(item.config)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </details>
      <p class="hint">
        {preset
          ? 'Changes update this preset and apply the next time you start.'
          : 'Changes apply the next time you start.'}
      </p>
      <ResetPresets onReset={() => void dispatch({ type: 'RESET_BUILTINS' })} />
      <DurationFields
        idPrefix="duration"
        legend="Session length"
        valueMs={draft.totalDurationMs}
        minimumMs={LIMITS.minDurationMs}
        maximumMs={LIMITS.maxDurationMs}
        onChange={(totalDurationMs) =>
          updateDraft((current) => setTotalDuration(current, totalDurationMs))
        }
      />
      <label class="check-line" for="split-toggle">
        <input
          id="split-toggle"
          type="checkbox"
          checked={draft.splitEnabled}
          onChange={(event) => {
            const enabled = event.currentTarget.checked;
            updateDraft((current) => setSplitEnabled(current, enabled));
          }}
        />
        Split into intervals
      </label>
      {draft.splitEnabled && draft.intervalMode === 'equal' ? (
        <label class="choice">
          Intervals
          <input
            id="interval-count"
            type="number"
            min={LIMITS.minIntervals}
            max={LIMITS.maxIntervals}
            step={1}
            value={draft.intervals.length}
            onInput={(event) => {
              const count = Number(event.currentTarget.value);
              if (!Number.isFinite(count)) return;
              updateDraft((current) => setIntervalCount(current, count));
            }}
          />
        </label>
      ) : null}
      {draft.splitEnabled && draft.intervalMode === 'manual' ? (
        <p class="hint">
          These intervals have their own lengths.{' '}
          <button type="button" onClick={() => chrome.runtime.openOptionsPage()}>
            Edit intervals
          </button>
        </p>
      ) : null}
      <details>
        <summary>Recent alerts</summary>
        {session && session.recentEvents.length > 0 ? (
          <ol class="events">
            {[...session.recentEvents].reverse().map((entry) => (
              <li key={entry.id}>
                {new Date(entry.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
                · {entry.message}
              </li>
            ))}
          </ol>
        ) : (
          <p class="hint">Alerts show up here once a session is running.</p>
        )}
      </details>
      <button
        id="test-sound"
        type="button"
        onClick={() => void sendToBackground({ type: 'PREVIEW_SOUND' })}
      >
        Test sound
      </button>
      <p class="footnote">
        {onBack
          ? 'Starting a session closes this window. The timer keeps going. Alt+Shift+S pauses or resumes.'
          : 'The toolbar icon opens quick controls for this setup. Starting a session closes this window. The timer keeps going. Alt+Shift+S pauses or resumes.'}
      </p>
    </main>
  );
}

function primaryLabel(phase: string): string {
  if (phase === 'running' || phase === 'transitioning') return 'Pause';
  if (phase === 'paused') return 'Resume';
  return 'Start';
}
