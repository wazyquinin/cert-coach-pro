/* Claude Cert Coach — full exam simulation: official question count and time limit, 4 random scenarios (when the exam uses scenarios), offline.
 * Free navigation, changeable answers, flag for review, a review screen and auto-submit at 0:00.
 * State is saved after every change, so an exam survives closing the app (the clock keeps running).
 * Loaded after app.js and bank.js and uses their globals. */
'use strict';

const EXAM_SCENARIOS = 4;
const examCount = () => (CERT && CERT.items) || 60;
const examMinutes = () => (CERT && CERT.minutes) || 120;
const examKey = () => (!CERT || CERT.id === 'CCAR-F' ? 'examState' : `examState:${CERT.id}`);
let exam = null; // { id, startedAt, deadline, scenarios, ids, answers, flags, spent, current, view, borrowed }
let examTick = 0;

const examActive = () => !!exam && !exam.submitted;
const examPool = () => {
  const c = examCount();
  if (bank.items.length >= c) return bank.items;
  const seen = new Set(bank.items.map((it) => it.id));
  const cur = typeof curriculumItems === 'function' ? curriculumItems().filter((it) => !seen.has(it.id)) : [];
  return [...bank.items, ...cur];
};
const examItem = (i) => (typeof findOfflineItem === 'function' ? findOfflineItem(exam.ids[i]) : bank.items.find((it) => it.id === exam.ids[i]));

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

// Picks examCount() questions from custom bank + curriculum pool, in the official domain split.
function buildExam() {
  const pool = examPool();
  const scenarios = SCENARIOS.length ? shuffle(SCENARIOS).slice(0, EXAM_SCENARIOS) : [];
  const stats = bankStats();
  const rank = (it) => (it.fromCurriculum ? 0.5 : 0) + (it.difficulty === 'Diabolical' ? 2 : 0) + (stats[it.id] ? 1 : 0) + Math.random();
  const targets = apportion(examCount(), DOMAIN_WEIGHT);
  const ids = [];
  let borrowed = 0;
  for (const [d, n] of Object.entries(targets)) {
    const inDomain = pool.filter((it) => it.task_statement[0] === d);
    if (!scenarios.length) {
      ids.push(...inDomain.sort((a, b) => rank(a) - rank(b)).slice(0, n).map((it) => it.id));
      continue;
    }
    const own = inDomain.filter((it) => scenarios.includes(it.scenario)).sort((a, b) => rank(a) - rank(b));
    const other = inDomain.filter((it) => !scenarios.includes(it.scenario)).sort((a, b) => rank(a) - rank(b));
    const pick = own.slice(0, n);
    if (pick.length < n) {
      const extra = other.slice(0, n - pick.length);
      borrowed += extra.length;
      pick.push(...extra);
    }
    ids.push(...pick.map((it) => it.id));
  }
  return { ids: shuffle(ids), scenarios, borrowed };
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
  const { ids, scenarios, borrowed } = buildExam();
  const now = Date.now();
  exam = { id: `x${now}`, startedAt: now, deadline: now + examMinutes() * 60e3, pausedAt: null, scenarios, ids, answers: {}, flags: [], strikes: {}, palFilter: 'all', spent: {}, current: 0, view: 'question', visitAt: now, borrowed };
  saveExam();
  qCache = await ipc.listQuestions();
  show('exam');
}

function resumeExam() {
  if (!exam) exam = savedExam();
  if (!exam) return;
  exam.visitAt = Date.now();
  if (!exam.pausedAt && Date.now() >= exam.deadline) return submitExam(true);
  show('exam');
}

function discardExam() {
  if (!confirm('Discard the exam in progress? Nothing from it is saved.')) return;
  exam = null;
  saveExam();
  show('home');
}

// Time on the current question is added when the learner moves away from it.
function leaveQuestion() {
  if (!exam || exam.view !== 'question') return;
  const i = exam.current;
  exam.spent[i] = (exam.spent[i] || 0) + Math.max(0, Date.now() - (exam.visitAt || Date.now()));
  exam.visitAt = Date.now();
}
function goTo(i, view = 'question') {
  leaveQuestion();
  exam.current = Math.max(0, Math.min(exam.ids.length - 1, i));
  exam.view = view;
  exam.visitAt = Date.now();
  saveExam();
  renderExam();
}

