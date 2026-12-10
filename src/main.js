// Claude Cert Coach — Electron main process.
// Holds the API key, talks to the Claude API, and stores settings/history locally.
// The renderer never sees the API key; it only calls the IPC handlers below.

const { app, BrowserWindow, ipcMain, dialog, safeStorage, shell, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
try {
  require('dns').setDefaultResultOrder('ipv4first');
} catch {}
const Anthropic = require('@anthropic-ai/sdk');
const { hardIssues } = require('./bank-style');
const { createTtsEngine } = require('./tts-engine');
const ttsEngine = createTtsEngine(() => app.getPath('userData'));

const PROMPTS_DIR = path.join(__dirname, '..', 'prompts');
const PROMPT_FILES = {
  practice: 'cca-f-practice-agent-prompt.md',
  fit: 'cert-fit-evaluator-prompt.md',
};

// ---------- Exams (data/exams.json, built from the official exam guides) ----------
// Architect – Foundations is the default and the only exam with the built-in bank, Learn tab and exam simulator.
// Records without an "exam" field predate the switcher and belong to it.
const EXAMS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'exams.json'), 'utf8'));
const DEFAULT_EXAM = 'CCAR-F';
const activeExam = () => EXAMS.find((e) => e.id === loadSettings().exam) || EXAMS.find((e) => e.id === DEFAULT_EXAM);
const examOf = (r) => (r && r.exam) || DEFAULT_EXAM;
const forActive = (list) => list.filter((r) => examOf(r) === activeExam().id);
const notActive = (list) => list.filter((r) => examOf(r) !== activeExam().id);
const validTasks = (exam) => new Set(exam.domains.flatMap((d, i) => d.tasks.map((_, j) => `${i + 1}.${j + 1}`)));

// ---------- Local storage (userData folder) ----------
const dataPath = (name) => path.join(app.getPath('userData'), name);

let legacyMigrated = false;
function migrateLegacyUserDataIfNeeded() {
  if (legacyMigrated) return;
  legacyMigrated = true;
  try {
    const destDir = app.getPath('userData');
    if (fs.existsSync(path.join(destDir, 'settings.json'))) return;
    const appData = app.getPath('appData');
    for (const oldName of ['Claude Cert Coach Pro', 'claude-cert-coach']) {
      const oldDir = path.join(appData, oldName);
      if (oldDir === destDir || !fs.existsSync(oldDir)) continue;
      const entries = fs.readdirSync(oldDir).filter((f) => f.endsWith('.json'));
      if (!entries.length) continue;
      fs.mkdirSync(destDir, { recursive: true });
      for (const f of entries) {
        const dst = path.join(destDir, f);
        if (!fs.existsSync(dst)) {
          fs.copyFileSync(path.join(oldDir, f), dst);
        }
      }
      break;
    }
  } catch {}
}

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(dataPath(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(name, value) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(dataPath(name), JSON.stringify(value, null, 2), 'utf8');
}

// Settings: { apiKeyEnc, apiKeyPlain?, model, thinking, maxTokens }
function loadSettings() {
  return readJson('settings.json', {});
}

function getApiKey() {
  const s = loadSettings();
  if (s.apiKeyEnc && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(s.apiKeyEnc, 'base64'));
    } catch {
      return null;
    }
  }
  return s.apiKeyPlain || null;
}

function saveSettings(patch) {
  const s = loadSettings();
  if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) {
    const key = patch.apiKey.trim();
    if (safeStorage.isEncryptionAvailable()) {
      s.apiKeyEnc = safeStorage.encryptString(key).toString('base64');
      delete s.apiKeyPlain;
    } else {
      // Fallback for systems without an OS keychain.
      s.apiKeyPlain = key;
      delete s.apiKeyEnc;
    }
  }
  for (const k of ['model', 'thinking', 'maxTokens', 'priceIn', 'priceOut', 'theme']) {
    if (patch[k] !== undefined) s[k] = patch[k];
  }
  if (patch.uiScale !== undefined) s.uiScale = clampScale(patch.uiScale);
  if (patch.fontStyle !== undefined) s.fontStyle = patch.fontStyle === 'serif' ? 'serif' : 'sans';
  if (EXAMS.some((e) => e.id === patch.exam)) s.exam = patch.exam;
  writeJson('settings.json', s);
  if (patch.theme) applyTheme(patch.theme);
  if (patch.uiScale !== undefined) applyZoom(s.uiScale);
  return publicSettings();
}

// $ per million tokens: [pattern, input, output, cache read]. Most specific first.
// Editable in Settings — check your Console for current prices.
const PRICE_TABLE = [
  [/fable|mythos/i, 10, 50, 0.25],
  [/opus-5-5/i, 4, 20, 0.2],
  [/opus/i, 5, 25, 0.5],
  [/sonnet-5/i, 2, 10, 0.2],
  [/sonnet/i, 3, 15, 0.3],
  [/haiku-5-5/i, 0.1, 0.5, 0.01],
  [/haiku/i, 1, 5, 0.1],
];
function priceRow(model) {
  return PRICE_TABLE.find(([re]) => re.test(model || '')) || [null, 3, 15, 0.3];
}
function defaultPrices(model) {
  const [, priceIn, priceOut] = priceRow(model);
  return { priceIn, priceOut };
}
// Cache reads as a fraction of the input price (5% on Opus 5.5, 10% on most others).
const cacheReadRatio = (model) => {
  const [, i, , r] = priceRow(model);
  return r / i;
};

function publicSettings() {
  const s = loadSettings();
  const key = getApiKey();
  const d = defaultPrices(s.model || '');
  return {
    hasKey: !!key,
    keyHint: key ? `${key.slice(0, 7)}…${key.slice(-4)}` : '',
    model: s.model || '',
    thinking: s.thinking || 'default',
    theme: s.theme || 'light',
    uiScale: clampScale(s.uiScale),
    fontStyle: s.fontStyle === 'serif' ? 'serif' : 'sans',
    exam: activeExam().id,
    maxTokens: s.maxTokens || 16000,
    priceIn: s.priceIn ?? d.priceIn,
    priceOut: s.priceOut ?? d.priceOut,
  };
}

// Cache writes (5-minute TTL) cost 1.25x input; cache reads cost the model's cache-read rate.
// Cache writes are 1.25x input for the 5-minute TTL and 2x for the 1-hour TTL.
function cacheWriteSplit(u) {
  const total = u.cache_creation_input_tokens || 0;
  const oneHour = (u.cache_creation && u.cache_creation.ephemeral_1h_input_tokens) || 0;
  return { oneHour, fiveMin: Math.max(0, total - oneHour), weighted: 2 * oneHour + 1.25 * Math.max(0, total - oneHour) };
}
function costOf(u, s) {
  if (!u) return 0;
  const inTok =
    (u.input_tokens || 0) + cacheWriteSplit(u).weighted + cacheReadRatio(s.model) * (u.cache_read_input_tokens || 0);
  return (inTok * s.priceIn + (u.output_tokens || 0) * s.priceOut) / 1e6;
}

