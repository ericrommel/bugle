import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AlertPlayer } from '../audio/player';
import {
  createId,
  extractShareCode,
  findPreset,
  hasUnseenChanges,
  resolveCallSounds,
  soundCatalog,
  validateConfig,
  voicePreviewPhrase,
  type BugleTone,
  type Preset,
} from '../core';
import { LIMITS } from '../core/limits';
import { deleteCustomSound, loadCustomSound, saveCustomSound } from '../platform/sound-store';
import { sessionNote } from '../ui/session-note';
import { WhatsNewDialog } from '../ui/whats-new';
import { ThemeSwitch } from '../ui/theme-switch';
import { AlertsPanel } from './alerts-panel';
import { GeneralPanel } from './general-panel';
import { PresetsPanel } from './presets-panel';
import { SessionPanel } from './session-panel';
import { SoundsPanel } from './sounds-panel';
import '../ui/theme.css';
import { useApp, type AppController } from '../ui/use-app';

const TABS = [
  ['session', 'Session'],
  ['alerts', 'Alerts'],
  ['sounds', 'Sounds'],
  ['presets', 'Presets'],
  ['general', 'General'],
] as const;

/** Tabs that edit the preset in use. General applies to every session. */
const PRESET_TABS = new Set<TabId>(['session', 'alerts', 'sounds']);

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
  const [tab, setTab] = useState<TabId>(openedFromShare ? 'presets' : 'session');
  const [presetName, setPresetName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Preset | null>(null);
  const [whatsNewOpen, setWhatsNewOpen] = useState(() => window.location.hash === '#whats-new');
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
        <h1>Settings</h1>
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

  const preset = state.selectedPresetId ? findPreset(state, state.selectedPresetId) : null;
  const scopeNote = preset
    ? `Editing ${preset.name}. Changes save to this preset and apply next time you start.`
    : 'Editing a setup of its own. Changes apply next time you start.';

  function preview(soundId: string, tone: BugleTone = state.prefs.bugleTone): void {
    playerRef.current ??= new AlertPlayer();
    void playerRef.current.play(
      resolveCallSounds([soundId], state.prefs),
      null,
      state.draft.sounds.volume,
      loadCustomSound,
      undefined,
      undefined,
      { tone },
    );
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
      voice: state.prefs.speechVoice,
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

  function askDelete(target: Preset): void {
    setPendingDelete(target);
    dialogRef.current?.showModal();
  }

  function closeDelete(): void {
    const dialog = dialogRef.current;
    const shouldDelete = dialog?.returnValue === 'confirm' && pendingDelete;
    if (dialog) dialog.returnValue = '';
    const presetId = pendingDelete?.id;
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
        <h1>Settings</h1>
        <div class="top-actions">
          <button
            type="button"
            id="open-whats-new"
            class="whats-new-button"
            aria-label={
              hasUnseenChanges(state.prefs.whatsNewSeen) ? 'What’s new (new changes)' : undefined
            }
            onClick={() => setWhatsNewOpen(true)}
          >
            What’s new
            {hasUnseenChanges(state.prefs.whatsNewSeen) ? (
              <span class="new-dot" aria-hidden="true" />
            ) : null}
          </button>
          <ThemeSwitch
            theme={state.prefs.theme}
            onChange={(theme) => app.updatePrefs({ ...state.prefs, theme })}
          />
          <button
            type="button"
            class="primary"
            disabled={note != null || draftInvalid}
            aria-describedby={startDescribedBy}
            onClick={() => void app.dispatch({ type: 'START', draft: state.draft })}
          >
            Start session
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
          <h2>Fix before starting</h2>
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
        {TABS.map(([id]) => (
          <section
            key={id}
            role="tabpanel"
            id={`panel-${id}`}
            aria-labelledby={`tab-${id}`}
            data-panel={id}
            hidden={tab === id ? undefined : 'until-found'}
          >
            <div class="panel-body">
              {PRESET_TABS.has(id) ? <p class="scope-note">{scopeNote}</p> : null}
              {id === 'general' ? (
                <p class="scope-note">These settings apply to every session.</p>
              ) : null}
              {id === 'session' ? <SessionPanel app={app} /> : null}
              {id === 'alerts' ? (
                <AlertsPanel app={app} sounds={sounds} onPreview={preview} />
              ) : null}
              {id === 'sounds' ? (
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
              ) : null}
              {id === 'presets' ? (
                <PresetsPanel
                  app={app}
                  presetName={presetName}
                  onPresetName={setPresetName}
                  onAskDelete={askDelete}
                  sessionActive={note != null}
                  initialCode={openedFromShare}
                />
              ) : null}
              {id === 'general' ? (
                <GeneralPanel app={app} onPreviewSoundscape={previewSoundscape} />
              ) : null}
            </div>
          </section>
        ))}
      </div>
      <WhatsNewDialog
        open={whatsNewOpen}
        onSeen={(version) => {
          if (state.prefs.whatsNewSeen !== version) {
            app.updatePrefs({ ...state.prefs, whatsNewSeen: version });
          }
        }}
        onClose={() => {
          setWhatsNewOpen(false);
          if (window.location.hash === '#whats-new') {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
      />
      <dialog ref={dialogRef} closedby="closerequest" onClose={closeDelete}>
        <form method="dialog">
          <h2>Delete {pendingDelete?.name ?? 'this preset'}?</h2>
          <p>
            {pendingDelete?.builtinId
              ? 'You can restore it later from Built-in presets.'
              : 'This removes it from your list.'}
          </p>
          <div class="row">
            <button type="submit" value="cancel" autofocus>
              Cancel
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

async function removeCustomSound(app: AppController, soundId: string): Promise<void> {
  const response = await app.dispatch({ type: 'DELETE_CUSTOM_SOUND', soundId });
  if (response.ok) await deleteCustomSound(soundId);
}

function isTab(value: string | undefined): value is TabId {
  return TABS.some(([id]) => id === value);
}

const root = document.getElementById('app');
if (root) render(<Settings />, root);
