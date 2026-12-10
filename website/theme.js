/* Cert Coach Pro Website — Default Light Theme + Optional Dark Toggle */
'use strict';
(() => {
  const KEY = 'ccp_site_theme';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  const initial = saved === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = initial;

  window.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('siteThemeBtn');
    if (!btn) return;
    const sync = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      btn.title = dark ? 'Switch to Light theme' : 'Switch to Dark theme';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(dark));
    };
    sync();
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch {}
      sync();
    });
  });
})();