function client(apiKeyOverride) {
  const apiKey = apiKeyOverride || getApiKey();
  if (!apiKey) throw new Error('No API key saved. Open Settings and add your key.');
  return new Anthropic({ apiKey });
}

// ---------- Tools exposed to the model ----------
// ask_user_input_v0 is the button tool both prompts already rely on.
// save_session_result lets the app keep a score history.
const TOOLS = [
  {
    name: 'ask_user_input_v0',
    eager_input_streaming: true, // stream `message` as it is written, so the question appears live
    description:
      'Show the user a message plus clickable buttons, and wait for their choice. Use for answer selection (A/B/C/D), "What next?" menus, and profile questions. Put everything the user should read this turn in `message`; the app displays it verbatim above the buttons. The turn ends after this call; the tool result contains the user\'s selection(s) or any text they typed instead.',
    input_schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description:
            'Markdown shown to the user above the buttons, exactly as written: the full question (header block, stem, options A–D in full), feedback, explanations, summaries, tables — everything the protocol says to write this turn. Leave empty only when there is genuinely nothing to say.',
        },
        questions: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              question: { type: 'string', description: 'Prompt shown above the buttons.' },
              type: {
                type: 'string',
                enum: ['single_select', 'multi_select'],
                description: 'single_select = pick one; multi_select = pick several (e.g. Select TWO).',
              },
              options: { type: 'array', items: { type: 'string' }, minItems: 1 },
            },
            required: ['question', 'type', 'options'],
          },
        },
      },
      required: ['questions'],
    },
  },
  {
    name: 'log_question',
    description:
      'Silently log the question you are presenting so the app can score answers and avoid repeating questions in future sessions. Call once per question, in the same response as the question and its answer buttons. The user never sees this.',
    input_schema: {
      type: 'object',
      properties: {
        number: { type: 'integer', description: 'Question number in this session.' },
        task_statement: { type: 'string', description: 'e.g. "1.4". For a fit evaluation: "<exam code> <domain>".' },
        domain: { type: 'string', description: 'e.g. "D1 Agentic Architecture & Orchestration".' },
        scenario: { type: 'string' },
        difficulty: { type: 'string', enum: ['Exam-level', 'Expert', 'Diabolical'] },
        format: { type: 'string', enum: ['single', 'select_two'] },
        concept: {
          type: 'string',
          description: 'One line: the principle tested and the concepts in tension, plus the key scenario detail. Must not reveal the answer letter.',
        },
        correct: { type: 'array', items: { type: 'string', enum: ['A', 'B', 'C', 'D'] }, minItems: 1, maxItems: 2 },
        why: {
          type: 'string',
          description:
            'Shown to the user only after they answer: 1–2 short sentences on the principle that makes the correct answer right and the flaw in the most tempting distractor. Plain text, no letter-by-letter breakdown.',
        },
      },
      required: ['task_statement', 'concept', 'correct', 'why'],
    },
  },
  {
    name: 'save_session_result',
    description:
      'Save the final result of a completed quiz, mock exam, or fit evaluation to the user\'s local history. Call exactly once, in the same turn as the end-of-quiz summary or the fit recommendation. Never call mid-quiz.',
    input_schema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['quiz', 'mock_exam', 'fit_evaluation'] },
        title: { type: 'string', description: 'Short label, e.g. "Quiz — 10 Qs, default mix" or "Fit: CCA-F vs CCD-F".' },
        correct: { type: 'integer' },
        answered: { type: 'integer' },
        skipped: { type: 'integer' },
        by_domain: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              domain: { type: 'string', description: 'e.g. "D1 Agentic Architecture" or "CCA-F D3"' },
              correct: { type: 'integer' },
              asked: { type: 'integer' },
            },
            required: ['domain', 'correct', 'asked'],
          },
        },
        missed_task_statements: { type: 'array', items: { type: 'string' } },
        focus_next: { type: 'string' },
        recommendation: { type: 'string', description: 'Fit evaluations only: the recommended credential and one-line reason.' },
      },
      required: ['kind', 'title', 'correct', 'answered', 'by_domain'],
    },
  },
];

const APP_ADDENDUM = `

## App integration (added by the desktop app)
- You are running inside a desktop app. \`ask_user_input_v0\` is available: always use it where the protocol says to. The app renders the buttons and returns the user's choice as the tool result. If the user types free text instead of clicking, the tool result says so — treat it as the protocol describes (a typed letter is an answer; "skip", "explain", disputes etc. are requests).
- IMPORTANT — where your words go: in this app, plain text you write next to tool calls is NOT shown to the user. Whenever the protocol says to write something (a question with its header block, stem and all options A–D in full; feedback; an in-depth explanation; a score summary or table; "Recorded (N/total)."), put it in the \`message\` field of that response's \`ask_user_input_v0\` call. The app renders \`message\` verbatim as markdown above the buttons. Never rely on plain text for anything the user must read.
- For each question: call \`log_question\` and then \`ask_user_input_v0\` (with the full question in \`message\`) in that same response. This applies to practice, mock exam, and the fit diagnostic, including the first question right after the profile answers. Never mention the log to the user.
- Practice (not mock exams, not the fit diagnostic): the app performs Step 4 and the Step 4 "What next?" menu itself. The moment the user answers, it shows right/wrong, the correct letter(s) in green, your \`why\` from \`log_question\` and the score, then shows its own "Next question / Explain in depth" buttons. You then receive the answer and the user's choice together in ONE tool result, for example "Select your answer: B" followed by "What next? ➡️ Next question". Never send the "What next?" buttons yourself and never repeat the right/wrong feedback. Act on the choice in this same response:
  - "➡️ Next question": present the next question now (\`log_question\` + \`ask_user_input_v0\` with the full question in \`message\`).
  - "🔍 Explain in depth": put the explain-in-depth breakdown in \`message\` of an \`ask_user_input_v0\` call whose only option is "➡️ Next question".
  - If the question just answered was the last one of the set: give the end-of-quiz summary (Section 7) and call \`save_session_result\` in this response, instead of a next question. If they chose "Explain in depth", put the breakdown first in the same \`message\`, then the summary.
  - "Then the user typed: …": respond to what they typed.
  - If the tool result contains only the answer (no "What next?" line), reply with the "What next?" \`ask_user_input_v0\` call and 1–2 sentences on why the correct answer is right in \`message\`.
- The end-of-quiz summary (or the Phase 5 recommendation for a fit evaluation) also goes in \`message\` of the final \`ask_user_input_v0\` call; call \`save_session_result\` once in that same response.
- Write in plain markdown. Tables are fine where the protocol asks for them.`;