const remaining = () => Math.max(0, exam.deadline - (exam.pausedAt || Date.now()));
function hms(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function paceLabel(answered) {
  if (!exam.ids.length || answered < 2) return '';
  const totalMs = examMinutes() * 60e3;
  const elapsedMs = Math.max(0, totalMs - remaining());
  const expected = Math.round((elapsedMs / totalMs) * exam.ids.length);
  const diff = answered - expected;
  if (Math.abs(diff) <= 1) return '<span class="xh-pace ok">On pace</span>';
  return diff > 1 ? `<span class="xh-pace ok">+${diff} ahead</span>` : `<span class="xh-pace warn">${Math.abs(diff)} behind</span>`;
}
function pauseExam() {
  if (!examActive() || exam.pausedAt) return;
  leaveQuestion();
  exam.pausedAt = Date.now();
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
  const answered = Object.keys(exam.answers).filter((k) => (exam.answers[k] || []).length).length;
  const left = remaining();
  $('#examHead').innerHTML = `<div class="xh-title"><b>Exam simulation</b><span class="muted small">${exam.scenarios.length ? exam.scenarios.map(esc).join(' · ') : esc(CERT.name)}</span></div>
    <div class="xh-meta"><span class="xh-count">${answered}/${exam.ids.length} answered</span>${paceLabel(answered)}
      <span class="xh-timer ${left < 10 * 60e3 ? 'low' : ''}" title="Time remaining">⏱ ${hms(left)}</span>
      ${exam.pausedAt ? '<button class="primary" data-x="unpause">▶ Resume</button>' : `<button class="ghost small-btn" data-x="pause" title="Pause exam & freeze clock (P)">⏸ Pause</button>${exam.view === 'question' ? '<button class="primary" data-x="review">Review &amp; submit</button>' : '<button class="secondary" data-x="back">Back to questions</button>'}`}</div>`;
}

function renderExam() {
  if (!exam) return;
  if (exam.submitted) return; // results stay on screen
  renderExamHead();
  if (exam.pausedAt) {
    $('#examBody').innerHTML = `<div class="card x-paused">
      <div class="eyebrow">⏸ Exam paused</div>
      <h2>Timer frozen at ${hms(remaining())}</h2>
      <p class="muted">Questions stay hidden while paused so you can step away cleanly. Press <kbd>P</kbd> or click Resume to continue.</p>
      <button class="primary big" data-x="unpause">▶ Resume exam</button>
    </div>`;
    return;
  }
  if (exam.view === 'review') return renderExamReview();
  const i = exam.current;
  const item = examItem(i);
  if (!item) return;
  const sel = exam.answers[i] || [];
  const struck = (exam.strikes && exam.strikes[i]) || [];
  const two = item.format === 'select_two';
  const flagged = exam.flags.includes(i);
  const pf = exam.palFilter || 'all';
  const palette = exam.ids
    .map((_, k) => {
      const a = (exam.answers[k] || []).length;
      const fl = exam.flags.includes(k);
      if (pf === 'unanswered' && a) return '';
      if (pf === 'flagged' && !fl) return '';
      return `<button class="pal${a ? ' ans' : ''}${fl ? ' flag' : ''}${k === i ? ' cur' : ''}" data-go-q="${k}" title="Question ${k + 1}">${k + 1}</button>`;
    })
    .join('');
  $('#examBody').innerHTML = `<div class="x-main">
      <div class="qcard x-card">
        <div class="q-top"><span class="q-num">Question ${i + 1} of ${exam.ids.length}</span>${two ? '<span class="chip two">Select TWO</span>' : ''}${flagged ? '<span class="chip flag-chip">⚑ Flagged</span>' : ''}</div>
        ${item.scenario ? `<div class="q-meta"><span>Scenario: ${esc(item.scenario)}</span></div>` : ''}
        <div class="q-stem">${inline(item.question)}</div>
        ${optionsHTML(item, true)}
        <div class="muted tiny">${two ? 'Choose two options' : 'Choose one option'} · <kbd>A</kbd>–<kbd>D</kbd> · <kbd>Shift+A–D</kbd> or right-click cross out · <kbd>F</kbd> flag · <kbd>R</kbd> review · <kbd>P</kbd> pause</div>
      </div>
      <div class="x-nav">
        <button class="secondary" data-x="prev" ${i === 0 ? 'disabled' : ''}>← Previous</button>
        <button class="ghost${flagged ? ' on' : ''}" data-x="flag">${flagged ? '⚑ Unflag' : '⚐ Flag for review'}</button>
        ${i === exam.ids.length - 1 ? '<button class="primary" data-x="review">Review &amp; submit</button>' : '<button class="primary" data-x="next">Next →</button>'}
      </div>
    </div>
    <aside class="x-side card">
      <div class="row between"><div class="card-h"><span class="h-ico t-purple">#</span>Questions</div></div>
      <div class="pal-tabs">
        <button class="ghost small-btn${pf === 'all' ? ' on' : ''}" data-palf="all">All</button>
        <button class="ghost small-btn${pf === 'unanswered' ? ' on' : ''}" data-palf="unanswered">Empty</button>
        <button class="ghost small-btn${pf === 'flagged' ? ' on' : ''}" data-palf="flagged">⚑ (${exam.flags.length})</button>
      </div>
      <div class="palette">${palette || '<span class="muted tiny">None match this filter.</span>'}</div>
      <div class="legend small muted"><span><i class="pal ans"></i>Answered</span><span><i class="pal flag"></i>Flagged</span><span><i class="pal"></i>Not answered</span></div>
    </aside>`;
  $('#examBody').querySelectorAll('.q-opt').forEach((b) => {
    b.classList.toggle('sel', sel.includes(b.dataset.letter));
    b.classList.toggle('eliminated', struck.includes(b.dataset.letter));
  });
}

function renderExamReview() {
  const n = exam.ids.length;
  const unanswered = exam.ids.map((_, k) => k).filter((k) => !(exam.answers[k] || []).length);
  const rf = exam.revFilter || 'all';
  const rows = exam.ids
    .map((_, k) => {
      const it = examItem(k);
      const a = exam.answers[k] || [];
      const fl = exam.flags.includes(k);
      if (rf === 'unanswered' && a.length) return '';
      if (rf === 'flagged' && !fl) return '';
      const stem = it.question.length > 120 ? `${it.question.slice(0, 117)}…` : it.question;
      return `<button class="x-row${a.length ? '' : ' empty'}" data-go-q="${k}"><span class="r-num">${k + 1}</span><span class="r-stem">${inline(stem)}</span>${fl ? '<span class="chip flag-chip">⚑</span>' : ''}<span class="x-ans">${a.length ? esc(a.join(' + ')) : '—'}</span></button>`;
    })
    .join('');
  $('#examBody').innerHTML = `<div class="x-review">
    <div class="card x-sum">
      <div class="card-h"><span class="h-ico t-purple">✓</span>Review before you submit</div>
      <div class="x-stats"><span><b>${n - unanswered.length}</b> answered</span><span class="${unanswered.length ? 'warn-text' : ''}"><b>${unanswered.length}</b> not answered</span><span><b>${exam.flags.length}</b> flagged</span><span><b>${hms(remaining())}</b> left</span></div>
      <p class="small muted">Unanswered questions count as wrong, as on the real exam. Click any question to go back to it.</p>
      <div class="row wrap">
        <button class="ghost small-btn${rf === 'all' ? ' on' : ''}" data-revf="all">All (${n})</button>
        <button class="ghost small-btn${rf === 'unanswered' ? ' on' : ''}" data-revf="unanswered">Unanswered (${unanswered.length})</button>
        <button class="ghost small-btn${rf === 'flagged' ? ' on' : ''}" data-revf="flagged">Flagged (${exam.flags.length})</button>
        ${exam.flags.length ? `<button class="secondary" data-go-q="${exam.flags[0]}">First flagged</button>` : ''}
        ${unanswered.length ? `<button class="secondary" data-go-q="${unanswered[0]}">First unanswered</button>` : ''}
        <span class="rail-spacer"></span>
        <button class="primary big" data-x="submit">Submit exam</button>
      </div>
    </div>
    <div class="x-rows">${rows || '<p class="muted small">No questions match this filter.</p>'}</div>
  </div>`;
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
  let sel = (exam.answers[i] || []).slice();
  if (item.format === 'select_two') {
    sel = sel.includes(letter) ? sel.filter((l) => l !== letter) : [...sel, letter];
    if (sel.length > 2) sel.shift();
  } else sel = sel.includes(letter) ? [] : [letter];
  exam.answers[i] = sel.sort();
  saveExam();
  renderExam();
}

// Scores the exam and records every question in the question log, so readiness, levels, weak areas
// and spaced repetition all see it. Records are built here (not via logQuestion, which needs a chat session).
async function submitExam(auto) {
  if (!exam || exam.submitted) return;
  if (!auto) {
    const left = exam.ids.filter((_, k) => !(exam.answers[k] || []).length).length;
    if (!confirm(left ? `Submit with ${left} unanswered question${left > 1 ? 's' : ''}? They count as wrong.` : 'Submit the exam?')) return;
  }
  leaveQuestion();
  exam.submitted = true;
  saveExam(); // clears the saved state
  const end = Math.min(Date.now(), exam.deadline);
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
      seconds: Math.max(1, Math.round((exam.spent[k] || 0) / 1000)),
      bankId: item.id,
    };
    ipc.upsertQuestion(rec);
    qCache.push(rec);
    results.push({ rec, item });
  }
  const correct = results.filter((r) => r.rec.isCorrect).length;
  const byDomain = DOMAINS.map((d) => {
    const rs = results.filter((r) => r.item.task_statement[0] === String(d));
    return { domain: `D${d} ${DOMAIN_NAMES[d]}`, asked: rs.length, correct: rs.filter((r) => r.rec.isCorrect).length };
  });
  const missed = [...new Set(results.filter((r) => !r.rec.isCorrect).map((r) => r.item.task_statement))];
  const entry = {
    kind: 'mock_exam',
    title: `Exam simulation (${results.length} questions)`,
    correct,
    answered: results.length,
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
  renderExamResults(results, correct, byDomain, missed, end - exam.startedAt, auto);
}

