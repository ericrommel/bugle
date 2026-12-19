import type { ThemePreference } from '../core';

const THEME_KEY = 'splittimer-theme';

export function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement;
  if (theme === 'system') {
    delete root.dataset.theme;
    localStorage.removeItem(THEME_KEY);
    return;
  }
  root.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
}