function systemPrompt(mode) {
  if (mode === 'practice') return practicePrompt(activeExam()) + APP_ADDENDUM;
  const file = PROMPT_FILES[mode];
  if (!file) throw new Error(`Unknown mode: ${mode}`);
  return fs.readFileSync(path.join(PROMPTS_DIR, file), 'utf8') + APP_ADDENDUM;
}

// The generic prompts for the other exams are filled with the numbered task statements and the guide's own text (prompts/blueprints).
function examVars(exam) {
  const tasks = exam.domains
    .map((d, i) =>
      [`**Domain ${i + 1} — ${d.name} (${d.weight}%)**`, ...d.tasks.map((t, j) => `- ${i + 1}.${j + 1} ${t.name}${t.weight ? ` (${t.weight}%)` : ''}${t.desc ? ` — ${t.desc}` : ''}`)].join('\n')
    )
    .join('\n\n');
  return {
    CODE: exam.id,
    NAME: exam.name,
    VERSION: exam.version || '1.0',
    EFFECTIVE: exam.effective || 'July 2026',
    ITEMS: exam.items,
    SCORED_NOTE: exam.scoredItems ? ` (${exam.scoredItems} scored and ${exam.items - exam.scoredItems} unscored)` : '',
    MINUTES: exam.minutes,
    FORMAT: exam.format || 'Scenario-based multiple-choice items; each item states how many responses to select',
    TASKS: tasks,
    GUIDE: fs.readFileSync(path.join(PROMPTS_DIR, 'blueprints', exam.blueprint), 'utf8').trim(),
  };
}
const fillPrompt = (file, vars) => fs.readFileSync(path.join(PROMPTS_DIR, file), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// Architect – Foundations keeps its hand-written prompt. The other exams fill the generic prompt,
// plus a coverage split by weight.
function practicePrompt(exam) {
  if (exam.id === DEFAULT_EXAM) return fs.readFileSync(path.join(PROMPTS_DIR, PROMPT_FILES.practice), 'utf8');
  const total = exam.domains.reduce((a, d) => a + d.weight, 0);
  const split = (n) => {
    const raw = exam.domains.map((d, i) => [i, (n * d.weight) / total]);
    const out = raw.map(([, v]) => Math.floor(v));
    let left = n - out.reduce((a, b) => a + b, 0);
    [...raw].sort((a, b) => (b[1] % 1) - (a[1] % 1)).forEach(([i]) => left-- > 0 && out[i]++);
    return out.map((k, i) => (k ? `D${i + 1} ×${k}` : '')).filter(Boolean).join(', ');
  };
  return fillPrompt('practice-agent-prompt.md', { ...examVars(exam), COVERAGE: [5, 10, 20].map((n) => `- ${n} questions → ${split(n)}.`).join('\n') });
}
const lessonPrompt = (exam) => fillPrompt('lesson-agent-prompt.md', examVars(exam));

// The "thinking" setting is a quality/cost dial: on = high effort, off = low effort, default = the model's own.
// Thinking stays adaptive: Opus 5.5, Sonnet 5.5 and Fable reject {type: 'disabled'}, so effort is the control.
const supportsEffort = (model) => !/claude-3|haiku-4|sonnet-4-5|opus-4-[01](?![0-9])/i.test(model);
// Thinking stays hidden ('omitted'): a visible summary could reveal the answer before the question.
function thinkingParam(setting) {
  if (setting === 'on') return { type: 'adaptive', display: 'omitted' }; // older Opus runs without thinking unless asked
  return undefined;
}
function effortParam(setting, model) {
  if (!supportsEffort(model)) return undefined;
  if (setting === 'on') return 'high';
  if (setting === 'off') return 'low';
  // Sent explicitly: the API default differs by model (medium on Opus 5.5, high on Sonnet 5.5),
  // and the Settings label promises Medium.
  return 'medium';
}

// ---------- Window ----------
let win;
const TITLEBAR_HEIGHT = 48; // matches .topbar in styles.css
// The app's top bar doubles as the title bar; on Windows/Linux the OS draws
// minimize / maximize / close over its right edge in the top bar's colours.
const titleBarOverlay = () =>
  isEffectiveDark()
    ? { color: '#141413', symbolColor: '#faf9f5', height: TITLEBAR_HEIGHT }
    : { color: '#f0eee6', symbolColor: '#141413', height: TITLEBAR_HEIGHT };

// Appearance: light (default), dark or system. themeSource also sets prefers-color-scheme in the page.
const clampScale = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1.4, Math.max(0.85, Math.round(n * 20) / 20)) : 1;
};
function isEffectiveDark(theme = loadSettings().theme) {
  const mode = ['light', 'dark', 'system'].includes(theme) ? theme : 'light';
  return mode === 'dark' || (mode === 'system' && nativeTheme.shouldUseDarkColors);
}
function applyZoom(scale) {
  const z = clampScale(scale);
  if (win && !win.isDestroyed()) {
    win.webContents.setZoomFactor(z);
    if (process.platform !== 'darwin') {
      try {
        win.setTitleBarOverlay({ ...titleBarOverlay(), height: Math.round(TITLEBAR_HEIGHT * z) });
      } catch {}
    }
  }
}
function applyTheme(theme) {
  const mode = ['light', 'dark', 'system'].includes(theme) ? theme : 'light';
  nativeTheme.themeSource = mode;
  if (win && !win.isDestroyed()) {
    try {
      win.setBackgroundColor(isEffectiveDark(mode) ? '#141413' : '#f0eee6');
      if (process.platform !== 'darwin') {
        win.setTitleBarOverlay({ ...titleBarOverlay(), height: Math.round(TITLEBAR_HEIGHT * clampScale(loadSettings().uiScale)) });
      }
    } catch {}
  }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 860,
    minWidth: 760,
    minHeight: 560,
    title: 'Cert Coach Pro',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: isEffectiveDark() ? '#141413' : '#f0eee6',
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 16, y: 16 } } : { titleBarOverlay: titleBarOverlay() }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenuBarVisibility(false);
  const onTheme = () => {
    if (process.platform !== 'darwin' && !win.isDestroyed()) {
      try {
        win.setTitleBarOverlay({ ...titleBarOverlay(), height: Math.round(TITLEBAR_HEIGHT * clampScale(loadSettings().uiScale)) });
      } catch {}
    }
  };
  nativeTheme.on('updated', onTheme);
  win.on('closed', () => nativeTheme.removeListener('updated', onTheme));
  win.webContents.on('did-finish-load', () => applyZoom(loadSettings().uiScale));
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Open external links in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  migrateLegacyUserDataIfNeeded();
  applyTheme(loadSettings().theme);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---------- IPC ----------
ipcMain.handle('settings:get', () => publicSettings());
ipcMain.handle('settings:save', (_e, patch) => saveSettings(patch || {}));
ipcMain.handle('settings:clearKey', () => {
  const s = loadSettings();
  delete s.apiKeyEnc;
  delete s.apiKeyPlain;
  writeJson('settings.json', s);
  return publicSettings();
});

