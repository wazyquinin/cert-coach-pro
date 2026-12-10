/* Claude Cert Coach — Learn tab: full 5-step curriculum per certification.
 * Each lesson is a guided 5-step page: Learn (plain words, diagram, deep dive, myths, real-world story),
 * Example (code or prompt/workflow), Playground (exam scenario lab with mock runs), Revise (key points, rule, traps) and Quiz.
 * CCAR-F lives in data/learn.json + data/study/*.json; the other exams live in data/curricula/<examId>/ (loaded by main.js).
 * Also: ⚡ rule drill (spaced-repetition trap flashcards), 📅 exam-date countdown with a daily plan, and a
 * 🖨️ printable one-page cheat sheet. Uses globals from app.js and bank.js, and startExam() from exam.js
 * (loaded later, called only on click). */
'use strict';

const learn = { examId: null, lessons: [], glossary: [], primer: [], path: [], handsOn: [], facts: null, scenarios: [], inScope: [], outScope: [], loaded: false, view: 'overview', filter: '', navFilter: '', navMode: 'all', cramDom: '', fc: { deck: 'all', dom: '', dueOnly: false, queue: [], i: 0, shown: false }, step: 0, quiz: null, lab: null };
const DOMAIN_BLURB = {
  1: 'Agentic loops, coordinator–subagent orchestration, hooks, enforcement and session state.',
  2: 'Tool descriptions, structured MCP errors, tool distribution, tool_choice and MCP servers.',
  3: 'CLAUDE.md hierarchy, commands and skills, path rules, plan mode, iteration and CI/CD.',
  4: 'Explicit criteria, few-shot examples, structured output, validation loops and batch processing.',
  5: 'Long-context reliability, escalation, error propagation, human review and provenance.',
};
const DOMAIN_ICON = { 1: '🧭', 2: '🔧', 3: '⌨️', 4: '✍️', 5: '🛡️', 6: '🧩', 7: '🚀', 8: '📊' };
const STEPS = [
  ['learn', '📖', 'Learn'],
  ['example', '💻', 'Example'],
  ['play', '🧪', 'Playground'],
  ['revise', '📝', 'Revise'],
  ['quiz', '🎯', 'Quiz'],
];

// Small per-computer stores. Every access is guarded: storage can be unavailable.
function getStore(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v == null ? fallback : v;
  } catch {
    return fallback;
  }
}
function setStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
// Per-exam store key: keeps bare keys for CCAR-F (backward compatibility) and namespaces other exams by CERT.id.
const examStoreKey = (base) => (architect() ? base : `${base}:${CERT.id}`);
const readKey = () => examStoreKey('lessonsRead');
const readLessons = () => new Set(getStore(readKey(), []));
function setRead(id, on) {
  const s = readLessons();
  on ? s.add(id) : s.delete(id);
  setStore(readKey(), [...s]);
}
const quizScores = () => getStore(examStoreKey('quizScores'), {});
// Called by Reset history (app.js): clears curriculum progress, lesson notes and exam date for the active exam, keeping settings.
const LEARN_PROGRESS_KEYS = ['lessonsRead', 'lessonStep', 'quizScores', 'labScores', 'drillBoxes', 'flashBoxes', 'handsOn', 'lessonFlags', 'lastLesson', 'lessonNotes', 'examDate'];
function resetLearnProgress() {
  for (const k of LEARN_PROGRESS_KEYS) {
    try {
      localStorage.removeItem(examStoreKey(k));
    } catch {}
  }
  Object.assign(learn, { quiz: null, lab: null, drill: null, step: 0 });
}
const savedStep = (id) => getStore(examStoreKey('lessonStep'), {})[id] || 0;
function saveStep(id, i) {
  const m = getStore(examStoreKey('lessonStep'), {});
  m[id] = i;
  setStore(examStoreKey('lessonStep'), m);
}
// Lessons the learner flagged as confusing, and their own notes per lesson.
const lessonFlags = () => new Set(getStore(examStoreKey('lessonFlags'), []));
function toggleFlag(id) {
  const s = lessonFlags();
  s.has(id) ? s.delete(id) : s.add(id);
  setStore(examStoreKey('lessonFlags'), [...s]);
  return s.has(id);
}
const lessonNotes = () => getStore(examStoreKey('lessonNotes'), {});
const flagLabel = (on) => (on ? '⚑ Marked confusing' : '⚑ Mark as confusing');
const focusLabel = (on) => (on ? '☰ Show lesson list' : '⤢ Focus mode');
const quickLabel = (on) => (on ? '✓ Quick read' : 'Quick read');

const certCode = () => (CERT && CERT.id) || 'CCAR-F';
const certName = () => (CERT && CERT.name) || 'Architect – Foundations';

// Load shipped 5-step curriculum for the active certification; falls back to user-generated lessons if missing.
async function loadLearn() {
  const id = certCode();
  if (learn.loaded && learn.examId === id) return;
  termIndex = null;
  if (learn.examId && learn.examId !== id) {
    Object.assign(learn, { view: 'overview', quiz: null, lab: null, drill: null, cal: null, calOpen: false, prevDate: '' });
  }
  try {
    let r = await ipc.getLearn();
    if (!r || !(r.lessons || []).length) r = { lessons: await ipc.listLessons() };
    learn.lessons = r.lessons || [];
    learn.glossary = r.glossary || [];
    learn.primer = r.primer || [];
    learn.path = r.path || [];
    learn.handsOn = r.handsOn || [];
    learn.facts = r.facts || null;
    learn.scenarios = r.scenarios || [];
    learn.inScope = r.inScope || [];
    learn.outScope = r.outScope || [];
  } catch {}
  learn.examId = id;
  learn.loaded = true;
}

// Accuracy per task statement over the last 30 answers for it.
function taskStats() {
  const m = {};
  for (const q of doneQs(qCache)) (m[q.task_statement] = m[q.task_statement] || []).push(q.isCorrect ? 1 : 0);
  return Object.fromEntries(
    Object.entries(m).map(([t, a]) => {
      const r = a.slice(-30);
      return [t, { asked: a.length, pct: Math.round((100 * r.reduce((x, y) => x + y, 0)) / r.length) }];
    })
  );
}

const lessonById = (id) => learn.lessons.find((l) => l.id === id);

