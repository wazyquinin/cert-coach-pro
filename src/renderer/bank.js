/* Claude Cert Coach — offline question bank.
 * Generation: the app plans one "slot" per question (task statement, difficulty, answer letter)
 * and main.js sends them as a Message Batches API job. Practice: questions are picked locally
 * (unseen first, then missed, at the learner's adaptive difficulty) with no API calls.
 * Loaded after app.js and uses its globals. */
'use strict';

const bank = { items: [], jobs: [] };
let _curCache = { key: '', items: [] };
function curriculumItems() {
  const ls = typeof learn !== 'undefined' && Array.isArray(learn.lessons) ? learn.lessons : [];
  const examId = CERT ? CERT.id : 'CCAR-F';
  const key = `${examId}:${ls.length}`;
  if (_curCache.key === key) return _curCache.items;
  const out = [];
  for (const l of ls) {
    const s = l.study || {};
    const dName = DOMAIN_FULL[l.domain] || `Domain ${l.domain}`;
    const scens = Array.isArray(l.scenarios) && l.scenarios.length ? l.scenarios : [dName];
    (s.quiz || []).forEach((q, qi) => {
      if (!q || !q.q || !Array.isArray(q.options) || q.options.length !== 4) return;
      const ans = LETTERS[q.answer] || 'A';
      out.push({
        id: `cur:${examId}:${l.id}:q${qi}`,
        fromCurriculum: true,
        curKind: 'quiz',
        task_statement: l.id,
        scenario: scens[qi % scens.length] || dName,
        difficulty: 'Exam-level',
        format: 'single',
        question: q.q,
        options: { A: q.options[0], B: q.options[1], C: q.options[2], D: q.options[3] },
        correct: [ans],
        why: q.why || '',
        concept: l.title,
        explanation: [
          l.rule ? `**Decision rule:** ${l.rule}` : '',
          q.why || '',
          l.examTip ? `**Exam tip:** ${l.examTip}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      });
    });
    (s.labs || []).forEach((lab, li) => {
      if (!lab || !lab.question || !Array.isArray(lab.options) || lab.options.length !== 4) return;
      const ans = LETTERS[lab.answer] || 'A';
      const win = lab.options[lab.answer] || {};
      const traceMd = (win.trace || []).map((t) => `- **${t.who}:** ${t.text}`).join('\n');
      const optsMd = lab.options.map((o, oi) => `- **${LETTERS[oi]} (${o.verdict}):** ${o.why}`).join('\n');
      out.push({
        id: `cur:${examId}:${l.id}:l${li}`,
        fromCurriculum: true,
        curKind: 'lab',
        task_statement: l.id,
        scenario: lab.scenario || dName,
        difficulty: 'Expert',
        format: 'single',
        question: `${lab.context ? `${lab.context}\n\n` : ''}${lab.question}`,
        options: { A: lab.options[0].text, B: lab.options[1].text, C: lab.options[2].text, D: lab.options[3].text },
        correct: [ans],
        why: `${win.verdict ? `${win.verdict} — ` : ''}${win.why || ''}`.trim(),
        concept: `${l.title}${lab.title ? ` · ${lab.title}` : ''}`,
        explanation: [
          lab.takeaway ? `**Takeaway:** ${lab.takeaway}` : '',
          traceMd ? `**Winning execution trace:**\n${traceMd}` : '',
          optsMd ? `**Option breakdown:**\n${optsMd}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      });
    });
  }
  _curCache = { key, items: out };
  return out;
}
const allOfflineItems = () => [...bank.items, ...curriculumItems()];
const findOfflineItem = (id) => bank.items.find((it) => it.id === id) || curriculumItems().find((it) => it.id === id) || null;
const sourceItemsFor = (src = plan.source) => (src === 'curriculum' ? curriculumItems() : src === 'allOffline' ? allOfflineItems() : bank.items);
const LETTERS = ['A', 'B', 'C', 'D'];
const DOMAIN_FULL = {
  1: 'Agentic Architecture & Orchestration',
  2: 'Tool Design & MCP Integration',
  3: 'Claude Code Configuration & Workflows',
  4: 'Prompt Engineering & Structured Output',
  5: 'Context Management & Reliability',
};
// Difficulty mix per adaptive level (matches LEVELS in app.js).
const LEVEL_MIX = {
  1: { 'Exam-level': 1 },
  2: { 'Exam-level': 0.6, Expert: 0.4 },
  3: { 'Exam-level': 0.2, Expert: 0.6, Diabolical: 0.2 },
  4: { Expert: 0.6, Diabolical: 0.4 },
  5: { Diabolical: 1 },
};
// Close to the real exam: mostly Exam-level, some Expert. Diabolical stays available as its own level.
const BALANCED_MIX = { 'Exam-level': 0.7, Expert: 0.3 };
// Primary domains per scenario (official guide); generation pairs each task statement with one of these.
const SCENARIO_DOMAINS = {
  'Customer Support Resolution Agent': [1, 2, 5],
  'Code Generation with Claude Code': [3, 5],
  'Multi-Agent Research System': [1, 2, 5],
  'Developer Productivity with Claude': [2, 3, 1],
  'Claude Code for Continuous Integration': [3, 4],
  'Structured Data Extraction': [4, 5],
};
const MOCK_MIX = { 'Exam-level': 0.75, Expert: 0.25 };
const DIFFICULTIES = ['Exam-level', 'Expert', 'Diabolical']; // easiest first

// ---------- Bank state ----------
async function refreshBankData() {
  try {
    const r = await ipc.listBank();
    bank.items = r.bank || [];
    bank.jobs = r.jobs || [];
    return true;
  } catch {
    return false;
  }
}

function syncBankSource() {
  const curN = curriculumItems().length;
  if (!sourceTouched) pick('source', bank.items.length ? 'bank' : curN ? 'curriculum' : hasLive() ? 'live' : 'curriculum');
  else if (plan.source === 'live' && !hasLive()) pick('source', bank.items.length ? 'bank' : 'curriculum');
}

async function refreshBank() {
  if (!(await refreshBankData())) return;
  // Default to the custom bank if it has questions, otherwise the built-in curriculum pool.
  syncBankSource();
  renderBankCard();
  renderPlan();
  if (bank.jobs.some((j) => j.status === 'in_progress')) pollBankNow();
}

async function pollBankNow() {
  try {
    const r = await ipc.pollBank();
    bank.jobs = r.jobs;
    if (r.added) {
      bank.items = (await ipc.listBank()).bank;
      toast(`✓ ${r.added} new question${r.added > 1 ? 's' : ''} added to your bank`);
    }
    renderBankCard();
    renderPlan();
  } catch {
    // Offline or no key: try again on the next tick.
  }
}
setInterval(() => bank.jobs.some((j) => j.status === 'in_progress') && pollBankNow(), 60_000);

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.hidden = true), 6000);
}

