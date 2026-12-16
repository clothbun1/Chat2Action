(function () {
  try {
    var t =
      localStorage.getItem('chat2action_theme') ||
      localStorage.getItem('chat2action-theme');
    var resolved =
      t === 'light' || t === 'dark'
        ? t
        : window.matchMedia &&
            window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    var root = document.documentElement;
    root.classList.remove('light', 'dark', 'rose');
    root.classList.add(resolved);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        resolved === 'dark' ? '#141413' : '#FAF9F6',
      );
    }
  } catch (e) {}
})();
