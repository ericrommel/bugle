import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AlertPlayer } from '../audio/player';
import {
  configSummary,
  createBuiltinPresets,
  createId,
  extractShareCode,
  findPreset,
  formatWords,
  percentRule,
  setIntervalCount,
  setIntervalMode,
  setSplitEnabled,
  setTotalDuration,
  soundCatalog,
  totalWorkMs,
  updateInterval,
  validateConfig,
  type AlertRule,
  type AlertScope,
  type AlertType,
  type TimerConfig,
} from '../core';
import { LIMITS } from '../core/limits';
import { deleteCustomSound, loadCustomSound, saveCustomSound } from '../platform/sound-store';
import { voicePreviewPhrase } from '../core';
import { DurationFields } from '../ui/duration-fields';
import { SoundscapePreferences } from '../ui/soundscape-preferences';
import { SpeechPreferences } from '../ui/speech-preferences';
import { PrecisionNotice } from '../ui/precision-notice';
import { PresetImport, PresetShareButtons } from '../ui/preset-share';
import { ResetPresets } from '../ui/reset-presets';
import { sendToBackground } from '../ui/messages';
import { sessionNote } from '../ui/session-note';
import { ThemeSwitch } from '../ui/theme-switch';
import '../ui/theme.css';
import { useApp, type AppController } from '../ui/use-app';

const TABS = [
  ['timer', 'Timer'],
  ['intervals', 'Intervals'],
  ['alerts', 'Alerts'],
  ['sounds', 'Sounds'],
  ['presets', 'Presets'],
] as const;

type TabId = (typeof TABS)[number][0];

const AUDIO_EXTENSION = /\.(mp3|wav|ogg|webm|m4a|aac|flac)$/i;
const AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
]);