// Per-bank-question history from the question log: times seen, correct, last result.
function bankStats() {
  const m = {};
  for (const q of qCache) {
    if (!q.bankId || (q.status !== 'answered' && q.status !== 'skipped')) continue;
    const s = (m[q.bankId] = m[q.bankId] || { seen: 0, correct: 0, lastCorrect: false });
    s.seen++;
    if (q.isCorrect) s.correct++;
    s.lastCorrect = !!q.isCorrect;
  }
  return m;
}

// ---------- Spaced repetition ----------
// A missed bank question comes back 1, 3 and 7 days later; three correct reviews in a row retire it.
// A correct answer before the due day doesn't advance it, so same-day retries can't skip the spacing.
// Everything is derived from the question log, so Reset history resets it too.
const SRS_DAYS = [1, 3, 7];
const DAY = 864e5;
const dayStart = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
function srsState() {
  const recs = qCache
    .filter((q) => q.bankId && q.answeredAt && (q.status === 'answered' || q.status === 'skipped'))
    .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  const by = {};
  for (const q of recs) {
    const t = Date.parse(q.answeredAt);
    const s = (by[q.bankId] = by[q.bankId] || { active: false, step: 0, due: 0 });
    if (!q.isCorrect) Object.assign(s, { active: true, step: 0, due: dayStart(t) + SRS_DAYS[0] * DAY });
    else if (s.active && t >= s.due) {
      s.step++;
      if (s.step >= SRS_DAYS.length) s.active = false;
      else s.due = dayStart(t) + SRS_DAYS[s.step] * DAY;
    }
  }
  return Object.fromEntries(Object.entries(by).filter(([, s]) => s.active));
}
function srsSummary() {
  const st = srsState();
  const tomorrow = dayStart(Date.now()) + DAY;
  const pool = allOfflineItems();
  const known = new Set(pool.map((it) => it.id));
  const due = pool.filter((it) => st[it.id] && st[it.id].due < tomorrow);
  const later = Object.entries(st).filter(([id, s]) => known.has(id) && s.due >= tomorrow);
  const next = later.length ? Math.min(...later.map(([, s]) => s.due)) : 0;
  return { due, later: later.length, next };
}
function renderSrsBanner() {
  const { due, later, next } = srsSummary();
  const el = $('#srsBanner');
  el.hidden = !due.length && !later;
  if (el.hidden) return;
  $('#srsTitle').textContent = due.length ? `${due.length} question${due.length > 1 ? 's' : ''} due for review today` : 'No reviews due today';
  const when = next ? new Date(next).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }) : '';
  $('#srsSub').textContent = due.length
    ? `Spaced repetition: questions you missed come back after 1, 3 and 7 days until you get them right three times.${later ? ` ${later} more scheduled.` : ''}`
    : `${later} question${later > 1 ? 's' : ''} scheduled · next review ${when}.`;
  $('#srsStart').hidden = !due.length;
}
$('#srsStart').addEventListener('click', () => {
  const { due } = srsSummary();
  if (!due.length) return;
  startBankSession({ length: String(due.length), focus: 'review', items: due, level: 'adaptive', title: 'Spaced review' });
});

function bankPool(focus, domain, scenario, src = plan.source) {
  const items = sourceItemsFor(src);
  if (focus === 'review') return srsSummary().due;
  if (focus === 'missed') {
    const stats = bankStats();
    return allOfflineItems().filter((it) => stats[it.id] && !stats[it.id].lastCorrect);
  }
  if (focus === 'domain') return items.filter((it) => it.task_statement[0] === String(domain));
  if (focus === 'scenario') return items.filter((it) => it.scenario === scenario);
  if (focus === 'weak') return items.filter((it) => weakTasks.includes(it.task_statement));
  return items;
}

function buildDiagnosticPool(srcItems = allOfflineItems()) {
  const stats = bankStats();
  const out = [];
  for (const d of DOMAINS) {
    const inDom = srcItems.filter((it) => it.task_statement[0] === String(d));
    const sorted = shuffle(inDom).sort((a, b) => (stats[a.id] ? 1 : 0) - (stats[b.id] ? 1 : 0));
    const qz = sorted.find((it) => it.difficulty === 'Exam-level') || sorted[0];
    const lb = sorted.find((it) => it !== qz && it.difficulty !== 'Exam-level') || sorted.find((it) => it !== qz);
    if (qz) out.push(qz);
    if (lb) out.push(lb);
  }
  return out;
}

// Shown after the plan summary on the Train tab.
function bankAvailability() {
  const srcItems = sourceItemsFor(plan.source);
  const pool = bankPool(plan.length === 'mock' || plan.length === 'exam' ? 'all' : plan.focus, $('#domainSel').value, $('#scenarioSel').value, plan.source);
  const stats = bankStats();
  const unseen = pool.filter((it) => !stats[it.id]).length;
  if (!srcItems.length) return plan.source === 'bank' ? ' · your custom bank is empty' : ' · no questions available';
  if (plan.focus === 'missed' && plan.length !== 'mock') return pool.length ? ` · ${pool.length} to retry` : ' · nothing to retry yet';
  if (!pool.length) return ' · no matching questions for this focus yet';
  return ` · ${pool.length} available (${unseen} unseen)`;
}

