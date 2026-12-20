try {
  // 'splittimer-theme' is the key used before the project was called Bugle.
  var stored = localStorage.getItem('bugle-theme') || localStorage.getItem('splittimer-theme');
  if (stored === 'light' || stored === 'dark') {
    document.documentElement.dataset.theme = stored;
  }
} catch {
  // Storage can be blocked. The page still follows the system theme.
}
