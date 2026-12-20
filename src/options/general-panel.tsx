import {
  KEEPALIVE_SOUNDS,
  precisionNotice,
  type BackgroundPrecision,
  type KeepaliveSound,
  type Preferences,
} from '../core';
import { Icon } from '../ui/icons';
import { Group, RangeRow, Segmented, SettingRow } from '../ui/settings-parts';
import { LanguageSelect } from '../ui/speech-preferences';
import { ThemeSwitch } from '../ui/theme-switch';
import type { AppController } from '../ui/use-app';

const PRECISION: ReadonlyArray<{ id: BackgroundPrecision; label: string }> = [
  { id: 'precise', label: 'Precise' },
  { id: 'saver', label: 'Battery saver' },
];

/** Settings that apply to every session, whatever preset is in use. */
export function GeneralPanel({
  app,
  onPreviewSoundscape,
}: {
  app: AppController;
  onPreviewSoundscape: () => void;
}) {
  const { state, updatePrefs } = app;
  if (!state) return null;
  const { prefs, draft } = state;
  const notice = precisionNotice(draft, prefs.backgroundPrecision);
  const live =
    prefs.backgroundPrecision === 'precise' &&
    (app.display?.phase === 'running' || app.display?.phase === 'transitioning');
  const saver = prefs.backgroundPrecision !== 'precise';

  return (
    <>
      <Group title="Voice language">
        <SettingRow
          label="Language"
          htmlFor="general-language"
          hint="Language for spoken alerts. The interface stays in English for now."
          hintId="general-language-hint"
        >
          <LanguageSelect
            id="general-language"
            prefs={prefs}
            onChange={updatePrefs}
            describedBy="general-language-hint"
          />
        </SettingRow>
      </Group>

      <Group title="Appearance">
        <SettingRow label="Theme">
          <ThemeSwitch
            name="general-theme"
            showLabels
            theme={prefs.theme}
            onChange={(theme) => updatePrefs({ ...prefs, theme })}
          />
        </SettingRow>
      </Group>

      <Group title="Background timing">
        <SettingRow label="Mode" hint={notice.message} hintId="precision-hint">
          <Segmented
            name="precision"
            legend="Background timing"
            value={prefs.backgroundPrecision}
            options={PRECISION}
            onChange={(backgroundPrecision) => updatePrefs({ ...prefs, backgroundPrecision })}
          />
        </SettingRow>
        {notice.actionLabel ? (
          <div>
            <button
              type="button"
              onClick={() => updatePrefs({ ...prefs, backgroundPrecision: notice.recommended })}
            >
              {notice.actionLabel}
            </button>
          </div>
        ) : null}
      </Group>

      <Group title="Background sound">
        <SettingRow
          label="Sound while running"
          hint={keepaliveHint(prefs, live)}
          hintId="keepalive-hint"
        >
          <Segmented<KeepaliveSound>
            name="keepalive-sound"
            legend="Sound while running"
            value={prefs.keepaliveSound}
            options={KEEPALIVE_SOUNDS}
            disabled={saver}
            onChange={(keepaliveSound) => updatePrefs({ ...prefs, keepaliveSound })}
          />
        </SettingRow>
        <SettingRow label="Volume" htmlFor="keepalive-volume">
          <div class="sound-row">
            <RangeRow
              id="keepalive-volume"
              value={prefs.keepaliveVolume}
              disabled={saver || prefs.keepaliveSound === 'silent'}
              describedBy="keepalive-hint"
              onChange={(keepaliveVolume) => updatePrefs({ ...prefs, keepaliveVolume })}
            />
            <button type="button" disabled={live || saver} onClick={onPreviewSoundscape}>
              <Icon name="speaker" />
              Preview
            </button>
          </div>
        </SettingRow>
      </Group>

      <Group title="Notifications">
        <label class="check-line">
          <input
            type="checkbox"
            checked={prefs.notificationsEnabled}
            onChange={(event) =>
              updatePrefs({ ...prefs, notificationsEnabled: event.currentTarget.checked })
            }
          />
          Notify me if a session ends while the computer sleeps
        </label>
        <label class="check-line">
          <input
            type="checkbox"
            checked={prefs.notifyOnEveryAlert}
            onChange={(event) =>
              updatePrefs({ ...prefs, notifyOnEveryAlert: event.currentTarget.checked })
            }
          />
          Also notify me at every alert
        </label>
      </Group>

      <p class="footnote">
        <kbd>Alt+Shift+S</kbd> pauses or resumes. Change it in chrome://extensions/shortcuts.
      </p>
    </>
  );
}

function keepaliveHint(prefs: Preferences, live: boolean): string {
  if (prefs.backgroundPrecision !== 'precise') return 'Only plays in Precise mode.';
  if (live) return 'Playing now. Pauses and stops with the timer.';
  if (prefs.keepaliveSound === 'silent') {
    return "A very quiet 40 Hz tone that keeps Chrome's timing exact.";
  }
  if (prefs.keepaliveVolume <= 0)
    return 'At 0%, the near-silent tone still plays so timing stays exact.';
  return 'Plays while a Precise timer runs and dips for each alert.';
}
