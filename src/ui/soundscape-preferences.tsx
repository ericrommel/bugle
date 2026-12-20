import { KEEPALIVE_SOUNDS } from '../core';
import type { KeepaliveSound, Preferences } from '../core';

/**
 * Three keepalive choices stay visible as radios. The level is a native range.
 * Changes apply immediately, including to a timer that is already running.
 */
export function SoundscapePreferences({
  prefs,
  live,
  onChange,
  onPreview,
}: {
  prefs: Preferences;
  /** Precise mode is already playing this loop, so a second preview would stack. */
  live: boolean;
  onChange: (prefs: Preferences) => void;
  onPreview: () => void;
}) {
  const percent = Math.round(prefs.keepaliveVolume * 100);
  const noise = prefs.keepaliveSound !== 'silent';

  function choose(keepaliveSound: KeepaliveSound): void {
    onChange({ ...prefs, keepaliveSound });
  }

  return (
    <fieldset class="field">
      <legend>Focus sound</legend>
      {KEEPALIVE_SOUNDS.map((choice) => (
        <label class="check-line" key={choice.id}>
          <input
            type="radio"
            name="keepalive-sound"
            checked={prefs.keepaliveSound === choice.id}
            onChange={() => choose(choice.id)}
          />
          {choice.label}
        </label>
      ))}
      <label class="choice" for="keepalive-volume">
        Focus volume
        <input
          id="keepalive-volume"
          type="range"
          min={0}
          max={100}
          step={1}
          value={percent}
          disabled={!noise}
          aria-valuetext={`${percent} percent`}
          aria-describedby="keepalive-volume-value keepalive-hint"
          onInput={(event) =>
            onChange({
              ...prefs,
              keepaliveVolume: Number(event.currentTarget.value) / 100,
            })
          }
        />
      </label>
      <p class="hint" id="keepalive-volume-value">
        {percent} percent
      </p>
      <p class="hint" id="keepalive-hint">
        {hint(prefs, live)}
      </p>
      <button type="button" disabled={live} onClick={onPreview}>
        Preview
      </button>
    </fieldset>
  );
}

function hint(prefs: Preferences, live: boolean): string {
  if (prefs.backgroundPrecision !== 'precise') {
    return 'Battery saver does not play a focus sound. This choice is kept for Precise mode.';
  }
  if (live)
    return 'This is playing with the timer. It pauses when you pause and stops when the session ends.';
  if (prefs.keepaliveSound === 'silent') {
    return 'The 40 Hz tone stays at a fixed quiet level so Chrome keeps short alerts closer to on time.';
  }
  if (prefs.keepaliveVolume <= 0) {
    return 'At 0 percent, Bugle keeps the quiet tone so the timer still stays awake.';
  }
  return 'Brown and pink noise play while a Precise timer is running. Alerts and speech briefly lower the noise, then bring it back.';
}