function renderBankCard() {
  const stats = bankStats();
  const curN = curriculumItems().length;
  const n = bank.items.length;
  const offlineAll = allOfflineItems();
  const unseenAll = offlineAll.filter((it) => !stats[it.id]).length;
  const missed = offlineAll.filter((it) => stats[it.id] && !stats[it.id].lastCorrect).length;
  const builtIn = bank.items.filter((it) => it.builtIn).length;
  const mine = n - builtIn;
  const byDomain = DOMAINS.map((d) => `D${d} ${bank.items.filter((it) => it.task_statement[0] === String(d)).length}`).join(' · ');
  $('#bankStatus').innerHTML = n
    ? `<div class="bank-nums"><b>${n}</b> custom bank question${n === 1 ? '' : 's'} · <b>${curN}</b> curriculum items</div><div class="muted">${builtIn ? `${builtIn} built-in${mine ? ` + ${mine} generated` : ''} · ` : ''}${byDomain}</div>`
    : `<div class="muted">Custom bank is empty. Practise with <b>${curN} built-in curriculum questions &amp; labs</b> right now, generate more with your API key, or import a bank file.</div>`;
  if ($('#sourceCurText')) {
    const curUnseen = curriculumItems().filter((it) => !stats[it.id]).length;
    $('#sourceCurText').textContent = curN ? `${curUnseen}/${curN} unseen · quizzes & labs` : 'Loading curriculum…';
  }
  const unseenBank = bank.items.filter((it) => !stats[it.id]).length;
  $('#sourceBankText').textContent = n ? `${unseenBank}/${n} unseen · generated/imported` : 'Empty: generate or import';
  $('#sourceLiveText').textContent = hasLive() ? 'Fresh questions, uses the API' : 'Needs an API key (Settings)';
  $('#missedText').textContent = missed ? `${missed} question${missed === 1 ? '' : 's'} you got wrong` : 'Nothing to retry yet';
  $('#focusMissed').disabled = !missed;
  if (!missed && plan.focus === 'missed') pick('focus', 'all');
  renderSrsBanner();
  if (typeof renderTrainTop === 'function') renderTrainTop();
  $('#bankDelete').hidden = !mine;
  $('#bankExport').hidden = !n;
  $('#genBox').hidden = !hasLive();
  $('#genLocked').hidden = hasLive();
  if (n < 20 && hasLive()) $('#genBox').open = true; // small bank: keep the generator in view
  void unseenAll;

  $('#bankJobs').innerHTML = bank.jobs
    .filter((j) => j.status === 'in_progress' || (j.endedAt && Date.now() - Date.parse(j.endedAt) < 6 * 3600e3))
    .slice(-3)
    .reverse()
    .map((j) => {
      const c = j.counts || {};
      const finished = (c.succeeded || 0) + (c.errored || 0) + (c.canceled || 0) + (c.expired || 0);
      const pct = j.count ? Math.round((100 * finished) / j.count) : 0;
      const when = new Date(j.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (j.status === 'in_progress') {
        return `<div class="job"><div class="row between"><span>⏳ ${esc(j.label)}</span>${
          j.canceling ? '<span class="muted small">canceling…</span>' : `<button class="ghost small-btn" data-cancel="${esc(j.id)}">Cancel</button>`
        }</div>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="muted tiny">Submitted ${when} · ${finished}/${j.count} done · checked every minute${j.error ? ` · ${esc(j.error)}` : ''}</div></div>`;
      }
      return `<div class="job done">✓ ${esc(j.label)}: ${j.imported} added${j.failed ? `, ${j.failed} failed` : ''}${j.canceled ? `, ${j.canceled} canceled` : ''} · ≈ ${money(j.cost)}</div>`;
    })
    .join('');
  renderGenEstimate();
}

$('#bankJobs').addEventListener('click', async (e) => {
  const id = e.target.dataset.cancel;
  if (!id || !confirm('Cancel this batch? Questions that already finished are still imported.')) return;
  try {
    bank.jobs = await ipc.cancelBank(id);
    renderBankCard();
  } catch (err) {
    alert(cleanErr(err));
  }
});

$('#bankDelete').addEventListener('click', async () => {
  if (!confirm('Delete the questions you generated on this computer? The built-in questions, your scores and your history are kept.')) return;
  await ipc.clearBank();
  refreshBank();
});

$('#bankExport').addEventListener('click', async () => {
  try {
    const r = await ipc.exportBank();
    if (r) toast(`✓ Exported ${r.count} questions. Share the file; teammates use Import.`);
  } catch (err) {
    alert(cleanErr(err));
  }
});

$('#bankImport').addEventListener('click', async () => {
  try {
    const r = await ipc.importBank();
    if (!r) return;
    toast(`✓ Imported ${r.added} new question${r.added === 1 ? '' : 's'}${r.skipped ? ` (${r.skipped} already in your bank or invalid)` : ''}`);
    refreshBank();
  } catch (err) {
    alert(cleanErr(err));
  }
});

// ---------- Generation ----------
function fillGenFocus() {
  const opts = [
    ['all', 'All domains (exam weights)'],
    ...DOMAINS.map((d) => [`d${d}`, `Domain ${d}: ${DOMAIN_FULL[d]}`]),
    ['weak', 'My weak areas'],
    ...SCENARIOS.map((s) => [`s:${s}`, `Scenario: ${s}`]),
  ];
  $('#genFocus').innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
}
fillGenFocus();

function weightedPick(weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  let r = Math.random() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[entries.length - 1][0];
}

// Splits n into whole counts per key, proportional to weights (largest remainder).
function apportion(n, weights) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  const raw = Object.entries(weights).map(([k, w]) => [k, (n * w) / total]);
  const out = Object.fromEntries(raw.map(([k, v]) => [k, Math.floor(v)]));
  let left = n - Object.values(out).reduce((a, b) => a + b, 0);
  raw.sort((a, b) => (b[1] % 1) - (a[1] % 1)).forEach(([k]) => left-- > 0 && out[k]++);
  return out;
}

