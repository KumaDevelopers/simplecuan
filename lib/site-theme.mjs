// The cookie is shared across all SimpleCuan routes. The legacy localStorage
// preference is migrated once for users of the previous version.
export function initializeSiteTheme() {
  let theme = 'light';
  try {
    const saved = document.cookie.match(/(?:^|;\s*)simplecuan_theme=(light|dark)(?:;|$)/)?.[1];
    if (saved) theme = saved;
    else {
      let legacy = null;
      try { legacy = localStorage.getItem('simplecuan:theme'); } catch {}
      if (legacy === 'light' || legacy === 'dark') {
        theme = legacy;
        document.cookie = 'simplecuan_theme=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
        if (document.cookie.match(/(?:^|;\s*)simplecuan_theme=(light|dark)(?:;|$)/)) {
          try { localStorage.removeItem('simplecuan:theme'); } catch {}
        }
      }
    }
  } catch {}
  document.documentElement.dataset.scTheme = theme;
}
export const themeBootstrap = '(' + initializeSiteTheme.toString() + ')();';

/** @param {string} theme */
export function applySiteTheme(theme) {
  if (theme !== 'light' && theme !== 'dark') return;
  document.documentElement.dataset.scTheme = theme;
  try {
    document.cookie = 'simplecuan_theme=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    if (document.cookie.match(/(?:^|;\s*)simplecuan_theme=(light|dark)(?:;|$)/)) {
      try { localStorage.removeItem('simplecuan:theme'); } catch {}
    }
  } catch {}
  window.dispatchEvent(new Event('simplecuan:theme-change'));
}