// "Start here": the Claude API basics every lesson assumes, plus how exam traps are built.
function primerHtml(open) {
  if (!learn.primer.length) return '';
  const items = learn.primer.map((p) => `<li><b>${esc(p.term)}</b>: ${inline(p.plain)}</li>`).join('');
  const label = certCode() === 'CCAO-F' ? 'New to Claude for work? Start here' : 'New to these core concepts? Start here';
  return `<details class="card primer"${open ? ' open' : ''}>
    <summary><b>${label}</b> <span class="muted small">${learn.primer.length} basics, 5 minutes</span></summary>
    <ul class="primer-list">${items}</ul></details>`;
}
const bankFor = (id) => {
  const seen = new Set();
  const custom = bank.items.filter((it) => it.task_statement === id && (seen.add(it.id), true));
  const cur = typeof curriculumItems === 'function' ? curriculumItems().filter((it) => it.task_statement === id && !seen.has(it.id)) : [];
  return [...custom, ...cur];
};
const taskName = (l) => (TASK_NAMES[l.id] || l.title).replace(/`/g, "");
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let lastLearnView = null;

function renderLearnSync(animateView = false) {
  const viewChanged = lastLearnView !== null && learn.view !== lastLearnView;
  renderLearnNav();
  if (learn.view === 'glossary') renderGlossary();
  else if (learn.view === 'drill') renderDrill();
  else if (learn.view === 'cards') renderFlashcards();
  else if (learn.view === 'cram') renderCram();
  else if (learn.view === 'handson') renderHandsOn();
  else if (lessonById(learn.view)) renderLesson(learn.view);
  else renderOverview();
  $('#screen-learn').classList.toggle('focus', !!lessonById(learn.view) && getStore('learnFocus', false));
  if (viewChanged && $('#learnMain')) $('#learnMain').scrollTop = 0;
  lastLearnView = learn.view;
  if (animateView && viewChanged && typeof animateEl === 'function') animateEl($('#learnMain > .lv'), 'stage-enter');
}

async function renderLearn(opts = {}) {
  const animateView = !!(opts && opts.animateView);
  if (learn.loaded && learn.examId === certCode()) {
    renderLearnSync(animateView);
    if (typeof examDataReady === 'undefined' || !examDataReady) {
      qCache = await ipc.listQuestions();
      if (!bank.items.length) await refreshBank();
      renderLearnNav();
    } else {
      ipc.listQuestions().then((qs) => {
        const prevLen = qCache.length;
        qCache = qs;
        if (qs.length !== prevLen && $('#screen-learn')?.classList.contains('active')) renderLearnNav();
      });
    }
    return;
  }
  await loadLearn();
  qCache = await ipc.listQuestions();
  if (!bank.items.length) await refreshBank();
  renderLearnSync(animateView);
}

const SEARCH_SVG = '<svg class="search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const LN_ICONS = {
  overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  drill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 6V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2"/></svg>',
  cram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
  handson: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  glossary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 11h6"/></svg>',
};

function lnTopBtn(view, label, badge = '', tip = '') {
  return `<button class="ln-top${learn.view === view ? ' active' : ''}" data-view="${esc(view)}" title="${esc(tip || label)}"><span class="ln-ico" aria-hidden="true">${LN_ICONS[view] || LN_ICONS.overview}</span><span class="ln-lbl">${esc(label)}</span>${badge}</button>`;
}

function learnNavDomainsHtml() {
  const read = readLessons();
  const flags = lessonFlags();
  const notes = lessonNotes();
  const stats = taskStats();
  const qs = quizScores();
  const qf = (learn.navFilter || '').trim().toLowerCase();
  const mode = learn.navMode || 'all';
  const doms = DOMAINS
    .map((d) => {
      const allLs = learn.lessons.filter((l) => l.domain === d);
      const r = allLs.filter((l) => read.has(l.id)).length;
      const ls = allLs.filter((l) => {
        if (mode === 'unread' && read.has(l.id)) return false;
        if (mode === 'flagged' && !flags.has(l.id)) return false;
        if (mode === 'notes' && !notes[l.id]) return false;
        if (qf && !`${l.id} ${taskName(l)} ${l.summary || ''} ${l.rule || ''}`.toLowerCase().includes(qf)) return false;
        return true;
      });
      if ((qf || mode !== 'all') && !ls.length) return '';
      const items = ls
        .map((l) => {
          const s = stats[l.id];
          const q = qs[l.id];
          return `<button class="ln-item${read.has(l.id) ? ' read' : ''}${learn.view === l.id ? ' active' : ''}" data-lesson="${esc(l.id)}">
            <span class="ln-check">${read.has(l.id) ? '✓' : ''}</span><span class="ln-title"><span class="ln-id">${esc(l.id)}</span> ${esc(taskName(l))}</span>${
              flags.has(l.id) ? '<span class="ln-flag" title="Marked as confusing">⚑</span>' : ''
            }${
              q ? `<span class="ln-quiz ${q.score >= 3 ? 'ok' : 'bad'}" title="Last quiz score">${q.score}/${q.total}</span>` : ''
            }${s ? `<span class="ln-pct ${s.pct >= 70 ? 'ok' : 'bad'}" title="Recent accuracy on practice questions">${s.pct}%</span>` : ''}</button>`;
        })
        .join('');
      return `<div class="ln-dom" style="--dc: var(--d${d})"><div class="ln-dom-h"><span><i class="ln-dot"></i>D${d} ${esc(DOMAIN_NAMES[d])}</span><span>${r}/${allLs.length}</span></div>${items}</div>`;
    })
    .join('');
  return doms || '<p class="muted tiny" style="padding:8px 10px">No lessons match this filter.</p>';
}

function renderLearnNavDomains() {
  const el = $('#learnNavDomains');
  if (el) el.innerHTML = learnNavDomainsHtml();
}

function renderLearnNav() {
  const nav = $('#learnNav');
  if (!nav) return;
  const prevScroll = nav.scrollTop;
  const flags = lessonFlags();
  const notes = lessonNotes();
  const read = readLessons();
  const mode = learn.navMode || 'all';
  const fcDone = typeof flashStats === 'function' ? flashStats() : { mastered: 0, total: 0 };
  const due = drillDue();
  const ho = handsOnCount();
  const readCount = learn.lessons.filter((l) => read.has(l.id)).length;
  nav.innerHTML = `<div class="ln-group">
      <div class="ln-sec-h"><span>Study tools</span></div>
      ${lnTopBtn('overview', 'Curriculum')}
      ${lnTopBtn('drill', 'Rule drill', `<span class="ln-due${due > 0 ? ' has-due' : ''}">${due}</span>`)}
      ${lnTopBtn('cards', 'Flashcards', `<span class="ln-due">${fcDone.mastered}/${fcDone.total}</span>`)}
      ${lnTopBtn('cram', 'Exam cram sheet')}
      ${learn.handsOn.length ? lnTopBtn('handson', 'Hands-on exercises', `<span class="ln-due">${ho.done}/${ho.total}</span>`) : ''}
      ${lnTopBtn('glossary', 'Quick reference', '', 'Quick reference & glossary')}
    </div>
    <div class="ln-filter">
      <div class="ln-sec-h"><span>Lessons</span><span class="ln-sec-meta">${readCount}/${learn.lessons.length}</span></div>
      <div class="search-field ln-search-wrap">
        ${SEARCH_SVG}
        <input id="lnSearch" placeholder="Filter lessons…" value="${esc(learn.navFilter || '')}" autocomplete="off" />
        <button id="lnClear" class="search-clear" type="button" data-act="ln-clear"${learn.navFilter ? '' : ' hidden'} aria-label="Clear lesson filter">✕</button>
      </div>
      <div class="ln-pills">
        <button class="ln-pill${mode === 'all' ? ' on' : ''}" data-lnmode="all">All</button>
        <button class="ln-pill${mode === 'unread' ? ' on' : ''}" data-lnmode="unread">Unread</button>
        <button class="ln-pill${mode === 'flagged' ? ' on' : ''}" data-lnmode="flagged">⚑ (${flags.size})</button>
        <button class="ln-pill${mode === 'notes' ? ' on' : ''}" data-lnmode="notes">✎ (${Object.keys(notes).length})</button>
      </div>
    </div>
    <div id="learnNavDomains">${learnNavDomainsHtml()}</div>`;
  nav.scrollTop = prevScroll;
}

function examDetailsHtml() {
  const f = learn.facts;
  const hasScope = (learn.inScope || []).length || (learn.outScope || []).length;
  if (!f && !hasScope) return '';
  const code = certCode();
  const rows = f
    ? [
        f.format && ['Format', f.format],
        f.structure && ['Structure', f.structure],
        f.delivery && ['Delivery', f.delivery],
        f.passing && ['Passing score', f.passing],
        f.reporting && ['Score report', f.reporting],
        f.registration && ['Registration', f.registration],
        f.cancellation && ['Cancel / reschedule', f.cancellation],
        f.identification && ['ID policy', f.identification],
        f.accommodations && ['Accommodations', f.accommodations],
        f.retake && ['Retake policy', f.retake],
        f.renewal && ['Validity & renewal', f.renewal],
        f.audience && ['Intended audience', f.audience],
      ]
        .filter(Boolean)
        .map(([k, v]) => `<li><b>${esc(k)}:</b> ${inline(v)}</li>`)
        .join('')
    : '';
  const inS = (learn.inScope || []).length
    ? `<div class="muted small" style="margin-top:8px"><b>In scope:</b> ${learn.inScope.map((x) => esc(x)).join(' · ')}</div>`
    : '';
  const outS = (learn.outScope || []).length
    ? `<div class="muted small" style="margin-top:6px"><b>Out of scope:</b> ${learn.outScope.map((x) => esc(x)).join(' · ')}</div>`
    : '';
  const pdfBtn = CERT && CERT.guideUrl ? `<button class="ghost small-btn" data-pdf="${esc(code)}">Exam guide PDF ↗</button>` : '';
  return `<details class="card primer"><summary><b>Official exam details, policies &amp; scope</b> <span class="muted small">${esc(code)}${CERT && CERT.version ? ` · v${esc(CERT.version)}` : ''}${CERT && CERT.effective ? ` (${esc(CERT.effective)})` : ''}</span></summary>
    ${rows ? `<ul class="primer-list">${rows}</ul>` : ''}${inS}${outS}${pdfBtn ? `<div style="margin-top:8px">${pdfBtn}</div>` : ''}</details>`;
}

function examFactLine() {
  const itemsN = (CERT && CERT.items) || 60;
  const scoredN = CERT && CERT.scoredItems;
  const minsN = (CERT && CERT.minutes) || 120;
  const f = learn.facts || {};
  const pass = f.passing ? f.passing.replace(/^Scaled score of (\d+) on a scale of ([\d,–-]+).*/, '$1/$2 to pass') : '720/1000 to pass';
  const extra = f.structure || `${DOMAINS.length} domains`;
  return `${itemsN} questions${scoredN ? ` (${scoredN} scored)` : ''} · ${minsN} min · ${pass} · ${extra}.`;
}

function renderOverview() {
  const read = readLessons();
  const stats = taskStats();
  const qs = quizScores();
  const total = learn.lessons.length;
  const done = learn.lessons.filter((l) => read.has(l.id)).length;
  const pct = total ? Math.round((100 * done) / total) : 0;
  const last = getStore(examStoreKey('lastLesson'), null);
  const ll = last && lessonById(last.id);
  const cont = ll
    ? `<button class="ov-continue" data-lesson="${esc(ll.id)}" data-at="${last.step}"><span>Continue where you left off</span><b>${esc(ll.id)} ${esc(taskName(ll))} · ${STEPS[last.step] ? STEPS[last.step][2] : 'Learn'} →</b></button>`
    : '';
  const flags = lessonFlags();
  const notes = lessonNotes();
  const flagged = learn.lessons.filter((l) => flags.has(l.id));
  const flagHtml = flagged.length
    ? `<div class="card flagged"><div class="eyebrow">⚑ Marked as confusing · revisit these</div><div class="flag-list">${flagged
        .map((l) => `<button class="secondary small-btn" data-lesson="${esc(l.id)}" data-at="3"${notes[l.id] ? ' title="Has your notes"' : ''}>${esc(l.id)} ${esc(taskName(l))}${notes[l.id] ? ' ✎' : ''}</button>`)
        .join('')}</div></div>`
    : '';
  const cards = DOMAINS
    .map((d) => {
      const ls = learn.lessons.filter((l) => l.domain === d);
      const r = ls.filter((l) => read.has(l.id)).length;
      const answered = ls.reduce((a, l) => a + ((stats[l.id] || {}).asked || 0), 0);
      const quizzed = ls.filter((l) => qs[l.id]);
      const avg = quizzed.length ? Math.round((100 * quizzed.reduce((a, l) => a + qs[l.id].score / qs[l.id].total, 0)) / quizzed.length) : null;
      const pm = learn.path.find((p) => p.id === d) || {};
      const icon = pm.icon || DOMAIN_ICON[d] || '📘';
      const blurb = pm.blurb || pm.intro || DOMAIN_BLURB[d] || '';
      return `<button class="dom-card" style="--dc: var(--d${d})" data-lesson="${esc((ls.find((l) => !read.has(l.id)) || ls[0] || {}).id || '')}">
        <div class="dc-top"><span class="dc-icon">${icon}</span><span class="dc-code">Domain ${d}</span><span class="dc-weight">${DOMAIN_WEIGHT[d]}% of exam</span></div>
        <div class="dc-title">${esc(DOMAIN_FULL[d])}</div>
        <div class="dc-desc">${esc(blurb)}</div>
        <div class="dc-bar"><i style="width:${ls.length ? (100 * r) / ls.length : 0}%"></i></div>
        <div class="dc-foot"><span>${r}/${ls.length} lessons</span><span>${avg == null ? 'No quizzes yet' : `Quiz avg ${avg}%`}</span><span>${plural(answered, 'answer')}</span></div>
      </button>`;
    })
    .join('');
  const itemsN = (CERT && CERT.items) || 60;
  const scoredN = CERT && CERT.scoredItems;
  const minsN = (CERT && CERT.minutes) || 120;
  const scenFact = learn.facts && learn.facts.structure ? `<span>${esc(learn.facts.structure)}</span>` : `<span><b>${DOMAINS.length}</b> domains</span>`;
  $('#learnMain').innerHTML = `<div class="lv">
    <div class="ov-top">
    <div class="ov-hero">
      <div class="ov-ring" style="--p:${pct}"><div><b>${pct}%</b><span>${done}/${total} read</span></div></div>
      <div class="ov-text">
        <div class="eyebrow">${esc(certCode())} curriculum</div>
        <h1>Learn ${esc(certName())} (${esc(certCode())}), one step at a time</h1>
        <p>${total} lessons, one for each task statement in the official outline. Each lesson walks you through 5 steps:</p>
        <div class="ov-steps">${STEPS.map(([, ic, n], i) => `<span><b>${i + 1}</b>${ic} ${n}</span>`).join('')}</div>
        <div class="row wrap ov-actions"><button class="secondary small-btn" type="button" data-listen="overview">🎧 Listen to all decision rules</button></div>
        ${cont}${pathNextHtml()}
      </div>
    </div>
    ${planHtml()}
    </div>
    <div class="facts"><span><b>${itemsN}</b> questions${scoredN ? ` (${scoredN} scored)` : ''}</span><span><b>${minsN}</b> minutes</span><span><b>720</b>/1000 to pass</span>${scenFact}<span>Some items: <b>more than one</b> answer</span></div>
    ${examDetailsHtml()}
    ${flagHtml}
    ${primerHtml(!done)}
    <h2 class="ov-h">Domains</h2>
    <div class="dom-cards">${cards}</div>
  </div>`;
}

/* ---------- Lesson: 5-step guided page ---------- */

function renderLesson(id) {
  const l = lessonById(id);
  if (!l) return renderOverview();
  const read = readLessons().has(id);
  const i = learn.lessons.indexOf(l);
  const next = learn.lessons[i + 1];
  // Opened from a mistake (guide.js): open Revise and highlight the trap that was picked.
  const f = learn.focus && learn.focus.task === id ? learn.focus : null;
  learn.focus = null;
  const hlTrap = f ? f.trap : -1;
  if (!learn.quiz || learn.quiz.id !== id) learn.quiz = { id, i: 0, picks: [] };
  if (!learn.lab || learn.lab.id !== id) learn.lab = { id, i: 0, s: [] };
  const s = l.study || {};
  const panels = {
    learn: learnPanel(l, true),
    example: examplePanel(l),
    play: labsHtml(l),
    revise: `${l.summary ? `<div class="callout exam-terms"><div class="eyebrow">In exam terms</div><div>${inline(l.summary)}</div></div>` : ''}${revisePanel(l, hlTrap, f)}`,
    quiz: `${meterHtml(l)}<div id="quizBox">${quizHtml(l)}</div>${practiseCard(l)}`,
  };
  termTip(null);
  $('#learnMain').innerHTML = `<div class="lv lsn${getStore('quickRead', false) ? ' quick' : ''}" style="--dc: var(--d${l.domain})">
    <div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> D${l.domain} ${esc(DOMAIN_NAMES[l.domain])} <span>/</span> ${esc(l.id)}</div>
    ${
      f
        ? `<div class="focus-banner"><div><b>Studying a mistake.</b> ${hlTrap >= 0 ? 'The trap you picked is highlighted below. ' : ''}Read the key points and the decision rule, then try the quiz.</div>${
            f.from === 'session' ? '<button class="secondary small-btn" data-guide="back">← Back to session</button>' : ''
          }</div>`
        : ''
    }
    <header class="lsn-head">
      <div class="chips"><span class="chip dom-chip">${(learn.path.find((p) => p.id === l.domain) || {}).icon || DOMAIN_ICON[l.domain] || '📘'} Domain ${l.domain} · ${DOMAIN_WEIGHT[l.domain]}%</span><span class="chip">Task ${esc(l.id)}</span><span class="chip read-chip"${read ? '' : ' hidden'}>✓ Read</span>
        <span class="lsn-tools"><button class="ghost small-btn lsn-listen-btn" type="button" data-listen="lesson" data-lessonid="${esc(id)}">🎧 Listen</button><button class="ghost small-btn${lessonFlags().has(id) ? ' on' : ''}" data-act="flag">${flagLabel(lessonFlags().has(id))}</button><button class="ghost small-btn" data-act="focus">${focusLabel(getStore('learnFocus', false))}</button></span></div>
      <h1>${inline(l.title)}</h1>
      ${(l.scenarios || []).length ? `<div class="lsn-scen">Appears in: ${l.scenarios.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
    </header>
    <nav class="stepper" aria-label="Lesson steps">${STEPS.map(([k, ic, n], si) => `<button class="st" data-step="${si}"><span class="st-n">${si + 1}</span><span class="st-ic">${ic}</span><span class="st-l">${n}</span></button>`).join('')}</nav>
    <div class="st-progress"><i></i></div>
    ${STEPS.map(([k], si) => `<section class="step-panel" data-panel="${si}" hidden>${panels[k]}</section>`).join('')}
    <details class="card my-notes"${lessonNotes()[id] ? ' open' : ''}><summary>✎ My notes <span class="muted small">for this lesson · saved on this computer</span></summary>
      <textarea id="lessonNote" rows="4" placeholder="What confused you, your own example, a rule in your words..."></textarea></details>
    <div class="step-foot">
      <button class="ghost" data-stepgo="-1">← Back</button>
      <span class="st-count"></span>
      <button class="primary" data-stepgo="1">Next →</button>
      ${next ? `<button class="primary" data-lesson="${esc(next.id)}" data-last hidden>Next lesson: ${esc(next.id)} →</button>` : ''}
    </div>
  </div>`;
  explainTerms();
  $('#lessonNote').value = lessonNotes()[id] || '';
  readTime();
  goStep(f ? 3 : savedStep(id), true);
  if (s.labs) labRender();
  const target = $('#learnMain .trap.hl');
  if (target) target.scrollIntoView({ block: 'center' });
}

// Switch steps in the DOM only, so a playground run or a half-done quiz survives tab changes.
function goStep(si, initial) {
  si = Math.max(0, Math.min(STEPS.length - 1, si));
  learn.step = si;
  saveStep(learn.view, si);
  setStore(examStoreKey('lastLesson'), { id: learn.view, step: si });
  document.querySelectorAll('#learnMain .step-panel').forEach((p) => (p.hidden = Number(p.dataset.panel) !== si));
  document.querySelectorAll('#learnMain .st').forEach((b) => {
    const n = Number(b.dataset.step);
    b.classList.toggle('active', n === si);
    b.classList.toggle('done', n < si);
  });
  $('#learnMain .st-progress i').style.width = `${(100 * (si + 1)) / STEPS.length}%`;
  $('#learnMain .st-count').textContent = `Step ${si + 1} of ${STEPS.length} · ${STEPS[si][2]}`;
  $('#learnMain [data-stepgo="-1"]').style.visibility = si ? 'visible' : 'hidden';
  const last = si === STEPS.length - 1;
  $('#learnMain [data-stepgo="1"]').hidden = last;
  $('#learnMain [data-stepgo="1"]').textContent = last ? '' : `Next: ${STEPS[si + 1][2]} →`;
  const nl = $('#learnMain [data-last]');
  if (nl) nl.hidden = !last;
  if (!initial) $('#learnMain').scrollTop = 0;
  else $('#learnMain').scrollTop = 0;
}

function officialTaskHtml(id) {
  if (!CERT || !CERT.domains) return '';
  const [d, t] = String(id).split('.').map(Number);
  const task = CERT.domains[d - 1] && CERT.domains[d - 1].tasks && CERT.domains[d - 1].tasks[t - 1];
  if (!task || (!task.officialTitle && !task.desc)) return '';
  return `<details class="card primer"><summary><b>From the official exam guide</b> <span class="muted small">${esc(task.officialTitle || task.name)}</span></summary><p class="small">${esc(task.desc || task.officialTitle)}</p></details>`;
}

// rich (lesson page): closed deep-dive sections show their one-line takeaway under the heading.
function learnPanel(l, rich) {
  const s = l.study;
  if (!s) return `<p class="lesson-sum">${inline(l.summary)}</p>`;
  const kp = l.keyPoints || [];
  const tldr = rich && kp.length
    ? `<div class="card tldr"><div class="tldr-h"><div class="eyebrow">Key points <span class="read-time"></span></div>
        <button class="ghost small-btn${getStore('quickRead', false) ? ' on' : ''}" data-act="quick" title="Show only the key points and the plain-words summary">${quickLabel(getStore('quickRead', false))}</button></div>
        <ul class="kp">${kp.map((k) => `<li>${inline(k)}</li>`).join('')}</ul>${l.rule ? `<div class="tldr-rule"><b>Decision rule:</b> ${inline(l.rule)}</div>` : ''}
        <div class="quick-note muted small">Quick read is on: the diagram, deep dive, myths and real-world story are hidden.</div></div>`
    : '';
  return `${tldr}
    ${s.plain ? `<div class="card plain-box"><div class="eyebrow">In plain words</div><p>${inline(s.plain)}</p>${s.analogy ? `<div class="analogy"><span>💡 Think of it like this</span>${inline(s.analogy)}</div>` : ''}</div>` : ''}
    ${officialTaskHtml(l.id)}
    ${s.currentNote ? `<div class="callout now"><div class="eyebrow">🆕 In current models and tools</div><div>${inline(s.currentNote)}</div><div class="small muted">The exam follows the official outline; answer exam questions with the lesson's rule.</div></div>` : ''}
    ${s.diagram ? `<section class="lesson-sec"><h2>See it</h2><div class="card diagram">${diagramHtml(s.diagram)}</div></section>` : ''}
    ${(s.sections || []).length ? `<section class="lesson-sec"><h2>Deep dive</h2>${s.sections
      .map((x, i) => {
        const take = rich && /^\*\*([^*]+)\*\*/.exec(x.body || '');
        const head = take ? `<span class="deep-t">${esc(x.h)}<span class="deep-take">${inline(take[1])}</span></span>` : esc(x.h);
        return `<details class="deep"${i === 0 ? ' open' : ''}><summary><span class="deep-n">${i + 1}</span>${head}</summary><div class="md">${md(x.body)}</div></details>`;
      })
      .join('')}</section>` : ''}
    ${(s.misconceptions || []).length ? `<section class="lesson-sec"><h2>Myth vs fact</h2><div class="myths">${s.misconceptions
      .map((m) => `<div class="myth"><div class="myth-m"><span>Myth</span>${inline(m.myth)}</div><div class="myth-f"><span>Fact</span>${inline(m.fact)}</div></div>`)
      .join('')}</div></section>` : ''}
    ${s.scenario ? `<section class="lesson-sec"><h2>In the real world</h2><div class="card story"><div class="eyebrow">📍 ${esc(s.scenario.title || 'Scenario')}</div><div class="md">${md(s.scenario.story || '')}</div></div></section>` : ''}`;
}

// "~9 min read · quick read 2 min" on the Learn step (about 200 words a minute).
function readTime() {
  const el = $('#learnMain .read-time');
  const p = $('#learnMain [data-panel="0"]');
  if (!el || !p) return;
  const words = (t) => (t.match(/\S+/g) || []).length;
  const min = (n) => Math.max(1, Math.round(n / 200));
  const quick = [...p.querySelectorAll('.tldr, .plain-box')].reduce((a, x) => a + words(x.textContent), 0);
  el.textContent = `· ${min(words(p.textContent))} min read · quick read ${min(quick)} min`;
}

/* ---------- Plain meanings for jargon: first use underlined with a tooltip, plus a "Words you'll meet" list ---------- */

let termIndex = null;
function termPatterns() {
  if (termIndex && termIndex.src === learn.glossary) return termIndex;
  const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const words = [];
  const code = new Map();
  learn.glossary.forEach((g, gi) => {
    // A lowercase phrase matches any case; one with capitals (MCP, Grep) must match exactly.
    for (const w of g.words || []) words.push({ gi, n: w.length, re: new RegExp(`(?<![\\w-])${reEsc(w)}(?:s|es)?(?![\\w-])`, /[A-Z]/.test(w) ? '' : 'i') });
    for (const c of g.code || []) if (!code.has(c)) code.set(c, gi);
  });
  words.sort((a, b) => b.n - a.n);
  return (termIndex = { src: learn.glossary, words, code });
}

// Wraps the first use of each glossary term under root; returns the terms in reading order.
function markTerms(root) {
  const { words, code } = termPatterns();
  const used = [];
  const wrap = (node, gi) => {
    used.push(gi);
    const t = document.createElement('span');
    t.className = 'term';
    t.tabIndex = 0;
    t.dataset.g = gi;
    node.replaceWith(t);
    t.append(node);
  };
  const text = (node) => {
    while (node) {
      const t = node.nodeValue;
      let best = null;
      for (const p of words) {
        if (used.includes(p.gi)) continue;
        const m = p.re.exec(t);
        if (m && (!best || m.index < best.i)) best = { i: m.index, n: m[0].length, gi: p.gi };
      }
      if (!best) return;
      const hit = node.splitText(best.i);
      node = hit.splitText(best.n);
      wrap(hit, best.gi);
    }
  };
  const walk = (el) => {
    for (let c = el.firstChild; c; ) {
      const nx = c.nextSibling;
      if (c.nodeType === 3) text(c);
      else if (c.nodeType === 1 && !c.matches('pre, summary, button, h2, svg, .diagram, .eyebrow, .term')) {
        if (c.tagName !== 'CODE') walk(c);
        else {
          const gi = code.get(c.textContent.trim().replace(/^"(.*)"$/, '$1'));
          if (gi != null && !used.includes(gi)) wrap(c, gi);
        }
      }
      c = nx;
    }
  };
  walk(root);
  return used;
}

function explainTerms() {
  if (!learn.glossary.length) return;
  const [lp, rp] = [0, 3].map((n) => $(`#learnMain [data-panel="${n}"]`));
  const seen = markTerms(lp);
  markTerms(rp);
  if (!seen.length) return;
  const box = `<div class="card words-box"><div class="eyebrow">Words you'll meet</div><dl>${seen
    .map((gi) => learn.glossary[gi])
    .map((g) => `<div><dt>${esc(g.term)}</dt><dd>${inline(g.plain || g.def)}</dd></div>`)
    .join('')}</dl><div class="small muted">Underlined words in the lesson show their meaning when you point at them.</div></div>`;
  const plain = lp.querySelector('.plain-box');
  if (plain) plain.insertAdjacentHTML('afterend', box);
  else lp.insertAdjacentHTML('afterbegin', box);
}

function termTip(el) {
  let tip = $('#termTip');
  if (!el) {
    if (tip) tip.hidden = true;
    return;
  }
  const g = learn.glossary[el.dataset.g];
  if (!g) return;
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'termTip';
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
  }
  tip.innerHTML = `<b>${esc(g.term)}</b>${inline(g.plain || g.def)}`;
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  tip.style.top = `${r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8}px`;
}