// One slot per question: which task statement, difficulty, format and answer letter(s).
function buildSpecs(count, focusValue, levelValue) {
  const allTasks = Object.entries(TASKS).flatMap(([d, n]) => Array.from({ length: n }, (_, i) => `${d}.${i + 1}`));
  const used = {}; // how many questions each task statement already has (bank + this batch)
  for (const it of bank.items) used[it.task_statement] = (used[it.task_statement] || 0) + 1;
  const leastUsed = (tasks) => {
    const t = shuffle(tasks).sort((a, b) => (used[a] || 0) - (used[b] || 0))[0];
    used[t] = (used[t] || 0) + 1;
    return t;
  };

  let taskFor;
  let scenario = null;
  if (focusValue.startsWith('d')) {
    const tasks = allTasks.filter((t) => t[0] === focusValue[1]);
    taskFor = () => leastUsed(tasks);
  } else if (focusValue === 'weak') {
    const tasks = weakTasks.length ? weakTasks.slice() : allTasks;
    taskFor = () => leastUsed(tasks);
  } else if (focusValue.startsWith('s:')) {
    scenario = focusValue.slice(2);
    taskFor = () => null; // Claude picks a task statement the scenario pairing allows
  } else {
    const perDomain = apportion(count, DOMAIN_WEIGHT);
    const queue = shuffle(Object.entries(perDomain).flatMap(([d, k]) => Array(k).fill(d)));
    taskFor = (i) => leastUsed(allTasks.filter((t) => t[0] === queue[i]));
  }

  const mix =
    levelValue === 'balanced' ? BALANCED_MIX : levelValue === 'adaptive' ? LEVEL_MIX[training.level] : { [levelValue]: 1 };
  const diffs = shuffle(Object.entries(apportion(count, mix)).flatMap(([d, k]) => Array(k).fill(d)));
  const letters = answerSequence(count * 2);
  // Which option is the longest, balanced across A–D independently of the key, so length carries no signal.
  const longest = answerSequence(count);
  // The guide also has multiple-response items; it gives no share, so about one in six is Select TWO.
  const twos = new Set(shuffle([...Array(count).keys()]).slice(0, Math.round(count / 6)));
  // Least-used scenario whose primary domains include the task's domain, so all six stay even.
  const scenarioUsed = {};
  for (const it of bank.items) scenarioUsed[it.scenario] = (scenarioUsed[it.scenario] || 0) + 1;
  const scenarioFor = (task) => {
    if (!SCENARIOS.length) return '';
    const fits = SCENARIOS.filter((s) => SCENARIO_DOMAINS[s].includes(Number(task[0])));
    const s = shuffle(fits).sort((a, b) => (scenarioUsed[a] || 0) - (scenarioUsed[b] || 0))[0];
    scenarioUsed[s] = (scenarioUsed[s] || 0) + 1;
    return s;
  };
  let li = 0;

  return diffs.map((difficulty, i) => {
    const task = taskFor(i);
    const format = twos.has(i) ? 'select_two' : 'single';
    // About one in five Exam-level items is a short knowledge question, like the guide's samples 4 and 10.
    const style = format === 'single' && difficulty === 'Exam-level' && Math.random() < 0.2 ? 'knowledge' : 'scenario';
    const ans = [letters[li++]];
    if (format === 'select_two') {
      const j = letters.findIndex((l, k) => k >= li && l !== ans[0]); // second key: next different letter
      ans.push(...letters.splice(j, 1));
      ans.sort();
    }
    const avoid = bank.items
      .filter((it) => (task ? it.task_statement === task : it.scenario === scenario))
      .slice(-15)
      .map((it) => it.concept)
      .filter(Boolean);
    return {
      task,
      scenario: scenario || scenarioFor(task),
      difficulty,
      format,
      style,
      letters: ans,
      longest: longest[i],
      avoid,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    };
  });
}

function renderGenEstimate() {
  const n = Number($('#genCount').value);
  // Measured: ~2K output per question (incl. thinking + explanation) plus the ~15K-token prompt,
  // partly served from cache across the batch; the Batch API halves everything.
  const per = ((2000 * settings.priceOut + 15000 * settings.priceIn * 0.4) / 1e6) * 0.5;
  $('#genEstimate').textContent = `Estimated cost ≈ ${money(per * n)} for ${n} questions (≈ ${money(per)} each with the Batch API's 50% discount).`;
}
$('#genCount').addEventListener('change', renderGenEstimate);

$('#genStart').addEventListener('click', async () => {
  if (needLive('Generating questions')) return;
  const count = Number($('#genCount').value);
  const focus = $('#genFocus').value;
  const level = $('#genLevel').value;
  if (focus === 'weak' && !weakTasks.length && !confirm('You have no weak areas yet, so this will cover all task statements. Continue?')) return;
  const label = `${count} questions · ${$('#genFocus').selectedOptions[0].textContent} · ${$('#genLevel').selectedOptions[0].textContent.replace(' (recommended)', '')}`;
  const btn = $('#genStart');
  btn.disabled = true;
  btn.textContent = 'Submitting…';
  try {
    bank.jobs = await ipc.generateBank({ specs: buildSpecs(count, focus, level), label });
    toast('Batch submitted. The questions will appear in your bank when it finishes.');
    $('#genBox').open = false;
    renderBankCard();
  } catch (err) {
    alert(cleanErr(err));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Generate with Batch API';
  }
});

// ---------- Offline practice ----------
const TASK_NAMES = {
  '1.1': 'Agentic loops',
  '1.2': 'Coordinator–subagent orchestration',
  '1.3': 'Subagent invocation and context passing',
  '1.4': 'Multi-step workflows and handoff',
  '1.5': 'Agent SDK hooks',
  '1.6': 'Task decomposition',
  '1.7': 'Session state, resume and fork',
  '2.1': 'Tool interfaces and descriptions',
  '2.2': 'Structured MCP error responses',
  '2.3': 'Tool distribution and tool_choice',
  '2.4': 'MCP servers',
  '2.5': 'Built-in tools',
  '3.1': 'CLAUDE.md hierarchy',
  '3.2': 'Slash commands and skills',
  '3.3': 'Path-specific rules',
  '3.4': 'Plan mode vs direct execution',
  '3.5': 'Iterative refinement',
  '3.6': 'Claude Code in CI/CD',
  '4.1': 'Explicit criteria',
  '4.2': 'Few-shot prompting',
  '4.3': 'Structured output and schemas',
  '4.4': 'Validation and retry loops',
  '4.5': 'Batch processing',
  '4.6': 'Multi-instance and multi-pass review',
  '5.1': 'Preserving critical information',
  '5.2': 'Escalation and ambiguity',
  '5.3': 'Error propagation across agents',
  '5.4': 'Context in large codebases',
  '5.5': 'Human review and confidence',
  '5.6': 'Provenance in multi-source synthesis',
};

// Plain-text version, used when a bank question is handed to a live Claude session.
function bankQuestionMarkdown(item, num, total) {
  const d = item.task_statement[0];
  const head = [
    '---',
    `SCENARIO: ${item.scenario}`,
    `DOMAIN: ${d} — ${DOMAIN_FULL[d]}`,
    `TASK: ${item.task_statement}`,
    `FORMAT: ${item.format === 'select_two' ? 'Select TWO' : 'Single answer'}`,
    `DIFFICULTY: ${item.difficulty}`,
    '---',
  ].join('\n');
  const label = num ? `**Question ${num} of ${total}**` : '**Question**';
  return `${head}\n\n${label}\n${item.question}\n\n${LETTERS.map((l) => `${l}) ${item.options[l]}`).join('\n\n')}`;
}

const diffClass = (d) => `diff-${String(d).toLowerCase().replace(/[^a-z]/g, '')}`;