function renderExamResults(results, correct, byDomain, missed, usedMs, auto, filter = 'all') {
  const pct = Math.round((100 * correct) / results.length);
  const tone = pct >= 80 ? 'ok' : pct >= 65 ? 'mid' : 'bad';
  const missedItems = results.filter((r) => !r.rec.isCorrect).map((r) => r.item);
  const flaggedSet = new Set(exam.flags || []);
  exam._lastRes = { results, correct, byDomain, missed, usedMs, auto };
  const shown =
    filter === 'missed'
      ? results.filter((r) => !r.rec.isCorrect)
      : filter === 'flagged'
        ? results.filter((_, idx) => flaggedSet.has(idx))
        : results;
  $('#examHead').innerHTML = `<div class="xh-title"><b>Exam simulation · results</b><span class="muted small">${exam.scenarios.length ? exam.scenarios.map(esc).join(' · ') : esc(CERT.name)}</span></div>
    <div class="xh-meta">${missedItems.length ? `<button class="secondary" data-x="drill-missed">🔁 Drill ${missedItems.length} missed</button>` : ''}<button class="secondary" data-x="home">Back to Train</button><button class="primary" data-x="again">New exam</button></div>`;
  $('#examBody').innerHTML = `<div class="x-results">
    ${auto ? '<div class="note">Time ran out, so the exam was submitted automatically.</div>' : ''}
    <div class="result-card">
      <div class="rc-score ${tone}"><b>${pct}%</b><span>${correct}/${results.length} correct</span></div>
      <div class="rc-body">
        <div class="eyebrow">Exam simulation complete</div>
        <div class="small muted">⏱ ${clock(usedMs / 1000)} of ${examMinutes()}:00 used · ${results.filter((r) => r.rec.status === 'skipped').length} unanswered${CERT && CERT.scoredItems ? ` · Real exam scores ${CERT.scoredItems} of ${CERT.items} items` : ''}${exam.borrowed ? ` · ${exam.borrowed} question${exam.borrowed > 1 ? 's' : ''} balanced across scenarios` : ''}</div>
        <div class="doms">${byDomain
          .map((x) => `<div class="dom">${esc(x.domain)} · ${x.correct}/${x.asked} (${x.asked ? Math.round((100 * x.correct) / x.asked) : 0}%)<div class="bar"><i style="width:${x.asked ? (100 * x.correct) / x.asked : 0}%"></i></div></div>`)
          .join('')}</div>
        ${studyPlanHTML(results)}
        <div class="muted tiny">The real exam reports a scaled score (pass mark 720 of 1,000), not a percentage, and practice questions are harder than the real ones. Use this as a readiness check, not a predicted score.</div>
      </div>
    </div>
    <div class="row wrap x-rev-filters">
      <button class="ghost small-btn${filter === 'all' ? ' on' : ''}" data-xrev="all">All (${results.length})</button>
      <button class="ghost small-btn${filter === 'missed' ? ' on' : ''}" data-xrev="missed">Missed &amp; skipped (${missedItems.length})</button>
      <button class="ghost small-btn${filter === 'flagged' ? ' on' : ''}" data-xrev="flagged">Flagged (${flaggedSet.size})</button>
    </div>
    <div id="examReview"></div>
  </div>`;
  renderReview(shown, 0, $('#examReview'));
  if (filter === 'all') $('#examBody').scrollTop = 0;
}

