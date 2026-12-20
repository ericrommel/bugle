import {
  ARMY_CALL_SCORES,
  ARMY_MOMENTS,
  ARMY_MOMENT_LABEL,
  ARMY_VARIANTS,
  BUGLE_CALLS,
  SOUND_SETS,
  applySoundSet,
  armyCallId,
  armyCallSeconds,
  detectSoundSet,
  normalizeSpeechLanguage,
  resolveArmyVariant,
  usesBugleCalls,
  voicePreviewPhrase,
  type ArmyMoment,
  type ArmyVariant,
  type ArmyVariantChoice,
  type BugleTone,
  type SoundSettings,
} from '../core';
import { Icon } from '../ui/icons';
import { Group, RangeRow, SettingRow, SwitchRow } from '../ui/settings-parts';
import { LanguageSelect, VoicePresetChoice, useVoiceStatus } from '../ui/speech-preferences';
import { sendToBackground } from '../ui/messages';
import { ToneSegmented } from '../ui/tone-controls';
import type { AppController } from '../ui/use-app';
import { SoundPicker } from './sound-picker';

type Sound = { id: string; name: string; builtin?: boolean };

/** Event rows in the order they happen. Pause and resume come last, after a divider. */
const EVENTS: ReadonlyArray<{
  id: string;
  label: string;
  sound: keyof SoundSettings;
  play: keyof SoundSettings;
  speak: keyof SoundSettings;
  divider?: boolean;
}> = [
  {
    id: 'session-start',
    label: 'Session starts',
    sound: 'sessionStartSoundId',
    play: 'sessionStartEnabled',
    speak: 'sessionStartVoiceEnabled',
  },
  {
    id: 'interval-start',
    label: 'Interval starts',
    sound: 'intervalStartSoundId',
    play: 'intervalStartEnabled',
    speak: 'announceIntervalStart',
  },
  {
    id: 'interval-complete',
    label: 'Interval ends',
    sound: 'intervalCompleteSoundId',
    play: 'intervalCompleteEnabled',
    speak: 'intervalCompleteVoiceEnabled',
  },
  {
    id: 'transition',
    label: 'Break starts',
    sound: 'transitionSoundId',
    play: 'transitionEnabled',
    speak: 'transitionVoiceEnabled',
  },
  {
    id: 'session-complete',
    label: 'Session ends',
    sound: 'sessionCompleteSoundId',
    play: 'sessionCompleteEnabled',
    speak: 'sessionCompleteVoiceEnabled',
  },
  {
    id: 'session-pause',
    label: 'Paused',
    sound: 'sessionPauseSoundId',
    play: 'sessionPauseEnabled',
    speak: 'sessionPauseVoiceEnabled',
    divider: true,
  },
  {
    id: 'session-resume',
    label: 'Resumed',
    sound: 'sessionResumeSoundId',
    play: 'sessionResumeEnabled',
    speak: 'sessionResumeVoiceEnabled',
  },
];

const BUGLE_FALLBACK: Record<ArmyMoment, string> = {
  start: BUGLE_CALLS.start,
  interval: BUGLE_CALLS.interval,
  break: BUGLE_CALLS.break,
  lastMin: BUGLE_CALLS.lastMin,
  done: BUGLE_CALLS.done,
  endOfDay: BUGLE_CALLS.done,
};