// The question header: number, difficulty and format chips, then scenario · domain · task.
// Unanswered cards show only the scenario, like the real exam: the task statement gives the answer away.
function questionHead(item, label, showTask = true) {
  const d = item.task_statement[0];
  const task = showTask ? `<span>D${d} ${esc(DOMAIN_FULL[d])}</span><span>${esc(item.task_statement)} ${esc(TASK_NAMES[item.task_statement] || '')}</span>` : '';
  return `<div class="q-top"><span class="q-num">${label}</span>
      <span class="chip ${diffClass(item.difficulty)}">${esc(item.difficulty)}</span>${item.format === 'select_two' ? '<span class="chip two">Select TWO</span>' : ''}</div>
    <div class="q-meta"><span>${esc(item.scenario || 'General')}</span>${task}</div>
    <div class="q-stem">${inline(item.question)}</div>`;
}

const optionsHTML = (item, allowStrike = false) =>
  `<div class="q-opts">${LETTERS.map(
    (l) => `<button type="button" class="q-opt" data-letter="${l}"><span class="q-letter">${l}</span><span class="q-text">${inline(item.options[l])}</span>${
      allowStrike ? `<span class="q-strike" data-strike="${l}" title="Cross out option (right-click or Shift+${l})">✕</span>` : ''
    }</button>`
  ).join('')}</div>`;

// Green for the key, red for a wrong pick; `picked` keeps the user's own choice visible.
function revealOptions(root, item, selected) {
  root.querySelectorAll('.q-opt').forEach((b) => {
    const l = b.dataset.letter;
    const picked = !!selected && selected.includes(l);
    b.classList.toggle('picked', picked);
    if (item.correct.includes(l)) b.classList.add('right');
    else if (picked) b.classList.add('wrong');
  });
}

// One interactive question card. onAnswer(letters, card) — letters is null for a skip.
function renderQuestionCard(item, num, total, onAnswer) {
  const two = item.format === 'select_two';
  const el = document.createElement('div');
  el.className = 'qcard';
  const twoNote = two
    ? `<div class="q-two-note">Two answers are correct. The real exam marks these the same way: the official guide says “each item states how many responses to select”.</div>`
    : '';
  el.innerHTML = `${questionHead(item, `Question ${num} of ${total}`, false)}${twoNote}${optionsHTML(item, true)}
    <div class="q-actions">
      <span class="muted tiny">${two ? 'Choose two options, then Submit' : 'Click an option'} · <kbd>A</kbd>–<kbd>D</kbd> · <kbd>Shift+A–D</kbd> cross out${two ? ' · <kbd>Enter</kbd> submit' : ''} · <kbd>S</kbd> skip</span>
      <span class="row">${saveBtn(item.id)}<button type="button" class="ghost small-btn" data-act="skip">Skip</button>${two ? '<button type="button" class="primary" data-act="submit" disabled>Submit</button>' : ''}</span>
    </div>`;
  const picked = [];
  const finish = (letters) => {
    if (el.classList.contains('done')) return;
    el.classList.add('done');
    el.querySelectorAll('button:not(.q-save)').forEach((b) => (b.disabled = true));
    onAnswer(letters, el);
  };
  el.addEventListener('contextmenu', (e) => {
    const opt = e.target.closest('.q-opt');
    if (!opt || el.classList.contains('done')) return;
    e.preventDefault();
    opt.classList.toggle('eliminated');
  });
  el.addEventListener('click', (e) => {
    const st = e.target.closest('.q-strike');
    if (st && !el.classList.contains('done')) {
      e.stopPropagation();
      st.closest('.q-opt').classList.toggle('eliminated');
      return;
    }
    const b = e.target.closest('button');
    if (b && b.dataset.save) {
      const on = toggleSaved(b.dataset.save);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? '★ Saved' : '☆ Save';
      return;
    }
    if (!b || el.classList.contains('done')) return;
    if (b.dataset.act === 'skip') return finish(null);
    if (b.dataset.act === 'submit') return picked.length === 2 && finish(picked.slice());
    const l = b.dataset.letter;
    if (!l) return;
    if (!two) return finish([l]);
    const i = picked.indexOf(l);
    if (i >= 0) picked.splice(i, 1);
    else {
      picked.push(l);
      if (picked.length > 2) picked.shift(); // a third click swaps out the oldest pick
    }
    el.querySelectorAll('.q-opt').forEach((x) => x.classList.toggle('sel', picked.includes(x.dataset.letter)));
    el.querySelector('[data-act="submit"]').disabled = picked.length !== 2;
  });
  $('#log').appendChild(el);
  scrollDown();
  return el;
}

// A row of action buttons after an answer or at the end; actions = [[key, label, primary?], ...].
function actionRow(actions, onPick) {
  const row = document.createElement('div');
  row.className = 'q-next';
  row.innerHTML = actions.map(([k, label, primary]) => `<button type="button" class="${primary ? 'primary' : 'secondary'}" data-act="${k}">${esc(label)}</button>`).join('');
  row.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || row.classList.contains('done')) return;
    onPick(b.dataset.act, b, row);
  });
  $('#log').appendChild(row);
  scrollDown();
  return row;
}
const closeRow = (row) => {
  row.classList.add('done');
  row.querySelectorAll('button').forEach((b) => (b.disabled = true));
};

function updateSessionBar() {
  const b = chat.bank;
  $('#sessionBar').hidden = !b;
  renderSessionMeter();
  if (!b) return;
  $('#sessionBar').firstElementChild.style.width = `${b.n ? (100 * b.done) / b.n : 0}%`;
  const right = b.results.filter((r) => r.rec.isCorrect).length;
  $('#usage').textContent = b.mock ? `${b.done}/${b.n} answered` : `${b.done}/${b.n} answered · ${right} correct`;
}

