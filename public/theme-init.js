try {
  var stored = localStorage.getItem('splittimer-theme');
  if (stored === 'light' || stored === 'dark') {
    document.documentElement.dataset.theme = stored;
  }
} catch {
  // Storage can be blocked. The page still follows the system theme.
}
