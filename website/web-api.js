/* Cert Coach Pro — Browser Adapter (GitHub Pages Live Web App)
 * Emulates the Electron preload `window.api` contract using static ./data/ccc_bundle.json + localStorage. */
'use strict';

(() => {
  const PREFIX = 'ccp_web_file:';
  const WEB_APP_VERSION = '2.4.0';
  const LETTERS = ['A', 'B', 'C', 'D'];
  let bundlePromise = null;
  let cachedBundle = null;

  function loadBundle() {
    if (!bundlePromise) {
      bundlePromise = fetch(`./data/ccc_bundle.json?v=${encodeURIComponent(WEB_APP_VERSION)}`)
        .then((r) => {
          if (!r.ok) throw new Error(`Failed to load study bundle (HTTP ${r.status})`);
          return r.json();
        })
        .then((b) => (cachedBundle = b));
    }
    return bundlePromise;
  }

  function readJson(name, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + name);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(name, val) {
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(val));
    } catch {}
  }

  (() => {
    const initTheme = (readJson('settings.json', {}) || {}).theme || 'light';
    const sysDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = initTheme === 'dark' || (initTheme === 'system' && sysDark);
    document.documentElement.dataset.themeEffect = dark ? 'dark' : 'light';
  })();

  const URL_EXAM = (() => {
    try {
      return new URLSearchParams(window.location.search).get('exam') || '';
    } catch {
      return '';
    }
  })();

  let urlExamConsumed = false;
  function getSettingsRaw() {
    const s = readJson('settings.json', {});
    if (!urlExamConsumed && URL_EXAM && cachedBundle && cachedBundle.exams.some((e) => e.id === URL_EXAM)) {
      urlExamConsumed = true;
      s.exam = URL_EXAM;
      writeJson('settings.json', s);
    }
    return s;
  }

  async function activeExam() {
    const b = await loadBundle();
    const s = getSettingsRaw();
    return b.exams.find((e) => e.id === s.exam) || b.exams.find((e) => e.id === 'CCAR-F') || b.exams[0];
  }

  const DEFAULT_EXAM = 'CCAR-F';
  const examOf = (r) => (r && r.exam) || DEFAULT_EXAM;

  async function publicSettings() {
    await loadBundle();
    const ex = await activeExam();
    const s = getSettingsRaw();
    return {
      hasKey: false,
      keyHint: '',
      model: '',
      thinking: 'default',
      theme: s.theme || 'light',
      uiScale: Number(s.uiScale) || 1,
      fontStyle: s.fontStyle === 'serif' ? 'serif' : 'sans',
      exam: ex.id,
      maxTokens: 16000,
      priceIn: 3,
      priceOut: 15,
    };
  }

  function downloadJsonFile(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function pickJsonFile() {
    return new Promise((resolve, reject) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) return resolve(null);
        f.text()
          .then((txt) => resolve(JSON.parse(txt)))
          .catch(() => reject(new Error('Selected file is not valid JSON.')));
      };
      inp.click();
    });
  }

  const SYNC_HOST_RE = /^https:\/\/(github\.com|api\.github\.com)\//;
  const SYNC_FILES = ['history.json', 'questions.json', 'question-bank.json', 'lessons.json'];

  window.api = {
    platform: 'web',
    appInfo: async () => {
      const b = await loadBundle();
      const ex = await activeExam();
      return {
        appVersion: b.appVersion || WEB_APP_VERSION,
        builtInCount: 0,
        guide: ex.version ? `${ex.id} Exam Guide v${ex.version}${ex.effective ? ` (${ex.effective})` : ''}` : null,
      };
    },
    listExams: async () => (await loadBundle()).exams,
    openGuide: async (id) => {
      const b = await loadBundle();
      const ex = b.exams.find((e) => e.id === id);
      if (ex && /^https:/.test(ex.guideUrl || '')) {
        window.open(ex.guideUrl, '_blank', 'noopener,noreferrer');
      }
      return true;
    },
    openExternal: (url) => {
      if (/^https?:/.test(url || '')) window.open(url, '_blank', 'noopener,noreferrer');
    },
    getSettings: () => publicSettings(),
    saveSettings: async (patch) => {
      const b = await loadBundle();
      const s = getSettingsRaw();
      for (const k of ['theme', 'uiScale', 'fontStyle', 'model', 'thinking']) {
        if (patch && patch[k] !== undefined) s[k] = patch[k];
      }
      if (patch && b.exams.some((e) => e.id === patch.exam)) s.exam = patch.exam;
      writeJson('settings.json', s);
      return publicSettings();
    },
    clearKey: () => publicSettings(),
    listModels: () => Promise.resolve([]),
    pickFiles: () => Promise.resolve([]),
    listHistory: async () => {
      const ex = await activeExam();
      return readJson('history.json', []).filter((r) => examOf(r) === ex.id);
    },
    clearHistory: async () => {
      const ex = await activeExam();
      writeJson('history.json', readJson('history.json', []).filter((r) => examOf(r) !== ex.id));
      return true;
    },
    addHistory: async (entry) => {
      const ex = await activeExam();
      const list = readJson('history.json', []);
      list.unshift({ ...entry, exam: ex.id });
      writeJson('history.json', list);
      return true;
    },
    listQuestions: async () => {
      const ex = await activeExam();
      return readJson('questions.json', []).filter((r) => examOf(r) === ex.id);
    },
    upsertQuestion: async (rec) => {
      const ex = await activeExam();
      const q = { ...rec, exam: ex.id, updatedAt: rec.updatedAt || new Date().toISOString() };
      const all = readJson('questions.json', []);
      const idx = all.findIndex((x) => x.id === q.id && examOf(x) === ex.id);
      if (idx >= 0) all[idx] = { ...all[idx], ...q };
      else all.push(q);
      writeJson('questions.json', all);
      return true;
    },
    clearQuestions: async () => {
      const ex = await activeExam();
      writeJson('questions.json', readJson('questions.json', []).filter((r) => examOf(r) !== ex.id));
      return true;
    },
    listUsage: () => Promise.resolve([]),
    clearUsage: () => Promise.resolve(true),
    listBank: async () => {
      const ex = await activeExam();
      return readJson('question-bank.json', []).filter((r) => examOf(r) === ex.id);
    },
    clearBank: async () => {
      const ex = await activeExam();
      writeJson('question-bank.json', readJson('question-bank.json', []).filter((r) => examOf(r) !== ex.id));
      return true;
    },
    exportBank: async () => {
      const ex = await activeExam();
      const qs = readJson('question-bank.json', []).filter((r) => examOf(r) === ex.id);
      downloadJsonFile(`${ex.id.toLowerCase()}-bank-${new Date().toISOString().slice(0, 10)}.json`, {
        format: 'claude-cert-coach-bank',
        version: 1,
        exportedAt: new Date().toISOString(),
        count: qs.length,
        questions: qs,
      });
      return { count: qs.length };
    },
    importBank: async () => {
      const parsed = await pickJsonFile();
      if (!parsed) return null;
      const raw = Array.isArray(parsed) ? parsed : parsed.questions || [];
      const ex = await activeExam();
      const existing = readJson('question-bank.json', []);
      const seen = new Set(existing.map((q) => `${examOf(q)}|${q.id}`));
      let added = 0;
      for (const q of raw) {
        if (!q || !q.id || !q.question || !q.options) continue;
        const item = { ...q, exam: q.exam || ex.id };
        const key = `${item.exam}|${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        existing.push(item);
        added++;
      }
      writeJson('question-bank.json', existing);
      return { added, skipped: raw.length - added };
    },
    getLearn: async () => {
      const b = await loadBundle();
      const ex = await activeExam();
      return (b.curricula && b.curricula[ex.id]) || { lessons: [], glossary: [], primer: [], path: [], handsOn: [] };
    },
    listLessons: () => Promise.resolve([]),
    generateLesson: () => Promise.reject(new Error('Live Claude generation requires the Desktop app with an API key.')),
    generateBank: () => Promise.reject(new Error('Batch API generation requires the Desktop app with an API key.')),
    pollBank: () => Promise.resolve([]),
    cancelBank: () => Promise.resolve(true),
    loadSession: async () => readJson('session.json', null),
    saveSession: async (state) => { writeJson('session.json', state); return true; },
    clearSession: async () => { try { localStorage.removeItem(PREFIX + 'session.json'); } catch {} return true; },
    syncGet: async () => {
      const s = readJson('sync.json', {});
      return { connected: Boolean(s.token), login: s.login || '', gistId: s.gistId || '', base: s.base || null, lastSync: s.lastSync || '' };
    },
    syncSet: async (patch) => {
      const s = readJson('sync.json', {});
      Object.assign(s, patch || {});
      writeJson('sync.json', s);
      return window.api.syncGet();
    },
    syncDisconnect: async () => {
      try { localStorage.removeItem(PREFIX + 'sync.json'); } catch {}
      return { connected: false, login: '', gistId: '', base: null, lastSync: '' };
    },
    syncFiles: async () => Object.fromEntries(SYNC_FILES.map((f) => [f, readJson(f, null)]).filter(([, v]) => v != null)),
    syncApply: async (files) => {
      for (const f of SYNC_FILES) if (files && files[f] !== undefined) writeJson(f, files[f]);
      return true;
    },
    syncFetch: async ({ method = 'GET', url, body, auth }) => {
      if (!SYNC_HOST_RE.test(url || '')) throw new Error('Blocked host.');
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (auth) {
        const t = readJson('sync.json', {}).token;
        if (!t) throw new Error('Not connected to GitHub.');
        headers.Authorization = `Bearer ${t}`;
      }
      let res;
      try {
        res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      } catch (err) {
        if (/^https:\/\/github\.com\/login\//.test(url)) {
          throw new Error('GitHub Device OAuth is restricted by browser CORS on static websites. Use Desktop/Android for GitHub Sync, or Export/Import Backup JSON under Settings → Your data.');
        }
        throw err;
      }
      const text = await res.text();
      let data = text;
      try { data = JSON.parse(text); } catch {}
      if (data && typeof data === 'object' && data.access_token) {
        const s = readJson('sync.json', {});
        s.token = data.access_token;
        writeJson('sync.json', s);
        data = { connected: true };
      }
      return { status: res.status, data };
    },
    exportBackup: async (payload = {}) => {
      const filename = `cert-coach-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
      downloadJsonFile(filename, {
        format: 'claude-cert-coach-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        files: payload.files || {},
        store: payload.store || {},
      });
      return { file: filename };
    },
    importBackup: async () => {
      const raw = await pickJsonFile();
      if (!raw) return null;
      if (!raw || (raw.format !== 'claude-cert-coach-backup' && raw.format !== 'cert-coach-pro-backup') || typeof raw.files !== 'object' || typeof raw.store !== 'object') {
        throw new Error('That file is not a valid Cert Coach Pro study backup.');
      }
      for (const f of SYNC_FILES) if (raw.files[f] !== undefined) writeJson(f, raw.files[f]);
      return { store: raw.store, exportedAt: raw.exportedAt };
    },
    ttsStatus: async () => ({
      isWeb: true,
      neuralInstalled: false,
      canDownloadNeural: false,
      hasOsFallback: 'speechSynthesis' in window,
      voiceName: 'Browser Speech Synthesis',
    }),
    send: () => Promise.reject(new Error('Live Claude sessions require the Desktop app with an Anthropic API key.')),
    abort: () => Promise.resolve(true),
    onMessage: () => () => {},
    onDelta: () => () => {},
  };

  window.addEventListener('DOMContentLoaded', () => {
    const actions = document.querySelector('.top-actions');
    if (actions && !document.querySelector('.web-site-pill')) {
      const link = document.createElement('a');
      link.className = 'web-site-pill';
      link.href = '../';
      link.textContent = '← Website & Downloads';
      actions.prepend(link);
    }
    const needNotice = document.querySelector('#genLocked');
    if (needNotice) {
      needNotice.textContent = 'Running in Web App mode (100% client-side offline study). For Anthropic API generation or Piper Neural TTS downloads, use the Desktop app.';
    }
    for (const id of ['set-claude']) {
      const navLink = document.querySelector(`a[data-set-nav="${id}"]`);
      if (navLink) navLink.hidden = true;
    }
  });
})();