async function startBankSession(opts) {
  if (!bank.items.length) await refreshBank(); // clicked before the bank finished loading
  const mock = opts.length === 'mock' || !!opts.mock;
  const focus = mock && !opts.items ? 'all' : opts.focus;
  const src = opts.source || plan.source;
  const pool = opts.items || bankPool(focus, opts.domain, opts.scenario, src);
  const wanted = opts.length === 'mock' ? 20 : opts.length === 'all' ? pool.length : Number(opts.length) || pool.length;
  if (!pool.length) {
    if (focus === 'missed') return toast('Nothing to retry: you have no missed questions right now.');
    if (src === 'bank' && curriculumItems().length) {
      return startBankSession({ ...opts, source: 'curriculum', title: opts.title });
    }
    if (!hasLive()) return toast('No offline questions match this focus yet. Pick another domain or scenario.');
    if (confirm('Your question bank has no questions for this yet.\n\nOK: open the generator to create some (they arrive within about an hour).\nCancel: stay here.')) {
      openGenerator(focus, opts);
    }
    return;
  }
  if (chat.mode && !chat.offline && !confirm(`End the current session (“${chat.title}”) and start a new one?`)) return;
  if (chat.running) await ipc.abort(chat.requestId);
  qCache = await ipc.listQuestions();
  const n = Math.min(wanted, pool.length);
  const title = `${src === 'curriculum' && !opts.items ? 'Curriculum' : 'Bank'} · ${opts.title}`;
  Object.assign(chat, {
    sessionId: `b${Date.now()}`,
    mode: 'practice',
    offline: true,
    title,
    plan: '',
    messages: [],
    pending: null,
    openQ: null,
    running: false,
    requestId: null,
    usage: freshUsage(),
    adaptive: !mock && opts.level === 'adaptive',
    level: trainingLevel(doneQs(qCache)).level,
    levelNote: '',
    awaitingFeedback: false,
    noFeedback: mock,
    activeMs: 0,
    activeSince: Date.now(),
    bank: { opts, n, done: 0, pool, used: new Set(), focus, level: mock ? 'mock' : opts.level, mock, results: [] },
  });
  $('#chatTitle').textContent = title;
  $('#log').innerHTML = '';
  $('#composer').hidden = true; // offline: answers come from the cards
  updateUsage();
  $('#costChip').textContent = 'offline · $0';
  updateSessionBar();
  show('chat');
  const kind = opts.isDiagnostic ? 'Baseline diagnostic' : { 5: 'Quick drill', 10: 'Quiz', mock: 'Mock exam', all: 'Practice all' }[opts.length] || 'Session';
  const more = pool.length > n ? ` · ${pool.length - n} more available afterwards` : '';
  addNotice(`⚡ ${kind}: ${n} question${n > 1 ? 's' : ''}${n < wanted ? ` (only ${n} available for this focus)` : ''}${more} · offline, no API cost`);
  const secPerQ = Math.round((((CERT && CERT.minutes) || 120) * 60) / ((CERT && CERT.items) || 60));
  if (opts.isDiagnostic) addNotice('🧭 Baseline diagnostic: balanced across every domain to map your starting strengths and gaps. Feedback is shown at the end.');
  else if (mock) addNotice(`Mock exam: no feedback until the end, like the real exam. Time budget ${clock(n * secPerQ)} (${clock(secPerQ)} per question).`);
  nextBankQuestion();
}

// Takes the user to the generator, preset to the focus they were trying to practise.
function openGenerator(focus, opts = {}) {
  if (needLive('Generating questions')) return;
  if (chat.mode && chat.offline) endChat();
  show('home');
  const value = focus === 'domain' ? `d${opts.domain}` : focus === 'scenario' ? `s:${opts.scenario}` : focus === 'weak' ? 'weak' : 'all';
  if ([...$('#genFocus').options].some((o) => o.value === value)) $('#genFocus').value = value;
  $('#genBox').open = true;
  const card = $('#bankCard');
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  card.classList.remove('flash');
  void card.offsetWidth;
  card.classList.add('flash');
}

const isRetry = (b) => b.focus === 'missed' || b.focus === 'retry' || b.focus === 'review' || b.focus === 'saved';

// ---------- Saved questions (starred during practice), kept per exam on this computer ----------
const savedKey = () => `savedQs:${CERT.id}`;
const savedIds = () => getStore(savedKey(), []);
const savedItems = () => {
  const ids = new Set(savedIds());
  return allOfflineItems().filter((it) => ids.has(it.id));
};
function toggleSaved(id) {
  const ids = savedIds();
  const i = ids.indexOf(id);
  if (i >= 0) ids.splice(i, 1);
  else ids.push(id);
  setStore(savedKey(), ids);
  if (typeof renderTrainTop === 'function') renderTrainTop();
  return i < 0;
}
const saveBtn = (id) => {
  const on = savedIds().includes(id);
  return `<button type="button" class="ghost small-btn q-save${on ? ' on' : ''}" data-save="${esc(id)}" aria-pressed="${on}">${on ? '★ Saved' : '☆ Save'}</button>`;
};

// The difficulty a practice question at position i should have: the session climbs from easier to harder.
function plannedDiff(b, i) {
  if (b.opts.climb) return b.level; // one level of a topic's mastery meter
  const mix = b.level === 'adaptive' ? LEVEL_MIX[chat.level || training.level] : { [b.level]: 1 };
  const ramp = DIFFICULTIES.filter((d) => mix[d]);
  if (ramp.length === 1 && ramp[0] !== 'Diabolical' && b.n >= 5) ramp.push(DIFFICULTIES[DIFFICULTIES.indexOf(ramp[0]) + 1]);
  return ramp[Math.min(ramp.length - 1, Math.floor((i / b.n) * ramp.length))];
}

// The difficulty meter above a practice session: one pip per question, grouped easy → hard.
// Answered pips show the result; the rest show the planned difficulty.
function renderSessionMeter() {
  const b = chat.bank;
  const el = $('#sessionMeter');
  el.hidden = !b || b.mock || isRetry(b);
  if (el.hidden) return;
  const segs = [];
  for (let i = 0; i < b.n; i++) {
    const r = b.results[i];
    const s = r
      ? { diff: r.item.difficulty, state: r.rec.isCorrect ? 'ok' : r.rec.status === 'skipped' ? 'skip' : 'bad' }
      : i === b.done && b.cur
        ? { diff: b.cur.difficulty, state: 'now' }
        : { diff: plannedDiff(b, i), state: '' };
    const last = segs[segs.length - 1];
    if (last && last.diff === s.diff) last.slots.push(s);
    else segs.push({ diff: s.diff, slots: [s] });
  }
  el.innerHTML = `<div class="meter-row"><span class="m-ends muted">Easier</span>${segs
    .map((seg) => {
      const right = seg.slots.filter((s) => s.state === 'ok').length;
      const cur = seg.slots.some((s) => s.state === 'now');
      return `<div class="m-seg ${diffClass(seg.diff)}${cur ? ' cur' : ''}" style="flex-grow:${seg.slots.length}">
        <div class="m-label"><span>${esc(seg.diff)}</span><span>${right}/${seg.slots.length} right</span></div>
        <span class="pips">${seg.slots.map((s) => `<i class="${s.state}"></i>`).join('')}</span></div>`;
    })
    .join('')}<span class="m-ends muted">Harder</span></div>`;
}