function examplePanel(l) {
  const ex = l.study && l.study.example;
  if (!ex) return '<p class="muted">No worked example for this lesson yet.</p>';
  const sub = ex.variants
    ? '<p class="muted">Switch the language with the tabs. Your choice is remembered for every lesson.</p>'
    : '<p class="muted">Worked example for this workflow.</p>';
  return `<h2 class="panel-h">${esc(ex.title || 'Worked example')}</h2>
    ${sub}
    <div data-codeof="ex">${codePanel(ex, 'Worked example')}</div>
    ${(ex.notes || []).length ? `<div class="card ex-notes"><div class="eyebrow">What to notice</div><ol>${ex.notes.map((n) => `<li>${inline(n)}</li>`).join('')}</ol></div>` : ''}`;
}

function revisePanel(l, hlTrap, f) {
  const checks = (l.study && l.study.checks) || [];
  return `
    ${l.rule ? `<div class="callout rule"><div class="eyebrow">Decision rule</div><div>${inline(l.rule)}</div></div>` : ''}
    <section class="lesson-sec"><h2>Key points</h2><ul class="kp">${(l.keyPoints || []).map((k) => `<li>${inline(k)}</li>`).join('')}</ul></section>
    <section class="lesson-sec"><h2>Common traps</h2><div class="traps">${(l.traps || [])
      .map((t, ti) => `<div class="trap${ti === hlTrap ? ' hl' : ''}">${ti === hlTrap ? '<div class="eyebrow">Closest to your answer</div>' : ''}<div class="t-wrong">✗ ${inline(t.wrong)}</div><div class="t-why">${inline(t.why)}</div>${
        ti === hlTrap && f && f.from === 'session' ? '<button class="secondary small-btn t-back" data-guide="back">← Back to session</button>' : ''
      }</div>`)
      .join('')}</div></section>
    ${l.examTip ? `<div class="callout tip"><div class="eyebrow">Exam tip</div><div>${inline(l.examTip)}</div></div>` : ''}
    ${checks.length ? `<section class="lesson-sec"><h2>Quick recall</h2><div class="recalls">${checks
      .map((x) => `<details class="recall"><summary>${inline(x.q)}</summary><div class="recall-a">${inline(x.a)}</div></details>`)
      .join('')}</div></section>` : ''}`;
}