// ---------- Events ----------
$('#examBody').addEventListener('contextmenu', (e) => {
  const opt = e.target.closest('.q-opt');
  if (!opt || !examActive() || exam.pausedAt || exam.view !== 'question') return;
  e.preventDefault();
  toggleExamStrike(opt.dataset.letter);
});
$('#screen-exam').addEventListener('click', (e) => {
  const st = e.target.closest('.q-strike');
  if (st && examActive() && !exam.pausedAt && exam.view === 'question') {
    e.stopPropagation();
    return toggleExamStrike(st.dataset.strike);
  }
  const b = e.target.closest('button');
  if (!b || b.disabled || !exam) return;
  if (b.dataset.study) return openLesson(b.dataset.study);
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
    const r = exam._lastRes;
    return renderExamResults(r.results, r.correct, r.byDomain, r.missed, r.usedMs, r.auto, b.dataset.xrev);
  }
  if (b.dataset.goQ !== undefined) return goTo(Number(b.dataset.goQ));
  if (b.dataset.letter && !exam.submitted && !exam.pausedAt && exam.view === 'question') return pickOption(b.dataset.letter);
  const x = b.dataset.x;
  if (x === 'prev') goTo(exam.current - 1);
  else if (x === 'next') goTo(exam.current + 1);
  else if (x === 'review') goTo(exam.current, 'review');
  else if (x === 'back') goTo(exam.current);
  else if (x === 'pause') pauseExam();
  else if (x === 'unpause') unpauseExam();
  else if (x === 'submit') submitExam(false);
  else if (x === 'drill-missed' && exam._lastRes) {
    const missedItems = exam._lastRes.results.filter((r) => !r.rec.isCorrect).map((r) => r.item);
    exam = null;
    if (missedItems.length) startBankSession({ length: String(missedItems.length), focus: 'retry', items: missedItems, level: 'adaptive', title: 'Exam missed items' });
  } else if (x === 'flag') {
    const i = exam.current;
    exam.flags = exam.flags.includes(i) ? exam.flags.filter((k) => k !== i) : [...exam.flags, i].sort((a, b2) => a - b2);
    saveExam();
    renderExam();
  } else if (x === 'home') {
    exam = null;
    show('home');
  } else if (x === 'again') {
    exam = null;
    startExam();
  }
});

