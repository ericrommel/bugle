import { useEffect, useRef, useState } from 'preact/hooks';
import {
  SOUND_SETS,
  applySoundSet,
  configSummary,
  detectSoundSet,
  encodeShareCode,
  findPreset,
  formatClock,
  precisionNotice,
  setIntervalCount,
  setSplitEnabled,
  setTotalDuration,
  usesBugleCalls,
  validateConfig,
  type SoundSetId,
} from '../core';
import { LIMITS } from '../core/limits';
import { closeIfNewSession } from '../ui/close-popup';
import { DurationFields } from '../ui/duration-fields';
import { Icon } from '../ui/icons';
import { sendToBackground } from '../ui/messages';
import { ToneSegmented } from '../ui/tone-controls';
import type { AppController } from '../ui/use-app';
import { clockState, isLive, stripLabel } from './quick-model';

type Confirm = 'reset' | 'delete' | null;

export function SetupView({
  app,
  onBack,
  onTone,
}: {
  app: AppController;
  onBack: () => void;
  onTone: (tone: 'gentle' | 'bright') => void;
}) {
  const { state, error, display, liveStatus, updateDraft, updatePrefs, dispatch } = app;
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [notice, setNotice] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef(0);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setMenuOpen(false);
      document.getElementById('preset-menu-button')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    document.querySelector<HTMLButtonElement>('#preset-menu button:not(:disabled)')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  if (!state || !display) return null;

  const draft = state.draft;
  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  const presetName = preset?.name ?? 'Custom setup';
  const live = isLive(display.phase);
  const problem = validateConfig(draft).errors[0]?.message ?? null;
  const soundSet = detectSoundSet(draft.sounds);
  const precision = precisionNotice(draft, state.prefs.backgroundPrecision);
  const [precisionShort, ...precisionRest] = precision.message.split(/(?<=\.)\s+/);
  const session = state.session;

  function announce(text: string): void {
    window.clearTimeout(noticeTimer.current);
    setNotice(text);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2500);
  }

  async function share(): Promise<void> {
    setMenuOpen(false);
    try {
      const code = await encodeShareCode({ name: presetName, config: draft });
      await navigator.clipboard.writeText(code);
      announce('Share code copied');
    } catch {
      announce('Copy failed. Share from Settings > Presets.');
    }
  }

  async function start(): Promise<void> {
    if (!state || problem) return;
    const previousId = state.session?.id ?? null;
    const response = await dispatch({ type: 'START', draft: state.draft });
    closeIfNewSession(previousId, response);
  }

  function menuKeys(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        [],
    );
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(index + step + items.length) % items.length]?.focus();
  }

  return (
    <main class="app setup-view">
      <header class="setup-head">
        <div class="popup-header">
          <button
            id="back-to-controls"
            type="button"
            class="icon-button"
            aria-label="Back to timer"
            title="Back to timer"
            onClick={onBack}
          >
            <Icon name="back" />
          </button>
          <h1>Setup</h1>
          <button
            type="button"
            class="icon-button"
            aria-label="Settings (opens in a tab)"
            title="Settings (opens in a tab)"
            onClick={() => chrome.runtime.openOptionsPage()}
          >
            <Icon name="gear" />
          </button>
        </div>
        {live ? (
          <button
            type="button"
            class="status-strip"
            id="status-strip"
            aria-label={`${stripLabel(display.phase)}, ${formatClock(display.primaryRemainingMs)} left. Back to timer`}
            onClick={onBack}
          >
            <span>
              {formatClock(display.primaryRemainingMs)} · {stripLabel(display.phase)}
            </span>
            <span class="progress" data-state={clockState(display)}>
              <span style={{ inlineSize: `${display.sessionProgress * 100}%` }} />
            </span>
          </button>
        ) : null}
        <p class="sr-only" role="status">
          {liveStatus}
        </p>
      </header>

      <div class="setup-body">
        <section class="section" aria-labelledby="preset-title">
          <h2 class="section-title" id="preset-title">
            Preset
          </h2>
          <div class="preset-row" ref={menuRef}>
            <select
              id="preset-select"
              aria-labelledby="preset-title"
              value={state.selectedPresetId ?? ''}
              onChange={(event) => {
                const presetId = event.currentTarget.value;
                if (presetId === (state.selectedPresetId ?? '')) return;
                setConfirm(null);
                void dispatch({ type: 'SELECT_PRESET', presetId });
              }}
            >
              <option value="">Custom setup</option>
              {state.presets.map((item) => (
                <option key={item.id} value={item.id} title={configSummary(item.config)}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              id="preset-menu-button"
              type="button"
              class="icon-button"
              aria-label="Preset actions"
              title="Preset actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="preset-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Icon name="more" />
            </button>
            {menuOpen ? (
              <div
                id="preset-menu"
                class="menu"
                role="menu"
                aria-label="Preset actions"
                onKeyDown={menuKeys}
              >
                <button type="button" role="menuitem" onClick={() => void share()}>
                  Share
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!preset}
                  onClick={() => {
                    setMenuOpen(false);
                    if (preset) void dispatch({ type: 'DUPLICATE_PRESET', presetId: preset.id });
                  }}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!preset}
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirm('delete');
                  }}
                >
                  Delete
                </button>
                <hr />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirm('reset');
                  }}
                >
                  Reset built-in presets
                </button>
              </div>
            ) : null}
          </div>
          <p class="hint" title={preset ? 'Edits save to this preset.' : undefined}>
            {preset ? configSummary(preset.config) : 'Not saved as a preset.'}
          </p>
          <p class="hint" role="status" data-empty={notice ? undefined : ''}>
            {notice}
          </p>
          {confirm === 'reset' ? (
            <div class="confirm" role="group" aria-labelledby="confirm-reset">
              <p id="confirm-reset">
                Reset built-in presets? They go back to their original lengths, alerts, and sounds.
                Your own presets stay.
              </p>
              <div class="row">
                <button type="button" autofocus onClick={() => setConfirm(null)}>
                  Keep
                </button>
                <button
                  type="button"
                  class="danger"
                  onClick={() => {
                    setConfirm(null);
                    void dispatch({ type: 'RESET_BUILTINS' });
                  }}
                >
                  Reset
                </button>
              </div>
            </div>
          ) : null}
          {confirm === 'delete' && preset ? (
            <div class="confirm" role="group" aria-labelledby="confirm-delete">
              <p id="confirm-delete">Delete {preset.name}? A built-in preset can be restored.</p>
              <div class="row">
                <button type="button" autofocus onClick={() => setConfirm(null)}>
                  Keep
                </button>
                <button
                  type="button"
                  class="danger"
                  onClick={() => {
                    setConfirm(null);
                    void dispatch({ type: 'DELETE_PRESET', presetId: preset.id });
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <DurationFields
          compact
          idPrefix="duration"
          legend="Session length"
          valueMs={draft.totalDurationMs}
          minimumMs={LIMITS.minDurationMs}
          maximumMs={LIMITS.maxDurationMs}
          onChange={(totalDurationMs) =>
            updateDraft((current) => setTotalDuration(current, totalDurationMs))
          }
        />

        <section class="section" aria-labelledby="intervals-title">
          <div class="section-row">
            <h2 class="section-title" id="intervals-title">
              Intervals
            </h2>
            <button
              id="split-toggle"
              type="button"
              role="switch"
              class="switch"
              aria-checked={draft.splitEnabled}
              aria-labelledby="intervals-title"
              onClick={() =>
                updateDraft((current) => setSplitEnabled(current, !current.splitEnabled))
              }
            />
          </div>
          {draft.splitEnabled && draft.intervalMode === 'equal' ? (
            <div class="section-row">
              <label for="interval-count">Count</label>
              <div class="stepper">
                <button
                  type="button"
                  aria-label="Fewer intervals"
                  disabled={draft.intervals.length <= LIMITS.minIntervals}
                  onClick={() =>
                    updateDraft((current) =>
                      setIntervalCount(current, current.intervals.length - 1),
                    )
                  }
                >
                  −
                </button>
                <input
                  id="interval-count"
                  type="number"
                  inputMode="numeric"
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
                <button
                  type="button"
                  aria-label="More intervals"
                  disabled={draft.intervals.length >= LIMITS.maxIntervals}
                  onClick={() =>
                    updateDraft((current) =>
                      setIntervalCount(current, current.intervals.length + 1),
                    )
                  }
                >
                  +
                </button>
              </div>
            </div>
          ) : null}
          {draft.splitEnabled && draft.intervalMode === 'manual' ? (
            <p class="hint">
              These intervals have their own lengths.{' '}
              <button
                type="button"
                class="link-button"
                onClick={() => chrome.runtime.openOptionsPage()}
              >
                Edit in Settings ↗
              </button>
            </p>
          ) : null}
        </section>

        <section class="section" aria-labelledby="sound-title">
          <h2 class="section-title" id="sound-title">
            Sound
          </h2>
          <div class="sound-row">
            <select
              id="sound-set"
              aria-labelledby="sound-title"
              value={soundSet}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (value !== 'bugle' && value !== 'army' && value !== 'chime') return;
                updateDraft((current) => applySoundSet(current, value as SoundSetId));
              }}
            >
              <option value="bugle">{SOUND_SETS.bugle.name}</option>
              <option value="army">{SOUND_SETS.army.name}</option>
              <option value="chime">{SOUND_SETS.chime.name}</option>
              {soundSet === 'custom' ? (
                <option value="custom" disabled>
                  Custom sounds
                </option>
              ) : null}
            </select>
            <button
              id="test-sound"
              type="button"
              title="Play this setup's sound"
              onClick={() => void sendToBackground({ type: 'PREVIEW_SOUND' })}
            >
              <Icon name="play" />
              Preview
            </button>
          </div>
          {usesBugleCalls(draft) ? (
            <div class="section-row">
              <span id="tone-title">Tone</span>
              <ToneSegmented tone={state.prefs.bugleTone} name="setup-tone" onChange={onTone} />
            </div>
          ) : null}
          <div class="section-row">
            <span id="speak-title">Speak alerts</span>
            <button
              id="speak-toggle"
              type="button"
              role="switch"
              class="switch"
              aria-checked={draft.sounds.voiceEnabled}
              aria-labelledby="speak-title"
              onClick={() =>
                updateDraft((current) => ({
                  ...current,
                  sounds: { ...current.sounds, voiceEnabled: !current.sounds.voiceEnabled },
                }))
              }
            />
          </div>
          <p class="hint">
            {soundSet === 'army' && state.prefs.armyVariant === 'auto'
              ? 'Army calls follow the voice language, set in Settings. Voices come from this computer.'
              : 'Spoken alerts use a voice installed on this computer.'}
          </p>
        </section>

        <details class="quiet">
          <summary>Recent alerts</summary>
          {session && session.recentEvents.length > 0 ? (
            <ol class="events">
              {[...session.recentEvents].reverse().map((entry) => (
                <li key={entry.id}>
                  {new Date(entry.at).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}{' '}
                  · {entry.message}
                </li>
              ))}
            </ol>
          ) : (
            <p class="hint">Alerts show up here once a session is running.</p>
          )}
        </details>

        <details class="quiet info" id="precision-note">
          <summary title={precision.message}>
            <Icon name="info" />
            {precisionShort}
          </summary>
          {precisionRest.length > 0 ? <p class="hint">{precisionRest.join(' ')}</p> : null}
          {precision.actionLabel ? (
            <button
              type="button"
              onClick={() =>
                updatePrefs({ ...state.prefs, backgroundPrecision: precision.recommended })
              }
            >
              {precision.actionLabel}
            </button>
          ) : null}
        </details>

        {error ? (
          <p class="alert" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <footer class="setup-foot">
        {problem ? (
          <p class="hint warn" id="draft-problem">
            {problem}
          </p>
        ) : null}
        {live ? (
          <p class="hint">Applies next time you start.</p>
        ) : (
          <button
            id="primary"
            type="button"
            class="primary"
            disabled={problem != null}
            aria-describedby={problem ? 'draft-problem' : undefined}
            onClick={() => void start()}
          >
            <Icon name="play" />
            Start
          </button>
        )}
        <p class="hint">
          <kbd>Alt+Shift+S</kbd> pauses or resumes
        </p>
      </footer>
    </main>
  );
}