// List models the key can use (newest first, as returned by the API).
ipcMain.handle('models:list', async (_e, apiKeyOverride) => {
  const c = client(apiKeyOverride);
  const out = [];
  for await (const m of c.models.list({ limit: 100 })) {
    out.push({ id: m.id, name: m.display_name || m.id, created: m.created_at });
  }
  return out;
});

// Attach exam guides (PDF / text / markdown) as content blocks.
ipcMain.handle('files:pick', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Attach exam guide(s)',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Exam guides', extensions: ['pdf', 'md', 'txt'] }],
  });
  if (res.canceled) return [];
  const files = res.filePaths.map((p) => {
    const name = path.basename(p);
    const ext = path.extname(p).toLowerCase();
    const size = fs.statSync(p).size;
    if (size > 30 * 1024 * 1024) throw new Error(`${name} is larger than 30 MB.`);
    if (ext === '.pdf') {
      return {
        name,
        block: {
          type: 'document',
          title: name,
          source: { type: 'base64', media_type: 'application/pdf', data: fs.readFileSync(p).toString('base64') },
        },
      };
    }
    return {
      name,
      block: { type: 'document', title: name, source: { type: 'text', media_type: 'text/plain', data: fs.readFileSync(p, 'utf8') } },
    };
  });
  // Token count per file (free endpoint), so the UI can show what each attachment adds to every request.
  const s = publicSettings();
  await Promise.all(
    files.map(async (f) => {
      try {
        const r = await client().messages.countTokens({
          model: s.model,
          messages: [{ role: 'user', content: [f.block, { type: 'text', text: '.' }] }],
        });
        f.tokens = r.input_tokens;
        f.costFirst = (1.25 * r.input_tokens * s.priceIn) / 1e6;
        f.costTurn = (cacheReadRatio(s.model) * r.input_tokens * s.priceIn) / 1e6;
      } catch {
        // Counting is best-effort; the attachment still works without it.
      }
    })
  );
  return files;
});

// History
ipcMain.handle('history:list', () => forActive(readJson('history.json', [])));
ipcMain.handle('history:clear', () => {
  writeJson('history.json', notActive(readJson('history.json', [])));
  return [];
});
// Question log: one record per question asked, upserted by id (the tool_use id).
ipcMain.handle('questions:list', () => forActive(readJson('questions.json', [])));
ipcMain.handle('questions:upsert', (_e, rec) => {
  const qs = readJson('questions.json', []);
  const i = qs.findIndex((q) => q.id === rec.id);
  if (i >= 0) qs[i] = { ...qs[i], ...rec };
  else qs.push({ exam: activeExam().id, ...rec });
  writeJson('questions.json', qs.slice(-3000));
  return true;
});
ipcMain.handle('questions:clear', () => {
  writeJson('questions.json', notActive(readJson('questions.json', [])));
  return true;
});

// Unfinished session, saved after every turn so it can be resumed after a restart.
// One file per exam, so switching exams keeps each one's unfinished session.
const sessionFile = () => (activeExam().id === DEFAULT_EXAM ? 'session.json' : `session-${activeExam().id}.json`);
ipcMain.handle('session:load', () => readJson(sessionFile(), null));
ipcMain.handle('session:save', (_e, state) => {
  writeJson(sessionFile(), state);
  return true;
});
ipcMain.handle('session:clear', () => {
  try {
    fs.unlinkSync(dataPath(sessionFile()));
  } catch {}
  return true;
});

// Per-request usage log, so the app can show exactly where the money goes.
function addUsage(rec) {
  const log = readJson('usage.json', []);
  log.push(rec);
  writeJson('usage.json', log.slice(-3000));
}
// Logs one response's usage with a cost split; factor 0.5 for Batch API results. Returns the cost.
function logUsage(usage, s, mode, factor = 1) {
  const u = usage || {};
  const per = (n, mult) => (((n || 0) * mult) / 1e6) * factor;
  const rec = {
    date: new Date().toISOString(),
    mode,
    model: s.model,
    effort: s.thinking,
    input: u.input_tokens || 0,
    cacheWrite: u.cache_creation_input_tokens || 0,
    cacheRead: u.cache_read_input_tokens || 0,
    output: u.output_tokens || 0,
    costInput: per(u.input_tokens, s.priceIn),
    costWrite: per(cacheWriteSplit(u).weighted, s.priceIn),
    costRead: per(u.cache_read_input_tokens, cacheReadRatio(s.model) * s.priceIn),
    costOutput: per(u.output_tokens, s.priceOut),
  };
  rec.cost = rec.costInput + rec.costWrite + rec.costRead + rec.costOutput;
  addUsage(rec);
  return rec.cost;
}
ipcMain.handle('usage:list', () => readJson('usage.json', []));
ipcMain.handle('history:add', (_e, entry) => {
  addHistory(entry);
  return true;
});

// ---------- Question bank ----------
// Questions are generated in bulk with the Message Batches API (50% cheaper, asynchronous),
// stored in question-bank.json, and practised offline with no API calls.
const LETTER = { type: 'string', enum: ['A', 'B', 'C', 'D'] };
const BANK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['scenario', 'task_statement', 'difficulty', 'format', 'question', 'options', 'correct', 'why', 'explanation', 'concept'],
  properties: {
    scenario: { type: 'string' },
    task_statement: { type: 'string', description: 'e.g. "2.3"' },
    difficulty: { type: 'string', enum: ['Exam-level', 'Expert', 'Diabolical'] },
    format: { type: 'string', enum: ['single', 'select_two'] },
    question: { type: 'string', description: 'The stem only, as markdown. No header block, no options.' },
    options: {
      type: 'object',
      additionalProperties: false,
      required: ['A', 'B', 'C', 'D'],
      properties: { A: { type: 'string' }, B: { type: 'string' }, C: { type: 'string' }, D: { type: 'string' } },
    },
    correct: { type: 'array', items: LETTER },
    why: { type: 'string' },
    explanation: { type: 'string' },
    concept: { type: 'string' },
  },
};