function practiseCard(l) {
  const read = readLessons().has(l.id);
  const s = taskStats()[l.id];
  const n = bankFor(l.id).length;
  return `<div class="card lesson-practice">
    <div><b>Practise ${esc(l.id)} with exam questions</b><div class="small muted">${plural(n, 'offline question')} (curriculum + bank)${s ? ` · you've answered ${s.asked}, ${s.pct}% correct recently` : ' · not practised yet'}</div></div>
    <div class="row wrap">
      <button class="ghost" data-act="toggle-read">${read ? 'Mark as unread' : '✓ Mark as read'}</button>
      ${n ? `<button class="secondary" data-act="practise">Practise ${plural(n, 'offline question')} →</button>` : ''}
      <button class="primary" data-act="live">5 live questions on ${esc(l.id)} →</button>
    </div>
  </div>`;
}

/* ---------- Diagrams: data-driven boxes and arrows (flow, hub, compare) ---------- */

function diagramHtml(d) {
  if (!d) return '';
  const node = (x, cls = '') => `<div class="dg-node ${cls} k-${esc(x.kind || 'step')}"><b>${inline(x.label || '')}</b>${x.note ? `<span>${inline(x.note)}</span>` : ''}</div>`;
  if (d.type === 'flow') {
    const steps = d.steps || [];
    const loop = d.loop && steps[d.loop.from] && steps[d.loop.to]
      ? `<div class="dg-loop"><span class="dg-loop-ic">↻</span><span>${inline(d.loop.label || '')}</span><span class="dg-loop-p">${esc(steps[d.loop.from].label)} → back to ${esc(steps[d.loop.to].label)}</span></div>`
      : '';
    return `${d.title ? `<div class="dg-title">${esc(d.title)}</div>` : ''}<div class="dg-flow">${steps
      .map((x, i) => `${i ? '<div class="dg-arrow" aria-hidden="true">→</div>' : ''}${node(x)}`)
      .join('')}</div>${loop}`;
  }
  if (d.type === 'hub') {
    return `${d.title ? `<div class="dg-title">${esc(d.title)}</div>` : ''}<div class="dg-hub">${node(d.center || {}, 'dg-center')}<div class="dg-stem"></div><div class="dg-spokes">${(d.spokes || [])
      .map((x) => `<div class="dg-spoke">${node(x)}</div>`)
      .join('')}</div></div>`;
  }
  if (d.type === 'compare') {
    const side = (x) => `<div class="dg-side t-${esc((x && x.tone) || 'neutral')}"><div class="dg-side-h">${esc((x && x.title) || '')}</div><ul>${((x && x.items) || [])
      .map((it) => `<li>${inline(it)}</li>`)
      .join('')}</ul></div>`;
    return `${d.title ? `<div class="dg-title">${esc(d.title)}</div>` : ''}<div class="dg-compare">${side(d.left)}<div class="dg-vs">vs</div>${side(d.right)}</div>`;
  }
  return '';
}

/* ---------- Quiz: one question at a time, instant feedback ---------- */

function quizHtml(l) {
  const qz = (l.study && l.study.quiz) || [];
  if (!qz.length) return '<p class="muted">No quiz for this lesson yet. Practise with exam questions below.</p>';
  const st = learn.quiz;
  if (st.i >= qz.length) {
    const score = st.picks.filter((p, i) => p === qz[i].answer).length;
    const pass = score >= Math.ceil(qz.length * 0.75);
    return `<div class="card quiz-done ${pass ? 'ok' : 'bad'}">
      <div class="qd-score"><b>${score}/${qz.length}</b><span>${pass ? 'Well done' : 'Keep going'}</span></div>
      <div class="qd-text"><h2>${pass ? '✓ You have got this lesson' : 'Review and try again'}</h2>
        <p>${pass ? 'The lesson is marked as read. Lock it in with real exam-style questions.' : 'Look at the Revise step (rule and traps), then retry the quiz.'}</p>
        <div class="row wrap"><button class="ghost" data-qretry>↻ Retry quiz</button>${pass ? '' : '<button class="secondary" data-step="3">Go to Revise</button>'}</div>
      </div></div>
      <div class="quiz-review">${qz
        .map((q, i) => `<div class="qr ${st.picks[i] === q.answer ? 'ok' : 'bad'}"><span>${st.picks[i] === q.answer ? '✓' : '✗'}</span><div><b>${inline(q.q)}</b><div class="small muted">${inline(q.why || '')}</div></div></div>`)
        .join('')}</div>`;
  }
  const q = qz[st.i];
  const picked = st.picks[st.i];
  const answered = picked != null;
  return `<div class="card quiz">
    <div class="quiz-top"><span class="eyebrow">Question ${st.i + 1} of ${qz.length}</span><span class="quiz-dots">${qz
      .map((x, i) => `<i class="${i < st.i ? (st.picks[i] === x.answer ? 'ok' : 'bad') : i === st.i ? 'cur' : ''}"></i>`)
      .join('')}</span></div>
    <div class="quiz-q">${inline(q.q)}</div>
    <div class="quiz-opts">${q.options
      .map((o, oi) => {
        const cls = !answered ? '' : oi === q.answer ? ' right' : oi === picked ? ' wrong' : ' dim';
        return `<button class="quiz-opt${cls}" data-qopt="${oi}" ${answered ? 'disabled' : ''}><span class="qo-l">${String.fromCharCode(65 + oi)}</span><span>${inline(o)}</span></button>`;
      })
      .join('')}</div>
    ${
      answered
        ? `<div class="quiz-why ${picked === q.answer ? 'ok' : 'bad'}"><b>${picked === q.answer ? '✓ Correct.' : `✗ Not quite. The answer is ${String.fromCharCode(65 + q.answer)}.`}</b> ${inline(q.why || '')}</div>
           <div class="row end"><button class="primary" data-qnext>${st.i + 1 < qz.length ? 'Next question →' : 'See my score →'}</button></div>`
        : ''
    }
  </div>`;
}

function quizRefresh() {
  const l = lessonById(learn.view);
  const box = $('#quizBox');
  if (l && box) box.innerHTML = quizHtml(l);
}
function quizAnswer(choice) {
  const st = learn.quiz;
  if (st.picks[st.i] != null) return;
  st.picks[st.i] = choice;
  quizRefresh();
}
function quizNext() {
  const l = lessonById(learn.view);
  const qz = l.study.quiz;
  learn.quiz.i++;
  if (learn.quiz.i >= qz.length) {
    const score = learn.quiz.picks.filter((p, i) => p === qz[i].answer).length;
    const all = quizScores();
    all[l.id] = { score, total: qz.length, at: Date.now() };
    setStore(examStoreKey('quizScores'), all);
    if (score >= Math.ceil(qz.length * 0.75)) setRead(l.id, true), markReadUi(true);
    renderLearnNav();
    refreshMeter();
  }
  quizRefresh();
}

function markReadUi(on) {
  const chip = $('#learnMain .read-chip');
  if (chip) chip.hidden = !on;
  document.querySelectorAll('#learnMain [data-act="toggle-read"]').forEach((b) => (b.textContent = on ? 'Mark as unread' : '✓ Mark as read'));
}

/* ---------- Code panels (Python / C# / TypeScript) ---------- */

// Code snippets are written in Python with `variants` for C# and TypeScript; config, prompts and
// shell are language-neutral. The learner's pick is remembered on this computer.
const CODE_LANGS = [['python', 'Python'], ['csharp', 'C#'], ['typescript', 'TypeScript']];
const LANG_NAME = { json: 'JSON', markdown: 'Markdown', yaml: 'YAML', bash: 'Shell', text: 'Plain text', prompt: 'Prompt', javascript: 'JavaScript' };
function codeLang() {
  const v = getStore('codeLang', 'python');
  return CODE_LANGS.some(([k]) => k === v) ? v : 'python';
}
function codePanel(x, title) {
  const multi = !!x.variants;
  const lang = multi ? codeLang() : x.lang;
  const code = multi && lang !== 'python' ? x.variants[lang] || x.code : x.code;
  const right = multi
    ? `<div class="lang-tabs" role="tablist">${CODE_LANGS.map(([k, n]) => `<button class="lang-tab${k === lang ? ' active' : ''}" data-codelang="${k}" role="tab">${n}</button>`).join('')}</div>`
    : `<span class="lang-fixed">${esc(LANG_NAME[x.lang] || x.lang || '')}${['python', 'javascript'].includes(x.lang) ? '' : ' · same in every language'}</span>`;
  return `<div class="code-card"><div class="code-card-h"><span class="code-title">${esc(title || '')}</span>${right}</div><pre class="code"><code>${esc(code || '')}</code></pre></div>`;
}
// Switch every code panel on the page in place (worked example and lab code), so a running trace is not reset.
function setCodeLang(lang) {
  setStore('codeLang', lang);
  const l = lessonById(learn.view);
  const s = l && l.study;
  if (!s) return;
  document.querySelectorAll('#learnMain [data-codeof]').forEach((el) => {
    const [li, oi] = el.dataset.codeof.split(':');
    if (li === 'ex') return (el.innerHTML = codePanel(s.example, 'Worked example'));
    const o = s.labs && s.labs[li] && s.labs[li].options[oi];
    if (o) el.innerHTML = codePanel(o, `Option ${String.fromCharCode(65 + Number(oi))}`);
  });
}

/* ---------- Playground: exam scenario lab ----------
 * Each lesson has 3 scenarios in the official exam scenarios. The learner picks an answer, locks it in,
 * watches a mock run of that choice, sees the best answer and why, then can run the others to compare. */

const PG_WHO = { user: '👤 User', claude: '🤖 Claude', tool: '🔧 Tool', app: '⚙️ App', hook: '🪝 Hook', system: '🖥️ System' };
const SCEN_ICON = {
  'Customer Support Resolution Agent': '🎧',
  'Code Generation with Claude Code': '💻',
  'Multi-Agent Research System': '🔬',
  'Developer Productivity with Claude': '🛠️',
  'Claude Code for Continuous Integration': '🔁',
  'Structured Data Extraction': '📄',
};
const letter = (i) => String.fromCharCode(65 + i);
const labScores = () => getStore(examStoreKey('labScores'), {});
let pgTimer = null;

function labState(li) {
  const st = learn.lab || (learn.lab = { id: learn.view, i: 0, s: [] });
  return st.s[li] || (st.s[li] = { sel: null, locked: false, cmp: null });
}

function labsHtml(l) {
  const labs = (l.study && l.study.labs) || [];
  if (!labs.length) return '<p class="muted">No scenario lab for this lesson yet.</p>';
  return `<section class="playground">
    <div class="pg-head"><div><h2>🧪 Scenario lab</h2><div class="pg-sub">Answer like it's the exam, then run your choice to see what happens.</div></div><span class="pg-badge">Mock runs · nothing is sent to the API</span></div>
    <div class="lab-tabs" role="tablist">${labs
      .map((lab, li) => `<button class="lab-tab" data-lab="${li}" role="tab"><span class="lab-tab-n">${li + 1}</span><span class="lab-tab-t"><b>${esc(lab.title)}</b><span>${SCEN_ICON[lab.scenario] || '📍'} ${esc(lab.scenario)}</span></span><span class="lab-mark"></span></button>`)
      .join('')}</div>
    <div class="pg-body" id="labBox"></div>
  </section>`;
}

// Draw the current lab from its state. Animation of a run is done separately by labRun().
function labRender() {
  const l = lessonById(learn.view);
  const box = $('#labBox');
  if (!l || !box || !learn.lab) return;
  clearTimeout(pgTimer);
  const li = learn.lab.i;
  const lab = l.study.labs[li];
  const st = labState(li);
  const scores = labScores()[l.id] || {};
  document.querySelectorAll('#learnMain .lab-tab').forEach((b) => {
    const i = Number(b.dataset.lab);
    b.classList.toggle('active', i === li);
    const m = b.querySelector('.lab-mark');
    const r = scores[i];
    m.className = `lab-mark${r == null ? '' : r ? ' ok' : ' bad'}`;
    m.textContent = r == null ? '' : r ? '✓' : '✗';
  });
  const sel = st.sel;
  const opts = lab.options
    .map((o, oi) => {
      let cls = oi === sel ? ' picked' : '';
      if (st.locked) cls += oi === lab.answer ? ' right' : oi === sel ? ' wrong' : ' dim';
      return `<button class="lab-opt${cls}" data-lopt="${oi}" ${st.locked ? 'disabled' : ''}><span class="qo-l">${letter(oi)}</span><span>${inline(o.text)}</span>${
        st.locked && oi === lab.answer ? '<span class="lab-tag ok">Best answer</span>' : st.locked && oi === sel ? '<span class="lab-tag bad">Your pick</span>' : ''
      }</button>`;
    })
    .join('');
  const preview = !st.locked && sel != null && lab.options[sel].code
    ? `<div class="lab-preview"><div class="lab-lbl">What option ${letter(sel)} looks like in practice</div><div data-codeof="${li}:${sel}">${codePanel(lab.options[sel], `Option ${letter(sel)}`)}</div></div>`
    : '';
  box.innerHTML = `
    <div class="lab-scen">${SCEN_ICON[lab.scenario] || '📍'} Scenario: <b>${esc(lab.scenario)}</b></div>
    <h3 class="lab-title">${inline(lab.title)}</h3>
    <p class="lab-context">${inline(lab.context)}</p>
    <div class="lab-question">${inline(lab.question)}</div>
    <div class="pg-step-h"><span class="pg-num">1</span>${st.locked ? 'Your answer' : 'Choose your answer'}</div>
    <div class="lab-opts">${opts}</div>
    ${preview}
    ${
      st.locked
        ? `<div class="pg-step-h"><span class="pg-num">2</span>What happened when option ${letter(sel)} ran</div><ol class="pg-trace" id="labTrace"></ol><div id="labVerdict"></div>`
        : `<div class="lab-lock"><button class="primary big" data-lrun ${sel == null ? 'disabled' : ''}>🔒 Lock in ${sel == null ? 'an answer' : letter(sel)} and run (mock)</button><span class="muted small">${sel == null ? 'Pick A–D first. Think it through as you would in the exam.' : 'You can still change your pick.'}</span></div>`
    }`;
  if (st.locked) {
    const trace = $('#labTrace');
    lab.options[sel].trace.forEach((t) => trace.insertAdjacentHTML('beforeend', traceStep(t)));
    labVerdict(l, li);
  }
}

const traceStep = (t) => `<li class="pg-ev who-${esc(t.who)}"><span class="pg-who">${PG_WHO[t.who] || esc(t.who)}</span><div class="pg-msg">${inline(t.text)}</div></li>`;

// Play trace steps one by one into a container, then call done().
function playTrace(container, steps, done) {
  clearTimeout(pgTimer);
  container.innerHTML = '';
  let n = 0;
  const step = () => {
    if (!container.isConnected) return;
    const t = steps[n++];
    if (!t) return done && done();
    container.insertAdjacentHTML('beforeend', traceStep(t));
    if (!container.closest('[hidden]')) container.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    pgTimer = setTimeout(step, 550);
  };
  step();
}

function labVerdict(l, li) {
  const lab = l.study.labs[li];
  const st = labState(li);
  const pick = lab.options[st.sel];
  const best = lab.options[lab.answer];
  const ok = st.sel === lab.answer;
  const cmp = st.cmp;
  const others = lab.options
    .map((o, oi) => `<button class="lab-cmp${cmp === oi ? ' active' : ''} ${o.result === 'good' ? 'g' : 'b'}" data-lcmp="${oi}">${o.result === 'good' ? '✓' : '✗'} Run ${letter(oi)}</button>`)
    .join('');
  const next = li < l.study.labs.length - 1
    ? `<button class="primary" data-lab="${li + 1}">Next scenario →</button>`
    : `<button class="primary" data-step="3">Revise the rule →</button>`;
  $('#labVerdict').innerHTML = `
    <div class="pg-result ${ok ? 'ok' : 'bad'}"><div class="pg-res-h"><span class="pg-res-tag">${ok ? '✓ Correct' : '✗ Not the best answer'}</span><b>${inline(pick.verdict)}</b></div><div class="pg-res-why">${inline(pick.why)}</div></div>
    ${ok ? '' : `<div class="pg-result ok lab-best"><div class="pg-res-h"><span class="pg-res-tag">Best answer: ${letter(lab.answer)}</span><b>${inline(best.text)}</b></div><div class="pg-res-why">${inline(best.why)}</div></div>`}
    <div class="callout lab-take"><div class="eyebrow">🎯 Exam takeaway</div><div>${inline(lab.takeaway)}</div></div>
    <div class="pg-step-h"><span class="pg-num">3</span>Compare: run any option and see why it works or fails</div>
    <div class="lab-cmps">${others}</div>
    <div id="labCmp"></div>
    <div class="lab-foot"><button class="ghost" data-lretry>↻ Try this scenario again</button>${next}</div>`;
  if (cmp != null) labCompare(cmp, false);
}

function labSelect(oi) {
  const st = labState(learn.lab.i);
  if (st.locked) return;
  st.sel = oi;
  labRender();
}

function labRun() {
  const l = lessonById(learn.view);
  const li = learn.lab.i;
  const st = labState(li);
  if (st.sel == null) return;
  st.locked = true;
  const all = labScores();
  const mine = all[l.id] || (all[l.id] = {});
  if (mine[li] == null) mine[li] = st.sel === l.study.labs[li].answer; // first attempt counts
  setStore(examStoreKey('labScores'), all);
  labRender(); // draws the options; replace the instant trace with an animated one
  $('#labVerdict').hidden = true;
  playTrace($('#labTrace'), l.study.labs[li].options[st.sel].trace, () => {
    const v = $('#labVerdict');
    if (!v) return;
    v.hidden = false;
    v.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

function labCompare(oi, animate = true) {
  const l = lessonById(learn.view);
  const li = learn.lab.i;
  const o = l.study.labs[li].options[oi];
  labState(li).cmp = oi;
  document.querySelectorAll('#learnMain .lab-cmp').forEach((b) => b.classList.toggle('active', b.dataset.lcmp === String(oi)));
  const box = $('#labCmp');
  box.innerHTML = `<div class="lab-cmp-card ${o.result === 'good' ? 'g' : 'b'}">
    <div class="lab-lbl">Option ${letter(oi)}: ${inline(o.text)}</div>
    ${o.code ? `<div data-codeof="${li}:${oi}">${codePanel(o, `Option ${letter(oi)}`)}</div>` : ''}
    <ol class="pg-trace"></ol><div class="lab-cmp-v"></div></div>`;
  const tr = box.querySelector('.pg-trace');
  const fin = () => {
    box.querySelector('.lab-cmp-v').innerHTML = `<div class="pg-result ${o.result === 'good' ? 'ok' : 'bad'}"><div class="pg-res-h"><span class="pg-res-tag">${o.result === 'good' ? '✓ Works' : '✗ Fails'}</span><b>${inline(o.verdict)}</b></div><div class="pg-res-why">${inline(o.why)}</div></div>`;
  };
  if (animate) playTrace(tr, o.trace, fin);
  else (o.trace.forEach((t) => tr.insertAdjacentHTML('beforeend', traceStep(t))), fin());
}

function labGo(li) {
  learn.lab.i = li;
  labRender();
  const p = $('#learnMain .playground');
  if (p && !p.closest('[hidden]')) p.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/* ---------- Weak-lesson ranking (shared by the daily plan and the cheat sheet) ---------- */

// Lower is weaker: recent practice accuracy and the last quiz score, whichever is worse. null = no data.
function lessonScore(l, stats, qs) {
  const parts = [];
  if (stats[l.id]) parts.push(stats[l.id].pct);
  if (qs[l.id]) parts.push(Math.round((100 * qs[l.id].score) / qs[l.id].total));
  return parts.length ? Math.min(...parts) : null;
}
function weakLessons() {
  const stats = taskStats();
  const qs = quizScores();
  const read = readLessons();
  return learn.lessons
    .map((l) => ({ l, read: read.has(l.id), score: lessonScore(l, stats, qs), w: DOMAIN_WEIGHT[l.domain] }))
    .sort((a, b) => (a.read !== b.read ? (a.read ? 1 : -1) : (a.score ?? 101) - (b.score ?? 101) || b.w - a.w));
}

/* ---------- ⚡ Rule drill: spaced-repetition flashcards built from every lesson's traps ---------- */

const DRILL_DAYS = [0, 1, 3, 7, 14]; // Leitner box -> days until the card is due again
const DRILL_SIZE = 15;
const drillStore = () => getStore(examStoreKey('drillBoxes'), {});
const drillCards = () => learn.lessons.flatMap((l) => (l.traps || []).map((t, ti) => ({ id: `${l.id}#${ti}`, l, t })));
function drillDue() {
  const box = drillStore();
  const now = Date.now();
  return drillCards().filter((c) => !box[c.id] || box[c.id].due <= now).length;
}

function drillStart() {
  const box = drillStore();
  const now = Date.now();
  const weak = new Map(weakLessons().map((x, i) => [x.l.id, i]));
  const pick = drillCards()
    .map((c) => {
      const b = box[c.id];
      // Due reviews first (lowest box first), then new cards from weaker lessons; jitter keeps rounds varied.
      const rank = b ? (b.due <= now ? b.box : 50 + (b.due - now) / 864e5) : 10 + weak.get(c.l.id) / 3;
      return { c, rank: rank + Math.random() * 2 };
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, DRILL_SIZE)
    .map((x) => x.c.id);
  learn.drill = { queue: pick, i: 0, shown: false, got: 0, missed: [], requeued: new Set() };
  renderDrill();
}

function drillGrade(ok) {
  const d = learn.drill;
  const id = d.queue[d.i];
  const box = drillStore();
  const cur = box[id] || { box: 0 };
  const nb = ok ? Math.min(cur.box + 1, DRILL_DAYS.length - 1) : 0;
  box[id] = { box: nb, due: Date.now() + DRILL_DAYS[nb] * 864e5 };
  setStore(examStoreKey('drillBoxes'), box);
  if (ok) d.got++;
  else {
    if (!d.missed.includes(id)) d.missed.push(id);
    if (!d.requeued.has(id)) d.requeued.add(id), d.queue.push(id); // one more go at the end of the round
  }
  d.i++;
  d.shown = false;
  renderDrill();
}

function renderDrill() {
  const box = drillStore();
  const cards = drillCards();
  const mastered = cards.filter((c) => box[c.id] && box[c.id].box >= 3).length;
  const head = `<div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> Rule drill</div>
    <h1>⚡ Rule drill</h1>
    <p class="muted">A candidate's tempting wrong answer is shown. Say which rule beats it and why, then flip the card. Cards you miss come back sooner. Keys: <kbd>Space</kbd> flip · <kbd>1</kbd> missed · <kbd>2</kbd> got it.</p>
    <div class="drill-stats"><span><b>${mastered}</b>/${cards.length} mastered</span><span><b>${drillDue()}</b> due now</span></div>`;
  const d = learn.drill;
  if (!d) {
    $('#learnMain').innerHTML = `<div class="lv">${head}<div class="card drill-start"><p>${DRILL_SIZE} cards per round, about 5 minutes. Due cards come first, then new ones from your weakest lessons.</p><button class="primary big" data-drill="start">Start a round →</button></div></div>`;
    return;
  }
  if (d.i >= d.queue.length) {
    const total = d.queue.length - d.requeued.size;
    const missed = [...new Set(d.missed)].map((id) => cards.find((c) => c.id === id)).filter(Boolean);
    $('#learnMain').innerHTML = `<div class="lv">${head}
      <div class="card quiz-done ${d.missed.length ? 'bad' : 'ok'}"><div class="qd-score"><b>${Math.max(0, total - missed.length)}/${total}</b><span>first try</span></div>
        <div class="qd-text"><h2>${missed.length ? 'Round done. Review the ones you missed.' : '✓ Clean round!'}</h2><p>Missed cards are due again straight away; correct ones move to a longer interval.</p>
        <div class="row wrap"><button class="primary" data-drill="start">Another round →</button><button class="ghost" data-view="overview">Back to curriculum</button></div></div></div>
      ${missed.length ? `<h2 class="ov-h">Missed this round</h2><div class="traps">${missed
        .map((c) => `<div class="trap"><div class="t-wrong">✗ ${inline(c.t.wrong)}</div><div class="t-why"><b>Rule:</b> ${inline(c.l.rule || '')}</div><button class="ghost small-btn" data-lesson="${esc(c.l.id)}" data-at="3">Revise ${esc(c.l.id)} →</button></div>`)
        .join('')}</div>` : ''}</div>`;
    return;
  }
  const c = cards.find((x) => x.id === d.queue[d.i]);
  const b = box[c.id];
  $('#learnMain').innerHTML = `<div class="lv">${head}
    <div class="drill-bar"><i style="width:${(100 * d.i) / d.queue.length}%"></i></div>
    <div class="card drill-card" style="--dc: var(--d${c.l.domain})">
      <div class="drill-top"><span class="chip dom-chip">${(learn.path.find((p) => p.id === c.l.domain) || {}).icon || DOMAIN_ICON[c.l.domain] || '📘'} ${esc(c.l.id)} ${esc(taskName(c.l))}</span><span class="muted small">Card ${d.i + 1} of ${d.queue.length}${b ? ` · box ${b.box + 1}/5` : ' · new'}</span></div>
      <div class="eyebrow">A candidate picks</div>
      <div class="drill-front">✗ ${inline(c.t.wrong)}</div>
      <div class="drill-ask">Which rule beats this, and why does it fail?</div>
      ${
        d.shown
          ? `<div class="drill-back"><div class="callout rule"><div class="eyebrow">Decision rule</div><div>${inline(c.l.rule || '')}</div></div><div class="drill-why"><b>Why it fails:</b> ${inline(c.t.why)}</div></div>
             <div class="drill-grade"><button class="secondary" data-drill="miss">✗ Missed <kbd>1</kbd></button><button class="primary" data-drill="got">✓ Got it <kbd>2</kbd></button></div>`
          : `<div class="drill-grade"><button class="primary big" data-drill="flip">Show answer <kbd>Space</kbd></button></div>`
      }
    </div></div>`;
}

document.addEventListener('keydown', (e) => {
  if (!$('#screen-learn').classList.contains('active')) return;
  if (e.target.closest && e.target.closest('input, textarea, select')) return;
  if (learn.view === 'drill' && learn.drill) {
    const d = learn.drill;
    if (d.i >= d.queue.length) return;
    if (e.code === 'Space' && !d.shown) (e.preventDefault(), (d.shown = true), renderDrill());
    else if (d.shown && e.key === '1') drillGrade(false);
    else if (d.shown && e.key === '2') drillGrade(true);
    return;
  }
  if (learn.view === 'cards') {
    const fc = learn.fc;
    if (!fc.queue.length || fc.i >= fc.queue.length) return;
    if (e.code === 'Space') (e.preventDefault(), (fc.shown = !fc.shown), renderFlashcards());
    else if (fc.shown && e.key === '1') flashGrade(false);
    else if (fc.shown && e.key === '2') flashGrade(true);
    else if (e.key === 'ArrowRight') (e.preventDefault(), (fc.i = Math.min(fc.queue.length - 1, fc.i + 1)), (fc.shown = false), renderFlashcards());
    else if (e.key === 'ArrowLeft') (e.preventDefault(), (fc.i = Math.max(0, fc.i - 1)), (fc.shown = false), renderFlashcards());
    return;
  }
  if (lessonById(learn.view) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === '[' && learn.step > 0) (e.preventDefault(), goStep(learn.step - 1));
    else if (e.key === ']' && learn.step < STEPS.length - 1) (e.preventDefault(), goStep(learn.step + 1));
  }
});

/* ---------- 🃏 Active-recall flashcards (Quick recall + Decision rules + Glossary) ---------- */

const flashStore = () => getStore(examStoreKey('flashBoxes'), {});
function flashDeck() {
  const cards = [];
  for (const l of learn.lessons) {
    if (l.rule) {
      cards.push({
        id: `fc:${l.id}:rule`,
        kind: 'rule',
        kindLabel: 'Decision rule',
        task: l.id,
        domain: l.domain,
        front: `Task ${l.id} (${taskName(l)}): what is the core decision rule?`,
        back: l.rule,
        extra: l.examTip ? `Exam tip: ${l.examTip}` : '',
      });
    }
    ((l.study && l.study.checks) || []).forEach((c, ci) => {
      if (!c || !c.q || !c.a) return;
      cards.push({
        id: `fc:${l.id}:chk${ci}`,
        kind: 'check',
        kindLabel: 'Quick recall',
        task: l.id,
        domain: l.domain,
        front: c.q,
        back: c.a,
        extra: '',
      });
    });
  }
  learn.glossary.forEach((g, gi) => {
    if (!g || !g.term || !g.def) return;
    const dom = Number(String(g.task || '1')[0]) || 1;
    cards.push({
      id: `fc:gl:${gi}:${g.task || '1'}`,
      kind: 'glossary',
      kindLabel: 'Glossary term',
      task: g.task || `${dom}.1`,
      domain: dom,
      front: g.term,
      back: g.def,
      extra: g.plain && g.plain !== g.def ? g.plain : '',
    });
  });
  return cards;
}
function flashStats() {
  const all = flashDeck();
  const box = flashStore();
  return { mastered: all.filter((c) => (box[c.id] || 0) >= 1).length, total: all.length };
}
function flashFilteredDeck() {
  const fc = learn.fc;
  const box = flashStore();
  return flashDeck().filter((c) => {
    if (fc.deck !== 'all' && c.kind !== fc.deck) return false;
    if (fc.dom && String(c.domain) !== String(fc.dom)) return false;
    if (fc.dueOnly && (box[c.id] || 0) >= 1) return false;
    return true;
  });
}
function flashRebuild(shuffleDeck = false) {
  const list = flashFilteredDeck().map((c) => c.id);
  learn.fc.queue = shuffleDeck ? shuffle(list) : list;
  learn.fc.i = 0;
  learn.fc.shown = false;
}
function flashGrade(ok) {
  const fc = learn.fc;
  const id = fc.queue[fc.i];
  if (!id) return;
  const box = flashStore();
  box[id] = ok ? (box[id] || 0) + 1 : 0;
  setStore(examStoreKey('flashBoxes'), box);
  fc.i++;
  fc.shown = false;
  renderLearnNav();
  renderFlashcards();
}
function renderFlashcards() {
  const fc = learn.fc;
  const all = flashDeck();
  const filtered = flashFilteredDeck();
  const validSet = new Set(filtered.map((c) => c.id));
  if (!fc.queue.length || !fc.queue.some((id) => validSet.has(id))) {
    fc.queue = filtered.map((c) => c.id);
    fc.i = Math.min(fc.i, Math.max(0, fc.queue.length - 1));
  }
  const box = flashStore();
  const mastered = all.filter((c) => (box[c.id] || 0) >= 1).length;
  const domSel = `<select id="fcDom">${[['', 'All domains'], ...DOMAINS.map((d) => [String(d), `D${d} ${DOMAIN_NAMES[d]}`])].map(([v, l]) => `<option value="${esc(v)}"${String(fc.dom) === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const controls = `<div class="fc-bar row wrap">
      <div class="row wrap">
        ${[['all', 'All cards'], ['rule', 'Decision rules'], ['check', 'Quick recall'], ['glossary', 'Glossary']].map(([k, lb]) => `<button class="ghost small-btn${fc.deck === k ? ' on' : ''}" data-fcdeck="${k}">${lb}</button>`).join('')}
      </div>
      <div class="row wrap">
        ${domSel}
        <button class="ghost small-btn${fc.dueOnly ? ' on' : ''}" data-fc="dueonly">${fc.dueOnly ? '✓ Unmastered only' : 'Unmastered only'}</button>
        <button class="secondary small-btn" data-fc="shuffle">🔀 Shuffle</button>
      </div>
    </div>`;
  const head = `<div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> Flashcards</div>
    <h1>🃏 Active-recall flashcards</h1>
    <p class="muted">Self-test decision rules, quick-recall checks, and glossary terms. Keys: <kbd>Space</kbd> flip · <kbd>1</kbd> still learning · <kbd>2</kbd> mastered · <kbd>←</kbd> <kbd>→</kbd> browse.</p>
    <div class="drill-stats"><span><b>${mastered}</b>/${all.length} mastered</span><span><b>${filtered.length}</b> in current filter</span></div>
    ${controls}`;
  if (!fc.queue.length) {
    $('#learnMain').innerHTML = `<div class="lv">${head}<div class="card drill-start"><p>${fc.dueOnly ? '🎉 You have mastered every card in this filter!' : 'No flashcards match this filter.'}</p>${fc.dueOnly ? '<button class="secondary" data-fc="dueonly">Show all cards</button>' : ''}</div></div>`;
    return;
  }
  if (fc.i >= fc.queue.length) {
    $('#learnMain').innerHTML = `<div class="lv">${head}<div class="card quiz-done ok"><div class="qd-score"><b>${fc.queue.length}</b><span>reviewed</span></div>
      <div class="qd-text"><h2>Deck complete!</h2><p>Mastered cards stay ticked off across sessions. Shuffle for another pass or switch domains above.</p>
      <div class="row wrap"><button class="primary" data-fc="shuffle">Shuffle &amp; restart →</button><button class="ghost" data-view="cram">Open Exam cram sheet</button></div></div></div></div>`;
    return;
  }
  const c = all.find((x) => x.id === fc.queue[fc.i]);
  if (!c) return flashRebuild(false), renderFlashcards();
  const streak = box[c.id] || 0;
  $('#learnMain').innerHTML = `<div class="lv">${head}
    <div class="drill-bar"><i style="width:${(100 * fc.i) / fc.queue.length}%"></i></div>
    <div class="card drill-card fc-card" style="--dc: var(--d${c.domain})">
      <div class="drill-top">
        <span class="chip dom-chip">D${c.domain} · ${esc(c.kindLabel)} · ${esc(c.task)}</span>
        <span class="muted small">Card ${fc.i + 1} of ${fc.queue.length} · ${streak ? `✓ mastered (${streak}×)` : 'unmastered'}</span>
      </div>
      <div class="drill-front">${inline(c.front)}</div>
      ${
        fc.shown
          ? `<div class="drill-back"><div class="callout rule"><div class="eyebrow">Answer</div><div>${inline(c.back)}</div></div>${c.extra ? `<div class="drill-why">${inline(c.extra)}</div>` : ''}
             <div class="row wrap" style="margin-top:10px"><button class="ghost small-btn" data-lesson="${esc(c.task)}" data-at="3">Open lesson ${esc(c.task)} →</button></div></div>
             <div class="drill-grade"><button class="secondary" data-fc="miss">↺ Still learning <kbd>1</kbd></button><button class="primary" data-fc="got">✓ Got it <kbd>2</kbd></button></div>`
          : `<div class="drill-grade"><button class="primary big" data-fc="flip">Flip card <kbd>Space</kbd></button></div>`
      }
    </div></div>`;
}

/* ---------- 🎯 Exam cram sheet (48-hour final review: flagged + notes + weak + rules) ---------- */

function renderCram() {
  const dom = learn.cramDom || '';
  const flags = lessonFlags();
  const notes = lessonNotes();
  const stats = taskStats();
  const qs = quizScores();
  const lessons = learn.lessons.filter((l) => !dom || String(l.domain) === String(dom));
  const flaggedOrNotes = learn.lessons.filter((l) => flags.has(l.id) || notes[l.id] || (stats[l.id] && stats[l.id].pct < 70) || (qs[l.id] && qs[l.id].score < Math.ceil(qs[l.id].total * 0.75)));
  const itemsN = (CERT && CERT.items) || 60;
  const minsN = (CERT && CERT.minutes) || 120;
  const secPerQ = Math.round((minsN * 60) / itemsN);
  const f = learn.facts || {};
  const rulesHtml = DOMAINS.filter((d) => !dom || String(d) === String(dom))
    .map((d) => {
      const ls = lessons.filter((l) => l.domain === d);
      if (!ls.length) return '';
      return `<section class="cram-dom" style="--dc: var(--d${d})">
        <h2><i class="ln-dot"></i>Domain ${d} — ${esc(DOMAIN_FULL[d])} (${DOMAIN_WEIGHT[d]}%)</h2>
        <div class="cram-list">${ls
          .map((l) => {
            const topTrap = (l.traps || [])[0];
            return `<div class="card cram-card">
              <div class="row between wrap"><b>${esc(l.id)} ${esc(taskName(l))}</b><span class="row">${flags.has(l.id) ? '<span class="chip flag-chip">⚑ Flagged</span>' : ''}<button class="ghost small-btn" data-lesson="${esc(l.id)}" data-at="3">Revise →</button></span></div>
              ${l.rule ? `<div class="cram-rule"><b>Rule:</b> ${inline(l.rule)}</div>` : ''}
              ${l.examTip ? `<div class="small muted"><b>Exam tip:</b> ${inline(l.examTip)}</div>` : ''}
              ${topTrap ? `<div class="small cram-trap"><b>✗ Trap:</b> ${inline(topTrap.wrong)}</div>` : ''}
              ${notes[l.id] ? `<div class="cram-note small"><b>✎ My note:</b> ${inline(notes[l.id])}</div>` : ''}
            </div>`;
          })
          .join('')}</div>
      </section>`;
    })
    .join('');
  $('#learnMain').innerHTML = `<div class="lv">
    <div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> Exam cram sheet</div>
    <div class="row between wrap">
      <h1>🎯 Exam cram sheet</h1>
      <div class="row wrap"><button class="secondary" type="button" data-listen="cram">🎧 Listen</button><button class="secondary" data-act="print">🖨️ Print 1-page rules</button><button class="primary" data-act="print-full">🖨️ Print full cram + notes</button></div>
    </div>
    <p class="muted">Final-hour review for <b>${esc(certName())} (${esc(certCode())})</b>: pacing target, official exam-day rules, your personal watchlist, and every decision rule.</p>
    <div class="facts">
      <span><b>${clock(secPerQ)}</b> target pace / question</span>
      <span><b>720</b>/1000 passing scaled score</span>
      ${f.cancellation ? `<span>${esc(f.cancellation.split(';')[0])}</span>` : ''}
      <span><b>${flaggedOrNotes.length}</b> on your watchlist</span>
    </div>
    <div class="cram-filters row wrap">
      <button class="ghost small-btn${!dom ? ' on' : ''}" data-cramdom="">All domains (${learn.lessons.length})</button>
      ${DOMAINS.map((d) => `<button class="ghost small-btn${String(dom) === String(d) ? ' on' : ''}" data-cramdom="${d}">D${d} ${esc(DOMAIN_NAMES[d])}</button>`).join('')}
    </div>
    ${
      flaggedOrNotes.length
        ? `<div class="card flagged"><div class="eyebrow">★ Your personal watchlist (flagged, notes, or &lt;70% accuracy)</div><div class="flag-list">${flaggedOrNotes
            .map((l) => `<button class="secondary small-btn" data-lesson="${esc(l.id)}" data-at="3">${esc(l.id)} ${esc(taskName(l))}${flags.has(l.id) ? ' ⚑' : ''}${notes[l.id] ? ' ✎' : ''}</button>`)
            .join('')}</div></div>`
        : ''
    }
    ${rulesHtml}
  </div>`;
}

/* ---------- 📅 Exam date countdown and today's plan ---------- */

// Today as YYYY-MM-DD in local time (toISOString would give the UTC date).
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const fmtDay = (v) => new Date(`${v}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// In-page month calendar. The native <input type="date"> popup misbehaves in this frameless window on Windows.
function calendarHtml() {
  const today = localDay();
  if (!learn.cal) {
    const start = new Date(`${learn.prevDate || today}T00:00:00`);
    learn.cal = { y: start.getFullYear(), m: start.getMonth(), sel: learn.prevDate || '' };
  }
  const { y, m, sel } = learn.cal;
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7; // weeks start on Monday
  const days = new Date(y, m + 1, 0).getDate();
  const now = new Date();
  const atStart = y === now.getFullYear() && m === now.getMonth();
  const cells = Array.from({ length: lead }, () => '<span></span>');
  for (let d = 1; d <= days; d++) {
    const v = localDay(new Date(y, m, d));
    const cls = [v === sel && 'sel', v === today && 'today'].filter(Boolean).join(' ');
    cells.push(`<button class="${cls}" data-calday="${v}"${v < today ? ' disabled' : ''}>${d}</button>`);
  }
  return `<div class="cal">
    <div class="cal-head"><button class="ghost" data-act="cal-prev"${atStart ? ' disabled' : ''} aria-label="Previous month">‹</button>
      <b>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
      <button class="ghost" data-act="cal-next" aria-label="Next month">›</button></div>
    <div class="cal-grid">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => `<i>${w}</i>`).join('')}${cells.join('')}</div>
    <button class="primary" data-act="set-date"${sel ? '' : ' disabled'}>Set date</button></div>`;
}

function saveExamDate() {
  const v = (learn.cal || {}).sel;
  if (!v || v < localDay()) return;
  learn.prevDate = '';
  learn.cal = null;
  learn.calOpen = false;
  setStore(examStoreKey('examDate'), v);
  renderOverview();
}

function planHtml() {
  const date = getStore(examStoreKey('examDate'), '');
  if (!date && !learn.calOpen) {
    return `<div class="card plan plan-empty plan-mini"><div><div class="eyebrow">📅 Exam date</div><b>Set your exam date for a countdown and a daily plan.</b></div>
      <button class="secondary" data-act="cal-open">Pick a date →</button></div>`;
  }
  if (!date) {
    return `<div class="card plan plan-empty"><div><div class="eyebrow">📅 Exam date</div><b>Set your exam date to get a countdown and a daily plan.</b>
      <div class="muted small" id="calPicked">${learn.cal && learn.cal.sel ? `Selected: ${fmtDay(learn.cal.sel)}` : 'Pick a day in the calendar.'}</div></div>
      ${calendarHtml()}</div>`;
  }
  const today = new Date(new Date().toDateString());
  const days = Math.round((new Date(`${date}T00:00:00`) - today) / 864e5);
  const weak = weakLessons();
  const scores = labScores();
  const items = [];
  if (days < 0) {
    items.push(['🎓', 'Exam date has passed. Set a new date if you are retaking.', '']);
  } else if (days === 0) {
    items.push(['🧘', '<b>Exam day.</b> No new material. Skim the cheat sheet, then rest.', '<button class="secondary small-btn" data-act="print">🖨️ Cheat sheet</button>']);
    items.push(['⚡', 'One short rule drill to warm up.', '<button class="secondary small-btn" data-view="drill">Drill →</button>']);
  } else {
    weak.slice(0, 2).forEach(({ l, read, score }) => {
      items.push([read ? '📝' : '📖', `<b>${esc(l.id)} ${esc(taskName(l))}</b> <span class="muted">${read ? `weakest so far${score != null ? ` · ${score}%` : ''}` : 'not studied yet'}</span>`, `<button class="secondary small-btn" data-lesson="${esc(l.id)}" data-at="${read ? 3 : 0}">${read ? 'Revise' : 'Study'} →</button>`]);
    });
    const labLesson = weak.find(({ l }) => (l.study && l.study.labs || []).some((_, i) => (scores[l.id] || {})[i] == null));
    if (labLesson) items.push(['🧪', `Scenario lab: <b>${esc(labLesson.l.id)} ${esc(taskName(labLesson.l))}</b>`, `<button class="secondary small-btn" data-lesson="${esc(labLesson.l.id)}" data-at="2">Open lab →</button>`]);
    const due = drillDue();
    items.push(['⚡', `Rule drill: <b>${Math.min(due, DRILL_SIZE)}</b> cards (${due} due)`, '<button class="secondary small-btn" data-view="drill">Drill →</button>']);
    const every = days <= 7 ? 2 : 5;
    if (days <= 2 || days % every === 0) items.push(['⏱️', `<b>Full mock exam</b> <span class="muted">${(CERT && CERT.items) || 60} questions, ${(CERT && CERT.minutes) || 120} minutes${days <= 7 ? ' · final week: every other day' : ''}</span>`, '<button class="primary small-btn" data-act="mock">Start →</button>']);
    if (days === 1) items.push(['🖨️', 'Print the cheat sheet for tomorrow morning.', '<button class="secondary small-btn" data-act="print">Print →</button>']);
  }
  return `<div class="card plan">
    <div class="plan-head"><div class="plan-count"><b>${Math.max(days, 0)}</b><span>day${days === 1 ? '' : 's'} left</span></div>
      <div class="plan-title"><div class="eyebrow">📅 Today's plan</div><div class="muted small">Exam on ${new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · <a data-act="clear-date">change date</a></div></div></div>
    <ol class="plan-list">${items.map(([ic, t, btn]) => `<li><span class="plan-ic">${ic}</span><span class="plan-t">${t}</span>${btn}</li>`).join('')}</ol>
  </div>`;
}

/* ---------- 🖨️ One-page cheat sheet (all 30 decision rules + traps of your weakest lessons) ---------- */

function printSheet(mode = 'rules') {
  const weak = weakLessons().filter((x) => x.read && x.score != null).slice(0, 6);
  const notes = lessonNotes();
  const flags = lessonFlags();
  const full = mode === 'full';
  const rules = DOMAINS
    .map((d) => `<h3>D${d} ${esc(DOMAIN_FULL[d])} · ${DOMAIN_WEIGHT[d]}%</h3><ul>${learn.lessons
      .filter((l) => l.domain === d)
      .map((l) => {
        const extra = full ? `${l.examTip ? ` — <i>Tip: ${inline(l.examTip)}</i>` : ''}${notes[l.id] ? ` <br/><b>Note:</b> ${inline(notes[l.id])}` : ''}` : '';
        return `<li><b>${esc(l.id)}${flags.has(l.id) ? ' ⚑' : ''}</b> ${inline(l.rule || l.title)}${extra}</li>`;
      })
      .join('')}</ul>`)
    .join('');
  const traps = (full ? learn.lessons.filter((l) => flags.has(l.id) || (weak.some((w) => w.l.id === l.id))) : weak.map((w) => w.l))
    .slice(0, 10)
    .map((l) => `<h3>${esc(l.id)} ${esc(taskName(l))}</h3><ul>${(l.traps || []).slice(0, 3).map((t) => `<li>✗ ${inline(t.wrong)}</li>`).join('')}</ul>`)
    .join('');
  let el = document.getElementById('printSheet');
  if (!el) (el = document.createElement('div')), (el.id = 'printSheet'), document.body.appendChild(el);
  el.innerHTML = `<h1>${esc(certCode())} ${full ? 'cram guide &amp; notes' : 'cheat sheet'}</h1><p class="ps-sub">${esc(examFactLine())}</p><h2>Decision rules</h2>${rules}${traps ? `<h2>Traps to watch</h2>${traps}` : ''}`;
  window.print();
}

/* ---------- Quick reference & glossary ---------- */

function renderGlossaryResults() {
  const q = learn.filter.trim().toLowerCase();
  const rows = learn.glossary.filter((g) => !q || `${g.term} ${g.def} ${g.task}`.toLowerCase().includes(q));
  const byDomain = DOMAINS
    .map((d) => {
      const gs = rows.filter((g) => String(g.task)[0] === String(d));
      if (!gs.length) return '';
      return `<h2 class="g-dom" style="--dc: var(--d${d})"><i class="ln-dot"></i>D${d} ${esc(DOMAIN_FULL[d])}</h2><div class="g-grid">${gs
        .map((g) => `<div class="g-card" style="--dc: var(--d${d})"><div class="g-term"><code>${esc(g.term)}</code><button class="g-task" data-lesson="${esc(g.task)}" title="Open lesson">${esc(g.task)} →</button></div><div class="g-def">${inline(g.def)}</div></div>`)
        .join('')}</div>`;
    })
    .join('');
  if ($('#glossCount')) {
    $('#glossCount').textContent = q ? `${rows.length} of ${learn.glossary.length} terms` : `${learn.glossary.length} terms`;
  }
  const box = $('#glossResults');
  if (box) box.innerHTML = byDomain || '<p class="muted">No matching terms.</p>';
}

function renderGlossary() {
  $('#learnMain').innerHTML = `<div class="lv">
    <div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> Quick reference</div>
    <div class="row between wrap"><h1>Quick reference &amp; glossary</h1><button class="secondary" data-act="print">🖨️ Print cheat sheet</button></div>
    <p class="muted">One decision rule per lesson, then every key term. Click a card to open its lesson.</p>
    <div class="ref-grid">
      ${learn.lessons.map((l) => `<button class="ref-card" style="--dc: var(--d${l.domain})" data-lesson="${esc(l.id)}"><b>${esc(l.id)}</b> ${inline(l.rule || l.title)}</button>`).join('')}
    </div>
    <h2 class="ov-h">Glossary</h2>
    <div class="gloss-bar">
      <div class="search-field gloss-search-wrap">
        ${SEARCH_SVG}
        <input id="glossSearch" placeholder="Search ${learn.glossary.length} terms by name or definition…" value="${esc(learn.filter)}" autocomplete="off" />
        <button id="glossClear" class="search-clear" type="button" data-act="gloss-clear"${learn.filter ? '' : ' hidden'} aria-label="Clear search">✕</button>
      </div>
      <span id="glossCount" class="muted small"></span>
    </div>
    <div id="glossResults"></div>
  </div>`;
  renderGlossaryResults();
}

function openLesson(id) {
  learn.view = id;
  show('learn');
}

// Practise one task statement: every bank question for it, unseen first.
function practiseTask(id) {
  const items = bankFor(id);
  if (!items.length) return toast('No bank questions for this task statement yet.');
  setRead(id, true);
  startBankSession({ length: String(items.length), focus: 'task', items, level: 'adaptive', title: `Task ${id} · ${TASK_NAMES[id] || ''}` });
}

/* ---------- Mastery meter and study path ---------- */

// Each topic climbs Basics (the lesson quiz) → Exam-level → Expert → Diabolical (bank questions).
// A level is passed at 75%; passing it unlocks the next. Basics uses the last quiz score; a bank question
// counts as mastered while your latest answer to it is correct. Levels without questions are skipped.
const PASS_SHARE = 0.75;
function topicMeter(l, stats = bankStats(), qs = quizScores()) {
  const levels = [];
  const quiz = (l.study && l.study.quiz) || [];
  if (quiz.length) levels.push({ key: 'basics', name: 'Basics', n: quiz.length, mastered: Math.min(quiz.length, (qs[l.id] || {}).score || 0) });
  const items = bankFor(l.id);
  for (const d of DIFFICULTIES) {
    const pool = items.filter((it) => it.difficulty === d);
    if (pool.length) levels.push({ key: d, name: d, diff: d, pool, n: pool.length, mastered: pool.filter((it) => (stats[it.id] || {}).lastCorrect).length });
  }
  let open = true;
  for (const lv of levels) {
    lv.need = Math.ceil(PASS_SHARE * lv.n);
    lv.passed = lv.mastered >= lv.need;
    lv.unlocked = open;
    open = open && lv.passed;
  }
  const progress = levels.length ? levels.reduce((a, lv) => a + Math.min(1, lv.mastered / lv.need), 0) / levels.length : 0;
  return { levels, progress, cur: levels.find((lv) => !lv.passed) };
}

function meterHtml(l) {
  const m = topicMeter(l);
  if (!m.levels.length) return '';
  const segs = m.levels
    .map((lv, i) => {
      const state = lv.passed ? ' passed' : !lv.unlocked ? ' locked' : lv === m.cur ? ' cur' : '';
      const act = !lv.unlocked
        ? `data-locked="Locked: pass ${esc(m.levels[i - 1].name)} first."`
        : lv.key === 'basics'
          ? `data-step="${STEPS.length - 1}" title="The lesson quiz"`
          : `data-act="climb" data-diff="${esc(lv.diff)}" title="Practise all ${lv.n} ${esc(lv.name)} questions for ${esc(l.id)}"`;
      return `<button class="tm-seg ${lv.diff ? diffClass(lv.diff) : 'diff-basics'}${state}" ${act}>
        <span class="tm-top"><b>${lv.passed ? '✓ ' : lv.unlocked ? '' : '🔒 '}${esc(lv.name)}</b><span>${lv.mastered}/${lv.n}</span></span>
        <span class="tm-bar"><i style="width:${Math.round(100 * Math.min(1, lv.mastered / lv.need))}%"></i></span>
        <span class="tm-sub">${lv.passed ? 'Passed' : `${lv.need - lv.mastered} more to pass`}</span>
      </button>`;
    })
    .join('<span class="tm-arrow" aria-hidden="true">›</span>');
  return `<div class="tmeter">
    <div class="tm-head"><b>Mastery ${Math.round(100 * m.progress)}%</b><span class="muted small">Get 75% of a level right to unlock the next one. Your latest answer to each question counts.</span></div>
    <div class="tm-row">${segs}</div>
  </div>`;
}
function refreshMeter() {
  const el = $('#learnMain .tmeter');
  const l = lessonById(learn.view);
  if (el && l) el.outerHTML = meterHtml(l);
}

// One level of one topic as a bank session: unseen and missed questions come first.
function climbTask(id, diff) {
  const l = lessonById(id);
  const lv = l && topicMeter(l).levels.find((x) => x.diff === diff);
  if (!lv) return toast('No bank questions for this level yet.');
  startBankSession({ length: String(lv.n), focus: 'task', items: lv.pool, level: diff, climb: id, title: `Task ${id} · ${diff}` });
}

// The study path: domains in the order from data/exam.json (Claude Code first), lessons in order inside each.
function pathLessons() {
  const order = learn.path.length ? learn.path.map((d) => d.id) : DOMAINS;
  return order.flatMap((d) => learn.lessons.filter((l) => l.domain === d));
}
// Read each topic and pass its Basics and Exam-level, in path order. Then Expert everywhere, then Diabolical, then a mock.
function nextStep() {
  const read = readLessons();
  const stats = bankStats();
  const qs = quizScores();
  const ls = pathLessons();
  const cur = new Map(ls.map((l) => [l, topicMeter(l, stats, qs).cur]));
  for (const l of ls) {
    if (!read.has(l.id)) return { kind: 'learn', l };
    const lv = cur.get(l);
    if (lv && (lv.key === 'basics' || lv.key === 'Exam-level')) return { kind: 'climb', l, lv };
  }
  for (const tier of ['Expert', 'Diabolical']) {
    for (const l of ls) if (cur.get(l) && cur.get(l).key === tier) return { kind: 'climb', l, lv: cur.get(l) };
  }
  return { kind: 'mock' };
}
function pathView() {
  const s = nextStep();
  const eyebrow = !readLessons().size && !Object.keys(quizScores()).length ? 'Start here' : 'Next on your path';
  if (s.kind === 'learn') {
    const at = savedStep(s.l.id);
    const dom = learn.path.find((d) => d.id === s.l.domain);
    const first = pathLessons().find((l) => l.domain === s.l.domain) === s.l;
    return {
      eyebrow,
      btn: at ? 'Continue' : 'Start',
      attrs: `data-lesson="${esc(s.l.id)}"`,
      title: `${at ? 'Continue' : 'Read'} ${s.l.id} ${taskName(s.l)}${at ? ` · ${STEPS[at][2]} step` : ''}`,
      why: first && dom ? `Domain ${dom.id}, ${dom.short}. ${dom.intro.replace(/^Start here:\s*(.)/, (_, c) => c.toUpperCase())}` : 'Work through the lesson, then pass its quiz to unlock exam questions.',
    };
  }
  if (s.kind === 'climb' && s.lv.key === 'basics') {
    return {
      eyebrow,
      btn: 'Take the quiz',
      attrs: `data-lesson="${esc(s.l.id)}" data-at="${STEPS.length - 1}"`,
      title: `Pass the ${s.l.id} quiz (Basics)`,
      why: `Get ${s.lv.need} of ${s.lv.n} right to unlock the exam questions for ${taskName(s.l)}.`,
    };
  }
  if (s.kind === 'climb') {
    const lv = s.lv;
    const tier = lv.key === 'Expert' ? 'Every topic is through Exam-level, so now the Expert questions. ' : lv.key === 'Diabolical' ? 'Last tier: the hardest questions. ' : '';
    return {
      eyebrow,
      btn: 'Practise',
      attrs: `data-act="climb" data-task="${esc(s.l.id)}" data-diff="${esc(lv.diff)}"`,
      title: `${s.l.id} ${taskName(s.l)}: ${lv.name} questions`,
      why: `${tier}${lv.mastered}/${lv.n} mastered, ${lv.need - lv.mastered} more to pass.`,
    };
  }
  return { eyebrow: 'Path complete', btn: 'Start mock exam', attrs: 'data-act="mock"', title: 'Take a full mock exam', why: `Every topic is mastered. Check yourself under exam conditions: ${(CERT && CERT.items) || 60} questions in ${(CERT && CERT.minutes) || 120} minutes.` };
}
// Learn overview hero.
function pathNextHtml() {
  if (!learn.lessons.length) return '';
  const v = pathView();
  return `<div class="path-next"><div class="eyebrow">${esc(v.eyebrow)}</div><button class="primary big" ${v.attrs}>${esc(v.title)} →</button><div class="small muted">${esc(v.why)}</div></div>`;
}
function renderPathCardSync() {
  const el = $('#pathCard');
  if (!el) return;
  el.hidden = !learn.lessons.length;
  if (el.hidden) return;
  const v = pathView();
  const stats = bankStats();
  const qs = quizScores();
  const ms = pathLessons().map((l) => topicMeter(l, stats, qs));
  const pct = Math.round((100 * ms.reduce((a, m) => a + m.progress, 0)) / ms.length);
  el.innerHTML = `<span class="h-ico t-green">🧭</span>
    <div class="pc-main"><div class="eyebrow">${esc(v.eyebrow)}</div><b class="pc-title">${esc(v.title)}</b><div class="small muted">${esc(v.why)}</div></div>
    <div class="pc-prog small muted"><span>Study path ${pct}% · ${ms.filter((m) => !m.cur).length}/${ms.length} topics mastered</span><span class="pc-bar"><i style="width:${pct}%"></i></span></div>
    <button class="primary big" ${v.attrs}>${esc(v.btn)} →</button>`;
}
async function renderPathCard() {
  await loadLearn();
  renderPathCardSync();
}
$('#pathCard').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.act === 'climb') return climbTask(d.task, d.diff);
  if (d.act === 'mock') return startExam();
  if (d.lesson) {
    if (d.at != null) saveStep(d.lesson, Number(d.at));
    openLesson(d.lesson);
  }
});

/* ---------- 🛠️ Hands-on: the guide's 4 preparation exercises as checklists ---------- */

const handsOnDone = () => getStore(examStoreKey('handsOn'), {});
function handsOnCount() {
  const m = handsOnDone();
  const keys = learn.handsOn.flatMap((ex) => ex.steps.map((_, i) => `${ex.id}:${i}`));
  return { done: keys.filter((k) => m[k]).length, total: keys.length };
}
function renderHandsOn() {
  const m = handsOnDone();
  const cards = learn.handsOn
    .map((ex) => {
      const c = ex.steps.filter((_, i) => m[`${ex.id}:${i}`]).length;
      return `<section class="card ho-card">
        <div class="ho-head"><h2>Exercise ${esc(ex.id.replace(/\D/g, ''))}: ${inline(ex.title)}</h2><span class="ho-count${c === ex.steps.length ? ' ok' : ''}">${c}/${ex.steps.length}</span></div>
        <span class="pc-bar ho-bar"><i style="width:${Math.round((100 * c) / ex.steps.length)}%"></i></span>
        <p class="ho-obj">${inline(ex.objective)}</p>
        <div class="ho-topics small">Practises: ${ex.topics
          .map((t) => `<a data-lesson="${esc(t)}" title="${esc((lessonById(t) || {}).title || '')}">${esc(t)}</a>`)
          .join('')}</div>
        <ul class="ho-list">${ex.steps
          .map((st, i) => `<li><label><input type="checkbox" data-ho="${esc(ex.id)}:${i}"${m[`${ex.id}:${i}`] ? ' checked' : ''}><span>${inline(st)}</span></label></li>`)
          .join('')}</ul>
      </section>`;
    })
    .join('');
  $('#learnMain').innerHTML = `<div class="lv">
    <div class="crumbs"><a data-view="overview">${esc(certCode())}</a> <span>/</span> Hands-on exercises</div>
    <h1>Hands-on exercises</h1>
    <p class="lesson-sum">The official guide recommends completing these ${learn.handsOn.length} practical exercises. Reading gets you the concepts; building them makes the scenario questions feel obvious. Tick each step as you finish it, and use the topic links when you get stuck.</p>
    ${cards}
  </div>`;
}
$('#screen-learn').addEventListener('change', (e) => {
  if (e.target.id === 'fcDom') {
    learn.fc.dom = e.target.value;
    flashRebuild(false);
    return renderFlashcards();
  }
  const k = e.target.dataset && e.target.dataset.ho;
  if (!k) return;
  const m = handsOnDone();
  if (e.target.checked) m[k] = true;
  else delete m[k];
  setStore(examStoreKey('handsOn'), m);
  renderHandsOn();
  renderLearnNav();
});

$('#screen-learn').addEventListener('mouseover', (e) => {
  const t = e.target.closest('.term');
  if (t) termTip(t);
});
$('#screen-learn').addEventListener('mouseout', (e) => {
  const t = e.target.closest('.term');
  if (t && !t.contains(e.relatedTarget)) termTip(null);
});
$('#screen-learn').addEventListener('focusin', (e) => termTip(e.target.closest('.term')));
$('#learnMain').addEventListener('scroll', () => termTip(null), { passive: true });

$('#screen-learn').addEventListener('click', (e) => {
  if (!architect() && !learn.lessons.some((l) => l.study)) return; // fallback for custom-only exams
  const term = e.target.closest('.term');
  if (term) return termTip(term);
  const day = e.target.closest('[data-calday]');
  if (day && !day.disabled) return (learn.cal.sel = day.dataset.calday), renderOverview();
  const b = e.target.closest('[data-lesson], [data-view], [data-act], [data-locked], [data-step], [data-stepgo], [data-lab], [data-lopt], [data-lrun], [data-lcmp], [data-lretry], [data-codelang], [data-qopt], [data-qnext], [data-qretry], [data-drill], [data-lnmode], [data-fcdeck], [data-fc], [data-cramdom]');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.locked) return toast(d.locked);
  if (d.lnmode !== undefined) {
    learn.navMode = d.lnmode;
    return renderLearnNav();
  }
  if (d.fcdeck !== undefined) {
    learn.fc.deck = d.fcdeck;
    flashRebuild(false);
    return renderFlashcards();
  }
  if (d.fc) {
    if (d.fc === 'flip') return (learn.fc.shown = true), renderFlashcards();
    if (d.fc === 'miss') return flashGrade(false);
    if (d.fc === 'got') return flashGrade(true);
    if (d.fc === 'dueonly') return (learn.fc.dueOnly = !learn.fc.dueOnly), flashRebuild(false), renderFlashcards();
    if (d.fc === 'shuffle') return flashRebuild(true), renderFlashcards();
  }
  if (d.cramdom !== undefined) {
    learn.cramDom = d.cramdom;
    return renderCram();
  }
  if (d.act === 'climb') return climbTask(d.task || learn.view, d.diff);
  if (d.step) return goStep(Number(d.step));
  if (d.stepgo) return goStep(learn.step + Number(d.stepgo));
  if (d.lab) return labGo(Number(d.lab));
  if (d.lopt) return labSelect(Number(d.lopt));
  if ('lrun' in d) return labRun();
  if (d.lcmp) return labCompare(Number(d.lcmp));
  if ('lretry' in d) {
    learn.lab.s[learn.lab.i] = { sel: null, locked: false, cmp: null };
    return labRender();
  }
  if (d.codelang) return setCodeLang(d.codelang);
  if (d.qopt) return quizAnswer(Number(d.qopt));
  if ('qnext' in d) return quizNext();
  if ('qretry' in d) {
    learn.quiz = { id: learn.view, i: 0, picks: [] };
    return quizRefresh();
  }
  if (d.drill === 'start') return drillStart();
  if (d.drill === 'flip') return (learn.drill.shown = true), renderDrill();
  if (d.drill) return drillGrade(d.drill === 'got');
  if (d.act === 'print') return printSheet('rules');
  if (d.act === 'print-full') return printSheet('full');
  if (d.act === 'mock') return startExam();
  if (d.act === 'clear-date') {
    learn.prevDate = getStore(examStoreKey('examDate'), '');
    learn.cal = null;
    learn.calOpen = true;
    try { localStorage.removeItem(examStoreKey('examDate')); } catch {}
    return renderOverview();
  }
  if (d.act === 'set-date') return saveExamDate();
  if (d.act === 'cal-open') return (learn.calOpen = true), renderOverview();
  if (d.act === 'flag') {
    const on = toggleFlag(learn.view);
    b.textContent = flagLabel(on);
    b.classList.toggle('on', on);
    return renderLearnNav();
  }
  if (d.act === 'focus') {
    const on = !getStore('learnFocus', false);
    setStore('learnFocus', on);
    b.textContent = focusLabel(on);
    return $('#screen-learn').classList.toggle('focus', on);
  }
  if (d.act === 'quick') {
    const on = !getStore('quickRead', false);
    setStore('quickRead', on);
    b.textContent = quickLabel(on);
    b.classList.toggle('on', on);
    return $('#learnMain .lsn').classList.toggle('quick', on);
  }
  if (d.act === 'cal-prev' || d.act === 'cal-next') {
    const c = new Date(learn.cal.y, learn.cal.m + (d.act === 'cal-next' ? 1 : -1), 1);
    Object.assign(learn.cal, { y: c.getFullYear(), m: c.getMonth() });
    return renderOverview();
  }
  if (d.lesson) {
    if (d.at != null) saveStep(d.lesson, Number(d.at));
    learn.view = d.lesson;
    return renderLearn({ animateView: true });
  }
  if (d.view) {
    learn.view = d.view;
    return renderLearn({ animateView: true });
  }
  if (d.act === 'toggle-read') {
    const on = !readLessons().has(learn.view);
    setRead(learn.view, on);
    markReadUi(on);
    return renderLearnNav();
  }
  if (d.act === 'ln-clear') {
    learn.navFilter = '';
    if ($('#lnSearch')) $('#lnSearch').value = '';
    if ($('#lnClear')) $('#lnClear').hidden = true;
    renderLearnNavDomains();
    return $('#lnSearch')?.focus();
  }
  if (d.act === 'gloss-clear') {
    learn.filter = '';
    if ($('#glossSearch')) $('#glossSearch').value = '';
    if ($('#glossClear')) $('#glossClear').hidden = true;
    renderGlossaryResults();
    return $('#glossSearch')?.focus();
  }
  if (d.act === 'practise') return practiseTask(learn.view);
  if (d.act === 'live') return startPractice(`Generate 5 questions, all on task statement ${learn.view} (${TASK_NAMES[learn.view]}), each from a fresh angle.`, `Task ${learn.view}`);
});
$('#screen-learn').addEventListener('input', (e) => {
  if (e.target.id === 'lnSearch') {
    learn.navFilter = e.target.value;
    if ($('#lnClear')) $('#lnClear').hidden = !learn.navFilter;
    return renderLearnNavDomains();
  }
  if (e.target.id === 'lessonNote') {
    const m = lessonNotes();
    const v = e.target.value.trim() ? e.target.value : '';
    if (v) m[learn.view] = v;
    else delete m[learn.view];
    return setStore(examStoreKey('lessonNotes'), m);
  }
  if (e.target.id !== 'glossSearch') return;
  learn.filter = e.target.value;
  if ($('#glossClear')) $('#glossClear').hidden = !learn.filter;
  renderGlossaryResults();
});

// "Study" links on a session's result card open the matching lesson.
$('#log').addEventListener('click', (e) => {
  const b = e.target.closest('[data-study]');
  if (b) openLesson(b.dataset.study);
});