export function SoundsPanel({
  app,
  sounds,
  uploadError,
  onPreview,
  onPreviewVoice,
  onUpload,
  onDeleteSound,
}: {
  app: AppController;
  sounds: Sound[];
  uploadError: string | null;
  onPreview: (soundId: string, tone?: BugleTone) => void;
  onPreviewVoice: () => void;
  onUpload: (file: File) => void;
  onDeleteSound: (soundId: string) => void;
}) {
  const { state, updateDraft, updatePrefs } = app;
  const voiceStatus = useVoiceStatus(state?.prefs ?? null);
  if (!state) return null;
  const { prefs } = state;
  const audio = state.draft.sounds;
  const soundSet = detectSoundSet(audio);
  const language = normalizeSpeechLanguage(prefs.speechLanguage);
  const variant = resolveArmyVariant(prefs.armyVariant, language);
  const showTone = usesBugleCalls(state.draft) || soundSet !== 'chime';
  function patch(partial: Partial<SoundSettings>): void {
    updateDraft((current) => ({ ...current, sounds: { ...current.sounds, ...partial } }));
  }

  return (
    <>
      <Group title="Sound set">
        <SettingRow
          label="Sound set"
          htmlFor="sound-set"
          hint="Sets the sound for every event below."
        >
          <select
            id="sound-set"
            value={soundSet}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value !== 'bugle' && value !== 'army' && value !== 'chime') return;
              updateDraft((current) => applySoundSet(current, value));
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
        </SettingRow>
        {soundSet === 'army' ? (
          <>
            <SettingRow
              label="Army"
              htmlFor="army-variant"
              hint={armyHint(variant)}
              hintId="army-variant-hint"
            >
              <select
                id="army-variant"
                value={prefs.armyVariant}
                aria-describedby="army-variant-hint"
                onChange={(event) =>
                  updatePrefs({
                    ...prefs,
                    armyVariant: event.currentTarget.value as ArmyVariantChoice,
                  })
                }
              >
                <option value="auto">
                  Follows voice language ({ARMY_VARIANTS[language].army})
                </option>
                {(Object.keys(ARMY_VARIANTS) as ArmyVariant[]).map((id) => (
                  <option key={id} value={id}>
                    {ARMY_VARIANTS[id].army}
                  </option>
                ))}
              </select>
            </SettingRow>
            <div class="check-row">
              <label class="check-line">
                <input
                  id="army-end-of-day"
                  type="checkbox"
                  checked={prefs.armyEndOfDay}
                  aria-describedby="army-end-of-day-hint"
                  onChange={(event) =>
                    updatePrefs({ ...prefs, armyEndOfDay: event.currentTarget.checked })
                  }
                />
                Play end-of-day call when the session finishes
              </label>
              <p class="hint" id="army-end-of-day-hint">
                Replaces Done with {endOfDayName(variant)}. Applies to all presets.
              </p>
            </div>
            <details class="quiet army-calls">
              <summary>Hear every call</summary>
              <ArmyPreviews onPreview={(id) => onPreview(id)} />
            </details>
          </>
        ) : null}
        {showTone ? (
          <SettingRow
            label={<span id="tone-label">Call tone</span>}
            hint="Same switch as in the popup. Applies to all presets."
          >
            <ToneSegmented
              tone={prefs.bugleTone}
              name="settings-tone"
              onChange={(bugleTone) => {
                updatePrefs({ ...prefs, bugleTone });
                onPreview(
                  soundSet === 'army' ? previewIdFor(variant, 'interval') : BUGLE_CALLS.interval,
                  bugleTone,
                );
              }}
            />
          </SettingRow>
        ) : null}
      </Group>

      <Group title="Volume">
        <SwitchRow
          id="master-toggle"
          label="Play sounds"
          checked={audio.masterEnabled}
          onChange={(masterEnabled) => patch({ masterEnabled })}
        />
        <SettingRow label="Volume" htmlFor="volume">
          <RangeRow
            id="volume"
            value={audio.volume}
            disabled={!audio.masterEnabled}
            onChange={(volume) => patch({ volume })}
          />
        </SettingRow>
      </Group>

      <Group title="Voice">
        <SwitchRow
          id="voice-toggle"
          label="Speak announcements"
          checked={audio.voiceEnabled}
          hint="Turn off to silence all speech in this preset."
          onChange={(voiceEnabled) => patch({ voiceEnabled })}
        />
        <SettingRow label="Language" htmlFor="speech-language">
          <LanguageSelect id="speech-language" prefs={prefs} onChange={updatePrefs} />
        </SettingRow>
        <SettingRow
          label="Voice"
          hintId="speech-voice-hint"
          hint={
            <>
              <span id="speech-voice-status">
                {voiceStatus ?? 'Uses a voice installed on this computer.'}
              </span>{' '}
              Preview says “<span lang={language}>{voicePreviewPhrase(language)}</span>”
            </>
          }
        >
          <div class="sound-row">
            <VoicePresetChoice
              prefs={prefs}
              onChange={updatePrefs}
              describedBy="speech-voice-hint"
            />
            <button type="button" onClick={onPreviewVoice}>
              <Icon name="speaker" />
              Preview voice
            </button>
          </div>
        </SettingRow>
      </Group>

      <details class="quiet events-details" id="event-sounds">
        <summary>Customize each event</summary>
        <div class="event-grid" role="table" aria-label="Event sounds">
          <div role="row" class="event-head">
            <span role="columnheader">Event</span>
            <span role="columnheader">Sound</span>
            <span role="columnheader">Play</span>
            <span role="columnheader">Speak</span>
          </div>
          {EVENTS.map((event) => (
            <div
              role="row"
              class={event.divider ? 'event-row divided' : 'event-row'}
              key={event.id}
            >
              <span role="rowheader" id={`${event.id}-label`}>
                {event.label}
              </span>
              <span role="cell">
                <SoundPicker
                  id={`${event.id}-sound`}
                  label={`Sound for ${event.label}`}
                  hideLabel
                  value={audio[event.sound] as string}
                  sounds={sounds}
                  onChange={(soundId) => patch({ [event.sound]: soundId })}
                  onPreview={() => onPreview(audio[event.sound] as string)}
                />
              </span>
              <span role="cell">
                <input
                  type="checkbox"
                  aria-label={`Play sound for ${event.label}`}
                  checked={audio[event.play] as boolean}
                  onChange={(change) => patch({ [event.play]: change.currentTarget.checked })}
                />
              </span>
              <span role="cell">
                <input
                  type="checkbox"
                  aria-label={`Speak for ${event.label}`}
                  checked={audio[event.speak] as boolean}
                  onChange={(change) => patch({ [event.speak]: change.currentTarget.checked })}
                />
              </span>
            </div>
          ))}
        </div>
        <p class="footnote">
          Stopping or finishing says “Session completed.” Skipping the last interval says “Session
          skipped.”
        </p>
        <p class="footnote">
          With speech on for breaks, short breaks (5 s or less) count down aloud. Longer breaks say
          “Break,” then count the last 5 seconds.
        </p>
      </details>

      <Group title="Your sounds">
        <div class="upload-row">
          <label class="button-like" for="custom-sound-file">
            Add sound file…
          </label>
          <input
            id="custom-sound-file"
            class="sr-only"
            type="file"
            accept="audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4,audio/aac,audio/flac,.mp3,.wav,.ogg,.webm,.m4a,.aac,.flac"
            aria-describedby="custom-sound-hint"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) onUpload(file);
            }}
          />
          <p class="hint" id="custom-sound-hint">
            MP3, WAV, OGG, M4A, AAC, FLAC or WebM. Stays on this computer.
          </p>
        </div>
        {uploadError ? <p class="hint warn">{uploadError}</p> : null}
        {state.customSounds.map((sound) => (
          <div class="list-row" key={sound.id}>
            <span class="grow">{sound.name}</span>
            <button type="button" onClick={() => onPreview(sound.id)}>
              <Icon name="speaker" />
              Preview
            </button>
            <button
              type="button"
              class="icon-button"
              aria-label={`Delete ${sound.name}`}
              title={`Delete ${sound.name}`}
              onClick={() => onDeleteSound(sound.id)}
            >
              <Icon name="trash" />
            </button>
          </div>
        ))}
      </Group>

      <p class="footnote">
        A running session keeps the sounds and volume it started with.{' '}
        <button
          type="button"
          class="link-button"
          onClick={() => void sendToBackground({ type: 'PREVIEW_SOUND' })}
        >
          Test background playback
        </button>
      </p>
    </>
  );
}