const BANK_ADDENDUM = `

## Question-bank mode (added by the desktop app)
You are filling an offline question bank, not running an interactive session. Ignore the session protocol, buttons, scoring, tools and summaries. Write exactly ONE question that follows every question-writing rule above (difficulty definitions, distractor rules, answer-key rules, and scenario pairing where the exam uses scenarios), and return it as JSON matching the response schema:
- \`question\`: the stem only, in markdown. No header block, no "Question N", no options.
- \`options\`: the full text of A–D, without the letter prefix.
- \`format\` and \`correct\`: exactly as the request specifies: \`single\` with one letter, or \`select_two\` with the two letters.
- \`why\`: 1–2 short sentences shown right after the user answers: the principle behind the key and the flaw in the most tempting distractor.
- \`explanation\`: the in-depth breakdown in markdown: "**Principle (X.Y):** …", then one bullet per option ("- **A (correct):** …", "- **B:** …") saying why it is right or fails, then a final line "**Trap:** <option letter> — <archetype>: why it tempts and which stem fact rules it out."
- \`concept\`: one line naming the principle and the concepts in tension, without the answer letter.

### Real-exam item style (overrides the rules above where they differ)
The bank must read like the sample questions in the official exam guide:
- Single answer: one correct answer and three distractors. Select TWO (when the request says so): two correct answers and two distractors, each key correct on its own (never two halves of one answer), and the stem ends with "(Select TWO.)" after its question.
- Write to the reader in the second person ("You…", "Your agent…", "Your team…"). No invented company or product names.
- 1–3 sentences of situation, then end the stem with one explicit question in the guide's phrasing, e.g. "What change would most effectively address this?", "What is the most appropriate action?", "What is the most likely root cause?", "Which approach should you take?".
- Option lengths: all four options within about 15% of each other, with the same level of detail and caveats. Length must carry no signal in either direction: make the option the request's "Length" line names the longest, whether it is a key or a distractor. Test-takers learn both "pick the longest" and "never pick the longest", and neither may work.
- The request's "Style" line decides the kind of question; follow it even where Section 2 says otherwise.`;

const bankSystemPrompt = (exam) => practicePrompt(exam) + BANK_ADDENDUM;

function bankRequestText(spec, exam) {
  const architect = exam.id === DEFAULT_EXAM;
  const lines = ['Write one question-bank entry.'];
  if (spec.task) lines.push(`- Task statement: ${spec.task} (Domain ${spec.task[0]}).`);
  else lines.push('- Task statement: choose one that the scenario pairing rules allow for the scenario below.');
  if (spec.scenario) lines.push(`- Scenario: ${spec.scenario}.`);
  if (!architect) lines.push('- Scenario field: leave it empty; this exam has no scenario sets.');
  lines.push(`- Difficulty: ${spec.difficulty}.`);
  lines.push(
    spec.style === 'knowledge'
      ? architect
        ? '- Style: a short knowledge question (2 sentences at most), like the guide\'s sample on where a project slash command lives or which flag runs Claude Code non-interactively. Testing one configuration fact is fine here; use one plausible but non-existent flag or file as a distractor.'
        : '- Style: a short question (2 sentences at most) that tests one fact the task statement covers, applied to a small situation. Use one plausible but non-existent feature or setting as a distractor.'
      : architect
        ? '- Style: a scenario question with a concrete production observation (a percentage, a log finding, a symptom), like the guide\'s sample questions.'
        : '- Style: a situation question with a concrete observation (a number, a symptom, a problem with an output), like the guide\'s sample questions.'
  );
  lines.push(
    spec.format === 'select_two'
      ? `- Format: Select TWO. The correct answers are ${spec.letters[0]} and ${spec.letters[1]}.`
      : `- Format: single answer. The correct answer is ${spec.letters[0]}.`
  );
  if (spec.longest) lines.push(`- Length: option ${spec.longest} is the longest, by a few words at most.`);
  if (spec.avoid && spec.avoid.length) {
    lines.push('- Already in the bank for this area. Use a different concept, angle and scenario details:', ...spec.avoid.map((c) => `  - ${c}`));
  }
  lines.push(`- Variety seed ${spec.seed}: invent fresh numbers, failure symptoms and situation details (no company names).`);
  return lines.join('\n');
}

// Validates one structured-output result; returns a clean bank item, or null when it is invalid or
// breaks the real-exam style (wrong key count, no closing question, or the key clearly the longest option).
function parseBankItem(msg) {
  if (msg.stop_reason !== 'end_turn') return null;
  const text = (msg.content.find((b) => b.type === 'text') || {}).text;
  try {
    const item = normalizeBankQuestion(JSON.parse(text));
    return item && !hardIssues(item).length ? item : null;
  } catch {
    return null;
  }
}

// Shared by generation and import: checks a question object and returns a clean copy or null.
function normalizeBankQuestion(q) {
  if (!q || typeof q !== 'object') return null;
  const letters = ['A', 'B', 'C', 'D'];
  const correct = [...new Set((q.correct || []).map((l) => String(l).toUpperCase()))].filter((l) => letters.includes(l)).sort();
  const ok =
    /^[1-9]\.[1-9][0-9]?$/.test(String(q.task_statement || '').trim()) &&
    ['Exam-level', 'Expert', 'Diabolical'].includes(q.difficulty) &&
    ['single', 'select_two'].includes(q.format) &&
    String(q.question || '').trim() &&
    letters.every((l) => String((q.options || {})[l] || '').trim()) &&
    correct.length === (q.format === 'select_two' ? 2 : 1);
  if (!ok) return null;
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
}

// Built-in bank shipped with the app (data/default-bank.json): shared by everyone who installs it.
const DEFAULT_BANK_FILE = path.join(__dirname, '..', 'data', 'default-bank.json');
const BANK_FORMAT = 'claude-cert-coach-bank';
function readBankFile(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.questions) ? raw.questions : [];
  return list
    .map((q) => {
      const clean = normalizeBankQuestion(q);
      return clean && { id: String(q.id || ''), ...(q.exam ? { exam: String(q.exam) } : {}), model: q.model, createdAt: q.createdAt, ...clean };
    })
    .filter((q) => q && q.id);
}
let builtInCache = null;
function builtInBank() {
  if (!builtInCache) {
    try {
      builtInCache = readBankFile(DEFAULT_BANK_FILE).map((q) => ({ ...q, builtIn: true }));
    } catch {
      builtInCache = [];
    }
  }
  return builtInCache;
}

// Version info for Settings: the app version and the built-in bank's content version
// (bankVersion / guide are stamped into data/*-bank.json; "version" there is the file format).
ipcMain.handle('app:info', () => {
  const exam = activeExam();
  const meta = (file) => {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      return { bankVersion: raw.bankVersion || null, guide: raw.guide || null };
    } catch {
      return {};
    }
  };
  const m = exam.id === DEFAULT_EXAM ? meta(DEFAULT_BANK_FILE) : {};
  const guide = m.guide || (exam.version ? `${exam.id} Exam Guide v${exam.version}${exam.effective ? ` (${exam.effective})` : ''}` : null);
  const builtInCount = exam.id === DEFAULT_EXAM ? builtInBank().length : 0;
  return { appVersion: require('../package.json').version || app.getVersion(), ...m, guide, builtInCount };
});

ipcMain.handle('exams:list', () => EXAMS);
// Opens the official guide PDF (Anthropic Partner Academy) in the default browser; the PDFs are not bundled.
ipcMain.handle('guide:open', async (_e, id) => {
  const exam = EXAMS.find((e) => e.id === id);
  if (!exam || !/^https:/.test(exam.guideUrl || '')) throw new Error('Unknown exam.');
  await shell.openExternal(exam.guideUrl);
  return true;
});

