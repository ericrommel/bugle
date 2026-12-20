import type { ThemePreference } from '../core';

const CHOICES: Array<{ value: ThemePreference; label: string; icon: 'sun' | 'moon' | 'system' }> = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'system' },
];

export function ThemeSwitch({
  theme,
  onChange,
  name = 'theme',
  showLabels = false,
}: {
  theme: ThemePreference;
  onChange: (theme: ThemePreference) => void;
  /** Radio group name; give each switch on a page its own. */
  name?: string;
  /** Show the words next to the icons, not only to screen readers. */
  showLabels?: boolean;
}) {
  return (
    <fieldset class={showLabels ? 'theme-switch labelled' : 'theme-switch'}>
      <legend class="sr-only">Theme</legend>
      {CHOICES.map((choice) => (
        <label class="theme-choice" key={choice.value}>
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={theme === choice.value}
            onChange={() => onChange(choice.value)}
          />
          <ThemeIcon name={choice.icon} />
          <span class={showLabels ? undefined : 'sr-only'}>{choice.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function ThemeIcon({ name }: { name: 'sun' | 'moon' | 'system' }) {
  if (name === 'sun') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" class="theme-icon">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1 6.5 17.5M17.5 6.5 19.1 4.9" />
      </svg>
    );
  }
  if (name === 'moon') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" class="theme-icon theme-icon-fill">
        <path d="M16.2 3.4A8.2 8.2 0 1 0 20.6 14 6.4 6.4 0 0 1 16.2 3.4z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" class="theme-icon">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}
