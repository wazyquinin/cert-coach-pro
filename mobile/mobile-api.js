// Android (offline) stand-in for src/preload.js: the same window.api, backed by
// localStorage and the data bundled by build-web.cjs. No API key, no Claude calls.
(() => {
  const D = window.CCC_DATA;
  const DEFAULT_EXAM = 'CCAR-F';
  const KEY = (name) => `ccc.file.${name}`;
  const read = (name, fallback) => {
    try {
      const v = localStorage.getItem(KEY(name));
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  };
  const write = (name, value) => localStorage.setItem(KEY(name), JSON.stringify(value));

  const settings = () => read('settings.json', {});
  const activeExam = () => D.exams.find((e) => e.id === settings().exam) || D.exams.find((e) => e.id === DEFAULT_EXAM);
  const examOf = (r) => (r && r.exam) || DEFAULT_EXAM;
  const forActive = (list) => list.filter((r) => examOf(r) === activeExam().id);
  const notActive = (list) => list.filter((r) => examOf(r) !== activeExam().id);
  const sessionFile = () => (activeExam().id === DEFAULT_EXAM ? 'session.json' : `session-${activeExam().id}.json`);

  const dark = matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = () => {
    const t = settings().theme || 'light';
    document.documentElement.classList.toggle('dark', t === 'dark' || (t === 'system' && dark.matches));
  };
  dark.addEventListener('change', applyTheme);
  applyTheme();

  const publicSettings = () => {
    const s = settings();
    return {
      hasKey: false,
      keyHint: '',
      model: '',
      thinking: s.thinking || 'default',
      theme: s.theme || 'light',
      exam: activeExam().id,
      maxTokens: s.maxTokens || 16000,
      priceIn: s.priceIn ?? 3,
      priceOut: s.priceOut ?? 15,
    };
  };
  const offline = () => Promise.reject(new Error('Not available in the Android app. It works offline only, without an API key.'));
  const ok = (v) => Promise.resolve(v);

  const SYNC_HOSTS = new Set(['github.com', 'api.github.com', 'gist.githubusercontent.com']);
  const syncFiles = () => ['history.json', 'questions.json', 'question-bank.json', ...D.exams.map((e) => `lessons-${e.id}.json`)];

  const api = (window.api = {
    platform: 'android',
    appInfo: () => ok(D.appInfo),
    listExams: () => ok(D.exams),
    openGuide: (id) => {
      const exam = D.exams.find((e) => e.id === id);
      if (!exam || !/^https:/.test(exam.guideUrl || '')) return Promise.reject(new Error('Unknown exam.'));
      window.location.href = exam.guideUrl; // Capacitor opens external links in the browser
      return ok(true);
    },
    getSettings: () => ok(publicSettings()),
    saveSettings: (patch = {}) => {
      const s = settings();
      for (const k of ['thinking', 'maxTokens', 'priceIn', 'priceOut', 'theme']) if (patch[k] !== undefined) s[k] = patch[k];
      if (D.exams.some((e) => e.id === patch.exam)) s.exam = patch.exam;
      write('settings.json', s);
      applyTheme();
      return ok(publicSettings());
    },
    clearKey: () => ok(publicSettings()),
    listModels: offline,
    pickFiles: offline,
    listHistory: () => ok(forActive(read('history.json', []))),
    clearHistory: () => {
      write('history.json', notActive(read('history.json', [])));
      return ok([]);
    },
    addHistory: (entry) => {
      const h = read('history.json', []);
      h.unshift({ exam: activeExam().id, ...entry });
      write('history.json', h.slice(0, 500));
      return ok(true);
    },
    listQuestions: () => ok(forActive(read('questions.json', []))),
    upsertQuestion: (rec) => {
      const qs = read('questions.json', []);
      const i = qs.findIndex((q) => q.id === rec.id);
      if (i >= 0) qs[i] = { ...qs[i], ...rec };
      else qs.push({ exam: activeExam().id, ...rec });
      write('questions.json', qs.slice(-3000));
      return ok(true);
    },
    clearQuestions: () => {
      write('questions.json', notActive(read('questions.json', [])));
      return ok(true);
    },
    listUsage: () => ok([]),
    clearUsage: () => ok([]),
    loadSession: () => ok(read(sessionFile(), null)),
    saveSession: (state) => {
      write(sessionFile(), state);
      return ok(true);
    },
    clearSession: () => {
      localStorage.removeItem(KEY(sessionFile()));
      return ok(true);
    },
    // Built-in questions plus ones generated on the desktop and pulled in by sync (same rules as main.js bank:list).
    listBank: () => {
      const builtIn = (D.perExam[activeExam().id] || {}).bank || [];
      const ids = new Set(builtIn.map((q) => q.id));
      const mine = forActive(read('question-bank.json', [])).filter((q) => !ids.has(q.id) && !(window.hardIssues && window.hardIssues(q).length));
      return ok({ bank: [...builtIn, ...mine], jobs: [] });
    },
    getLearn: () => ok(structuredClone(D.learn)),
    listLessons: () => {
      const builtIn = Object.fromEntries(((D.perExam[activeExam().id] || {}).lessons || []).map((l) => [l.id, l]));
      return ok(Object.values({ ...builtIn, ...read(`lessons-${activeExam().id}.json`, {}) }));
    },
    generateLesson: offline,
    generateBank: offline,
    pollBank: () => ok({ jobs: [], added: 0 }),
    cancelBank: offline,
    clearBank: () => ok(true),
    exportBank: offline,
    importBank: offline,
    // Sync (see src/renderer/sync.js). The token lives in sync.json here, never in the gist.
    openExternal: (url) => {
      if (/^https:/.test(url)) window.location.href = url;
      return ok(true);
    },
    syncGet: () => {
      const { token, ...rest } = read('sync.json', {});
      return ok({ ...rest, connected: !!token });
    },
    syncSet: (patch = {}) => {
      const s = read('sync.json', {});
      for (const k of ['login', 'gistId', 'base', 'lastSync']) if (patch[k] !== undefined) s[k] = patch[k];
      write('sync.json', s);
      return api.syncGet();
    },
    syncDisconnect: () => {
      localStorage.removeItem(KEY('sync.json'));
      return api.syncGet();
    },
    syncFiles: () => ok(Object.fromEntries(syncFiles().map((f) => [f, read(f, null)]).filter(([, v]) => v != null))),
    syncApply: (files = {}) => {
      for (const f of syncFiles()) if (files[f] !== undefined) write(f, files[f]);
      return ok(true);
    },
    // Native HTTP (CapacitorHttp): GitHub's device-flow endpoints don't allow browser CORS.
    syncFetch: async ({ method = 'GET', url, body, auth }) => {
      const u = new URL(url);
      if (u.protocol !== 'https:' || !SYNC_HOSTS.has(u.hostname)) throw new Error('Blocked host.');
      const http = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
      if (!http) throw new Error('Sync needs the Android app.');
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (auth) {
        const t = read('sync.json', {}).token;
        if (!t) throw new Error('Not connected to GitHub.');
        headers.Authorization = `Bearer ${t}`;
      }
      const res = await http.request({ method, url, headers, ...(body === undefined ? {} : { data: body }) });
      let data = res.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {}
      }
      if (data && typeof data === 'object' && data.access_token) {
        write('sync.json', { ...read('sync.json', {}), token: data.access_token });
        data = { connected: true };
      }
      return { status: res.status, data };
    },
    send: offline,
    abort: () => ok(true),
    onMessage: () => () => {},
    onDelta: () => () => {},
  });
})();