// Picks the next question: unseen first, then previously missed, at the wanted difficulty.
// Retry sessions skip both preferences: every question in the pool is wanted.
function pickNext(b) {
  const stats = bankStats();
  const pool = b.pool.filter((it) => !b.used.has(it.id));
  if (!pool.length) return null;
  const retry = isRetry(b);
  // Practice ramps from easier to harder through the session; mock exams stay mixed like the real one.
  const wantDiff = b.mock ? weightedPick(MOCK_MIX) : plannedDiff(b, b.done);
  const wantDomain = b.focus === 'all' ? weightedPick(DOMAIN_WEIGHT) : null;
  let best = null;
  let bestScore = Infinity;
  for (const it of pool) {
    const s = stats[it.id];
    const seen = retry || !s ? 0 : !s.lastCorrect ? 10 : 20 + s.correct; // unseen < missed < mastered
    const score = seen + (retry || it.difficulty === wantDiff ? 0 : 15) + (wantDomain && it.task_statement[0] !== wantDomain ? 4 : 0) + Math.random();
    if (score < bestScore) {
      best = it;
      bestScore = score;
    }
  }
  return best;
}

function nextBankQuestion() {
  const b = chat.bank;
  if (!b) return;
  if (b.done >= b.n) return finishBankSession();
  const item = pickNext(b);
  if (!item) return finishBankSession();
  b.used.add(item.id);
  b.cur = item;
  updateSessionBar();
  const num = b.done + 1;
  const rec = logQuestion({
    id: `${item.id}~${chat.sessionId}`,
    input: {
      number: num,
      task_statement: item.task_statement,
      domain: `D${item.task_statement[0]} ${DOMAIN_FULL[item.task_statement[0]]}`,
      scenario: item.scenario,
      difficulty: item.difficulty,
      format: item.format,
      concept: item.concept,
      why: item.why,
      correct: item.correct,
    },
  });
  rec.bankId = item.id;
  chat.openQ = rec;
  renderQuestionCard(item, num, b.n, (letters, card) => onBankAnswer(item, letters, card));
}

function onBankAnswer(item, letters, card) {
  const b = chat.bank;
  if (!b) return;
  const rec = chat.openQ;
  chat.pending = null;
  answerQuestion(letters); // scores it, shows the verdict (unless mock) and checks the level
  chat.awaitingFeedback = false;
  chat.levelNote = '';
  if (b.mock) card.querySelectorAll('.q-opt').forEach((x) => x.classList.toggle('picked', !!letters && letters.includes(x.dataset.letter)));
  else revealOptions(card, item, letters);
  b.done++;
  b.results.push({ rec, item });
  b.cur = null;
  updateSessionBar();
  if (b.mock) {
    addNotice(`Recorded (${b.done}/${b.n}).`);
    return nextBankQuestion();
  }
  showNextActions(item, rec);
}

function showNextActions(item, rec) {
  const b = chat.bank;
  const last = b.done >= b.n;
  const actions = [['next', last ? '🏁 See results' : 'Next question →', true]];
  if (item.explanation) actions.push(['explain', '🔍 Explain in depth']);
  actions.push(['ask', hasLive() ? '💬 Ask Claude about this' : '💬 Ask Claude (needs API key)']);
  const saveLabel = () => (savedIds().includes(item.id) ? '★ Saved' : '☆ Save for later');
  actions.push(['save', saveLabel()]);
  let explainEl = null;
  actionRow(actions, (act, btn, row) => {
    if (act === 'save') {
      toggleSaved(item.id);
      btn.textContent = saveLabel();
      return;
    }
    if (act === 'explain') {
      if (explainEl) {
        explainEl.remove();
        explainEl = null;
        btn.textContent = '🔍 Explain in depth';
        return;
      }
      explainEl = document.createElement('div');
      explainEl.className = 'q-explain md';
      explainEl.innerHTML = md(item.explanation);
      row.before(explainEl);
      btn.textContent = 'Hide explanation';
      return;
    }
    if (act === 'ask') return askClaudeAbout(item, rec);
    closeRow(row);
    nextBankQuestion();
  });
}

// Hands one question to a live Claude session for discussion or a dispute.
function askClaudeAbout(item, rec) {
  const answered = rec.selected ? rec.selected.join(' and ') : 'nothing (skipped)';
  const text =
    `I'm practising from my offline question bank and want to discuss one question. Don't start a quiz or write new questions unless I ask.\n\n` +
    `${bankQuestionMarkdown(item)}\n\nThe answer key says ${item.correct.join(' and ')}. I answered ${answered}.\n\n` +
    `Explain why the key is right and where my reasoning may have gone wrong. If you think the key is wrong, say so and explain why.`;
  startChat('practice', `Discuss · Task ${item.task_statement}`, [{ type: 'text', text }], text);
}

// Expandable per-question review: the full question, your pick, the key and the explanation.
function renderReview(segment, from, container = $('#log')) {
  const box = document.createElement('div');
  box.className = 'review';
  const wrong = segment.filter(({ rec }) => !rec.isCorrect).length;
  box.innerHTML = `<div class="review-head"><b>Review</b><span class="muted small">${wrong ? `${wrong} to study` : 'All correct'} · click a question to expand it</span></div>`;
  segment.forEach(({ rec, item }, i) => {
    const ok = rec.isCorrect;
    const d = document.createElement('details');
    d.className = `review-item ${ok ? 'ok' : 'bad'}`;
    if (!ok && wrong <= 3) d.open = true;
    const stem = item.question.length > 110 ? `${item.question.slice(0, 107)}…` : item.question;
    d.innerHTML = `<summary><span class="mark">${ok ? '✓' : rec.status === 'skipped' ? '–' : '✗'}</span><span class="r-num">${from + i + 1}</span><span class="r-stem">${inline(stem)}</span><span class="chip ${diffClass(item.difficulty)}">${esc(item.task_statement)}</span></summary>
      <div class="r-body">${questionHead(item, `Question ${from + i + 1}`)}${optionsHTML(item)}
        <div class="small">You chose <b>${rec.selected ? esc(rec.selected.join(' + ')) : 'nothing (skipped)'}</b> · correct <b>${esc(item.correct.join(' + '))}</b></div>
        ${item.why ? `<div class="v-why">${inline(item.why)}</div>` : ''}
        ${ok ? '' : studyGuideHTML(item.task_statement, item, rec)}
        ${item.explanation ? `<div class="q-explain md">${md(item.explanation)}</div>` : ''}</div>`;
    const body = d.querySelector('.r-body');
    body.querySelectorAll('.q-opt').forEach((b) => (b.disabled = true));
    revealOptions(body, item, rec.selected);
    box.appendChild(d);
  });
  container.appendChild(box);
}

