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
  const validTasks = (exam) => new Set(exam.domains.flatMap((d, i) => d.tasks.map((_, j) => `${i + 1}.${j + 1}`)));
  const sessionFile = () => (activeExam().id === DEFAULT_EXAM ? 'session.json' : `session-${activeExam().id}.json`);

  const dark = matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = () => {
    const t = settings().theme || 'light';
    document.documentElement.classList.toggle('dark', t === 'dark' || (t === 'system' && dark.matches));
  };
  dark.addEventListener('change', applyTheme);
  applyTheme();

  const clampScale = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(1.4, Math.max(0.85, Math.round(n * 20) / 20)) : 1;
  };
  const publicSettings = () => {
    const s = settings();
    return {
      hasKey: false,
      keyHint: '',
      model: '',
      thinking: s.thinking || 'default',
      theme: s.theme || 'light',
      uiScale: clampScale(s.uiScale),
      fontStyle: s.fontStyle === 'serif' ? 'serif' : 'sans',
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

  const normalizeBankQuestion = (q) => {
    if (!q || typeof q !== 'object') return null;
    const letters = ['A', 'B', 'C', 'D'];
    const correct = [...new Set((q.correct || []).map((l) => String(l).toUpperCase()))].filter((l) => letters.includes(l)).sort();
    const okQ =
      /^[1-9]\.[1-9][0-9]?$/.test(String(q.task_statement || '').trim()) &&
      ['Exam-level', 'Expert', 'Diabolical'].includes(q.difficulty) &&
      ['single', 'select_two'].includes(q.format) &&
      String(q.question || '').trim() &&
      letters.every((l) => String((q.options || {})[l] || '').trim()) &&
      correct.length === (q.format === 'select_two' ? 2 : 1);
    if (!okQ) return null;
    return {
      scenario: String(q.scenario || '').trim(),
      task_statement: q.task_statement.trim(),
      difficulty: q.difficulty,
      format: q.format,
      question: q.question.trim(),
      options: Object.fromEntries(letters.map((l) => [l, q.options[l].trim()])),
      correct,
      why: String(q.why || '').trim(),
      explanation: String(q.explanation || '').trim(),
      concept: String(q.concept || '').trim(),
    };
  };

  const api = (window.api = {
    platform: 'android',
    appInfo: () => ok((D.perExam[activeExam().id] || {}).appInfo || D.appInfo),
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
      if (patch.uiScale !== undefined) s.uiScale = clampScale(patch.uiScale);
      if (patch.fontStyle !== undefined) s.fontStyle = patch.fontStyle === 'serif' ? 'serif' : 'sans';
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
      const exam = activeExam();
      const builtIn = (D.perExam[exam.id] || {}).bank || [];
      const ids = new Set(builtIn.map((q) => q.id));
      const tasks = validTasks(exam);
      const mine = forActive(read('question-bank.json', [])).filter((q) => !ids.has(q.id) && tasks.has(q.task_statement) && !(window.hardIssues && window.hardIssues(q).length));
      return ok({ bank: [...builtIn, ...mine], jobs: [] });
    },
    getLearn: () => ok(structuredClone((D.perExam[activeExam().id] || {}).learn || D.learn || { lessons: [], glossary: [] })),
    listLessons: () => {
      const exam = activeExam();
      const builtIn = Object.fromEntries(((D.perExam[exam.id] || {}).lessons || []).map((l) => [l.id, l]));
      const tasks = validTasks(exam);
      return ok(Object.values({ ...builtIn, ...read(`lessons-${exam.id}.json`, {}) }).filter((l) => l && tasks.has(l.id)));
    },
    generateLesson: offline,
    generateBank: offline,
    pollBank: () => ok({ jobs: [], added: 0 }),
    cancelBank: offline,
    clearBank: () => {
      write('question-bank.json', notActive(read('question-bank.json', [])));
      return ok(true);
    },
    exportBank: () => {
      const exam = activeExam();
      const builtIn = (D.perExam[exam.id] || {}).bank || [];
      const mine = forActive(read('question-bank.json', []));
      const ids = new Set(mine.map((q) => q.id));
      const questions = [...builtIn.filter((q) => !ids.has(q.id)), ...mine].map(({ builtIn: _b, batchId: _j, ...q }) => ({ ...q, exam: exam.id }));
      const data = { format: 'claude-cert-coach-bank', version: 1, exportedAt: new Date().toISOString(), count: questions.length, questions };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exam.id.toLowerCase()}-question-bank-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return ok({ count: questions.length, file: a.download });
    },
    importBank: () =>
      new Promise((resolve, reject) => {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json';
        inp.onchange = () => {
          const file = inp.files && inp.files[0];
          if (!file) return resolve(null);
          file
            .text()
            .then((txt) => {
              const raw = JSON.parse(txt);
              const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.questions) ? raw.questions : null;
              if (!list) throw new Error('That file is not a question bank export.');
              const exam = activeExam().id;
              const validExamIds = new Set(D.exams.map((e) => e.id));
              const valid = new Map(D.exams.map((e) => [e.id, validTasks(e)]));
              const mine = read('question-bank.json', []);
              const builtInAll = D.exams.flatMap((e) => ((D.perExam[e.id] || {}).bank || []).map((q) => ({ ...q, exam: e.id })));
              const seen = new Set([...mine, ...builtInAll].flatMap((q) => [`${examOf(q)}|${q.id}`, `${examOf(q)}|${q.question}`]));
              const fresh = [];
              for (const q of list) {
                const clean = normalizeBankQuestion(q);
                const exId = q && q.exam && validExamIds.has(q.exam) ? q.exam : exam;
                const tasks = valid.get(exId);
                if (!clean || !q.id || !tasks || !tasks.has(clean.task_statement)) continue;
                if (window.hardIssues && window.hardIssues(clean).length) continue;
                const rec = { id: String(q.id), exam: exId, model: q.model, createdAt: q.createdAt, ...clean };
                if (seen.has(`${exId}|${rec.id}`) || seen.has(`${exId}|${rec.question}`)) continue;
                seen.add(`${exId}|${rec.id}`);
                seen.add(`${exId}|${rec.question}`);
                fresh.push(rec);
              }
              write('question-bank.json', [...mine, ...fresh]);
              resolve({ added: fresh.length, skipped: list.length - fresh.length });
            })
            .catch(reject);
        };
        inp.click();
      }),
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
    exportBackup: (payload = {}) => {
      const data = {
        format: 'claude-cert-coach-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        files: payload.files || {},
        store: payload.store || {},
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `claude-cert-coach-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return ok({ file: a.download });
    },
    importBackup: () =>
      new Promise((resolve, reject) => {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json';
        inp.onchange = () => {
          const file = inp.files && inp.files[0];
          if (!file) return resolve(null);
          file
            .text()
            .then((txt) => {
              const raw = JSON.parse(txt);
              if (!raw || raw.format !== 'claude-cert-coach-backup' || typeof raw.files !== 'object' || typeof raw.store !== 'object') {
                throw new Error('That file is not a Claude Cert Coach study backup.');
              }
              for (const f of syncFiles()) if (raw.files[f] !== undefined) write(f, raw.files[f]);
              resolve({ store: raw.store, exportedAt: raw.exportedAt });
            })
            .catch(reject);
        };
        inp.click();
      }),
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
