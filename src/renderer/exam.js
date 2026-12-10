/* Cert Coach Pro — Pearson VUE / OnVUE Mock Exam Simulator (Desktop & Live Web App)
 * Pre-exam check-in gate, full-screen chrome-less focus mode, split-pane Case-Study Scenario Briefs
 * grouped by scenario block, radio vs. checkbox options + Incomplete (1/2) status, Stem Highlighter,
 * Digital Whiteboard, Hide Timer, Contrast Schemes, 60+10 Pilot Psychometric Scoring & Score Report.
 * Loaded after app.js and bank.js and uses their globals. */
'use strict';

const EXAM_SCENARIOS = 4;
const PV_SCHEMES = ['light', 'dark', 'yellow'];
const PV_SCHEME_LABELS = { light: 'Standard Light', dark: 'White on Black', yellow: 'Yellow on Black' };
const examCount = () => (CERT && CERT.items) || 60;
const examMinutes = () => (CERT && CERT.minutes) || 120;
const examKey = () => (!CERT || CERT.id === 'CCAR-F' ? 'examState' : `examState:${CERT.id}`);
let exam = null;
let examTick = 0;

const examActive = () => !!exam && !exam.submitted;
const examClockRunning = () => examActive() && exam.clockStarted !== false && !exam.pausedAt;
const examPool = () => {
  const c = examCount();
  if (bank.items.length >= c) return bank.items;
  const seen = new Set(bank.items.map((it) => it.id));
  const cur = typeof curriculumItems === 'function' ? curriculumItems().filter((it) => !seen.has(it.id)) : [];
  return [...bank.items, ...cur];
};
const examItem = (i) => (typeof findOfflineItem === 'function' ? findOfflineItem(exam.ids[i]) : bank.items.find((it) => it.id === exam.ids[i]));

function syncExamShellLock() {
  const locked = activeScreen === 'exam' && !!exam && !exam.submitted;
  document.documentElement.classList.toggle('pearson-exam-active', locked);
  if (locked && document.getElementById('listenBar')) {
    document.getElementById('listenBar').hidden = true;
  }
}

function getScenarioMap() {
  const src =
    typeof learn !== 'undefined' && Array.isArray(learn.scenarios) && learn.scenarios.length
      ? learn.scenarios
      : (CERT && Array.isArray(CERT.scenarios) ? CERT.scenarios : []);
  const m = new Map();
  for (const s of src) {
    if (s && s.name && s.text) m.set(s.name, s);
  }
  return m;
}