function finishBankSession() {
  const b = chat.bank;
  if (!b || b.finished) return;
  b.finished = true;
  chat.openQ = null;
  // A session can be extended with "Keep going"; each part gets its own summary and Progress entry.
  const from = b.savedFrom || 0;
  const part = b.part || 1;
  const segment = b.results.slice(from);
  const res = segment.map((r) => r.rec);
  const answered = res.length;
  const correct = res.filter((r) => r.isCorrect).length;
  const pct = answered ? Math.round((100 * correct) / answered) : 0;
  const byDomain = DOMAINS
    .map((d) => {
      const rs = res.filter((r) => r.task_statement[0] === String(d));
      return { domain: `D${d} ${DOMAIN_NAMES[d]}`, asked: rs.length, correct: rs.filter((r) => r.isCorrect).length };
    })
    .filter((x) => x.asked);
  const missed = [...new Set(res.filter((r) => !r.isCorrect).map((r) => r.task_statement))];
  const secs = Math.round(activeNow() / 1000);
  const all = b.results.map((r) => r.rec);
  const allCorrect = all.filter((r) => r.isCorrect).length;

  const card = document.createElement('div');
  card.className = 'result-card';
  const tone = pct >= 80 ? 'ok' : pct >= 60 ? 'mid' : 'bad';
  card.innerHTML = `<div class="rc-score ${tone}"><b>${pct}%</b><span>${correct}/${answered} correct</span></div>
    <div class="rc-body">
      <div class="eyebrow">${part > 1 ? `Part ${part} complete` : b.mock ? 'Mock exam complete' : 'Session complete'}</div>
      <div class="small muted">⏱ ${clock(secs)} total · ${all.length ? clock(secs / all.length) : '0:00'} per question${b.mock ? ` · budget ${clock(b.n * 120)}` : ''}${
        part > 1 ? ` · whole session ${allCorrect}/${all.length} (${Math.round((100 * allCorrect) / all.length)}%)` : ''
      }</div>
      <div class="doms">${byDomain
        .map((x) => `<div class="dom">${esc(x.domain)} · ${x.correct}/${x.asked}<div class="bar"><i style="width:${Math.round((100 * x.correct) / x.asked)}%"></i></div></div>`)
        .join('')}</div>
      ${studyPlanHTML(segment)}
      <div class="muted tiny">Practice questions are deliberately harder than the real exam.</div>
    </div>`;
  $('#log').appendChild(card);
  if (answered) renderReview(segment, from);

  if (answered) {
    const entry = {
      kind: 'practice',
      title: part > 1 ? `${chat.title} (part ${part})` : chat.title,
      correct,
      answered,
      skipped: res.filter((r) => r.status === 'skipped').length,
      by_domain: byDomain,
      missed_task_statements: missed,
      focus_next: missed.length ? `Retry ${missed.join(', ')}` : '',
      model: 'Offline bank',
      cost: 0,
      date: new Date().toISOString(),
    };
    ipc.addHistory(entry);
    if (typeof histCache !== 'undefined' && Array.isArray(histCache)) histCache.unshift({ exam: CERT && CERT.id, ...entry });
    addNotice('✓ Result saved to Progress');
  }
  // Keep going in the same session while the bank still has unused questions for this focus.
  const remaining = b.pool.filter((it) => !b.used.has(it.id)).length;
  const step = Math.min(remaining, b.mock ? 20 : Number(b.opts.length) || 10);
  const missedItems = segment.filter(({ rec }) => !rec.isCorrect).map(({ item }) => item);
  const actions = [];
  if (step) actions.push(['more', `➕ Keep going (${step} more)`, true]);
  if (missedItems.length) actions.push(['retry', `🔁 Retry the ${missedItems.length} I missed`, !step]);
  if (!step && hasLive()) actions.push(['gen', '＋ Generate more questions']);
  if (b.opts.climb) actions.push(['lesson', `📖 Back to lesson ${b.opts.climb}`, !step && !missedItems.length]);
  actions.push(['new', 'New session'], ['home', '🏠 Back to Train', !step && !missedItems.length && !b.opts.climb]);
  if (!step) addNotice('You have used every question for this focus.');
  actionRow(actions, (act, _btn, row) => {
    closeRow(row);
    if (act === 'more') {
      b.savedFrom = b.results.length;
      b.part = part + 1;
      b.n += step;
      b.finished = false;
      updateSessionBar();
      addNotice(`Continuing: ${step} more question${step > 1 ? 's' : ''} (${remaining} unused left for this focus)`);
      nextBankQuestion();
    } else if (act === 'retry') {
      startBankSession({ ...b.opts, length: String(missedItems.length), focus: 'retry', items: missedItems, title: 'Retry missed' });
    } else if (act === 'gen') {
      openGenerator(b.focus, b.opts);
    } else if (act === 'new') {
      startBankSession(b.opts);
    } else if (act === 'lesson') {
      endChat().then(() => openLesson(b.opts.climb));
    } else {
      endChat();
    }
  });
}

// Keyboard: A–D or 1–4 pick, Enter submits or goes next, S skips, E explains. Offline sessions only.
document.addEventListener('keydown', (e) => {
  if (!chat.offline || !chat.bank || !$('#screen-chat').classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const card = $('#log .qcard:not(.done)');
  if (card) {
    const l = LETTERS.includes(k) ? k : LETTERS['1234'.indexOf(k)];
    if (l && e.shiftKey) {
      const opt = card.querySelector(`[data-letter="${l}"]`);
      if (opt) opt.classList.toggle('eliminated');
      e.preventDefault();
      return;
    }
    const target = l ? card.querySelector(`[data-letter="${l}"]`) : k === 'Enter' ? card.querySelector('[data-act="submit"]') : k === 'S' ? card.querySelector('[data-act="skip"]') : null;
    if (target) {
      e.preventDefault();
      if (!target.disabled) target.click();
    }
    return;
  }
  const rows = $$('#log .q-next:not(.done)');
  const row = rows[rows.length - 1];
  if (!row) return;
  const act = k === 'Enter' || k === 'N' || k === 'ArrowRight' ? row.querySelector('[data-act="next"], [data-act="more"]') : k === 'E' ? row.querySelector('[data-act="explain"]') : null;
  if (act) {
    e.preventDefault();
    act.click();
  }
});