document.addEventListener('keydown', (e) => {
  if (!examActive() || !$('#screen-exam').classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (k === 'P') {
    exam.pausedAt ? unpauseExam() : pauseExam();
    return e.preventDefault();
  }
  if (exam.pausedAt) return;
  if (k === 'R') {
    goTo(exam.current, exam.view === 'review' ? 'question' : 'review');
    return e.preventDefault();
  }
  if (exam.view !== 'question') return;
  const l = LETTERS.includes(k) ? k : LETTERS['1234'.indexOf(k)];
  if (l && e.shiftKey) toggleExamStrike(l);
  else if (l) pickOption(l);
  else if (k === 'F') $('#examBody [data-x="flag"]').click();
  else if (k === 'ArrowRight' && exam.current < exam.ids.length - 1) goTo(exam.current + 1);
  else if (k === 'ArrowLeft' && exam.current > 0) goTo(exam.current - 1);
  else return;
  e.preventDefault();
});

// Countdown: refresh the header every second; submit automatically at 0:00.
setInterval(() => {
  if (!examActive() || exam.pausedAt) return;
  if (Date.now() >= exam.deadline) return submitExam(true);
  if ($('#screen-exam').classList.contains('active')) {
    const t = $('#examHead .xh-timer');
    if (t) {
      t.textContent = `⏱ ${hms(remaining())}`;
      t.classList.toggle('low', remaining() < 10 * 60e3);
    }
  }
}, 1000);

// Home banner for an exam left in progress (also after restarting the app).
function refreshExamBanner() {
  const s = examActive() ? exam : savedExam();
  const el = $('#examBanner');
  el.hidden = !s;
  if (!s) return;
  const left = Math.max(0, s.deadline - (s.pausedAt || Date.now()));
  const answered = Object.values(s.answers || {}).filter((a) => a && a.length).length;
  $('#examBannerText').textContent = s.pausedAt
    ? `${answered}/${s.ids.length} answered · paused with ${hms(left)} left`
    : left
      ? `${answered}/${s.ids.length} answered · ${hms(left)} left on the clock`
      : 'Time is up: open it to see your results';
}
$('#examResume').addEventListener('click', resumeExam);
$('#examDiscard').addEventListener('click', discardExam);