// Learn tab content shipped with the app: 5-step lessons, glossary, primer, study path, hands-on exercises and official facts.
ipcMain.handle('learn:get', () => {
  const exam = activeExam();
  if (exam.id === DEFAULT_EXAM) {
    let learn;
    try {
      learn = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'learn.json'), 'utf8'));
    } catch {
      return { lessons: [], glossary: [] };
    }
    const dir = path.join(__dirname, '..', 'data', 'study');
    const study = {};
    try {
      for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
        try {
          for (const s of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) if (s && s.id) study[s.id] = s;
        } catch {}
      }
    } catch {}
    for (const l of learn.lessons || []) if (study[l.id]) l.study = study[l.id];
    try {
      const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'exam.json'), 'utf8'));
      learn.path = (ex.domains || []).map((d) => ({ id: d.id, short: d.short, intro: d.intro, icon: d.icon, blurb: d.blurb }));
      learn.handsOn = ex.handsOn || [];
      learn.facts = ex.facts || null;
      learn.scenarios = ex.scenarios || [];
      learn.inScope = ex.inScope || [];
      learn.outScope = ex.outScope || [];
    } catch {}
    return learn;
  }

  const cdir = path.join(__dirname, '..', 'data', 'curricula', exam.id);
  let meta = {};
  try {
    meta = JSON.parse(fs.readFileSync(path.join(cdir, 'meta.json'), 'utf8'));
  } catch {
    return { lessons: [], glossary: [], primer: [], path: [], handsOn: [] };
  }
  const byId = {};
  try {
    for (const f of fs.readdirSync(cdir).filter((f) => /^d\d+\.json$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
      try {
        for (const l of JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8'))) if (l && l.id) byId[l.id] = l;
      } catch {}
    }
  } catch {}
  const custom = readJson(lessonsFile(exam), {});
  for (const [k, v] of Object.entries(custom)) if (v && k) byId[k] = { ...(byId[k] || {}), ...v };
  const lessons = Object.values(byId).sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
  return {
    source: meta.source || '',
    lessons,
    glossary: meta.glossary || [],
    primer: meta.primer || [],
    path: meta.path || [],
    handsOn: meta.handsOn || [],
    facts: meta.facts || null,
    scenarios: meta.scenarios || [],
    inScope: meta.inScope || [],
    outScope: meta.outScope || [],
  };
});

// ---------- Lessons for the exams without built-in ones (Learn tab) ----------
// Claude writes one per task statement on request, from the guide's own text. They are saved per exam
// (lessons-<exam>.json) so they open offline, in the same shape as data/learn.json lessons.
const STR = { type: 'string' };
const pairs = (a, b) => ({ type: 'array', items: { type: 'object', additionalProperties: false, required: [a, b], properties: { [a]: STR, [b]: STR } } });
const LESSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'summary', 'plain', 'analogy', 'sections', 'misconceptions', 'scenario', 'keyPoints', 'traps', 'rule', 'examTip', 'checks'],
  properties: {
    title: STR,
    summary: STR,
    plain: STR,
    analogy: STR,
    sections: pairs('h', 'body'),
    misconceptions: pairs('myth', 'fact'),
    scenario: { type: 'object', additionalProperties: false, required: ['title', 'story'], properties: { title: STR, story: STR } },
    keyPoints: { type: 'array', items: STR },
    traps: pairs('wrong', 'why'),
    rule: STR,
    examTip: STR,
    checks: pairs('q', 'a'),
  },
};
const lessonsFile = (exam) => `lessons-${exam.id}.json`;

ipcMain.handle('lessons:list', () => {
  const exam = activeExam();
  if (exam.id === DEFAULT_EXAM) return [];
  // Built-in lessons ship in data/ so the app teaches offline with no key; a lesson rewritten with your key replaces its built-in one.
  let builtIn = {};
  try {
    builtIn = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', lessonsFile(exam)), 'utf8'));
  } catch {}
  const tasks = validTasks(exam);
  return Object.values({ ...builtIn, ...readJson(lessonsFile(exam), {}) }).filter((l) => l && tasks.has(l.id));
});

ipcMain.handle('lessons:generate', async (_e, id) => {
  const s = publicSettings();
  if (!s.model) throw new Error('No model selected. Open Settings and pick a model.');
  const exam = activeExam();
  const [d, t] = String(id).split('.').map(Number);
  const dom = exam.id !== DEFAULT_EXAM && exam.domains[d - 1];
  const task = dom && dom.tasks[t - 1];
  if (!task) throw new Error('Unknown task statement.');
  const thinking = thinkingParam(s.thinking);
  const effort = effortParam(s.thinking, s.model);
  const final = await client()
    .messages.stream({
      model: s.model,
      max_tokens: 16000,
      system: [{ type: 'text', text: lessonPrompt(exam), cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: `Write the lesson for task statement ${id}: ${task.name}${task.desc ? ` — ${task.desc}` : ''} (Domain ${d}: ${dom.name}, ${dom.weight}% of the exam).` }],
      output_config: { format: { type: 'json_schema', schema: LESSON_SCHEMA }, ...(effort ? { effort } : {}) },
      ...(thinking ? { thinking } : {}),
    })
    .finalMessage();
  const cost = logUsage(final.usage, s, 'lesson');
  if (final.stop_reason !== 'end_turn') {
    throw new Error(final.stop_reason === 'max_tokens' ? 'The lesson ran past the length limit. Try again.' : `Claude stopped early (${final.stop_reason}). Try again.`);
  }
  let j;
  try {
    j = JSON.parse(final.content.find((b) => b.type === 'text').text);
  } catch {}
  if (!j || !j.title || !Array.isArray(j.keyPoints)) throw new Error('The lesson came back incomplete. Try again.');
  const { plain, analogy, sections, misconceptions, scenario, checks, ...core } = j;
  const lesson = { id, domain: d, ...core, study: { plain, analogy, sections, misconceptions, scenario, checks }, model: final.model, createdAt: new Date().toISOString(), cost };
  const all = readJson(lessonsFile(exam), {});
  all[id] = lesson;
  writeJson(lessonsFile(exam), all);
  return lesson;
});

ipcMain.handle('bank:list', () => {
  // The shipped copy of a built-in question wins over an older local copy with the same id,
  // so revised built-in questions reach people who generated the originals.
  const exam = activeExam();
  const builtIn = exam.id === DEFAULT_EXAM ? builtInBank() : [];
  const ids = new Set(builtIn.map((q) => q.id));
  const tasks = validTasks(exam);
  // Older local questions that don't match the guide's item style (e.g. company-name stems, Select TWO without saying so)
  // or belong to retired task numbers stay in the file but are left out of practice.
  const mine = forActive(readJson('question-bank.json', [])).filter((q) => !ids.has(q.id) && tasks.has(q.task_statement) && !hardIssues(q).length);
  return { bank: [...builtIn, ...mine], jobs: forActive(readJson('bank-jobs.json', [])) };
});