function Settings() {
  const app = useApp();
  const [openedFromShare] = useState(() => extractShareCode(window.location.href));
  const [tab, setTab] = useState<TabId>(openedFromShare ? 'presets' : 'timer');
  const [presetName, setPresetName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const playerRef = useRef<AlertPlayer | null>(null);
  const focusgroupReady = useRef('focusgroup' in document.createElement('div'));

  useEffect(() => {
    document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  const ready = app.state != null;
  useEffect(() => {
    if (!ready) return;
    const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-panel]'));
    const onMatch = (event: Event) => {
      const id = (event.currentTarget as HTMLElement | null)?.dataset.panel;
      if (isTab(id)) setTab(id);
    };
    for (const panel of panels) panel.addEventListener('beforematch', onMatch);
    return () => {
      for (const panel of panels) panel.removeEventListener('beforematch', onMatch);
    };
  }, [ready]);

  if (!app.state || !app.display) {
    return (
      <main class="app">
        <h1>Bugle settings</h1>
        <p>Loading timer…</p>
      </main>
    );
  }

  const { state } = app;
  const sounds = soundCatalog(state.customSounds);
  const validation = validateConfig(state.draft);
  const note = sessionNote(app.display.phase, app.display.primaryRemainingMs);
  const draftInvalid = validation.errors.length > 0;
  const startDescribedBy =
    [note ? 'session-banner' : '', draftInvalid ? 'start-check' : ''].filter(Boolean).join(' ') ||
    undefined;

  function preview(soundId: string): void {
    playerRef.current ??= new AlertPlayer();
    void playerRef.current.play([soundId], null, state.draft.sounds.volume, loadCustomSound);
  }

  function previewSoundscape(): void {
    if (!app.state) return;
    playerRef.current ??= new AlertPlayer();
    playerRef.current.previewKeepalive({
      sound: app.state.prefs.keepaliveSound,
      volume: app.state.prefs.keepaliveVolume,
    });
  }

  function previewVoice(): void {
    playerRef.current ??= new AlertPlayer();
    const phrase = voicePreviewPhrase(state.prefs.speechLanguage);
    void playerRef.current.play([], phrase, state.draft.sounds.volume, loadCustomSound, {
      language: state.prefs.speechLanguage,
      voiceURI: state.prefs.speechVoiceURI,
    });
  }

  async function upload(file: File): Promise<void> {
    setUploadError(null);
    if (!AUDIO_TYPES.has(file.type) && !AUDIO_EXTENSION.test(file.name)) {
      setUploadError('Choose an MP3, WAV, OGG, WebM, M4A, AAC, or FLAC file.');
      return;
    }
    if (file.size > LIMITS.maxCustomSoundBytes || file.size <= 0) {
      setUploadError('Choose an audio file under 1.5 MB.');
      return;
    }
    const id = createId('sound');
    const bytes = await file.arrayBuffer();
    await saveCustomSound(id, bytes);
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, LIMITS.maxNameLength) || 'Custom sound';
    const response = await app.dispatch({
      type: 'ADD_CUSTOM_SOUND',
      sound: {
        id,
        name,
        mimeType: file.type || 'application/octet-stream',
        byteLength: bytes.byteLength,
      },
    });
    if (!response.ok) await deleteCustomSound(id);
  }

  function askDelete(presetId: string): void {
    setPendingDelete(presetId);
    dialogRef.current?.showModal();
  }

  function closeDelete(): void {
    const dialog = dialogRef.current;
    const shouldDelete = dialog?.returnValue === 'confirm' && pendingDelete;
    if (dialog) dialog.returnValue = '';
    const presetId = pendingDelete;
    setPendingDelete(null);
    if (shouldDelete && presetId) void app.dispatch({ type: 'DELETE_PRESET', presetId });
  }

  function onTabKey(event: KeyboardEvent): void {
    if (focusgroupReady.current) return;
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = TABS.findIndex(([id]) => id === tab);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = TABS.length - 1;
    const id = TABS[next]?.[0];
    if (!id) return;
    setTab(id);
    document.getElementById(`tab-${id}`)?.focus();
  }

  return (
    <main class="app">
      <div class="top">
        <h1>Bugle settings</h1>
        <div class="top-actions">
          <ThemeSwitch
            theme={state.prefs.theme}
            onChange={(theme) => app.updatePrefs({ ...state.prefs, theme })}
          />
          <button
            type="button"
            disabled={note != null || draftInvalid}
            aria-describedby={startDescribedBy}
            onClick={() => void app.dispatch({ type: 'START', draft: state.draft })}
          >
            Start
          </button>
        </div>
      </div>
      {note ? (
        <div class="banner session-banner" id="session-banner">
          <p>{note}</p>
          <button type="button" onClick={() => void app.dispatch({ type: 'CANCEL' })}>
            Stop
          </button>
        </div>
      ) : null}
      {app.error ? (
        <p class="alert" id="action-error" role="alert">
          {app.error}
        </p>
      ) : null}
      {validation.errors.length > 0 ? (
        <div class="check" id="start-check">
          <h2>Check before starting</h2>
          <ul>
            {validation.errors.map((issue) => (
              <li key={`${issue.path}:${issue.message}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {validation.warnings.length > 0 ? (
        <ul class="hint">
          {validation.warnings.map((issue) => (
            <li key={`${issue.path}:${issue.message}`}>{issue.message}</li>
          ))}
        </ul>
      ) : null}
      <div class="tabs" focusgroup="tablist nomemory" aria-label="Settings" onKeyDown={onTabKey}>
        {TABS.map(([id, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            aria-selected={tab === id}
            focusgroupstart={tab === id}
            onClick={() => setTab(id)}
            onFocus={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div class="panels">
        <section
          role="tabpanel"
          id="panel-timer"
          aria-labelledby="tab-timer"
          data-panel="timer"
          hidden={tab === 'timer' ? undefined : 'until-found'}
        >
          <div class="panel-body">
            <TimerPanel app={app} onPreviewSoundscape={previewSoundscape} />
          </div>
        </section>
        <section
          role="tabpanel"
          id="panel-intervals"
          aria-labelledby="tab-intervals"
          data-panel="intervals"
          hidden={tab === 'intervals' ? undefined : 'until-found'}
        >
          <div class="panel-body">
            <IntervalsPanel app={app} />
          </div>
        </section>
        <section
          role="tabpanel"
          id="panel-alerts"
          aria-labelledby="tab-alerts"
          data-panel="alerts"
          hidden={tab === 'alerts' ? undefined : 'until-found'}
        >
          <div class="panel-body">
            <AlertsPanel app={app} sounds={sounds} onPreview={preview} />
          </div>
        </section>
        <section
          role="tabpanel"
          id="panel-sounds"
          aria-labelledby="tab-sounds"
          data-panel="sounds"
          hidden={tab === 'sounds' ? undefined : 'until-found'}
        >
          <div class="panel-body">
            <SoundsPanel
              app={app}
              sounds={sounds}
              uploadError={uploadError}
              onPreview={preview}
              onPreviewVoice={previewVoice}
              onUpload={(file) => void upload(file)}
              onDeleteSound={(soundId) => {
                void removeCustomSound(app, soundId);
              }}
            />
          </div>
        </section>
        <section
          role="tabpanel"
          id="panel-presets"
          aria-labelledby="tab-presets"
          data-panel="presets"
          hidden={tab === 'presets' ? undefined : 'until-found'}
        >
          <div class="panel-body">
            <PresetsPanel
              app={app}
              presetName={presetName}
              onPresetName={setPresetName}
              onAskDelete={askDelete}
              sessionActive={note != null}
              initialCode={openedFromShare}
            />
          </div>
        </section>
      </div>
      <dialog ref={dialogRef} closedby="closerequest" onClose={closeDelete}>
        <form method="dialog">
          <h2>Delete this preset?</h2>
          <p>This removes it from your list. A built-in preset can be restored afterward.</p>
          <div class="row">
            <button type="submit" value="cancel" autofocus>
              Keep
            </button>
            <button type="submit" class="danger" value="confirm">
              Delete
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}

function TimerPanel({
  app,
  onPreviewSoundscape,
}: {
  app: AppController;
  onPreviewSoundscape: () => void;
}) {
  const { state, updateDraft, updatePrefs } = app;
  if (!state) return null;
  const { draft, prefs } = state;
  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  return (
    <>
      <p class="hint">
        {preset
          ? `Editing ${preset.name}. Changes save as you make them and update this preset.`
          : 'Custom setup. Changes save as you make them.'}{' '}
        They apply the next time you start.
      </p>
      <DurationFields
        idPrefix="session"
        legend="Session length"
        valueMs={draft.totalDurationMs}
        minimumMs={LIMITS.minDurationMs}
        maximumMs={LIMITS.maxDurationMs}
        onChange={(totalDurationMs) =>
          updateDraft((current) => setTotalDuration(current, totalDurationMs))
        }
      />
      <DurationFields
        idPrefix="transition"
        legend="Break between intervals"
        valueMs={draft.transitionMs}
        minimumMs={0}
        maximumMs={LIMITS.maxTransitionMs}
        onChange={(transitionMs) => updateDraft((current) => ({ ...current, transitionMs }))}
      />
      <p class="hint">
        The break is extra time. It does not shorten the next interval. Use 0 to skip it.
      </p>
      <fieldset class="field">
        <legend>Background timing</legend>
        <label class="check-line">
          <input
            type="radio"
            name="precision"
            checked={prefs.backgroundPrecision === 'precise'}
            onChange={() => updatePrefs({ ...prefs, backgroundPrecision: 'precise' })}
          />
          Precise
        </label>
        <label class="check-line">
          <input
            type="radio"
            name="precision"
            checked={prefs.backgroundPrecision === 'saver'}
            onChange={() => updatePrefs({ ...prefs, backgroundPrecision: 'saver' })}
          />
          Battery saver
        </label>
      </fieldset>
      <PrecisionNotice
        config={draft}
        precision={prefs.backgroundPrecision}
        onApply={(backgroundPrecision) => updatePrefs({ ...prefs, backgroundPrecision })}
      />
      <SoundscapePreferences
        prefs={prefs}
        live={
          prefs.backgroundPrecision === 'precise' &&
          (app.display?.phase === 'running' || app.display?.phase === 'transitioning')
        }
        onChange={updatePrefs}
        onPreview={onPreviewSoundscape}
      />
      <label class="check-line">
        <input
          type="checkbox"
          checked={prefs.notificationsEnabled}
          onChange={(event) =>
            updatePrefs({ ...prefs, notificationsEnabled: event.currentTarget.checked })
          }
        />
        Show a notification if a session ends while the computer was asleep
      </label>
      <label class="check-line">
        <input
          type="checkbox"
          checked={prefs.notifyOnEveryAlert}
          onChange={(event) =>
            updatePrefs({ ...prefs, notifyOnEveryAlert: event.currentTarget.checked })
          }
        />
        Also show a notification for each alert
      </label>
    </>
  );
}

function IntervalsPanel({ app }: { app: AppController }) {
  const { state, updateDraft } = app;
  if (!state) return null;
  const draft = state.draft;
  const sum = totalWorkMs(draft.intervals);
  const matches = sum === draft.totalDurationMs;
  return (
    <>
      <label class="check-line">
        <input
          type="checkbox"
          checked={draft.splitEnabled}
          onChange={(event) =>
            updateDraft((current) => setSplitEnabled(current, event.currentTarget.checked))
          }
        />
        Split this session into intervals
      </label>
      {draft.splitEnabled ? (
        <>
          <fieldset class="field">
            <legend>Interval lengths</legend>
            <label class="check-line">
              <input
                type="radio"
                name="interval-mode"
                checked={draft.intervalMode === 'equal'}
                onChange={() => updateDraft((current) => setIntervalMode(current, 'equal'))}
              />
              Equal parts
            </label>
            <label class="check-line">
              <input
                type="radio"
                name="interval-mode"
                checked={draft.intervalMode === 'manual'}
                onChange={() => updateDraft((current) => setIntervalMode(current, 'manual'))}
              />
              Custom lengths
            </label>
          </fieldset>
          <label class="choice">
            Number of intervals
            <input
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
          {draft.intervals.map((interval, index) => (
            <div class="rule" key={interval.id}>
              <label class="choice">
                Name for interval {index + 1}
                <input
                  type="text"
                  maxLength={LIMITS.maxNameLength}
                  value={interval.name}
                  placeholder={`Interval ${index + 1}`}
                  onInput={(event) => {
                    const name = event.currentTarget.value;
                    updateDraft((current) => updateInterval(current, interval.id, { name }));
                  }}
                />
              </label>
              <DurationFields
                idPrefix={`interval-${interval.id}`}
                legend="Length"
                valueMs={interval.durationMs}
                minimumMs={LIMITS.minDurationMs}
                onChange={(durationMs) =>
                  updateDraft((current) => updateInterval(current, interval.id, { durationMs }))
                }
              />
              {draft.intervals.length > LIMITS.minIntervals ? (
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((current) => {
                      const intervals = current.intervals.filter((item) => item.id !== interval.id);
                      const next = { ...current, intervals };
                      return next.intervalMode === 'equal' ? setIntervalMode(next, 'equal') : next;
                    })
                  }
                >
                  Remove interval {index + 1}
                </button>
              ) : null}
            </div>
          ))}
          <p class={matches ? 'hint' : 'hint warn'}>
            {matches
              ? `Intervals add up to ${formatWords(sum)}.`
              : `Intervals add up to ${formatWords(sum)}. The session is ${formatWords(draft.totalDurationMs)}.`}
          </p>
          <div class="row">
            <button
              type="button"
              onClick={() =>
                updateDraft((current) => ({
                  ...current,
                  totalDurationMs: totalWorkMs(current.intervals),
                }))
              }
            >
              Use this total
            </button>
            <button
              type="button"
              onClick={() => updateDraft((current) => setIntervalMode(current, 'equal'))}
            >
              Split equally
            </button>
          </div>
        </>
      ) : (
        <p class="hint">
          The session runs as one block. Turn on splitting when you want breaks or named parts.
        </p>
      )}
    </>
  );
}

function AlertsPanel({
  app,
  sounds,
  onPreview,
}: {
  app: AppController;
  sounds: Array<{ id: string; name: string }>;
  onPreview: (soundId: string) => void;
}) {
  const { state, updateDraft } = app;
  if (!state) return null;
  const draft = state.draft;
  return (
    <>
      <p class="hint">
        Alerts can fire together. Bugle plays at most two sounds, one after another, plus one spoken
        line. The same rules apply to every interval unless you choose a different scope.
      </p>
      {draft.rules.map((rule, index) => (
        <article class="rule" key={rule.id}>
          <h2>Alert {index + 1}</h2>
          <label class="check-line">
            <input
              type="checkbox"
              checked={rule.enabled}
              onChange={(event) =>
                updateDraft((current) =>
                  patchRule(current, rule.id, { enabled: event.currentTarget.checked }),
                )
              }
            />
            Enabled
          </label>
          <label class="choice">
            When
            <select
              value={rule.type}
              onChange={(event) => {
                const type = event.currentTarget.value as AlertType;
                updateDraft((current) => patchRule(current, rule.id, typePatch(rule, type)));
              }}
            >
              <option value="percent_remaining">Percent remaining</option>
              <option value="absolute_remaining">Time remaining</option>
              <option value="elapsed">Elapsed time</option>
              <option value="recurring">Repeating</option>
            </select>
          </label>
          {rule.type === 'percent_remaining' ? (
            <>
              <label class="choice">
                Percent remaining
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={rule.value}
                  onInput={(event) => {
                    const value = Number(event.currentTarget.value);
                    if (!Number.isFinite(value)) return;
                    updateDraft((current) => patchRule(current, rule.id, { value }));
                  }}
                />
              </label>
              <p class="hint">Spoken as the time left, such as "2 minutes remaining."</p>
            </>
          ) : (
            <DurationFields
              idPrefix={`rule-${rule.id}`}
              legend={
                rule.type === 'recurring'
                  ? 'Repeat every'
                  : rule.type === 'elapsed'
                    ? 'After'
                    : 'Time remaining'
              }
              valueMs={rule.value}
              minimumMs={rule.type === 'recurring' ? LIMITS.minRecurringMs : 0}
              onChange={(value) => updateDraft((current) => patchRule(current, rule.id, { value }))}
            />
          )}
          <label class="choice">
            Applies to
            <select
              value={rule.scope}
              onChange={(event) => {
                const scope = event.currentTarget.value as AlertScope;
                updateDraft((current) => patchRule(current, rule.id, scopePatch(current, scope)));
              }}
            >
              <option value="every_interval">Every interval</option>
              <option value="interval">One interval</option>
              <option value="session">Whole session</option>
            </select>
          </label>
          {rule.scope === 'interval' ? (
            <label class="choice">
              Interval
              <select
                value={rule.intervalId ?? ''}
                onChange={(event) =>
                  updateDraft((current) =>
                    patchRule(current, rule.id, { intervalId: event.currentTarget.value || null }),
                  )
                }
              >
                {draft.intervals.map((interval, intervalIndex) => (
                  <option key={interval.id} value={interval.id}>
                    {interval.name.trim() || `Interval ${intervalIndex + 1}`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <SoundChoice
            id={`rule-sound-${rule.id}`}
            label="Sound"
            value={rule.soundId}
            sounds={sounds}
            onChange={(soundId) =>
              updateDraft((current) => patchRule(current, rule.id, { soundId }))
            }
            onPreview={() => onPreview(rule.soundId)}
          />
          <label class="check-line">
            <input
              type="checkbox"
              checked={rule.soundEnabled}
              onChange={(event) =>
                updateDraft((current) =>
                  patchRule(current, rule.id, { soundEnabled: event.currentTarget.checked }),
                )
              }
            />
            Play the sound
          </label>
          <label class="check-line">
            <input
              type="checkbox"
              checked={rule.voiceEnabled}
              onChange={(event) =>
                updateDraft((current) =>
                  patchRule(current, rule.id, { voiceEnabled: event.currentTarget.checked }),
                )
              }
            />
            Also speak this alert
          </label>
          <button
            type="button"
            onClick={() =>
              updateDraft((current) => ({
                ...current,
                rules: current.rules.filter((item) => item.id !== rule.id),
              }))
            }
          >
            Delete alert {index + 1}
          </button>
        </article>
      ))}
      <button
        type="button"
        disabled={draft.rules.length >= LIMITS.maxRules}
        onClick={() =>
          updateDraft((current) => ({
            ...current,
            rules: [
              ...current.rules,
              percentRule(createId('rule'), 50, { voiceEnabled: current.sounds.voiceEnabled }),
            ],
          }))
        }
      >
        Add alert
      </button>
      {draft.rules.length >= LIMITS.maxRules ? (
        <p class="hint">You can have up to {LIMITS.maxRules} alerts.</p>
      ) : null}
    </>
  );
}

function SoundsPanel({
  app,
  sounds,
  uploadError,
  onPreview,
  onPreviewVoice,
  onUpload,
  onDeleteSound,
}: {
  app: AppController;
  sounds: Array<{ id: string; name: string; builtin?: boolean }>;
  uploadError: string | null;
  onPreview: (soundId: string) => void;
  onPreviewVoice: () => void;
  onUpload: (file: File) => void;
  onDeleteSound: (soundId: string) => void;
}) {
  const { state, updateDraft } = app;
  if (!state) return null;
  const audio = state.draft.sounds;
  function patch(partial: Partial<TimerConfig['sounds']>): void {
    updateDraft((current) => ({ ...current, sounds: { ...current.sounds, ...partial } }));
  }
  return (
    <>
      <p class="hint">A running session keeps the sounds and volume it started with.</p>
      <label class="check-line">
        <input
          type="checkbox"
          checked={audio.masterEnabled}
          onChange={(event) => patch({ masterEnabled: event.currentTarget.checked })}
        />
        Play sounds
      </label>
      <label class="choice">
        Volume
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(audio.volume * 100)}
          onInput={(event) => patch({ volume: Number(event.currentTarget.value) / 100 })}
        />
      </label>
      <p class="hint">{Math.round(audio.volume * 100)} percent</p>
      <label class="check-line">
        <input
          type="checkbox"
          checked={audio.voiceEnabled}
          onChange={(event) => patch({ voiceEnabled: event.currentTarget.checked })}
        />
        Speak announcements after the sound
      </label>
      <SpeechPreferences
        prefs={state.prefs}
        onChange={app.updatePrefs}
        onPreview={onPreviewVoice}
      />
      <p class="hint">
        Each event below can play its sound, speak, or both. Pause and resume stay quiet until you
        turn them on.
      </p>
      <EventSound
        id="session-start-sound"
        legend="Session started"
        soundId={audio.sessionStartSoundId}
        soundEnabled={audio.sessionStartEnabled}
        voiceEnabled={audio.sessionStartVoiceEnabled}
        sounds={sounds}
        onSound={(sessionStartSoundId) => patch({ sessionStartSoundId })}
        onSoundEnabled={(sessionStartEnabled) => patch({ sessionStartEnabled })}
        onVoiceEnabled={(sessionStartVoiceEnabled) => patch({ sessionStartVoiceEnabled })}
        onPreview={() => onPreview(audio.sessionStartSoundId)}
      />
      <EventSound
        id="session-pause-sound"
        legend="Session paused"
        soundId={audio.sessionPauseSoundId}
        soundEnabled={audio.sessionPauseEnabled}
        voiceEnabled={audio.sessionPauseVoiceEnabled}
        sounds={sounds}
        onSound={(sessionPauseSoundId) => patch({ sessionPauseSoundId })}
        onSoundEnabled={(sessionPauseEnabled) => patch({ sessionPauseEnabled })}
        onVoiceEnabled={(sessionPauseVoiceEnabled) => patch({ sessionPauseVoiceEnabled })}
        onPreview={() => onPreview(audio.sessionPauseSoundId)}
      />
      <EventSound
        id="session-resume-sound"
        legend="Session resumed"
        soundId={audio.sessionResumeSoundId}
        soundEnabled={audio.sessionResumeEnabled}
        voiceEnabled={audio.sessionResumeVoiceEnabled}
        sounds={sounds}
        onSound={(sessionResumeSoundId) => patch({ sessionResumeSoundId })}
        onSoundEnabled={(sessionResumeEnabled) => patch({ sessionResumeEnabled })}
        onVoiceEnabled={(sessionResumeVoiceEnabled) => patch({ sessionResumeVoiceEnabled })}
        onPreview={() => onPreview(audio.sessionResumeSoundId)}
      />
      <EventSound
        id="interval-start-sound"
        legend="Next interval starts"
        soundId={audio.intervalStartSoundId}
        soundEnabled={audio.intervalStartEnabled}
        voiceEnabled={audio.announceIntervalStart}
        sounds={sounds}
        onSound={(intervalStartSoundId) => patch({ intervalStartSoundId })}
        onSoundEnabled={(intervalStartEnabled) => patch({ intervalStartEnabled })}
        onVoiceEnabled={(announceIntervalStart) => patch({ announceIntervalStart })}
        onPreview={() => onPreview(audio.intervalStartSoundId)}
      />
      <EventSound
        id="interval-complete-sound"
        legend="Interval finished"
        soundId={audio.intervalCompleteSoundId}
        soundEnabled={audio.intervalCompleteEnabled}
        voiceEnabled={audio.intervalCompleteVoiceEnabled}
        sounds={sounds}
        onSound={(intervalCompleteSoundId) => patch({ intervalCompleteSoundId })}
        onSoundEnabled={(intervalCompleteEnabled) => patch({ intervalCompleteEnabled })}
        onVoiceEnabled={(intervalCompleteVoiceEnabled) => patch({ intervalCompleteVoiceEnabled })}
        onPreview={() => onPreview(audio.intervalCompleteSoundId)}
      />
      <EventSound
        id="session-complete-sound"
        legend="Session finished"
        soundId={audio.sessionCompleteSoundId}
        soundEnabled={audio.sessionCompleteEnabled}
        voiceEnabled={audio.sessionCompleteVoiceEnabled}
        sounds={sounds}
        onSound={(sessionCompleteSoundId) => patch({ sessionCompleteSoundId })}
        onSoundEnabled={(sessionCompleteEnabled) => patch({ sessionCompleteEnabled })}
        onVoiceEnabled={(sessionCompleteVoiceEnabled) => patch({ sessionCompleteVoiceEnabled })}
        onPreview={() => onPreview(audio.sessionCompleteSoundId)}
      />
      <p class="hint">
        Stop and the natural end say "Session completed." Skipping the last part says "Session
        skipped."
      </p>
      <EventSound
        id="transition-sound"
        legend="Break between intervals"
        soundId={audio.transitionSoundId}
        soundEnabled={audio.transitionEnabled}
        voiceEnabled={audio.transitionVoiceEnabled}
        sounds={sounds}
        onSound={(transitionSoundId) => patch({ transitionSoundId })}
        onSoundEnabled={(transitionEnabled) => patch({ transitionEnabled })}
        onVoiceEnabled={(transitionVoiceEnabled) => patch({ transitionVoiceEnabled })}
        onPreview={() => onPreview(audio.transitionSoundId)}
      />
      <p class="hint">
        With speech on for this break or for Interval finished, a break of up to 5 seconds counts
        down with the clock. A longer break says "Break," then counts the last 5 seconds.
      </p>
      <button type="button" onClick={() => void sendToBackground({ type: 'PREVIEW_SOUND' })}>
        Test through the background player
      </button>
      <label class="choice">
        Add your own sound
        <input
          type="file"
          accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4,audio/aac,audio/flac,.mp3,.wav,.ogg,.webm,.m4a,.aac,.flac"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) onUpload(file);
          }}
        />
      </label>
      {uploadError ? <p class="hint warn">{uploadError}</p> : null}
      {state.customSounds.map((sound) => (
        <div class="row" key={sound.id}>
          <span class="grow">{sound.name}</span>
          <button type="button" onClick={() => onPreview(sound.id)}>
            Preview
          </button>
          <button type="button" onClick={() => onDeleteSound(sound.id)}>
            Delete
          </button>
        </div>
      ))}
    </>
  );
}

function PresetsPanel({
  app,
  presetName,
  onPresetName,
  onAskDelete,
  sessionActive,
  initialCode,
}: {
  app: AppController;
  presetName: string;
  onPresetName: (name: string) => void;
  onAskDelete: (presetId: string) => void;
  sessionActive: boolean;
  initialCode: string | null;
}) {
  const { state, dispatch } = app;
  const nameRef = useRef<HTMLInputElement>(null);
  const nameMissing = app.error === 'Give the preset a name.';
  if (!state) return null;
  return (
    <>
      <label class="choice">
        New preset name
        <input
          ref={nameRef}
          type="text"
          maxLength={LIMITS.maxPresetNameLength}
          value={presetName}
          aria-invalid={nameMissing ? 'true' : undefined}
          aria-describedby={nameMissing ? 'action-error' : undefined}
          onInput={(event) => {
            const value = event.currentTarget.value;
            onPresetName(value);
            if (value.trim() && app.error === 'Give the preset a name.') app.dismissError();
          }}
        />
      </label>
      <p class="hint">
        Changes save as you make them. Add a preset when you want another named setup.
      </p>
      <ResetPresets onReset={() => void dispatch({ type: 'RESET_BUILTINS' })} />
      <button
        type="button"
        onClick={() => {
          const name = presetName.trim();
          void dispatch({ type: 'SAVE_PRESET', name }).then((response) => {
            if (response.ok) onPresetName('');
            else if (response.error === 'Give the preset a name.') nameRef.current?.focus();
          });
        }}
      >
        Add as a new preset
      </button>
      <PresetImport
        existingNames={state.presets.map((preset) => preset.name)}
        initialCode={initialCode}
        onSave={async (wire) => {
          const before = new Set(state.presets.map((preset) => preset.id));
          const response = await dispatch({ type: 'IMPORT_PRESET', payload: wire });
          if (!response.ok || !response.state) {
            return {
              error: response.error ?? 'This preset could not be imported.',
              savedName: null,
            };
          }
          const added = response.state.presets.find((preset) => !before.has(preset.id));
          return { error: null, savedName: added?.name ?? null };
        }}
      />
      {state.presets.map((preset) => (
        <article class="preset" key={preset.id}>
          <h2>{preset.name}</h2>
          <p class="hint">{configSummary(preset.config)}</p>
          <div class="row">
            <button
              type="button"
              onClick={() => void dispatch({ type: 'SELECT_PRESET', presetId: preset.id })}
            >
              Use
            </button>
            <button
              type="button"
              disabled={sessionActive}
              aria-describedby={sessionActive ? 'session-banner' : undefined}
              onClick={() => void dispatch({ type: 'START_PRESET', presetId: preset.id })}
            >
              Start {preset.name}
            </button>
            <button
              type="button"
              onClick={() => void dispatch({ type: 'DUPLICATE_PRESET', presetId: preset.id })}
            >
              Duplicate
            </button>
            <button type="button" onClick={() => onAskDelete(preset.id)}>
              Delete
            </button>
            {preset.builtinId ? (
              <button
                type="button"
                onClick={() => {
                  const builtinId = preset.builtinId;
                  if (builtinId) void dispatch({ type: 'RESET_BUILTIN', builtinId });
                }}
              >
                Restore original
              </button>
            ) : null}
          </div>
          <PresetShareButtons preset={preset} />
        </article>
      ))}
      <h2>Built-in presets</h2>
      <p class="hint">Restoring brings back a factory preset, including one you deleted.</p>
      <div class="row">
        {createBuiltinPresets().map((preset) => (
          <button
            key={preset.builtinId}
            type="button"
            onClick={() => {
              if (preset.builtinId)
                void dispatch({ type: 'RESET_BUILTIN', builtinId: preset.builtinId });
            }}
          >
            Restore {preset.name}
          </button>
        ))}
      </div>
    </>
  );
}

function EventSound({
  id,
  legend,
  soundId,
  soundEnabled,
  voiceEnabled,
  sounds,
  onSound,
  onSoundEnabled,
  onVoiceEnabled,
  onPreview,
}: {
  id: string;
  legend: string;
  soundId: string;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  sounds: Array<{ id: string; name: string }>;
  onSound: (soundId: string) => void;
  onSoundEnabled: (enabled: boolean) => void;
  onVoiceEnabled: (enabled: boolean) => void;
  onPreview: () => void;
}) {
  return (
    <fieldset class="field sound-event">
      <legend>{legend}</legend>
      <SoundChoice
        id={id}
        label="Sound"
        value={soundId}
        sounds={sounds}
        onChange={onSound}
        onPreview={onPreview}
      />
      <label class="check-line">
        <input
          type="checkbox"
          checked={soundEnabled}
          onChange={(event) => onSoundEnabled(event.currentTarget.checked)}
        />
        Play the sound
      </label>
      <label class="check-line">
        <input
          type="checkbox"
          checked={voiceEnabled}
          onChange={(event) => onVoiceEnabled(event.currentTarget.checked)}
        />
        Also speak
      </label>
    </fieldset>
  );
}

function SoundChoice({
  id,
  label,
  value,
  sounds,
  onChange,
  onPreview,
}: {
  id: string;
  label: string;
  value: string;
  sounds: Array<{ id: string; name: string }>;
  onChange: (soundId: string) => void;
  onPreview: () => void;
}) {
  return (
    <div class="row">
      <label class="choice grow" for={id}>
        {label}
        <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          {sounds.map((sound) => (
            <option key={sound.id} value={sound.id}>
              {sound.name}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={onPreview}>
        Preview
      </button>
    </div>
  );
}

function patchRule(draft: TimerConfig, id: string, patch: Partial<AlertRule>): TimerConfig {
  return {
    ...draft,
    rules: draft.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
  };
}

function typePatch(rule: AlertRule, type: AlertType): Partial<AlertRule> {
  if (type === rule.type) return {};
  if (type === 'percent_remaining') return { type, value: 50 };
  if (rule.type === 'percent_remaining') return { type, value: 60_000 };
  return { type };
}

function scopePatch(draft: TimerConfig, scope: AlertScope): Partial<AlertRule> {
  if (scope === 'interval') return { scope, intervalId: draft.intervals[0]?.id ?? null };
  return { scope, intervalId: null };
}

async function removeCustomSound(app: AppController, soundId: string): Promise<void> {
  const response = await app.dispatch({ type: 'DELETE_CUSTOM_SOUND', soundId });
  if (response.ok) await deleteCustomSound(soundId);
}

function isTab(value: string | undefined): value is TabId {
  return TABS.some(([id]) => id === value);
}

const root = document.getElementById('app');
if (root) render(<Settings />, root);
