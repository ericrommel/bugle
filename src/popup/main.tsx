import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AlertPlayer } from '../audio/player';
import { BUGLE_CALLS, type BugleTone } from '../core';
import { isCallPlayedMessage } from '../platform/protocol';
import { loadCustomSound } from '../platform/sound-store';
import { nextTheme } from '../ui/apply-theme';
import { useApp } from '../ui/use-app';
import { QuickView } from './quick-view';
import { SetupView } from './setup-view';
import '../ui/theme.css';

/**
 * The toolbar popup: a quick view with the timer, and a setup view for the next session.
 * Both share one state hook, so the theme and call tone stay in step with Settings.
 */
function Popup() {
  const app = useApp();
  const [view, setView] = useState<'quick' | 'setup'>('quick');
  const [pulse, setPulse] = useState(0);
  const playerRef = useRef<AlertPlayer | null>(null);
  const skipFocus = useRef(true);

  useEffect(() => {
    document.body.classList.toggle('setup', view === 'setup');
    window.scrollTo(0, 0);
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    document.getElementById(view === 'setup' ? 'back-to-controls' : 'change-setup')?.focus();
  }, [view]);

  // The audio document says when an alert sound starts. Pulse the timer if it is on screen.
  useEffect(() => {
    const onMessage = (message: unknown) => {
      if (isCallPlayedMessage(message)) setPulse((count) => count + 1);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, []);

  const { state, display } = app;
  if (!state || !display) {
    return (
      <main class="app quick">
        <h1>Bugle</h1>
        <p class="hint">Loading timer…</p>
      </main>
    );
  }

  /** Save the tone and play the interval call in it, at this setup's volume. */
  function setTone(tone: BugleTone): void {
    if (!state) return;
    app.updatePrefs({ ...state.prefs, bugleTone: tone });
    const session = state.session;
    const sounds =
      session && session.phase !== 'completed' ? session.config.sounds : state.draft.sounds;
    if (!sounds.masterEnabled) return;
    playerRef.current ??= new AlertPlayer();
    void playerRef.current.play(
      [BUGLE_CALLS.interval],
      null,
      sounds.volume,
      loadCustomSound,
      undefined,
      undefined,
      { tone, onSound: () => setPulse((count) => count + 1) },
    );
  }

  if (view === 'setup') {
    return <SetupView app={app} onBack={() => setView('quick')} onTone={setTone} />;
  }
  return (
    <QuickView
      app={app}
      pulse={pulse}
      onOpenSetup={() => setView('setup')}
      onToggleTone={() => setTone(state.prefs.bugleTone === 'gentle' ? 'bright' : 'gentle')}
      onCycleTheme={() => app.updatePrefs({ ...state.prefs, theme: nextTheme(state.prefs.theme) })}
    />
  );
}

const root = document.getElementById('app');
if (root) render(<Popup />, root);
