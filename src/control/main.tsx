import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { findPreset, validateConfig } from '../core';
import { closeIfNewSession } from '../ui/close-popup';
import { TimerScreen } from '../ui/timer-screen';
import { useApp, type AppController } from '../ui/use-app';
import '../ui/theme.css';

function IconPopup() {
  const app = useApp();
  const [setup, setSetup] = useState(false);
  const skipFocus = useRef(true);

  useEffect(() => {
    document.body.classList.toggle('control', !setup);
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    document.getElementById(setup ? 'back-to-controls' : 'change-setup')?.focus();
  }, [setup]);

  if (setup) return <TimerScreen app={app} onBack={() => setSetup(false)} />;
  return <QuickControl app={app} onChangeSetup={() => setSetup(true)} />;
}

function QuickControl({ app, onChangeSetup }: { app: AppController; onChangeSetup: () => void }) {
  const { state, error, display, liveStatus, dispatch } = app;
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

  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  const modeName = preset?.name ?? 'Custom setup';
  const session = state.session;
  const sessionActive = session != null && session.phase !== 'completed';
  const validation = validateConfig(state.draft);
  const problem = validation.errors[0]?.message ?? null;
  const startDisabled = sessionActive || problem != null;
  const pauseLabel = display.phase === 'paused' ? 'Resume' : 'Pause';
  const pauseDisabled =
    display.phase !== 'running' && display.phase !== 'transitioning' && display.phase !== 'paused';
  const stopDisabled = !session || session.phase === 'completed';
  const restartDisabled = !session;
  const primary =
    display.phase === 'running' || display.phase === 'transitioning'
      ? 'Pause'
      : display.phase === 'paused'
        ? 'Resume'
        : 'Start';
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
    if (state.session && state.session.phase !== 'completed') return;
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

  const showSegment =
    display.phase === 'transitioning' ||
    (display.intervalCount > 1 && (display.phase === 'running' || display.phase === 'paused'));

  return (
    <main class="app">
      <div class="control-top">
        <h1>Bugle</h1>
        <p id="clock" class="clock" aria-hidden="true">
          {display.headline}
        </p>
      </div>
      <p class="mode">{modeName}</p>
      <p id="status" class="status" data-phase={display.phase}>
        {display.statusLabel}
      </p>
      <p class="sr-only" role="status">
        {liveStatus}
      </p>
      {showSegment ? (
        <p class="segment">
          {display.segmentLabel}
          {display.phase !== 'transitioning'
            ? ` · ${display.intervalIndex + 1} of ${display.intervalCount}`
            : ''}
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
      <div class="quick-actions">
        <button
          type="button"
          class={primary === 'Start' ? 'primary' : undefined}
          disabled={startDisabled}
          aria-describedby={problem ? 'draft-problem' : undefined}
          title={sessionActive ? 'Available after you stop this session.' : undefined}
          onClick={() => void runPrimary()}
        >
          Start
        </button>
        <button
          type="button"
          class={primary === pauseLabel ? 'primary' : undefined}
          disabled={pauseDisabled}
          title={pauseDisabled ? 'Available while a session is running.' : undefined}
          onClick={() => void dispatch({ type: display.phase === 'paused' ? 'RESUME' : 'PAUSE' })}
        >
          {pauseLabel}
        </button>
        <button
          type="button"
          disabled={stopDisabled}
          title={stopDisabled ? 'Available while a session is running.' : undefined}
          onClick={() => void dispatch({ type: 'CANCEL' })}
        >
          Stop
        </button>
        <button
          type="button"
          disabled={restartDisabled}
          title={restartDisabled ? 'Available after a session has started.' : undefined}
          onClick={() => void restart()}
        >
          Restart
        </button>
      </div>
      <button
        id="change-setup"
        type="button"
        title={
          sessionActive
            ? 'This run keeps its starting setup. Restart repeats it.'
            : 'Presets and the session length'
        }
        onClick={onChangeSetup}
      >
        Change setup
      </button>
    </main>
  );
}

const root = document.getElementById('app');
if (root) render(<IconPopup />, root);
