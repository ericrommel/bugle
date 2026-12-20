import type { ThemePreference } from '../core';

const THEME_KEY = 'bugle-theme';
/** Key used before the project was called Bugle. Removed the next time the theme is applied. */
const LEGACY_THEME_KEY = 'splittimer-theme';

export function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement;
  try {
    localStorage.removeItem(LEGACY_THEME_KEY);
    if (theme === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked. The theme still applies to this page.
  }
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

/** Next theme for the quick toggle: System, then Light, then Dark. */
export function nextTheme(theme: ThemePreference): ThemePreference {
  if (theme === 'system') return 'light';
  if (theme === 'light') return 'dark';
  return 'system';
}