// Export every question (built-in + generated) as one shareable file.
ipcMain.handle('bank:export', async () => {
  const exam = activeExam();
  const mine = forActive(readJson('question-bank.json', []));
  const ids = new Set(mine.map((q) => q.id));
  const builtIn = exam.id === DEFAULT_EXAM ? builtInBank() : [];
  const questions = [...builtIn.filter((q) => !ids.has(q.id)), ...mine].map(({ builtIn, batchId, ...q }) => ({ ...q, exam: exam.id }));
  const res = await dialog.showSaveDialog(win, {
    title: 'Export question bank',
    defaultPath: `${exam.id.toLowerCase()}-question-bank-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'Question bank', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, JSON.stringify({ format: BANK_FORMAT, version: 1, exportedAt: new Date().toISOString(), count: questions.length, questions }, null, 2));
  return { count: questions.length, file: res.filePath };
});

// Import a shared bank file into this computer's bank (skips duplicates and invalid entries).
ipcMain.handle('bank:import', async () => {
  const res = await dialog.showOpenDialog(win, { title: 'Import question bank', properties: ['openFile'], filters: [{ name: 'Question bank', extensions: ['json'] }] });
  if (res.canceled || !res.filePaths.length) return null;
  let incoming;
  try {
    incoming = readBankFile(res.filePaths[0]);
  } catch {
    throw new Error('That file is not a question bank export.');
  }
  // Files exported before the switcher carry no exam; they belong to the exam that is active now.
  // Questions exported for a different exam are skipped.
  const exam = activeExam().id;
  const validExamIds = new Set(EXAMS.map((e) => e.id));
  const tagExam = (q) => (q.exam && validExamIds.has(q.exam) ? q.exam : exam);
  const mine = readJson('question-bank.json', []);
  const seen = new Set([...mine, ...builtInBank()].flatMap((q) => [`${examOf(q)}|${q.id}`, `${examOf(q)}|${q.question}`]));
  const fresh = incoming
    .map((q) => ({ ...q, exam: tagExam(q) }))
    .filter((q) => !seen.has(`${q.exam}|${q.id}`) && !seen.has(`${q.exam}|${q.question}`));
  writeJson('question-bank.json', [...mine, ...fresh]);
  return { added: fresh.length, skipped: incoming.length - fresh.length };
});

ipcMain.handle('bank:generate', async (_e, { specs, label }) => {
  const s = publicSettings();
  if (!s.model) throw new Error('No model selected. Open Settings and pick a model.');
  if (!Array.isArray(specs) || !specs.length) throw new Error('Nothing to generate.');
  // One request per question; the shared system prompt is cached across the batch.
  const exam = activeExam();
  const system = [{ type: 'text', text: bankSystemPrompt(exam), cache_control: { type: 'ephemeral' } }];
  const thinking = thinkingParam(s.thinking);
  const effort = effortParam(s.thinking, s.model);
  const stamp = Date.now().toString(36);
  const requests = specs.map((spec, i) => ({
    custom_id: `q${stamp}-${i}`,
    params: {
      model: s.model,
      max_tokens: 16000,
      system,
      messages: [{ role: 'user', content: bankRequestText(spec, exam) }],
      output_config: { format: { type: 'json_schema', schema: BANK_SCHEMA }, ...(effort ? { effort } : {}) },
      ...(thinking ? { thinking } : {}),
    },
  }));
  const batch = await client().messages.batches.create({ requests });
  const jobs = readJson('bank-jobs.json', []);
  jobs.push({ id: batch.id, exam: exam.id, label, count: specs.length, model: s.model, status: 'in_progress', createdAt: new Date().toISOString(), imported: 0, failed: 0, cost: 0 });
  writeJson('bank-jobs.json', jobs);
  return jobs;
});

// Checks running batches; imports finished ones into the bank.
let polling = null;
ipcMain.handle('bank:poll', () => (polling = polling || pollBank().finally(() => (polling = null))));
async function pollBank() {
  const jobs = readJson('bank-jobs.json', []);
  const pending = jobs.filter((j) => j.status === 'in_progress');
  let added = 0;
  if (!pending.length) return { jobs, added };
  const c = client();
  const s = publicSettings();
  for (const job of pending) {
    let b;
    try {
      b = await c.messages.batches.retrieve(job.id);
    } catch (err) {
      job.error = err.message;
      continue;
    }
    job.counts = b.request_counts;
    if (b.processing_status !== 'ended') continue;
    const bank = readJson('question-bank.json', []);
    for await (const r of await c.messages.batches.results(job.id)) {
      if (r.result.type !== 'succeeded') {
        if (r.result.type === 'canceled') job.canceled = (job.canceled || 0) + 1;
        else job.failed++;
        continue;
      }
      const m = r.result.message;
      job.cost += logUsage(m.usage, { ...s, model: m.model || job.model }, 'bank', 0.5);
      const item = parseBankItem(m);
      if (!item) {
        job.failed++;
        continue;
      }
      bank.push({ id: r.custom_id, exam: examOf(job), batchId: job.id, model: m.model, createdAt: new Date().toISOString(), ...item });
      job.imported++;
      added++;
    }
    writeJson('question-bank.json', bank);
    job.status = 'ended';
    job.endedAt = new Date().toISOString();
  }
  // Merge by id with a fresh read, so jobs added while we were polling aren't lost.
  const updated = Object.fromEntries(pending.map((j) => [j.id, j]));
  const merged = readJson('bank-jobs.json', []).map((j) => updated[j.id] || j);
  writeJson('bank-jobs.json', merged);
  return { jobs: merged, added };
}

ipcMain.handle('bank:cancel', async (_e, id) => {
  await client().messages.batches.cancel(id);
  const jobs = readJson('bank-jobs.json', []);
  const job = jobs.find((j) => j.id === id);
  if (job) job.canceling = true; // stays in_progress so the next poll imports what finished
  writeJson('bank-jobs.json', jobs);
  return jobs;
});

ipcMain.handle('bank:clear', () => {
  writeJson('question-bank.json', notActive(readJson('question-bank.json', [])));
  writeJson('bank-jobs.json', readJson('bank-jobs.json', []).filter((j) => j.status === 'in_progress' || examOf(j) !== activeExam().id));
  return true;
});
ipcMain.handle('usage:clear', () => {
  writeJson('usage.json', []);
  return [];
});

function addHistory(entry) {
  const h = readJson('history.json', []);
  h.unshift({ exam: activeExam().id, ...entry });
  writeJson('history.json', h.slice(0, 500));
}

// Chat turn. The renderer owns the conversation (messages array) and sends it in full.
// We stream text deltas back, then return the final assistant message.
const active = new Map(); // requestId -> stream
ipcMain.handle('chat:send', async (e, { requestId, mode, messages, plan, costSoFar }) => {
  const s = publicSettings();
  if (!s.model) throw new Error('No model selected. Open Settings and pick a model.');
  const c = client();

  // Prompt caching (max 4 breakpoints; we use up to 3):
  //  1. the long system prompt — shared across all sessions
  //  2. attached documents in the first user message
  //  3. the last message — so the whole conversation so far is read from cache on the next call
  const msgs = structuredClone(messages);
  const first = msgs[0];
  if (first && Array.isArray(first.content)) {
    const docIdx = first.content.map((b) => b.type).lastIndexOf('document');
    if (docIdx >= 0) first.content[docIdx].cache_control = { type: 'ephemeral', ttl: '1h' };
  }
  const last = msgs[msgs.length - 1];
  if (last && msgs.length > 1) {
    if (typeof last.content === 'string') last.content = [{ type: 'text', text: last.content }];
    const blk = last.content[last.content.length - 1];
    if (blk && !blk.cache_control) blk.cache_control = { type: 'ephemeral' };
  }

  // The per-session randomization plan sits after the cached system prompt, so the big
  // prompt stays cached across sessions while the plan stays constant within one session.
  // The system prompt (~12K tokens with the tools) is cached for 1 hour: learners often pause 5–60 minutes
  // between answers, and a 5-minute entry would be rewritten after every such pause. The conversation
  // tail keeps the cheaper 5-minute TTL (1-hour entries must come before 5-minute ones).
  const system = [{ type: 'text', text: systemPrompt(mode), cache_control: { type: 'ephemeral', ttl: '1h' } }];
  if (plan) system.push({ type: 'text', text: plan });

  const params = {
    model: s.model,
    max_tokens: s.maxTokens,
    system,
    tools: TOOLS,
    messages: msgs,
  };
  const thinking = thinkingParam(s.thinking);
  if (thinking) params.thinking = thinking;
  const effort = effortParam(s.thinking, s.model);
  if (effort) params.output_config = { effort };

  const stream = c.messages.stream(params);
  active.set(requestId, stream);
  // The button tool's `message` (the question, feedback, summaries) streams as partial JSON.
  stream.on('inputJson', (_partial, snapshot) => {
    const text = snapshot && typeof snapshot.message === 'string' ? snapshot.message : '';
    if (text && !e.sender.isDestroyed()) e.sender.send('chat:message', { requestId, text });
  });
  stream.on('text', (delta) => {
    if (!e.sender.isDestroyed()) e.sender.send('chat:delta', { requestId, delta });
  });
  try {
    const final = await stream.finalMessage();
    const cost = logUsage(final.usage, s, mode);
    // Persist any save_session_result calls here so history survives even if the UI is closed.
    for (const b of final.content) {
      if (b.type === 'tool_use' && b.name === 'save_session_result') {
        addHistory({ ...b.input, mode, model: s.model, cost: (costSoFar || 0) + cost, date: new Date().toISOString() });
      }
    }
    return { content: final.content, stop_reason: final.stop_reason, usage: final.usage, cost };
  } finally {
    active.delete(requestId);
  }
});

ipcMain.handle('chat:abort', (_e, requestId) => {
  const st = active.get(requestId);
  if (st) st.abort();
  return true;
});

// ---------- Sync (GitHub gist) ----------
// The renderer (sync.js) runs the merge; main only moves bytes and keeps the GitHub token.
// The token is stored encrypted in sync.json and never handed to the page. The API key is never synced.
const SYNC_HOSTS = new Set(['github.com', 'api.github.com', 'gist.githubusercontent.com']);
const syncFiles = () => ['history.json', 'questions.json', 'question-bank.json', ...EXAMS.map(lessonsFile)];
function syncToken() {
  const s = readJson('sync.json', {});
  if (s.tokenEnc && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(s.tokenEnc, 'base64'));
    } catch {
      return null;
    }
  }
  return s.tokenPlain || null;
}
function syncState() {
  const { tokenEnc, tokenPlain, ...rest } = readJson('sync.json', {});
  return { ...rest, connected: !!(tokenEnc || tokenPlain) };
}
ipcMain.handle('sync:get', () => syncState());
ipcMain.handle('sync:set', (_e, patch) => {
  const s = readJson('sync.json', {});
  for (const k of ['login', 'gistId', 'base', 'lastSync']) if (patch && patch[k] !== undefined) s[k] = patch[k];
  writeJson('sync.json', s);
  return syncState();
});
ipcMain.handle('sync:disconnect', () => {
  try {
    fs.unlinkSync(dataPath('sync.json'));
  } catch {}
  return syncState();
});
ipcMain.handle('sync:files', () => Object.fromEntries(syncFiles().map((f) => [f, readJson(f, null)]).filter(([, v]) => v != null)));
ipcMain.handle('sync:apply', (_e, files) => {
  for (const f of syncFiles()) if (files && files[f] !== undefined) writeJson(f, files[f]);
  return true;
});
ipcMain.handle('backup:export', async (_e, payload = {}) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'Export study progress backup',
    defaultPath: `cert-coach-pro-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'Study backup', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return null;
  const data = {
    format: 'claude-cert-coach-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    files: payload.files || {},
    store: payload.store || {},
  };
  fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
  return { file: res.filePath };
});
ipcMain.handle('backup:import', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Import study progress backup',
    properties: ['openFile'],
    filters: [{ name: 'Study backup', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths.length) return null;
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || (raw.format !== 'claude-cert-coach-backup' && raw.format !== 'cert-coach-pro-backup') || typeof raw.files !== 'object' || typeof raw.store !== 'object') {
    throw new Error('That file is not a Cert Coach Pro study backup.');
  }
  for (const f of syncFiles()) if (raw.files[f] !== undefined) writeJson(f, raw.files[f]);
  return { store: raw.store, exportedAt: raw.exportedAt };
});
ipcMain.handle('sync:fetch', async (_e, { method = 'GET', url, body, auth }) => {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !SYNC_HOSTS.has(u.hostname)) throw new Error('Blocked host.');
  const headers = { Accept: 'application/json', 'User-Agent': 'claude-cert-coach' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const t = syncToken();
    if (!t) throw new Error('Not connected to GitHub.');
    headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {}
  // Device flow: keep the token here, give the page only "connected".
  if (data && typeof data === 'object' && data.access_token) {
    const s = readJson('sync.json', {});
    if (safeStorage.isEncryptionAvailable()) {
      s.tokenEnc = safeStorage.encryptString(data.access_token).toString('base64');
      delete s.tokenPlain;
    } else {
      s.tokenPlain = data.access_token;
    }
    writeJson('sync.json', s);
    data = { connected: true };
  }
  return { status: res.status, data };
});

// ---------- Offline Neural TTS (Piper + OS fallback) ----------
ipcMain.handle('tts:status', () => ttsEngine.getStatus());
ipcMain.handle('tts:install', () => ttsEngine.installNeural());
ipcMain.handle('tts:synthesize', (_e, { text, speed }) => ttsEngine.synthesizeNeural(text, speed));
ipcMain.handle('tts:fallback', (_e, { text, speed }) => ttsEngine.synthesizeFallback(text, speed));
