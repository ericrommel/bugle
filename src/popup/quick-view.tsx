import { useEffect, useRef, useState } from 'preact/hooks';
import {
  findPreset,
  formatClock,
  hasUnseenChanges,
  totalWorkMs,
  usesBugleCalls,
  validateConfig,
} from '../core';
import { closeIfNewSession } from '../ui/close-popup';
import { Icon } from '../ui/icons';
import { ThemeCycle, TonePill } from '../ui/tone-controls';
import type { AppController } from '../ui/use-app';
import { PRIMARY_LABEL, clockState, isLive, primaryAction, statusLine } from './quick-model';

export function QuickView({
  app,
  pulse,
  onOpenSetup,
  onToggleTone,
  onCycleTheme,
}: {
  app: AppController;
  pulse: number;
  onOpenSetup: () => void;
  onToggleTone: () => void;
  onCycleTheme: () => void;
}) {
  const { state, error, display, liveStatus, dispatch } = app;
  const primaryRef = useRef<() => void>(() => undefined);

  // Space starts, pauses, or resumes when focus is not on a control.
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

  if (!state || !display) return null;

  const session = state.session;
  const live = isLive(display.phase);
  const config = live && session ? session.config : state.draft;
  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  const setupName = preset?.name ?? 'Custom setup';
  const problem = live ? null : (validateConfig(state.draft).errors[0]?.message ?? null);
  const action = primaryAction(display.phase);
  const colour = clockState(display);
  const status = statusLine(display, session?.endReason ?? null);
  const hasIntervals = (session?.config.intervals.length ?? 0) > 1;

  primaryRef.current = () => {
    void runPrimary();
  };

  async function runPrimary(): Promise<void> {
    if (!state || !display) return;
    if (action === 'pause') {
      await dispatch({ type: 'PAUSE' });
      return;
    }
    if (action === 'resume') {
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
    <main class="app quick">
      <header class="popup-header">
        <h1>Bugle</h1>
        <ThemeCycle theme={state.prefs.theme} onCycle={onCycleTheme} />
        {usesBugleCalls(config) ? (
          <TonePill tone={state.prefs.bugleTone} onToggle={onToggleTone} />
        ) : null}
        <button
          type="button"
          class="icon-button"
          id="open-settings"
          aria-label="Settings (opens in a tab)"
          title="Settings (opens in a tab)"
          onClick={() => chrome.runtime.openOptionsPage()}
        >
          <Icon name="gear" />
        </button>
      </header>

      <p
        id="clock"
        key={`clock-${pulse}`}
        class={pulse > 0 ? 'clock pulse' : 'clock'}
        data-state={colour}
        aria-hidden="true"
      >
        {display.headline}
      </p>
      <p class="sr-only" role="status">
        {liveStatus}
      </p>

      <button
        id="change-setup"
        type="button"
        class="setup-name"
        aria-label={`Setup: ${setupName}. Change setup`}
        title={live ? 'This run keeps its starting setup.' : 'Change setup'}
        onClick={onOpenSetup}
      >
        <span>{setupName}</span>
        <Icon name="chevron" />
      </button>

      {live && session && display.phase !== 'completed' ? (
        <SeekBar
          totalMs={totalWorkMs(session.config.intervals)}
          progress={display.sessionProgress}
          colour={colour}
          onSeek={(workMs) => void dispatch({ type: 'SEEK', workMs })}
        />
      ) : live ? (
        <div class="progress" data-state={colour} aria-hidden="true">
          <span style={{ inlineSize: `${display.sessionProgress * 100}%` }} />
        </div>
      ) : null}

      {status ? (
        <p id="status" class="status-line" data-phase={display.phase}>
          {status}
        </p>
      ) : null}

      {problem ? (
        <p class="hint warn" id="draft-problem">
          {problem}
        </p>
      ) : null}
      {error ? (
        <p class="alert" role="alert">
          {error}
        </p>
      ) : null}

      {hasUnseenChanges(state.prefs.whatsNewSeen) ? (
        <button
          type="button"
          id="whats-new-link"
          class="link-button whats-new-link"
          onClick={() =>
            void chrome.tabs.create({ url: chrome.runtime.getURL('options.html#whats-new') })
          }
        >
          <span class="new-dot" aria-hidden="true" />
          Bugle was updated. See what’s new
        </button>
      ) : null}

      <div class="quick-actions">
        <button
          id="primary"
          type="button"
          class="primary"
          disabled={action === 'start' && problem != null}
          aria-describedby={problem ? 'draft-problem' : undefined}
          onClick={() => void runPrimary()}
        >
          <Icon name={action === 'pause' ? 'pause' : 'play'} />
          {PRIMARY_LABEL[action]}
        </button>
        {live ? (
          <>
            {hasIntervals ? (
              <button
                type="button"
                class="icon-button"
                aria-label="Skip interval"
                title="Skip interval"
                onClick={() => void dispatch({ type: 'SKIP' })}
              >
                <Icon name="skip" />
              </button>
            ) : null}
            <button
              type="button"
              class="icon-button"
              aria-label="Restart"
              title="Restart"
              onClick={() => void restart()}
            >
              <Icon name="restart" />
            </button>
            <button
              type="button"
              class="icon-button"
              aria-label="Stop"
              title="Stop"
              onClick={() => void dispatch({ type: 'CANCEL' })}
            >
              <Icon name="stop" />
            </button>
          </>
        ) : null}
      </div>
    </main>
  );
}

/**
 * The session progress bar, which can also move the session: drag it, click it, or use the
 * arrow keys (Page Up and Page Down jump further). Moving plays nothing; alerts that are
 * passed will not play, and alerts ahead play when they are reached.
 */
function SeekBar({
  totalMs,
  progress,
  colour,
  onSeek,
}: {
  totalMs: number;
  progress: number;
  colour: string;
  onSeek: (workMs: number) => void;
}) {
  const [dragMs, setDragMs] = useState<number | null>(null);
  const value = dragMs ?? Math.round(progress * totalMs);
  const fill = totalMs > 0 ? (value / totalMs) * 100 : 0;
  const step = seekStepMs(totalMs);
  return (
    <input
      type="range"
      id="seek"
      class="progress seek"
      data-state={colour}
      min={0}
      max={totalMs}
      step={step}
      value={value}
      style={{ '--fill': `${fill}%` }}
      aria-label="Session position"
      aria-valuetext={`${formatClock(totalMs - value)} left`}
      title="Drag or use the arrow keys to move. Alerts you pass will not play."
      onInput={(event) => setDragMs(Number(event.currentTarget.value))}
      onChange={(event) => {
        setDragMs(null);
        onSeek(Number(event.currentTarget.value));
      }}
    />
  );
}

/** Arrow-key step: fine for short sessions, coarser for long ones. */
export function seekStepMs(totalMs: number): number {
  if (totalMs <= 10 * 60_000) return 5_000;
  if (totalMs <= 60 * 60_000) return 15_000;
  return 60_000;
}
