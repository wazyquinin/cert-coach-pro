/* Cert Coach Pro Website — Default Light Theme, OS Install Tabs & Copy Buttons */
'use strict';
(() => {
  const KEY = 'ccp_site_theme';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light';

  const VALID_TABS = ['win', 'mac', 'linux', 'android', 'source'];

  function detectDefaultTab() {
    const hash = (window.location.hash || '').toLowerCase();
    for (const id of VALID_TABS) {
      if (hash === `#install-${id}`) return id;
    }
    const ua = (navigator.userAgent || '').toLowerCase();
    const plat = (navigator.platform || '').toLowerCase();
    if (/android/.test(ua)) return 'android';
    if (/mac|darwin|iphone|ipad/.test(plat) || /mac os x/.test(ua)) return 'mac';
    if (/linux|x11/.test(plat) || /linux/.test(ua)) return 'linux';
    return 'win';
  }

  function selectInstallTab(id, opts = {}) {
    const target = VALID_TABS.includes(id) ? id : 'win';
    const tabs = Array.from(document.querySelectorAll('[data-install-tab]'));
    const panels = Array.from(document.querySelectorAll('[data-install-panel]'));
    tabs.forEach((btn) => {
      const on = btn.dataset.installTab === target;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    panels.forEach((panel) => {
      const on = panel.dataset.installPanel === target;
      panel.hidden = !on;
    });
    if (opts.focus) {
      const activeBtn = tabs.find((b) => b.dataset.installTab === target);
      if (activeBtn) activeBtn.focus();
    }
    return target;
  }

  window.__selectInstallTab = (id) => selectInstallTab(id);

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
    return Promise.resolve();
  }

  window.addEventListener('DOMContentLoaded', () => {
    // 1. Theme toggle
    const themeBtn = document.getElementById('siteThemeBtn');
    if (themeBtn) {
      const sync = () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        themeBtn.title = dark ? 'Switch to Light theme' : 'Switch to Dark theme';
        themeBtn.setAttribute('aria-label', themeBtn.title);
        themeBtn.setAttribute('aria-pressed', String(dark));
      };
      sync();
      themeBtn.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(KEY, next); } catch {}
        sync();
      });
    }

    // 2. OS install tabs
    const tabs = Array.from(document.querySelectorAll('[data-install-tab]'));
    if (tabs.length) {
      selectInstallTab(detectDefaultTab());
      tabs.forEach((btn, idx) => {
        btn.addEventListener('click', () => selectInstallTab(btn.dataset.installTab));
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
            selectInstallTab(tabs[nextIdx].dataset.installTab, { focus: true });
          }
        });
      });

      window.addEventListener('hashchange', () => {
        const h = (window.location.hash || '').toLowerCase();
        for (const id of VALID_TABS) {
          if (h === `#install-${id}`) {
            selectInstallTab(id);
            document.getElementById('install')?.scrollIntoView({ behavior: 'smooth' });
            break;
          }
        }
      });

      document.querySelectorAll('a[href^="#install-"]').forEach((link) => {
        link.addEventListener('click', (e) => {
          const id = (link.getAttribute('href') || '').replace('#install-', '');
          if (VALID_TABS.includes(id)) {
            e.preventDefault();
            selectInstallTab(id);
            document.getElementById('install')?.scrollIntoView({ behavior: 'smooth' });
          }
        });
      });
    }

    // 3. Copy buttons inside .code-block containers
    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const box = btn.closest('.code-block');
        const codeEl = box ? box.querySelector('pre code') : null;
        const raw = btn.dataset.copy || (codeEl ? codeEl.textContent : '');
        if (!raw) return;
        await copyText(raw.trim());
        const prev = btn.textContent;
        btn.textContent = 'Copied ✓';
        btn.classList.add('copied');
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.textContent = prev || 'Copy';
          btn.classList.remove('copied');
        }, 1600);
      });
    });
  });
})();
