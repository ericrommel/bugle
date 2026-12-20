import type { BugleTone, ThemePreference } from '../core';
import { Icon } from './icons';

const TONE_LABEL: Record<BugleTone, string> = { gentle: 'Gentle', bright: 'Bright' };
const THEME_LABEL: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

/** Header quick toggle. Shows the current tone; a click switches it and plays a preview. */
export function TonePill({ tone, onToggle }: { tone: BugleTone; onToggle: () => void }) {
  const other = tone === 'gentle' ? 'Bright' : 'Gentle';
  return (
    <button
      type="button"
      class="tone-pill"
      id="tone-toggle"
      aria-label={`Call tone: ${TONE_LABEL[tone]}. Switch to ${other}`}
      title={`Call tone: ${TONE_LABEL[tone]}`}
      onClick={onToggle}
    >
      <Icon name="bugle" />
      <span aria-hidden="true">{TONE_LABEL[tone]}</span>
    </button>
  );
}

/** Gentle | Bright segmented control. Same stored value as the header toggle. */
export function ToneSegmented({
  tone,
  name,
  onChange,
}: {
  tone: BugleTone;
  name: string;
  onChange: (tone: BugleTone) => void;
}) {
  return (
    <fieldset class="segmented">
      <legend class="sr-only">Call tone</legend>
      {(['gentle', 'bright'] as const).map((value) => (
        <label key={value}>
          <input
            type="radio"
            name={name}
            value={value}
            checked={tone === value}
            onChange={() => onChange(value)}
          />
          {TONE_LABEL[value]}
        </label>
      ))}
    </fieldset>
  );
}

/** Header quick toggle that cycles System, Light, Dark. */
export function ThemeCycle({ theme, onCycle }: { theme: ThemePreference; onCycle: () => void }) {
  const icon = theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor';
  return (
    <button
      type="button"
      class="icon-button"
      id="theme-toggle"
      aria-label={`Theme: ${THEME_LABEL[theme]}`}
      title={`Theme: ${THEME_LABEL[theme]}`}
      onClick={onCycle}
    >
      <Icon name={icon} />
    </button>
  );
}
