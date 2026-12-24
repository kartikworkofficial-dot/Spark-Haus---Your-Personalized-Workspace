(function () {
  var ALLOWED_THEMES = { dark: true, light: true };
  var ALLOWED_ACCENTS = { cyan: true, teal: true, indigo: true, amber: true };
  try {
    var raw = localStorage.getItem('spark-haus-prefs');
    var theme = 'dark';
    var accent = 'cyan';
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.theme === 'string' && ALLOWED_THEMES[parsed.theme]) {
          theme = parsed.theme;
        }
        if (typeof parsed.accent === 'string' && ALLOWED_ACCENTS[parsed.accent]) {
          accent = parsed.accent;
        }
      }
    }
    var root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', accent);
  } catch (e) {
    document.documentElement.classList.add('dark');
    document.documentElement.setAttribute('data-accent', 'cyan');
  }
})();