/** Every Army call of every army, by its real name, each with a preview. */
function ArmyPreviews({ onPreview }: { onPreview: (soundId: string) => void }) {
  return (
    <div class="army-previews">
      {(Object.keys(ARMY_VARIANTS) as ArmyVariant[]).map((variant) => (
        <section key={variant} aria-labelledby={`army-${variant}`}>
          <h3 id={`army-${variant}`}>{ARMY_VARIANTS[variant].army}</h3>
          <ul>
            {ARMY_MOMENTS.map((moment) => {
              const call = ARMY_CALL_SCORES[variant][moment];
              const id = previewIdFor(variant, moment);
              const label = call ? call.name : 'Bugle call';
              return (
                <li key={moment} class="list-row">
                  <span class="moment">{ARMY_MOMENT_LABEL[moment]}</span>
                  <span class="grow" title={call?.source}>
                    <span lang={call ? variant : undefined}>{label}</span>
                    {call ? (
                      <span class="muted"> · {armyCallSeconds(call).toFixed(1)} s</span>
                    ) : (
                      <span class="muted"> · no confirmed score yet</span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`Preview ${label} (${ARMY_VARIANTS[variant].army}, ${ARMY_MOMENT_LABEL[moment]})`}
                    onClick={() => onPreview(id)}
                  >
                    <Icon name="speaker" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p class="footnote">
        Skip and progress alerts use Bugle&apos;s own short calls in every army.
      </p>
    </div>
  );
}

function previewIdFor(variant: ArmyVariant, moment: ArmyMoment): string {
  return ARMY_CALL_SCORES[variant][moment] ? armyCallId(variant, moment) : BUGLE_FALLBACK[moment];
}

function endOfDayName(variant: ArmyVariant): string {
  const call = ARMY_CALL_SCORES[variant].endOfDay;
  return call ? call.name : 'the end-of-day call (not available yet for this army, so Done plays)';
}

function armyHint(variant: ArmyVariant): string {
  const missing = ARMY_MOMENTS.filter((moment) => !ARMY_CALL_SCORES[variant][moment]).map(
    (moment) => ARMY_MOMENT_LABEL[moment],
  );
  if (missing.length === 0) return 'Real calls, 1 to 4 seconds each.';
  if (missing.length === ARMY_MOMENTS.length) {
    return 'No calls confirmed yet for this army, so the Bugle calls play.';
  }
  return `Real calls, 1 to 4 seconds each. ${missing.join(', ')}: Bugle calls for now.`;
}