function itemStatus(idx) {
  const it = examItem(idx);
  const a = (exam && exam.answers && exam.answers[idx]) || [];
  if (!a.length) return 'unanswered';
  if (it && it.format === 'select_two' && a.length < 2) return 'incomplete';
  return 'answered';
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightHTML(safeHtml, phrases) {
  if (!phrases || !phrases.length || !safeHtml) return safeHtml;
  const parts = String(safeHtml).split(/(<[^>]+>)/g);
  for (const phrase of phrases) {
    const clean = String(phrase || '').trim();
    if (clean.length < 3) continue;
    const re = new RegExp(escapeRegExp(esc(clean)), 'gi');
    for (let k = 0; k < parts.length; k += 2) {
      parts[k] = parts[k].replace(re, (m) => `<mark class="pv-mark">${m}</mark>`);
    }
  }
  return parts.join('');
}

function saveExam() {
  try {
    if (exam && !exam.submitted) localStorage.setItem(examKey(), JSON.stringify(exam));
    else localStorage.removeItem(examKey());
  } catch {}
}
function savedExam() {
  try {
    return JSON.parse(localStorage.getItem(examKey()) || 'null');
  } catch {
    return null;
  }
}

// Picks examCount() questions across domains, groups items contiguously by scenario block,
// and assigns unscored pilot indices when CERT.scoredItems < total items (e.g. 60 of 70).
function buildExam() {
  const pool = examPool();
  const scenMap = getScenarioMap();
  const useDrawnSubset = SCENARIOS.length > EXAM_SCENARIOS;
  const drawnScenarios = useDrawnSubset ? shuffle(SCENARIOS).slice(0, EXAM_SCENARIOS) : [];
  const stats = bankStats();
  const rank = (it) => (it.fromCurriculum ? 0.5 : 0) + (it.difficulty === 'Diabolical' ? 2 : 0) + (stats[it.id] ? 1 : 0) + Math.random();
  const count = examCount();
  const targets = apportion(count, DOMAIN_WEIGHT);
  const pickedSet = new Set();
  const pickedItems = [];
  let borrowed = 0;

  for (const [d, n] of Object.entries(targets)) {
    const inDomain = pool.filter((it) => it.task_statement[0] === d && !pickedSet.has(it.id));
    let ordered;
    if (!drawnScenarios.length) {
      ordered = inDomain.sort((a, b) => rank(a) - rank(b));
    } else {
      const own = inDomain.filter((it) => drawnScenarios.includes(it.scenario)).sort((a, b) => rank(a) - rank(b));
      const other = inDomain.filter((it) => !drawnScenarios.includes(it.scenario)).sort((a, b) => rank(a) - rank(b));
      if (own.length < n) borrowed += Math.min(other.length, n - own.length);
      ordered = [...own, ...other];
    }
    for (const it of ordered.slice(0, n)) {
      if (!pickedSet.has(it.id)) {
        pickedSet.add(it.id);
        pickedItems.push(it);
      }
    }
  }
  if (pickedItems.length < count) {
    for (const it of pool.filter((x) => !pickedSet.has(x.id)).sort((a, b) => rank(a) - rank(b))) {
      if (pickedItems.length >= count) break;
      pickedSet.add(it.id);
      pickedItems.push(it);
    }
  }

  // Group items contiguously by matching Scenario Brief so all questions in a case study stay together.
  const groups = new Map();
  const standalone = [];
  for (const it of pickedItems) {
    if (it.scenario && scenMap.has(it.scenario)) {
      if (!groups.has(it.scenario)) groups.set(it.scenario, []);
      groups.get(it.scenario).push(it);
    } else {
      standalone.push(it);
    }
  }
  const groupKeys = drawnScenarios.length
    ? [...drawnScenarios.filter((n) => groups.has(n)), ...[...groups.keys()].filter((k) => !drawnScenarios.includes(k))]
    : shuffle([...groups.keys()]);
  const orderedItems = [];
  for (const key of groupKeys) {
    orderedItems.push(...shuffle(groups.get(key)));
  }
  orderedItems.push(...shuffle(standalone));

  // Designate 10 unscored pilot items proportionally by domain on 70-item exams.
  const unscored = [];
  const scoredTarget = CERT && CERT.scoredItems && CERT.scoredItems < orderedItems.length ? CERT.scoredItems : orderedItems.length;
  const pilotNeed = orderedItems.length - scoredTarget;
  if (pilotNeed > 0) {
    const pilotTargets = apportion(pilotNeed, DOMAIN_WEIGHT);
    const chosen = new Set();
    for (const [d, pn] of Object.entries(pilotTargets)) {
      const domIdxs = shuffle(orderedItems.map((it, idx) => (it.task_statement[0] === d ? idx : -1)).filter((x) => x >= 0));
      for (const idx of domIdxs.slice(0, pn)) chosen.add(idx);
    }
    if (chosen.size < pilotNeed) {
      for (const idx of shuffle(orderedItems.map((_, k) => k))) {
        if (chosen.size >= pilotNeed) break;
        chosen.add(idx);
      }
    }
    unscored.push(...[...chosen].sort((a, b) => a - b));
  }

  const activeScenarios = groupKeys;
  return { ids: orderedItems.map((it) => it.id), scenarios: activeScenarios, unscored, borrowed };
}

async function startExam() {
  if (!bank.items.length) await refreshBank();
  if (typeof loadLearn === 'function') await loadLearn();
  const count = examCount();
  const pool = examPool();
  if (pool.length < count) return toast(`The exam needs ${count} questions; ${pool.length} available.`);
  if (examActive() || savedExam()) {
    if (!confirm('You already have an exam in progress. Discard it and start a new one?')) return resumeExam();
  }
  if (chat.mode) {
    if (!chat.offline && !confirm(`End the current session (“${chat.title}”) and start the exam?`)) return;
    if (chat.running) await ipc.abort(chat.requestId);
    await endChat();
  }
  if (window.CertListen && typeof window.CertListen.stop === 'function') window.CertListen.stop();
  const { ids, scenarios, unscored, borrowed } = buildExam();
  const now = Date.now();
  exam = {
    id: `x${now}`,
    startedAt: now,
    deadline: now + examMinutes() * 60e3,
    clockStarted: false,
    pausedAt: null,
    scenarios,
    unscored,
    ids,
    answers: {},
    flags: [],
    strikes: {},
    highlights: {},
    whiteboard: '',
    whiteboardOpen: false,
    hideTimer: false,
    pvScheme: 'light',
    strikeMode: false,
    navOpen: false,
    palFilter: 'all',
    revFilter: 'all',
    spent: {},
    current: 0,
    view: 'intro',
    visitAt: now,
    borrowed,
  };
  saveExam();
  qCache = await ipc.listQuestions();
  show('exam');
}

function resumeExam() {
  if (!exam) exam = savedExam();
  if (!exam) return;
  if (exam.clockStarted === undefined) exam.clockStarted = true;
  if (!exam.highlights) exam.highlights = {};
  if (!exam.unscored) exam.unscored = [];
  if (exam.whiteboard === undefined) exam.whiteboard = '';
  if (!exam.pvScheme) exam.pvScheme = 'light';
  exam.navOpen = false;
  exam.visitAt = Date.now();
  if (exam.clockStarted && !exam.pausedAt && Date.now() >= exam.deadline) return submitExam(true);
  if (window.CertListen && typeof window.CertListen.stop === 'function') window.CertListen.stop();
  show('exam');
}

function discardExam() {
  if (!confirm('Discard the exam in progress? Nothing from it is saved.')) return;
  exam = null;
  saveExam();
  syncExamShellLock();
  show('home');
}

function leaveQuestion() {
  if (!exam || exam.view !== 'question' || exam.clockStarted === false || exam.pausedAt) return;
  const i = exam.current;
  exam.spent[i] = (exam.spent[i] || 0) + Math.max(0, Date.now() - (exam.visitAt || Date.now()));
  exam.visitAt = Date.now();
}

function goTo(i, view = 'question') {
  leaveQuestion();
  exam.current = Math.max(0, Math.min(exam.ids.length - 1, i));
  exam.view = view;
  exam.navOpen = false;
  exam.visitAt = Date.now();
  saveExam();
  renderExam();
}

const remaining = () => {
  if (!exam) return 0;
  if (exam.clockStarted === false) return examMinutes() * 60e3;
  return Math.max(0, exam.deadline - (exam.pausedAt || Date.now()));
};

function hms(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function pauseExam() {
  if (!examActive() || exam.pausedAt || exam.clockStarted === false) return;
  leaveQuestion();
  exam.pausedAt = Date.now();
  exam.navOpen = false;
  saveExam();
  renderExam();
}
function unpauseExam() {
  if (!examActive() || !exam.pausedAt) return;
  exam.deadline += Date.now() - exam.pausedAt;
  exam.pausedAt = null;
  exam.visitAt = Date.now();
  saveExam();
  renderExam();
}

function renderExamHead() {
  const n = exam.ids.length;
  const left = remaining();
  const forceShowTimer = left < 5 * 60e3;
  const hideTime = exam.hideTimer && !forceShowTimer && exam.clockStarted !== false && !exam.pausedAt;
  const timerHtml =
    exam.clockStarted === false
      ? `<span class="xh-timer" title="Timer starts when you click Begin Timed Exam">⏱ ${hms(left)}</span>`
      : exam.pausedAt
        ? `<span class="xh-timer low">⏸ PAUSED · ${hms(left)}</span>`
        : `${hideTime ? '<span class="xh-timer muted">⏱ Timer hidden</span>' : `<span class="xh-timer ${left < 10 * 60e3 ? 'low' : ''}">⏱ Time Remaining: ${hms(left)}</span>`}<button type="button" class="pv-head-link" data-x="toggle-timer">${exam.hideTimer ? 'Show Timer' : 'Hide Timer'}</button>`;

  $('#examHead').innerHTML = `<div class="pv-head-left">
      <button type="button" class="pv-head-btn" data-x="exit" title="Save state and exit back to study workspace">← Save &amp; Exit</button>
      <div class="pv-exam-title"><b>${esc(CERT.id)} · Claude Certified ${esc(CERT.name)}</b><span>Pearson VUE / OnVUE Mock Delivery</span></div>
    </div>
    <div class="xh-meta">
      ${timerHtml}
      ${exam.clockStarted !== false ? `<span class="pv-qcount">Question <b>${exam.current + 1}</b> of <b>${n}</b></span>` : ''}
    </div>`;
}

function renderExamIntro() {
  const n = exam.ids.length;
  const scored = CERT && CERT.scoredItems && CERT.scoredItems < n ? CERT.scoredItems : n;
  const pilot = n - scored;
  const scenMap = getScenarioMap();
  const scenList = (exam.scenarios || []).filter((s) => scenMap.has(s));

  $('#examBody').innerHTML = `<div class="pv-intro-wrap">
    <div class="pv-intro-card">
      <div class="pv-intro-eyebrow">Pearson VUE / OnVUE Proctored Exam Simulation</div>
      <h1>Claude Certified ${esc(CERT.name)} (${esc(CERT.id)})</h1>
      <p class="muted">Review the exam rules and interface controls below. Your <b>${examMinutes()}-minute</b> timer starts only when you click <b>Begin Timed Exam</b>.</p>

      <div class="pv-facts-grid">
        <div><span>Total Items</span><b>${n}${pilot ? ` (${scored} scored + ${pilot} pretest)` : ' (all scored)'}</b></div>
        <div><span>Time Limit</span><b>${examMinutes()} minutes</b></div>
        <div><span>Passing Score</span><b>720 / 1,000 scaled</b></div>
        <div><span>Guessing Rule</span><b>Closed-book · No penalty</b></div>
      </div>

      ${
        scenList.length
          ? `<div class="pv-intro-box"><b>Active Case-Study Scenario Blocks (${scenList.length})</b><p class="tiny muted">Related scenario items are grouped together with a split-pane Case-Study Brief alongside the questions.</p><ul>${scenList.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
          : ''
      }

      <div class="pv-intro-box">
        <b>Simulated Exam Controls</b>
        <ul class="pv-rules-list">
          <li><b>Radio (○) vs. Checkboxes (☐):</b> Multi-response items specify <i>Select TWO</i>. Answering 1 of 2 is marked <b>Incomplete</b> in Navigator &amp; Review.</li>
          <li><b>Tools:</b> Flag for Review (<kbd>F</kbd>), Stem Highlighter (<kbd>H</kbd>), Option Strikethrough (<kbd>Shift+A–D</kbd> or right-click), Digital Whiteboard (<kbd>W</kbd>), and High-Contrast Schemes.</li>
          <li><b>Focus Lock:</b> App sidebars and Audio Tutor stay hidden during the exam, matching OnVUE's closed-book window.</li>
        </ul>
      </div>

      <div class="pv-intro-foot">
        <button type="button" class="secondary" data-x="exit">← Save &amp; Exit</button>
        <button type="button" class="primary big" data-x="begin">Begin Timed Exam (${examMinutes()}:00) →</button>
      </div>
    </div>
  </div>`;
}

function pvOptionsHTML(item, sel, struck) {
  const two = item.format === 'select_two';
  const directive = two
    ? `<div class="pv-directive two">Multiple-Response Item — Select <b>TWO</b> options (${sel.length} of 2 selected). Partial credit is not awarded.</div>`
    : `<div class="pv-directive">Single-Choice Item — Select <b>ONE</b> option.</div>`;
  const rows = LETTERS.map((l) => {
    const isSel = sel.includes(l);
    const glyph = two ? (isSel ? '☑' : '☐') : isSel ? '●' : '○';
    return `<button type="button" class="q-opt pv-opt${isSel ? ' sel' : ''}${struck.includes(l) ? ' eliminated' : ''}" data-letter="${l}">
      <span class="pv-glyph ${two ? 'box' : 'rad'}" aria-hidden="true">${glyph}</span>
      <span class="q-letter">${l}.</span>
      <span class="q-text">${inline(item.options[l])}</span>
      <span class="q-strike" data-strike="${l}" title="Cross out option (right-click or Shift+${l})">✕</span>
    </button>`;
  }).join('');
  return `${directive}<div class="q-opts">${rows}</div>`;
}

function renderNavigatorModal() {
  const n = exam.ids.length;
  const pf = exam.palFilter || 'all';
  let answeredN = 0;
  let incompleteN = 0;
  let unansweredN = 0;
  for (let k = 0; k < n; k++) {
    const st = itemStatus(k);
    if (st === 'answered') answeredN++;
    else if (st === 'incomplete') incompleteN++;
    else unansweredN++;
  }
  const tiles = exam.ids
    .map((_, k) => {
      const st = itemStatus(k);
      const fl = exam.flags.includes(k);
      if (pf === 'unanswered' && st !== 'unanswered') return '';
      if (pf === 'incomplete' && st !== 'incomplete') return '';
      if (pf === 'flagged' && !fl) return '';
      const cls = st === 'answered' ? 'ans' : st === 'incomplete' ? 'inc' : 'empty';
      return `<button type="button" class="pal ${cls}${fl ? ' flag' : ''}${k === exam.current ? ' cur' : ''}" data-go-q="${k}" title="Question ${k + 1} · ${st}">${k + 1}</button>`;
    })
    .join('');

  return `<div class="pv-nav-backdrop" data-x="close-nav">
    <div class="pv-nav-modal" role="dialog" aria-label="Question Navigator">
      <div class="pv-nav-head">
        <div><b>Question Navigator</b><span class="muted tiny"> ${answeredN} answered · ${incompleteN} incomplete · ${unansweredN} unanswered · ${exam.flags.length} flagged</span></div>
        <button type="button" class="ghost small-btn" data-x="close-nav">Close</button>
      </div>
      <div class="pal-tabs">
        <button type="button" class="ghost small-btn${pf === 'all' ? ' on' : ''}" data-palf="all">All (${n})</button>
        <button type="button" class="ghost small-btn${pf === 'unanswered' ? ' on' : ''}" data-palf="unanswered">Unanswered (${unansweredN})</button>
        <button type="button" class="ghost small-btn${pf === 'incomplete' ? ' on' : ''}" data-palf="incomplete">Incomplete (${incompleteN})</button>
        <button type="button" class="ghost small-btn${pf === 'flagged' ? ' on' : ''}" data-palf="flagged">⚑ Flagged (${exam.flags.length})</button>
      </div>
      <div class="palette pv-nav-grid">${tiles || '<span class="muted tiny">No items match this filter.</span>'}</div>
      <div class="legend small muted">
        <span><i class="pal ans"></i>Answered</span>
        <span><i class="pal inc"></i>Incomplete (1/2)</span>
        <span><i class="pal"></i>Unanswered</span>
        <span><i class="pal flag"></i>Flagged</span>
      </div>
    </div>
  </div>`;
}

function renderExam() {
  if (!exam) return;
  syncExamShellLock();
  if (exam.submitted) return;
  const screenEl = $('#screen-exam');
  if (screenEl) screenEl.dataset.pvScheme = exam.pvScheme || 'light';
  renderExamHead();

  if (exam.clockStarted === false || exam.view === 'intro') {
    return renderExamIntro();
  }
  if (exam.pausedAt) {
    $('#examBody').innerHTML = `<div class="pv-paused-wrap"><div class="card x-paused">
      <div class="eyebrow">⏸ Exam Clock Paused</div>
      <h2>Timer frozen at ${hms(remaining())}</h2>
      <p class="muted">All exam questions and scenario briefs stay hidden while paused. Press <kbd>P</kbd> or click Resume to continue.</p>
      <div class="row center gap10">
        <button type="button" class="secondary" data-x="exit">Save &amp; Exit</button>
        <button type="button" class="primary big" data-x="unpause">▶ Resume Exam</button>
      </div>
    </div></div>`;
    return;
  }
  if (exam.view === 'review') return renderExamReview();

  const i = exam.current;
  const n = exam.ids.length;
  const item = examItem(i);
  if (!item) return;
  const sel = exam.answers[i] || [];
  const struck = (exam.strikes && exam.strikes[i]) || [];
  const hlPhrases = (exam.highlights && exam.highlights[i]) || [];
  const two = item.format === 'select_two';
  const flagged = exam.flags.includes(i);
  const scenMap = getScenarioMap();
  const scenObj = item.scenario ? scenMap.get(item.scenario) : null;

  // Separate optional scenario setup context from question stem when delimited by \n\n.
  const paraIdx = item.question.indexOf('\n\n');
  let setupContext = '';
  let coreStem = item.question;
  if (paraIdx > 0) {
    setupContext = item.question.slice(0, paraIdx).trim();
    coreStem = item.question.slice(paraIdx + 2).trim();
  }

  // Determine contiguous block bounds for split-pane Scenario Brief header.
  let blockStart = i;
  let blockEnd = i;
  let scenIndexLabel = '';
  if (scenObj) {
    while (blockStart > 0 && (examItem(blockStart - 1) || {}).scenario === scenObj.name) blockStart--;
    while (blockEnd < n - 1 && (examItem(blockEnd + 1) || {}).scenario === scenObj.name) blockEnd++;
    const seenGroups = [];
    for (let k = 0; k <= i; k++) {
      const sc = (examItem(k) || {}).scenario;
      if (sc && scenMap.has(sc) && seenGroups[seenGroups.length - 1] !== sc) seenGroups.push(sc);
    }
    const allGroups = [];
    for (let k = 0; k < n; k++) {
      const sc = (examItem(k) || {}).scenario;
      if (sc && scenMap.has(sc) && allGroups[allGroups.length - 1] !== sc) allGroups.push(sc);
    }
    scenIndexLabel = `Scenario ${seenGroups.length} of ${allGroups.length} · Items ${blockStart + 1}–${blockEnd + 1}`;
  }

  const showSplitBrief = Boolean(scenObj) || (!scenObj && setupContext.length >= 120);
  const briefTitle = scenObj ? scenObj.name : item.scenario || 'Scenario Brief';
  const briefText = scenObj ? scenObj.text : setupContext;
  const extraCtxHtml = scenObj && setupContext ? `<div class="pv-inline-ctx"><b>Situation Context</b><p>${highlightHTML(inline(setupContext), hlPhrases)}</p></div>` : '';
  const questionHtml = highlightHTML(inline(showSplitBrief ? (scenObj ? coreStem : coreStem) : item.question), hlPhrases);

  let answeredN = 0;
  let incompleteN = 0;
  for (let k = 0; k < n; k++) {
    const st = itemStatus(k);
    if (st === 'answered') answeredN++;
    else if (st === 'incomplete') incompleteN++;
  }

  const subToolbar = `<div class="pv-subbar">
    <div class="pv-sub-group">
      <button type="button" class="pv-tool-btn${flagged ? ' on' : ''}" data-x="flag" title="Flag for review (F)">${flagged ? '⚑ Flagged' : '⚐ Flag for Review'}</button>
      <button type="button" class="pv-tool-btn" data-x="highlight" title="Select text in stem or brief, then click Highlight (H)">🖍 Highlight Selection</button>
      ${hlPhrases.length ? `<button type="button" class="pv-tool-btn" data-x="clear-hl" title="Remove highlights on this item">Clear Highlights (${hlPhrases.length})</button>` : ''}
      <button type="button" class="pv-tool-btn${exam.strikeMode ? ' on' : ''}" data-x="strike-mode" title="Toggle click-to-strikethrough mode on options (or right-click / Shift+A–D)">ab̶ Strikethrough${exam.strikeMode ? ' ON' : ''}</button>
      <button type="button" class="pv-tool-btn${exam.whiteboardOpen ? ' on' : ''}" data-x="whiteboard" title="Toggle Digital Whiteboard scratchpad (W)">📝 Whiteboard</button>
    </div>
    <div class="pv-sub-group">
      <button type="button" class="pv-tool-btn" data-x="scheme" title="Cycle Pearson VUE contrast color scheme">◐ ${esc(PV_SCHEME_LABELS[exam.pvScheme || 'light'])}</button>
      <button type="button" class="pv-tool-btn" data-x="pause" title="Pause exam clock (P)">⏸ Pause</button>
    </div>
  </div>`;

  const briefPane = showSplitBrief
    ? `<aside class="pv-brief-pane">
        <div class="pv-brief-head"><span class="pv-brief-tag">CASE STUDY / SCENARIO BRIEF</span>${scenIndexLabel ? `<span class="muted tiny">${esc(scenIndexLabel)}</span>` : ''}</div>
        <h3>${esc(briefTitle)}</h3>
        <div class="pv-brief-body">${highlightHTML(inline(briefText), hlPhrases)}</div>
      </aside>`
    : '';

  const whiteboardDrawer = exam.whiteboardOpen
    ? `<aside class="pv-whiteboard">
        <div class="pv-wb-head">
          <b>📝 OnVUE Digital Whiteboard</b>
          <div class="row gap6"><button type="button" class="ghost small-btn" data-x="wb-clear">Clear</button><button type="button" class="ghost small-btn" data-x="whiteboard">Hide</button></div>
        </div>
        <textarea id="pvWhiteboard" placeholder="Scratchpad: jot down domain constraints, JSON schema fields, token math, or eliminated choices. Saved across questions in this exam.">${esc(exam.whiteboard || '')}</textarea>
      </aside>`
    : '';

  $('#examBody').innerHTML = `${subToolbar}
    <div class="pv-main-area${exam.whiteboardOpen ? ' has-wb' : ''}">
      <div class="pv-workspace${showSplitBrief ? ' split' : ' single'}">
        ${briefPane}
        <section class="pv-q-pane">
          <div class="q-top">
            <span class="q-num">Question ${i + 1} of ${n}</span>
            ${two ? '<span class="chip two">Select TWO</span>' : ''}
            ${flagged ? '<span class="chip flag-chip">⚑ Flagged for review</span>' : ''}
          </div>
          ${extraCtxHtml}
          <div class="q-stem">${questionHtml}</div>
          ${pvOptionsHTML(item, sel, struck)}
          <div class="muted tiny pv-hint-row">Shortcuts: <kbd>A</kbd>–<kbd>D</kbd> answer · <kbd>Shift+A–D</kbd> or right-click strikethrough · <kbd>F</kbd> flag · <kbd>H</kbd> highlight selection · <kbd>W</kbd> whiteboard · <kbd>N</kbd> navigator · <kbd>←</kbd>/<kbd>→</kbd> step</div>
        </section>
      </div>
      ${whiteboardDrawer}
    </div>
    <footer class="pv-bottombar">
      <div class="row gap8 wrap">
        <button type="button" class="pv-bot-btn" data-x="navigator" title="Open Question Navigator grid (N)">☷ Navigator (${answeredN}/${n})</button>
        <button type="button" class="pv-bot-btn" data-x="review" title="Open Full Item Review table (R)">Review Screen</button>
        ${incompleteN > 0 ? `<span class="pv-inc-pill">${incompleteN} incomplete (1/2)</span>` : ''}
      </div>
      <div class="row gap8">
        <button type="button" class="pv-bot-btn" data-x="prev" ${i === 0 ? 'disabled' : ''}>← Previous</button>
        ${i === n - 1 ? '<button type="button" class="pv-bot-btn primary" data-x="review">Review &amp; Submit →</button>' : '<button type="button" class="pv-bot-btn primary" data-x="next">Next →</button>'}
      </div>
    </footer>
    ${exam.navOpen ? renderNavigatorModal() : ''}`;
}

function renderExamReview() {
  const n = exam.ids.length;
  let answeredN = 0;
  const incompleteList = [];
  const unansweredList = [];
  for (let k = 0; k < n; k++) {
    const st = itemStatus(k);
    if (st === 'answered') answeredN++;
    else if (st === 'incomplete') incompleteList.push(k);
    else unansweredList.push(k);
  }
  const rf = exam.revFilter || 'all';
  const rows = exam.ids
    .map((_, k) => {
      const it = examItem(k);
      const a = exam.answers[k] || [];
      const st = itemStatus(k);
      const fl = exam.flags.includes(k);
      if (rf === 'unanswered' && st !== 'unanswered') return '';
      if (rf === 'incomplete' && st !== 'incomplete') return '';
      if (rf === 'flagged' && !fl) return '';
      const stem = it.question.length > 115 ? `${it.question.slice(0, 112)}…` : it.question;
      const pill =
        st === 'answered'
          ? '<span class="pv-st ans">Answered</span>'
          : st === 'incomplete'
            ? '<span class="pv-st inc">Incomplete (1/2)</span>'
            : '<span class="pv-st empty">Unanswered</span>';
      return `<button type="button" class="x-row ${st}" data-go-q="${k}">
        <span class="r-num">${k + 1}</span>
        <span class="r-stem">${inline(stem)}</span>
        ${fl ? '<span class="chip flag-chip">⚑</span>' : ''}
        ${pill}
        <span class="x-ans">${a.length ? esc(a.join(' + ')) : '—'}</span>
      </button>`;
    })
    .join('');

  const firstPending = incompleteList.length ? incompleteList[0] : unansweredList[0];

  $('#examBody').innerHTML = `<div class="pv-review-scroll"><div class="x-review">
    <div class="card x-sum">
      <div class="card-h"><span class="h-ico t-purple">✓</span>Pearson VUE Item Review Screen</div>
      <div class="x-stats">
        <span><b>${answeredN}</b> answered</span>
        <span class="${incompleteList.length ? 'warn-text' : ''}"><b>${incompleteList.length}</b> incomplete</span>
        <span class="${unansweredList.length ? 'warn-text' : ''}"><b>${unansweredList.length}</b> unanswered</span>
        <span><b>${exam.flags.length}</b> flagged</span>
        <span><b>${hms(remaining())}</b> remaining</span>
      </div>
      <p class="small muted">Both unanswered items and <i>Incomplete (1 of 2 selected)</i> multi-response items receive zero credit on submission. Click any row below to return to that question.</p>
      <div class="row wrap gap6">
        <button type="button" class="ghost small-btn${rf === 'all' ? ' on' : ''}" data-revf="all">All (${n})</button>
        <button type="button" class="ghost small-btn${rf === 'unanswered' ? ' on' : ''}" data-revf="unanswered">Unanswered (${unansweredList.length})</button>
        <button type="button" class="ghost small-btn${rf === 'incomplete' ? ' on' : ''}" data-revf="incomplete">Incomplete (${incompleteList.length})</button>
        <button type="button" class="ghost small-btn${rf === 'flagged' ? ' on' : ''}" data-revf="flagged">Flagged (${exam.flags.length})</button>
        ${exam.flags.length ? `<button type="button" class="secondary small-btn" data-go-q="${exam.flags[0]}">Review Flagged</button>` : ''}
        ${firstPending !== undefined ? `<button type="button" class="secondary small-btn" data-go-q="${firstPending}">First Incomplete/Empty</button>` : ''}
        <span class="rail-spacer"></span>
        <button type="button" class="secondary" data-x="back">← Back to Question</button>
        <button type="button" class="primary big" data-x="submit">End &amp; Submit Exam →</button>
      </div>
    </div>
    <div class="x-rows">${rows || '<p class="muted small">No questions match this filter.</p>'}</div>
  </div></div>`;
}

function toggleExamStrike(letter) {
  const i = exam.current;
  exam.strikes = exam.strikes || {};
  const list = (exam.strikes[i] || []).slice();
  const idx = list.indexOf(letter);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(letter);
  exam.strikes[i] = list;
  saveExam();
  renderExam();
}

function pickOption(letter) {
  const i = exam.current;
  const item = examItem(i);
  if (exam.strikeMode) return toggleExamStrike(letter);
  let sel = (exam.answers[i] || []).slice();
  if (item.format === 'select_two') {
    sel = sel.includes(letter) ? sel.filter((l) => l !== letter) : [...sel, letter];
    if (sel.length > 2) sel.shift();
  } else sel = sel.includes(letter) ? [] : [letter];
  exam.answers[i] = sel.sort();
  saveExam();
  renderExam();
}

function applyStemHighlight() {
  const selObj = window.getSelection ? window.getSelection() : null;
  const txt = selObj ? selObj.toString().replace(/\s+/g, ' ').trim() : '';
  if (!txt || txt.length < 3) {
    return toast('Select at least 3 characters inside the question or scenario brief first.');
  }
  const clipped = txt.slice(0, 140);
  const i = exam.current;
  exam.highlights = exam.highlights || {};
  const list = (exam.highlights[i] || []).slice();
  if (!list.includes(clipped)) {
    if (list.length >= 8) list.shift();
    list.push(clipped);
    exam.highlights[i] = list;
    saveExam();
  }
  if (selObj && selObj.removeAllRanges) selObj.removeAllRanges();
  renderExam();
}

// Scores the exam (using 60 scored items when 10 pilot pretest items are active) and opens Candidate Score Report.
async function submitExam(auto) {
  if (!exam || exam.submitted) return;
  if (!auto) {
    let unansweredN = 0;
    let incompleteN = 0;
    for (let k = 0; k < exam.ids.length; k++) {
      const st = itemStatus(k);
      if (st === 'unanswered') unansweredN++;
      else if (st === 'incomplete') incompleteN++;
    }
    const msg =
      unansweredN || incompleteN
        ? `You still have ${unansweredN} unanswered and ${incompleteN} incomplete (1 of 2 selected) item(s). Both receive zero credit. Submit final exam?`
        : 'Submit your completed exam and view your Pearson VUE Candidate Score Report?';
    if (!confirm(msg)) return;
  }
  leaveQuestion();
  exam.submitted = true;
  exam.navOpen = false;
  exam.whiteboardOpen = false;
  saveExam();
  syncExamShellLock();

  const end = Math.min(Date.now(), exam.deadline);
  const unscoredSet = new Set(exam.unscored || []);
  const results = [];
  for (let k = 0; k < exam.ids.length; k++) {
    const item = examItem(k);
    if (!item) continue;
    const sel = (exam.answers[k] || []).slice().sort();
    const rec = {
      id: `${item.id}~${exam.id}`,
      sessionId: exam.id,
      date: new Date(exam.startedAt).toISOString(),
      answeredAt: new Date(end).toISOString(),
      mode: 'practice',
      model: 'Offline bank',
      number: k + 1,
      task_statement: item.task_statement,
      domain: `D${item.task_statement[0]} ${DOMAIN_FULL[item.task_statement[0]]}`,
      scenario: item.scenario,
      difficulty: item.difficulty,
      format: item.format,
      concept: item.concept,
      why: item.why,
      correct: item.correct.slice().sort(),
      selected: sel.length ? sel : null,
      status: sel.length ? 'answered' : 'skipped',
      isCorrect: sel.length > 0 && sel.join() === item.correct.slice().sort().join(),
      isPilot: unscoredSet.has(k),
      seconds: Math.max(1, Math.round((exam.spent[k] || 0) / 1000)),
      bankId: item.id,
    };
    ipc.upsertQuestion(rec);
    qCache.push(rec);
    results.push({ rec, item, isPilot: rec.isPilot });
  }

  const scoredResults = unscoredSet.size ? results.filter((r) => !r.isPilot) : results;
  const pilotResults = results.filter((r) => r.isPilot);
  const scoredCorrect = scoredResults.filter((r) => r.rec.isCorrect).length;
  const scoredTotal = Math.max(1, scoredResults.length);
  const pilotCorrect = pilotResults.filter((r) => r.rec.isCorrect).length;
  const correct = results.filter((r) => r.rec.isCorrect).length;
  const scaledScore = Math.max(100, Math.min(1000, Math.round(100 + (scoredCorrect / scoredTotal) * 900)));
  const passed = scaledScore >= 720;

  const byDomain = DOMAINS.map((d) => {
    const rs = scoredResults.filter((r) => r.item.task_statement[0] === String(d));
    return { domain: `D${d} ${DOMAIN_NAMES[d]}`, asked: rs.length, correct: rs.filter((r) => r.rec.isCorrect).length };
  });
  const missed = [...new Set(results.filter((r) => !r.rec.isCorrect).map((r) => r.item.task_statement))];
  const entry = {
    kind: 'mock_exam',
    title: `Exam simulation (${results.length} questions${pilotResults.length ? ` · ${scoredResults.length} scored` : ''})`,
    correct: scoredCorrect,
    answered: scoredResults.length,
    rawCorrect: correct,
    rawTotal: results.length,
    scaledScore,
    passed,
    skipped: results.filter((r) => r.rec.status === 'skipped').length,
    by_domain: byDomain,
    missed_task_statements: missed,
    focus_next: missed.length ? `Study ${missed.slice(0, 6).join(', ')}` : '',
    model: 'Offline bank',
    cost: 0,
    date: new Date().toISOString(),
  };
  await ipc.addHistory(entry);
  if (typeof histCache !== 'undefined' && Array.isArray(histCache)) histCache.unshift({ exam: CERT && CERT.id, ...entry });
  renderExamResults(results, { correct, scoredCorrect, scoredTotal: scoredResults.length, pilotCorrect, pilotTotal: pilotResults.length, scaledScore, passed, byDomain, missed, usedMs: Math.max(0, end - exam.startedAt), auto });
}

function renderExamResults(results, meta, filter = 'all') {
  syncExamShellLock();
  const screenEl = $('#screen-exam');
  if (screenEl) screenEl.dataset.pvScheme = 'light';
  const { correct, scoredCorrect, scoredTotal, pilotCorrect, pilotTotal, scaledScore, passed, byDomain, missed, usedMs, auto } = meta;
  const scoredPct = scoredTotal ? Math.round((100 * scoredCorrect) / scoredTotal) : 0;
  const missedItems = results.filter((r) => !r.rec.isCorrect).map((r) => r.item);
  const flaggedSet = new Set(exam.flags || []);
  exam._lastRes = { results, meta };
  const shown =
    filter === 'missed'
      ? results.filter((r) => !r.rec.isCorrect)
      : filter === 'flagged'
        ? results.filter((_, idx) => flaggedSet.has(idx))
        : filter === 'pilot'
          ? results.filter((r) => r.isPilot)
          : results;
  const cutMarkerLeft = ((720 - 100) / 900) * 100;
  const scoreFillWidth = ((scaledScore - 100) / 900) * 100;

  $('#examHead').innerHTML = `<div class="pv-head-left">
      <div class="pv-exam-title"><b>Pearson VUE Candidate Score Report · ${esc(CERT.id)}</b><span>Claude Certified ${esc(CERT.name)}</span></div>
    </div>
    <div class="xh-meta">${missedItems.length ? `<button type="button" class="pv-head-btn" data-x="drill-missed">🔁 Drill ${missedItems.length} missed</button>` : ''}<button type="button" class="pv-head-btn" data-x="home">Back to Train</button><button type="button" class="pv-head-btn primary" data-x="again">New Exam</button></div>`;

  $('#examBody').innerHTML = `<div class="pv-review-scroll"><div class="x-results">
    ${auto ? '<div class="note">Time expired, so your exam was submitted automatically.</div>' : ''}
    <div class="result-card pv-report-card">
      <div class="rc-score ${passed ? 'ok' : 'bad'}">
        <b>${scaledScore}</b>
        <span>/ 1,000</span>
      </div>
      <div class="rc-body">
        <div class="row wrap gap8"><span class="pv-pass-pill ${passed ? 'pass' : 'fail'}">${passed ? 'PASS' : 'DID NOT PASS'}</span><div class="eyebrow">Candidate Score Report (Pass: 720)</div></div>
        <div class="pv-scale-track" title="Scaled score ${scaledScore} / 1000 (passing mark 720)">
          <div class="pv-scale-fill ${passed ? 'ok' : 'bad'}" style="width:${scoreFillWidth.toFixed(1)}%"></div>
          <div class="pv-cut-line" style="left:${cutMarkerLeft.toFixed(1)}%"><span>720 Pass</span></div>
        </div>
        <div class="small muted">Scored items: <b>${scoredCorrect}/${scoredTotal}</b> (${scoredPct}%)${pilotTotal ? ` · Unscored pretest items: <b>${pilotCorrect}/${pilotTotal}</b> · Total raw: ${correct}/${results.length}` : ''} · ⏱ ${clock(usedMs / 1000)} of ${examMinutes()}:00 used${exam.borrowed ? ` · ${exam.borrowed} item${exam.borrowed > 1 ? 's' : ''} balanced across scenarios` : ''}</div>
        <div class="doms">${byDomain
          .map((x) => `<div class="dom">${esc(x.domain)} · ${x.correct}/${x.asked} (${x.asked ? Math.round((100 * x.correct) / x.asked) : 0}%)<div class="bar"><i style="width:${x.asked ? (100 * x.correct) / x.asked : 0}%"></i></div></div>`)
          .join('')}</div>
        ${studyPlanHTML(results)}
        <div class="muted tiny">This report mirrors Pearson VUE's 100–1,000 scaled scoring (720 threshold)${pilotTotal ? ` and ${scoredTotal} scored + ${pilotTotal} unscored pretest split` : ''}.</div>
      </div>
    </div>
    <div class="row wrap x-rev-filters">
      <button type="button" class="ghost small-btn${filter === 'all' ? ' on' : ''}" data-xrev="all">All (${results.length})</button>
      <button type="button" class="ghost small-btn${filter === 'missed' ? ' on' : ''}" data-xrev="missed">Missed &amp; incomplete (${missedItems.length})</button>
      <button type="button" class="ghost small-btn${filter === 'flagged' ? ' on' : ''}" data-xrev="flagged">Flagged (${flaggedSet.size})</button>
      ${pilotTotal ? `<button type="button" class="ghost small-btn${filter === 'pilot' ? ' on' : ''}" data-xrev="pilot">Unscored pretest (${pilotTotal})</button>` : ''}
    </div>
    <div id="examReview"></div>
  </div></div>`;
  renderReview(shown, 0, $('#examReview'));
  if (filter === 'all') $('#examBody').scrollTop = 0;
}

// ---------- Events ----------
$('#examBody').addEventListener('input', (e) => {
  if (e.target && e.target.id === 'pvWhiteboard' && exam) {
    exam.whiteboard = e.target.value;
    saveExam();
  }
});

$('#examBody').addEventListener('contextmenu', (e) => {
  const opt = e.target.closest('.q-opt');
  if (!opt || !examClockRunning() || exam.view !== 'question') return;
  e.preventDefault();
  toggleExamStrike(opt.dataset.letter);
});

$('#screen-exam').addEventListener('click', (e) => {
  const st = e.target.closest('.q-strike');
  if (st && examClockRunning() && exam.view === 'question') {
    e.stopPropagation();
    return toggleExamStrike(st.dataset.strike);
  }
  if (e.target.classList && e.target.classList.contains('pv-nav-backdrop')) {
    exam.navOpen = false;
    return renderExam();
  }
  const b = e.target.closest('button');
  if (!b || b.disabled || !exam) return;
  if (b.dataset.study) {
    exam = null;
    syncExamShellLock();
    return openLesson(b.dataset.study);
  }
  if (b.dataset.palf) {
    exam.palFilter = b.dataset.palf;
    saveExam();
    return renderExam();
  }
  if (b.dataset.revf) {
    exam.revFilter = b.dataset.revf;
    return renderExamReview();
  }
  if (b.dataset.xrev && exam._lastRes) {
    return renderExamResults(exam._lastRes.results, exam._lastRes.meta, b.dataset.xrev);
  }
  if (b.dataset.goQ !== undefined) return goTo(Number(b.dataset.goQ));
  if (b.dataset.letter && !exam.submitted && examClockRunning() && exam.view === 'question') return pickOption(b.dataset.letter);
  const x = b.dataset.x;
  if (x === 'begin') {
    const t = Date.now();
    exam.clockStarted = true;
    exam.startedAt = t;
    exam.deadline = t + examMinutes() * 60e3;
    exam.visitAt = t;
    exam.view = 'question';
    saveExam();
    renderExam();
  } else if (x === 'exit') {
    leaveQuestion();
    exam.navOpen = false;
    saveExam();
    document.documentElement.classList.remove('pearson-exam-active');
    show('home');
  } else if (x === 'prev') goTo(exam.current - 1);
  else if (x === 'next') goTo(exam.current + 1);
  else if (x === 'review') goTo(exam.current, 'review');
  else if (x === 'back') goTo(exam.current);
  else if (x === 'pause') pauseExam();
  else if (x === 'unpause') unpauseExam();
  else if (x === 'submit') submitExam(false);
  else if (x === 'toggle-timer') {
    exam.hideTimer = !exam.hideTimer;
    saveExam();
    renderExamHead();
  } else if (x === 'navigator') {
    exam.navOpen = !exam.navOpen;
    renderExam();
  } else if (x === 'close-nav') {
    exam.navOpen = false;
    renderExam();
  } else if (x === 'highlight') applyStemHighlight();
  else if (x === 'clear-hl') {
    if (exam.highlights) delete exam.highlights[exam.current];
    saveExam();
    renderExam();
  } else if (x === 'strike-mode') {
    exam.strikeMode = !exam.strikeMode;
    saveExam();
    renderExam();
  } else if (x === 'whiteboard') {
    exam.whiteboardOpen = !exam.whiteboardOpen;
    saveExam();
    renderExam();
  } else if (x === 'wb-clear') {
    exam.whiteboard = '';
    saveExam();
    const ta = document.getElementById('pvWhiteboard');
    if (ta) ta.value = '';
  } else if (x === 'scheme') {
    const idx = PV_SCHEMES.indexOf(exam.pvScheme || 'light');
    exam.pvScheme = PV_SCHEMES[(idx + 1) % PV_SCHEMES.length];
    saveExam();
    renderExam();
  } else if (x === 'drill-missed' && exam._lastRes) {
    const missedItems = exam._lastRes.results.filter((r) => !r.rec.isCorrect).map((r) => r.item);
    exam = null;
    syncExamShellLock();
    if (missedItems.length) startBankSession({ length: String(missedItems.length), focus: 'retry', items: missedItems, level: 'adaptive', title: 'Exam missed items' });
  } else if (x === 'flag') {
    const i = exam.current;
    exam.flags = exam.flags.includes(i) ? exam.flags.filter((k) => k !== i) : [...exam.flags, i].sort((a, b2) => a - b2);
    saveExam();
    renderExam();
  } else if (x === 'home') {
    exam = null;
    syncExamShellLock();
    show('home');
  } else if (x === 'again') {
    exam = null;
    syncExamShellLock();
    startExam();
  }
});

document.addEventListener('keydown', (e) => {
  if (!examActive() || !$('#screen-exam').classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (exam.clockStarted === false) return;
  if (k === 'P') {
    exam.pausedAt ? unpauseExam() : pauseExam();
    return e.preventDefault();
  }
  if (exam.pausedAt) return;
  if (k === 'Escape' && exam.navOpen) {
    exam.navOpen = false;
    renderExam();
    return e.preventDefault();
  }
  if (k === 'R') {
    goTo(exam.current, exam.view === 'review' ? 'question' : 'review');
    return e.preventDefault();
  }
  if (k === 'N') {
    exam.navOpen = !exam.navOpen;
    renderExam();
    return e.preventDefault();
  }
  if (exam.view !== 'question') return;
  const l = LETTERS.includes(k) ? k : LETTERS['1234'.indexOf(k)];
  if (l && e.shiftKey) toggleExamStrike(l);
  else if (l) pickOption(l);
  else if (k === 'F') $('#examBody [data-x="flag"]').click();
  else if (k === 'H') applyStemHighlight();
  else if (k === 'W') $('#examBody [data-x="whiteboard"]').click();
  else if (k === 'ArrowRight' && exam.current < exam.ids.length - 1) goTo(exam.current + 1);
  else if (k === 'ArrowLeft' && exam.current > 0) goTo(exam.current - 1);
  else return;
  e.preventDefault();
});

// Countdown: refresh header every second only after clockStarted is true; submit automatically at 0:00.
setInterval(() => {
  if (!examClockRunning()) return;
  if (Date.now() >= exam.deadline) return submitExam(true);
  if ($('#screen-exam').classList.contains('active')) {
    const t = $('#examHead .xh-timer');
    const left = remaining();
    if (left < 5 * 60e3 && exam.hideTimer) {
      exam.hideTimer = false;
      renderExamHead();
      return;
    }
    if (t && !exam.hideTimer) {
      t.textContent = `⏱ Time Remaining: ${hms(left)}`;
      t.classList.toggle('low', left < 10 * 60e3);
    }
  }
}, 1000);

// Home banner for an exam left in progress (also after restarting the app).
function refreshExamBanner() {
  const s = examActive() ? exam : savedExam();
  const el = $('#examBanner');
  el.hidden = !s;
  if (!s) return;
  const left = s.clockStarted === false ? examMinutes() * 60e3 : Math.max(0, s.deadline - (s.pausedAt || Date.now()));
  const answered = Object.values(s.answers || {}).filter((a) => a && a.length).length;
  $('#examBannerText').textContent =
    s.clockStarted === false
      ? `Check-in ready · ${s.ids.length} items (${hms(left)} timer not started)`
      : s.pausedAt
        ? `${answered}/${s.ids.length} answered · paused with ${hms(left)} left`
        : left
          ? `${answered}/${s.ids.length} answered · ${hms(left)} left on the clock`
          : 'Time is up: open it to see your results';
}
$('#examResume').addEventListener('click', resumeExam);
$('#examDiscard').addEventListener('click', discardExam);
