/* Claude Cert Coach — renderer. Owns the UI and the conversation state. */
'use strict';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const ipc = window.api;
document.documentElement.dataset.platform = ipc.platform; // title-bar spacing per OS (styles.css)

marked.setOptions({ gfm: true, breaks: true });
const md = (text) => DOMPurify.sanitize(marked.parse(text || ''));
// Escaped text with `inline code` and *emphasis* rendered (bank questions use both).
// Asterisks count as emphasis only around whole words, so globs like **/*.ts stay as typed.
const inline = (s) =>
  esc(s)
    .split(/(`[^`]+`)/)
    .map((part, i) =>
      i % 2
        ? `<code>${part.slice(1, -1)}</code>`
        : part
            .replace(/(^|[\s(])\*\*(\w[^*]*?\w|\w)\*\*(?=[\s.,;:!?)]|$)/g, '$1<b>$2</b>')
            .replace(/(^|[\s(])\*(\w[^*]*?\w|\w)\*(?=[\s.,;:!?)]|$)/g, '$1<em>$2</em>')
    )
    .join('');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let settings = null;
let models = [];
let histCache = [];
let usageCache = [];
let sessionCache = null;
let appInfoCache = null;
let examDataReady = false;
let activeScreen = 'home';
let switchingExam = false;
window.__bootInstanceId = Date.now();

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateEl(el, cls = 'stage-enter') {
  if (!el || prefersReducedMotion() || document.documentElement.classList.contains('app-booting')) return;
  el.classList.remove('stage-enter', 'cert-swap', 'cert-switched');
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el._animTimer);
  const clean = () => {
    el.classList.remove(cls);
    clearTimeout(el._animTimer);
  };
  el.addEventListener('animationend', clean, { once: true });
  el._animTimer = setTimeout(clean, cls === 'cert-switched' ? 380 : 250);
}
function pulseThemeTransition() {
  if (prefersReducedMotion()) return;
  const root = document.documentElement;
  root.classList.add('theme-switching');
  clearTimeout(pulseThemeTransition.t);
  pulseThemeTransition.t = setTimeout(() => root.classList.remove('theme-switching'), 220);
}

// ---------- Exam (Settings → Exam) ----------
// The domain and task tables start as Architect – Foundations; applyCert() refills them in place.
// Lessons, the built-in bank and the exam simulation exist for Architect – Foundations only.
let CERTS = [];
let CERT = null;
const DOMAINS = [1, 2, 3, 4, 5];
const architect = () => !CERT || CERT.id === 'CCAR-F';
const canExamSim = () => Math.max(bank.items.length, typeof curriculumItems === 'function' ? curriculumItems().length : 0) >= (CERT ? CERT.items : 60);
const isTask = (t) => typeof t === 'string' && Object.hasOwn(TASK_NAMES, t);

function applyCert(c) {
  CERT = c;
  for (const o of [DOMAIN_NAMES, DOMAIN_FULL, DOMAIN_WEIGHT, DOMAIN_TARGET, TASKS, TASK_NAMES, SCENARIO_DOMAINS]) {
    for (const k of Object.keys(o)) delete o[k];
  }
  DOMAINS.length = 0;
  SCENARIOS.length = 0;
  c.domains.forEach((d, i) => {
    const n = i + 1;
    DOMAINS.push(n);
    DOMAIN_NAMES[n] = d.short;
    DOMAIN_FULL[n] = d.name;
    DOMAIN_WEIGHT[n] = d.weight;
    DOMAIN_TARGET[n] = Math.max(2, Math.round(0.4 * d.weight)); // ≈ 40 recent questions in exam proportions
    TASKS[n] = d.tasks.length;
    d.tasks.forEach((t, j) => (TASK_NAMES[`${n}.${j + 1}`] = t.name));
  });
  for (const s of c.scenarios || []) {
    SCENARIOS.push(s.name);
    SCENARIO_DOMAINS[s.name] = s.domains;
  }
  $('#heroExam').textContent = `Claude Certified ${c.name}`;
  $('#homeExam').textContent = `Claude Certified ${c.name}`;
  $('#progExam').textContent = `Claude Certified ${c.name}`;
  if ($('#heroSub')) {
    $('#heroSub').textContent = SCENARIOS.length
      ? 'Scenario questions harder than the real exam. Every answer is scored and your weak areas are tracked.'
      : 'Questions harder than the real exam. Every answer is scored and your weak areas are tracked.';
  }
  $('#domainSel').innerHTML = DOMAINS.map((d) => `<option value="${d}">Domain ${d} — ${esc(DOMAIN_FULL[d])} (${DOMAIN_WEIGHT[d]}%)</option>`).join('');
  $('#scenarioSel').innerHTML = SCENARIOS.map((s) => `<option>${esc(s)}</option>`).join('');
  $('[data-group="focus"] [data-value="scenario"]').hidden = !SCENARIOS.length;
  const exSpan = $('#lenExam span');
  if (exSpan) exSpan.textContent = `${c.items} questions · ${c.minutes} min · real format`;
  fillGenFocus();
  if ($('#examSelect')) {
    $('#examSelect').innerHTML = CERTS.map((e) => `<option value="${esc(e.id)}">Tier ${e.tier || ''} · ${esc(e.name)} (${esc(e.id)})${e.id === 'CCAR-F' ? ' — default' : ''}</option>`).join('');
    $('#examSelect').value = c.id;
  }
  if ($('#topExamCode')) $('#topExamCode').textContent = c.id;
  if ($('#topExamLabel')) $('#topExamLabel').textContent = c.name;
  if ($('#topExamMenu')) {
    let lastLvl = '';
    $('#topExamMenu').innerHTML =
      `<div class="top-exam-head"><span>Switch certification</span><span class="top-exam-order">Easiest → Toughest</span></div>` +
      CERTS.map((e) => {
        const on = e.id === c.id;
        const lvl = e.level || (e.id.endsWith('-P') ? 'Professional' : 'Foundations');
        const div = lvl !== lastLvl ? ((lastLvl = lvl), `<div class="top-exam-div">${lvl === 'Foundations' ? 'Foundations · Tiers 1–3' : 'Professional · Tiers 4–5'}</div>`) : '';
        return `${div}<button type="button" class="top-exam-opt${on ? ' on' : ''}" data-switch-exam="${esc(e.id)}" role="option" aria-selected="${on}">
          <span class="top-exam-opt-top">
            <span class="top-exam-opt-code">${esc(e.id)}</span>
            <b class="top-exam-opt-name">${esc(e.name)}</b>
            ${e.tier ? `<span class="top-exam-tier${lvl === 'Professional' ? ' pro' : ''}">T${e.tier}</span>` : ''}
            ${on ? '<span class="top-exam-opt-check" aria-hidden="true">✓</span>' : ''}
          </span>
          <span class="top-exam-opt-meta">${e.toughness ? `${esc(e.toughness)} · ` : ''}${e.items} Qs · $${e.fee}</span>
        </button>`;
      }).join('');
  }
}

function renderGuides() {
  $('#examSelect').innerHTML = CERTS.map((e) => `<option value="${esc(e.id)}">Tier ${e.tier || ''} · ${esc(e.name)} (${esc(e.id)})${e.id === 'CCAR-F' ? ' — default' : ''}</option>`).join('');
  $('#examSelect').value = CERT.id;
  // Ordered easiest (Tier 1) → toughest (Tier 5) matching data/exams.json.
  $('#guideList').innerHTML = CERTS.map((e) => {
    const on = e.id === CERT.id;
    const taskTotal = e.domains.reduce((a, d) => a + d.tasks.length, 0);
    const pro = e.level === 'Professional';
    const tags = ['Full 5-step lessons', 'Interactive labs', 'Rule drill'].map((t) => `<span class="ex-tag">${t}</span>`).join('');
    return `<div class="exam-card${on ? ' on' : ''}" data-exam="${esc(e.id)}" role="radio" aria-checked="${on}" tabindex="0">
      <span class="ex-radio" aria-hidden="true"></span>
      <div class="ex-main">
        <div class="ex-name"><span class="ex-tier${pro ? ' pro' : ''}">${esc(e.toughness || `Tier ${e.tier || ''}`)}</span><b>${esc(e.name)}</b><span class="ex-id">${esc(e.id)}</span>${on ? '<span class="ex-cur">Current</span>' : ''}</div>
        <div class="small muted">${e.items} questions${e.scoredItems ? ` (${e.scoredItems} scored)` : ''} · ${e.minutes} min · ${e.domains.length} domains (${taskTotal} tasks) · $${e.fee}</div>
        <div class="ex-tags">${tags}</div>
      </div>
      ${e.guideUrl ? `<button class="ghost ex-pdf" data-pdf="${esc(e.id)}" title="Opens the official PDF in your browser">Exam guide ↗</button>` : ''}
    </div>`;
  }).join('');
  renderFit();
}

// ---------- "Which one first?" (offline): built-in comparison + a short self-check ----------
// Each answer adds points to the exams it fits. Only exams in data/exams.json are shown.
const FIT_QS = [
  ['Do you write code in your job?', [
    ['Yes, every day', { 'CCDV-F': 2, 'CCDV-P': 2, 'CCAR-F': 1, 'CCAR-P': 1 }],
    ['Now and then', { 'CCAR-F': 1, 'CCAO-F': 1 }],
    ['No', { 'CCAO-F': 4 }],
  ]],
  ['What do you mostly do with Claude?', [
    ['Chat, Projects and Artifacts for my own work', { 'CCAO-F': 4 }],
    ['Build and ship apps or agents on the API', { 'CCDV-F': 4 }],
    ['Design agentic architectures, MCP tools and Claude Code workflows', { 'CCAR-F': 4 }],
    ['Operate live Claude systems, evals, observability and agent fleets at scale', { 'CCDV-P': 4 }],
    ['Lead enterprise AI architecture, cloud surfaces and governance', { 'CCAR-P': 4 }],
  ]],
  ['How long have you used Claude seriously?', [
    ['Under 6 months', { 'CCAO-F': 2 }],
    ['6 months or more', { 'CCDV-F': 2, 'CCAR-F': 2 }],
    ['Over a year, owning systems in production', { 'CCDV-P': 3, 'CCAR-P': 3 }],
  ]],
  ['Do you use Claude Code?', [
    ['Daily, or direct coding agent fleets', { 'CCAR-F': 2, 'CCDV-P': 2, 'CCDV-F': 1 }],
    ['Sometimes', { 'CCDV-F': 1, 'CCAR-F': 1, 'CCAR-P': 1 }],
    ['Never', { 'CCAO-F': 2 }],
  ]],
  ['Which best describes your role?', [
    ['Software, AI/ML or solutions engineer (1–5 years)', { 'CCDV-F': 3 }],
    ['Solution architect designing Claude systems', { 'CCAR-F': 3 }],
    ['Senior/staff engineer or SRE running production AI', { 'CCDV-P': 3 }],
    ['Lead architect working across cloud, security and stakeholders', { 'CCAR-P': 3 }],
    ['Business, operations, PM or knowledge worker', { 'CCAO-F': 3 }],
  ]],
  ['Who decides cost, safety and governance in your work?', [
    ['I design compliance, risk and SLA guardrails across teams', { 'CCAR-P': 3 }],
    ['I own uptime, SLIs/SLOs, eval gates and runtime guardrails in prod', { 'CCDV-P': 3 }],
    ['I pick models, prompt caching and API error handling for my app', { 'CCDV-F': 2, 'CCAR-F': 1 }],
    ['I follow organizational AI rules in my daily work', { 'CCAO-F': 2 }],
  ]],
];
const fitAns = [];

// Plain-language facts, ordered easiest (Tier 1) → toughest (Tier 5), from each exam's official guide.
const FIT_INFO = {
  'CCAO-F': { level: 'Foundations', pick: 'You use claude.ai, Projects and Skills in business or knowledge work and don\'t write code.', code: 'Not needed', exp: 'Regular hands-on use of Claude at work', test: 'Prompting, output verification & hallucinations, Projects/Artifacts/Skills, workflow delegation, data sensitivity' },
  'CCDV-F': { level: 'Foundations', pick: 'You\'re a developer building, integrating and shipping Claude apps, agents and MCP tools.', code: 'Yes: Python or TypeScript, REST APIs', exp: '1–5 years coding, 6+ months with Claude', test: 'Agent SDK & workflows, Messages API & resilience, Claude Code, evals, model/cost tuning, prompt injection & MCP' },
  'CCAR-F': { level: 'Foundations', pick: 'You design how Claude fits into systems: agentic loops, MCP tools and Claude Code workflows.', code: 'Yes: API, Agent SDK, Claude Code and MCP', exp: '6+ months building with Claude', test: 'Multi-agent orchestration, tool & MCP design, Claude Code setup, structured output, context & reliability' },
  'CCDV-P': { level: 'Professional', pick: 'You\'re a senior/staff engineer or SRE operating production Claude systems and coding-agent fleets at scale.', code: 'Yes: production systems, APIs, CI/CD & SRE', exp: 'Production ownership of tool-using Claude agents at scale', test: 'Durable agents, observability & SLIs/SLOs, incident debugging, LLM-as-judge CI gates, runtime guardrails, agent fleets' },
  'CCAR-P': { level: 'Professional', pick: 'You\'re a senior architect or tech lead delivering enterprise Claude solutions end to end.', code: 'Yes: systems architecture & engineering', exp: '3+ years in architecture/platform eng., 6+ months with Claude in prod', test: 'Cloud surfaces (Bedrock/Vertex/Foundry), RAG & integration, evals, compliance & HITL, ADRs & SLAs' },
};
const fitBest = () => {
  if (fitAns.filter((a) => a != null).length < FIT_QS.length) return null;
  const score = Object.fromEntries(CERTS.map((e) => [e.id, 0]));
  fitAns.forEach((a, i) => { for (const [id, p] of Object.entries(FIT_QS[i][1][a][1])) if (id in score) score[id] += p; });
  return CERTS.map((e) => ({ e, s: score[e.id] })).sort((x, y) => y.s - x.s);
};

function renderFit() {
  const ranked = fitBest();
  const best = ranked && ranked[0].e.id;
  const cards = CERTS.map((e) => {
    const f = FIT_INFO[e.id] || { level: e.level || '', pick: e.audience || '', code: '–', exp: '–', test: '' };
    const tag = e.id === best ? '<span class="fit-tag best">Best fit for you</span>' : e.id === CERT.id ? '<span class="fit-tag">Your pick</span>' : '';
    return `<div class="fit-col${e.id === best ? ' best' : ''}">
      <div class="fit-col-h"><span class="fit-lvl ${f.level === 'Professional' ? 'pro' : ''}">${e.tier ? `Tier ${e.tier} · ` : ''}${esc(f.level)}</span>${tag}</div>
      <b class="fit-name">${esc(e.name)}</b>
      <p class="fit-pick">${esc(f.pick)}</p>
      <dl class="fit-facts"><dt>Coding</dt><dd>${esc(f.code)}</dd><dt>Experience</dt><dd>${esc(f.exp)}</dd><dt>Tested on</dt><dd>${esc(f.test)}</dd></dl>
      <span class="fit-meta">${e.items} questions${e.scoredItems ? ` (${e.scoredItems} scored)` : ''} · ${e.minutes / 60} hours · $${e.fee}</span>
    </div>`;
  }).join('');
  $('#fitCompare').innerHTML = `<div class="fit-intro">
      <p><b>Ordered easiest to toughest (Tier 1 → Tier 5).</b> <b>Foundations</b> covers Associate, Developer, and Architect. <b>Professional</b> covers production Developer SRE and Enterprise Architect. Neither Professional exam requires a Foundations credential first, though Foundations scope is assumed knowledge.</p>
      <p class="muted">Read the <b>Pick this if</b> line on each card. If more than one fits, answer the questions below.</p>
    </div>
    <div class="fit-cols">${cards}</div>`;
  const n = fitAns.filter((a) => a != null).length;
  $('#fitQs').innerHTML = `<div class="fit-qs-h"><b>Still not sure? Answer ${FIT_QS.length} quick questions</b><span class="muted small">${n}/${FIT_QS.length}</span></div>` +
    FIT_QS.map(([q, opts], i) => `<div class="fit-q"><span class="small"><b>${i + 1}.</b> ${esc(q)}</span>
      <div class="fit-opts">${opts.map(([label], j) => `<button class="fit-opt${fitAns[i] === j ? ' on' : ''}" data-q="${i}" data-a="${j}">${esc(label)}</button>`).join('')}</div></div>`).join('');
  renderFitResult();
}

function renderFitResult() {
  const box = $('#fitResult');
  const ranked = fitBest();
  if (!ranked) { box.innerHTML = ''; return; }
  const best = ranked[0];
  const max = best.s || 1;
  const bars = ranked.map(({ e, s }) => `<div class="fit-bar"><span class="small">${esc(e.name)}</span><div class="bar"><i style="width:${Math.round((100 * s) / max)}%"></i></div></div>`).join('');
  const cur = best.e.id === CERT.id;
  box.innerHTML = `<div class="fit-res">
      <div><span class="tiny muted">Start with</span><h3>${esc(best.e.name)} <span class="ex-id">${esc(best.e.id)}</span></h3>
      <p class="small">${esc((FIT_INFO[best.e.id] || {}).pick || best.e.audience || '')}</p>
      ${cur ? '<p class="small muted">That\'s the exam you\'ve already picked.</p>' : `<button class="small-btn" data-fit-pick="${esc(best.e.id)}">Switch to ${esc(best.e.name)}</button>`}</div>
      <div class="fit-bars">${bars}</div>
    </div>
    <p class="tiny muted">A rough guide based on each exam's official audience. Read the guide before you book.</p>`;
}

$('#set-fit').addEventListener('click', (e) => {
  const o = e.target.closest('.fit-opt');
  if (o) {
    fitAns[o.dataset.q] = Number(o.dataset.a);
    return renderFit();
  }
  const p = e.target.closest('[data-fit-pick]');
  if (p) switchExam(p.dataset.fitPick);
});

function closeExamMenu(restoreFocus = false) {
  const menu = $('#topExamMenu');
  const btn = $('#topExamBtn');
  if (menu) menu.hidden = true;
  if (btn) {
    btn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) btn.focus();
  }
}

function toggleExamMenu(focusList = false) {
  const menu = $('#topExamMenu');
  const btn = $('#topExamBtn');
  if (!menu || !btn) return;
  const open = menu.hidden;
  if (open) {
    closeModals();
    closeScaleMenu();
  }
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  if (open && focusList) {
    const active = $('#topExamMenu .top-exam-opt.on') || $('#topExamMenu .top-exam-opt');
    if (active) active.focus();
  }
}

const clampUiScale = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1.4, Math.max(0.85, Math.round(n * 20) / 20)) : 1;
};

function applyAppearance(s = settings) {
  const z = clampUiScale(s && s.uiScale !== undefined ? s.uiScale : 1);
  const f = s && s.fontStyle === 'serif' ? 'serif' : 'sans';
  document.documentElement.style.setProperty('--ui-scale', String(z));
  document.documentElement.dataset.font = f;
  if (ipc.platform === 'android') document.documentElement.style.zoom = String(z);
  const pct = `${Math.round(z * 100)}%`;
  if ($('#topScaleVal')) $('#topScaleVal').textContent = pct;
  if ($('#setScaleVal')) $('#setScaleVal').textContent = pct;
  $$('[data-scale-set]').forEach((b) => {
    const on = Math.abs(Number(b.dataset.scaleSet) - z) < 0.001;
    b.classList.toggle('on', on);
    if (!b.classList.contains('linkish')) b.setAttribute('aria-pressed', String(on));
  });
  $$('[data-font-pick]').forEach((b) => {
    const on = b.dataset.fontPick === f;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
}

async function setUiScale(next) {
  const z = clampUiScale(next);
  if (settings) settings.uiScale = z;
  applyAppearance({ ...settings, uiScale: z });
  settings = await ipc.saveSettings({ uiScale: z });
  applyAppearance(settings);
}

function stepUiScale(delta) {
  const cur = settings && settings.uiScale !== undefined ? settings.uiScale : 1;
  return setUiScale(clampUiScale(cur + delta));
}

async function setFontStyle(style) {
  const f = style === 'serif' ? 'serif' : 'sans';
  if (settings) settings.fontStyle = f;
  applyAppearance({ ...settings, fontStyle: f });
  settings = await ipc.saveSettings({ fontStyle: f });
  applyAppearance(settings);
}

function closeScaleMenu(restoreFocus = false) {
  const menu = $('#topScaleMenu');
  const btn = $('#openScale');
  if (menu) menu.hidden = true;
  if (btn) {
    btn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) btn.focus();
  }
}

function toggleScaleMenu() {
  const menu = $('#topScaleMenu');
  const btn = $('#openScale');
  if (!menu || !btn) return;
  const open = menu.hidden;
  if (open) {
    closeModals();
    closeExamMenu();
  }
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

async function preloadExamData() {
  const [qs, hist, usage, sess, info] = await Promise.all([
    ipc.listQuestions(),
    ipc.listHistory(),
    ipc.listUsage(),
    ipc.loadSession(),
    window.api.appInfo(),
    typeof loadLearn === 'function' ? loadLearn() : Promise.resolve(),
    typeof refreshBankData === 'function' ? refreshBankData() : Promise.resolve(),
  ]);
  qCache = Array.isArray(qs) ? qs : [];
  histCache = Array.isArray(hist) ? hist : [];
  usageCache = Array.isArray(usage) ? usage : [];
  sessionCache = sess || null;
  appInfoCache = info || null;
  examDataReady = true;
  if (typeof syncBankSource === 'function') syncBankSource();
}

async function switchExam(nextId) {
  closeExamMenu();
  if (switchingExam) return;
  if (!nextId || !CERTS.some((e) => e.id === nextId)) {
    if ($('#examSelect') && CERT) $('#examSelect').value = CERT.id;
    return;
  }
  if (CERT && nextId === CERT.id) return;
  if (examActive()) {
    if ($('#examSelect') && CERT) $('#examSelect').value = CERT.id;
    toast('Submit or finish the exam simulation before switching exams.');
    return setMsg('Submit or finish the exam simulation before switching exams.', 'err');
  }
  switchingExam = true;
  try {
    if (chat.running) await ipc.abort(chat.requestId);
    settings = await ipc.saveSettings({ exam: nextId });
    if (chat.mode) {
      Object.assign(chat, {
        mode: null,
        running: false,
        pending: null,
        openQ: null,
        offline: false,
        bank: null,
        localNext: null,
        localNextRow: null,
      });
      if ($('#composer')) $('#composer').hidden = false;
      if ($('#sessionBar')) $('#sessionBar').hidden = true;
    }

    const nextCert = CERTS.find((e) => e.id === nextId);
    const [learnRaw, bankRaw, qs, hist, usage, sess, info] = await Promise.all([
      ipc.getLearn().catch(() => null),
      ipc.listBank().catch(() => ({ bank: [], jobs: [] })),
      ipc.listQuestions().catch(() => []),
      ipc.listHistory().catch(() => []),
      ipc.listUsage().catch(() => []),
      ipc.loadSession().catch(() => null),
      window.api.appInfo().catch(() => null),
    ]);
    let r = learnRaw;
    if (!r || !(r.lessons || []).length) {
      r = { lessons: await ipc.listLessons().catch(() => []) };
    }

    // Apply all certificate data atomically in one synchronous frame with zero layout reload jump.
    applyCert(nextCert);
    if (typeof learn !== 'undefined') {
      if (typeof termIndex !== 'undefined') termIndex = null;
      if (typeof lastLearnView !== 'undefined') lastLearnView = null;
      Object.assign(learn, {
        examId: nextId,
        lessons: r.lessons || [],
        glossary: r.glossary || [],
        primer: r.primer || [],
        path: r.path || [],
        handsOn: r.handsOn || [],
        facts: r.facts || null,
        scenarios: r.scenarios || [],
        inScope: r.inScope || [],
        outScope: r.outScope || [],
        loaded: true,
        view: 'overview',
        filter: '',
        navFilter: '',
        navMode: 'all',
        cramDom: '',
        fc: { deck: 'all', dom: '', dueOnly: false, queue: [], i: 0, shown: false },
        step: 0,
        quiz: null,
        lab: null,
        drill: null,
        cal: null,
        calOpen: false,
        prevDate: '',
      });
    }
    if (typeof bank !== 'undefined') {
      bank.items = (bankRaw && bankRaw.bank) || [];
      bank.jobs = (bankRaw && bankRaw.jobs) || [];
    }
    if (typeof browse !== 'undefined') {
      browse.domain = '';
      browse.open = null;
      browse.revealed.clear();
      browse.limit = 40;
    }
    if (typeof exam !== 'undefined') exam = null;
    qCache = Array.isArray(qs) ? qs : [];
    histCache = Array.isArray(hist) ? hist : [];
    usageCache = Array.isArray(usage) ? usage : [];
    sessionCache = sess || null;
    if (info) appInfoCache = info;
    examDataReady = true;

    sourceTouched = false;
    if (typeof syncBankSource === 'function') syncBankSource();
    renderGuides();

    if ($('#learnNav')) $('#learnNav').scrollTop = 0;
    if ($('#learnMain')) $('#learnMain').scrollTop = 0;
    for (const id of ['home', 'train', 'browse', 'history']) {
      const sc = $(`#screen-${id}`);
      if (sc) sc.scrollTop = 0;
    }

    const target = activeScreen === 'chat' || activeScreen === 'exam' ? 'home' : activeScreen;
    show(target, { certSwitch: true });
    if (target !== 'home' && target !== 'train') refreshHomeSync();
    animateEl($('#topExamBtn'), 'cert-switched');
    window.dispatchEvent(new CustomEvent('exam:switched', { detail: { exam: nextId } }));
  } finally {
    switchingExam = false;
  }
}

// Exam cards and the topbar popover both route through switchExam().
function pickExam(card) {
  if (!card || card.classList.contains('on')) return;
  switchExam(card.dataset.exam);
}
$('#guideList').addEventListener('click', (e) => { if (!e.target.closest('[data-pdf]')) pickExam(e.target.closest('.exam-card')); });
$('#guideList').addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('exam-card')) { e.preventDefault(); pickExam(e.target); }
});

$('#examSelect').addEventListener('change', (e) => switchExam(e.target.value));
$('#topExamBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleExamMenu(e.detail === 0);
});
$('#topExamMenu')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-switch-exam]');
  if (b) switchExam(b.dataset.switchExam);
});
$('#topExamWrap')?.addEventListener('keydown', (e) => {
  const menu = $('#topExamMenu');
  if (!menu) return;
  if (e.key === 'Escape' && !menu.hidden) {
    e.preventDefault();
    e.stopPropagation();
    return closeExamMenu(true);
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (menu.hidden) return toggleExamMenu(true);
    const opts = [...$$('#topExamMenu .top-exam-opt')];
    if (!opts.length) return;
    const cur = opts.indexOf(document.activeElement);
    const next = cur < 0 ? 0 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
    opts[next].focus();
  }
});
document.addEventListener('click', (e) => {
  const menu = $('#topExamMenu');
  if (menu && !menu.hidden && !e.target.closest('#topExamWrap')) closeExamMenu();
  const sMenu = $('#topScaleMenu');
  if (sMenu && !sMenu.hidden && !e.target.closest('#topScaleWrap')) closeScaleMenu();
  const stepBtn = e.target.closest('[data-scale-step]');
  if (stepBtn) return stepUiScale(Number(stepBtn.dataset.scaleStep));
  const setBtn = e.target.closest('[data-scale-set]');
  if (setBtn) return setUiScale(Number(setBtn.dataset.scaleSet));
  const fontBtn = e.target.closest('[data-font-pick]');
  if (fontBtn) return setFontStyle(fontBtn.dataset.fontPick);
});
$('#openScale')?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleScaleMenu();
});
$('#topScaleWrap')?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#topScaleMenu') && !$('#topScaleMenu').hidden) {
    e.preventDefault();
    e.stopPropagation();
    closeScaleMenu(true);
  }
});

// data-guide belongs to the study guide (guide.js), so the PDF buttons use data-pdf.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pdf]');
  if (b) ipc.openGuide(b.dataset.pdf).catch((err) => toast(cleanErr(err)));
});

// ---------- Navigation ----------
// Leaving the chat screen only hides it; a running request keeps streaming into the hidden log.
function screenAnimTarget(screen, certSwitch) {
  if (screen === 'home') return $('#screen-home .home');
  if (screen === 'train') return $('#screen-train .home');
  if (screen === 'browse') return $('#screen-browse .browse');
  if (screen === 'history') return $('#screen-history .panel');
  if (screen === 'settings') return certSwitch ? $('#screen-settings .set-card:not([hidden])') : $('#screen-settings .settings');
  if (screen === 'learn') return certSwitch ? $('#screen-learn') : $('#learnMain > .lv');
  return $(`#screen-${screen}`);
}

function show(screen, opts = {}) {
  if (screen === 'chat' && !chat.mode) screen = 'home';
  if (screen === 'exam' && !exam) screen = 'home';
  const prevScreen = activeScreen;
  const changed = prevScreen !== screen;
  activeScreen = screen;
  if (typeof syncExamShellLock === 'function') syncExamShellLock();
  // Exam clock per question: pause while the learner is on another screen.
  if (examActive()) {
    if (screen !== 'exam' && !exam.away) {
      leaveQuestion();
      exam.away = true;
      saveExam();
    } else if (screen === 'exam' && exam.away) {
      exam.away = false;
      exam.visitAt = Date.now();
    }
  }
  $('#navExam').hidden = !examActive();
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${screen}`));
  $('#navSession').hidden = !chat.mode;
  $$('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.go === screen));
  if (screen === 'history') renderHistory();
  if (screen === 'learn') renderLearn();
  if (screen === 'exam') renderExam();
  if (screen === 'browse') renderBrowse();
  if (screen === 'settings') fillSettingsForm();
  if (screen === 'home' || screen === 'train') refreshHome();
  if (!opts.initial && (changed || opts.certSwitch)) {
    animateEl(screenAnimTarget(screen, !!opts.certSwitch), opts.certSwitch ? 'cert-swap' : 'stage-enter');
  }
}
// Plain links between screens, e.g. Home → Progress.
document.addEventListener('click', (e) => {
  const to = e.target.closest('[data-go-to]')?.dataset.goTo;
  if (to) show(to);
});

$('#nav').addEventListener('click', (e) => {
  const go = e.target.closest('button')?.dataset.go;
  if (!go) return;
  show(go);
});

const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
const isDarkActive = () => {
  const mode = (settings && settings.theme) || 'light';
  return (
    document.documentElement.classList.contains('dark') ||
    mode === 'dark' ||
    (mode === 'system' && darkMedia.matches)
  );
};

function syncQuickThemeBtn() {
  const dark = isDarkActive();
  document.documentElement.dataset.themeEffect = dark ? 'dark' : 'light';
  const b = $('#quickThemeBtn');
  if (b) b.title = dark ? 'Switch to Light theme' : 'Switch to Dark theme';
}

darkMedia.addEventListener('change', () => {
  syncQuickThemeBtn();
  if ($('#screen-history')?.classList.contains('active') && typeof renderInsights === 'function') {
    renderInsights(qCache);
  }
});

$('#quickThemeBtn')?.addEventListener('click', async () => {
  const next = isDarkActive() ? 'light' : 'dark';
  pulseThemeTransition();
  if ($('#themeSelect')) $('#themeSelect').value = next;
  syncThemePick();
  settings = await ipc.saveSettings({ theme: next });
  syncQuickThemeBtn();
  if ($('#screen-history')?.classList.contains('active') && typeof renderInsights === 'function') {
    setTimeout(() => renderInsights(qCache), 40);
  }
});

function syncRailState(collapsed) {
  document.documentElement.classList.toggle('rail-collapsed', !!collapsed);
  const b = $('#railToggle');
  if (b) {
    b.setAttribute('aria-pressed', String(!!collapsed));
    const lbl = b.querySelector('span');
    if (lbl) lbl.textContent = collapsed ? 'Expand' : 'Collapse';
    b.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  }
}

$('#railToggle')?.addEventListener('click', () => {
  const next = !document.documentElement.classList.contains('rail-collapsed');
  setStore('railCollapsed', next);
  syncRailState(next);
});

function updateBadge() {
  const m = models.find((x) => x.id === settings.model);
  const live = settings.hasKey && settings.model;
  $('#modelBadge').textContent = live ? (m ? m.name : settings.model) : 'Offline mode';
  $('#modelBadge').title = live ? 'Model used for live sessions' : 'Practising from the question bank. Add an API key in Settings for live features.';
  $('#modelBadge').classList.toggle('off', !live);
  $('#modelBadge').classList.toggle('live', !!live);
}

// Live features need a key; offline bank practice never does.
const hasLive = () => !!(settings && settings.hasKey && settings.model);
function needLive(feature) {
  if (hasLive()) return false;
  toast(`${feature} uses the Claude API. Add your API key here to turn it on; the question bank keeps working without it.`);
  show('settings');
  return true;
}

// ---------- Settings ----------
function fillSettingsForm() {
  const first = !settings.hasKey;
  $('#settingsTitle').textContent = 'Settings';
  $('#settingsIntro').textContent =
    ipc.platform === 'android'
      ? 'Offline companion · all 5 exams, 139 lessons & exam simulator included.'
      : first
        ? 'Everything works offline. Add an API key only if you want live sessions with Claude.'
        : '';
  $('#keyStatus').textContent = settings.hasKey ? `Key saved · ${settings.keyHint}` : 'Offline · no key';
  $('#keyStatus').className = `set-pill ${settings.hasKey ? 'ok' : ''}`;
  $('#apiKey').value = '';
  $('#apiKey').placeholder = settings.hasKey ? `Saved (${settings.keyHint}) — paste a new key to replace` : 'sk-ant-…';
  $('#keyHint').textContent = '';
  $('#thinkingSelect').value = settings.thinking;
  $('#themeSelect').value = settings.theme || 'light';
  syncThemePick();
  applyAppearance();
  renderGuides();
  $('#maxTokens').value = settings.maxTokens;
  $('#priceIn').value = settings.priceIn;
  $('#priceOut').value = settings.priceOut;
  $('#clearKey').hidden = !settings.hasKey;
  renderModelOptions();
  setMsg('');
  const writeVersionInfo = (i) => {
    if (!i || !$('#versionInfo')) return;
    const bank = i.bankVersion && i.builtInCount ? ` · Question bank v${i.bankVersion} (${i.builtInCount} built-in questions)` : '';
    $('#versionInfo').textContent = `Cert Coach Pro v${i.appVersion} (Independent & Unofficial)${bank}${i.guide ? ` · Follows ${i.guide}` : ''}`;
  };
  if (appInfoCache) writeVersionInfo(appInfoCache);
  else window.api.appInfo().then((i) => writeVersionInfo((appInfoCache = i)));
}

function renderModelOptions() {
  const sel = $('#modelSelect');
  if (!models.length) {
    sel.innerHTML = settings.model
      ? `<option value="${esc(settings.model)}">${esc(settings.model)}</option>`
      : '<option value="">Load models first</option>';
    sel.disabled = !settings.model;
    return;
  }
  sel.innerHTML = models
    .map((m) => {
      const tag = /opus/i.test(m.id) ? ' — recommended' : /haiku/i.test(m.id) ? ' — not recommended' : '';
      return `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.id)})${tag}</option>`;
    })
    .join('');
  sel.disabled = false;
  const current = models.find((m) => m.id === settings.model);
  sel.value = current ? current.id : defaultModel();
  if (!current) fillDefaultPrices(sel.value);
}

// Same defaults as main.js; the user can overwrite them.
function fillDefaultPrices(model) {
  const table = [
    [/fable|mythos/i, 10, 50],
    [/opus-5-5/i, 4, 20],
    [/opus/i, 5, 25],
    [/sonnet-5/i, 2, 10],
    [/sonnet/i, 3, 15],
    [/haiku-5-5/i, 0.1, 0.5],
    [/haiku/i, 1, 5],
  ];
  const row = table.find(([re]) => re.test(model)) || [null, 3, 15];
  const p = [row[1], row[2]];
  $('#priceIn').value = p[0];
  $('#priceOut').value = p[1];
}
$('#modelSelect').addEventListener('change', (e) => fillDefaultPrices(e.target.value));
// Appearance saves on its own, so offline users without a key can change it too.
$('#themeSelect').addEventListener('change', async (e) => {
  pulseThemeTransition();
  syncThemePick();
  settings = await ipc.saveSettings({ theme: e.target.value });
  syncQuickThemeBtn();
});
function syncThemePick() {
  $$('[data-theme-pick]').forEach((b) => b.setAttribute('aria-checked', b.dataset.themePick === $('#themeSelect').value));
}
$$('[data-theme-pick]').forEach((b) => b.addEventListener('click', () => {
  $('#themeSelect').value = b.dataset.themePick;
  $('#themeSelect').dispatchEvent(new Event('change'));
}));
// Settings nav works as tabs: one section at a time.
function showSetTab(id) {
  $$('#screen-settings .set-card').forEach((c) => { c.hidden = c.id !== id; });
  $$('[data-set-nav]').forEach((a) => a.classList.toggle('on', a.dataset.setNav === id));
  $('#screen-settings').scrollTop = 0;
  animateEl($(`#${id}`), 'stage-enter');
}
$('#screen-settings').addEventListener('click', (e) => {
  const t = e.target.closest('[data-set-nav], [data-set-tab]');
  if (!t) return;
  e.preventDefault();
  showSetTab(t.dataset.setNav || t.dataset.setTab);
});

// API returns newest first → first Opus is the newest Opus.
function defaultModel() {
  const opus = models.find((m) => /opus/i.test(m.id));
  const sonnet = models.find((m) => /sonnet/i.test(m.id));
  return (opus || sonnet || models[0] || {}).id || '';
}

function setMsg(text, kind) {
  const el = $('#settingsMsg');
  el.textContent = text;
  el.className = `msg ${kind || ''}`;
}

async function loadModels(silent) {
  const typed = $('#apiKey').value.trim();
  if (!typed && !settings.hasKey) return setMsg('Paste your API key first.', 'err');
  if (!silent) setMsg('Loading models…');
  try {
    models = await ipc.listModels(typed || undefined);
    renderModelOptions();
    updateBadge();
    if (!silent) setMsg(`Found ${models.length} models. Pick one and press Save.`, 'ok');
  } catch (err) {
    if (!silent) setMsg(cleanErr(err), 'err');
  }
}

$('#loadModels').addEventListener('click', () => loadModels(false));

$('#saveSettings').addEventListener('click', async () => {
  const key = $('#apiKey').value.trim();
  const model = $('#modelSelect').value;
  if (!key && !settings.hasKey) return setMsg('Paste your API key first.', 'err');
  if (!model) return setMsg('Load models and pick one first.', 'err');
  const maxTokens = Math.max(2048, Math.min(64000, parseInt($('#maxTokens').value, 10) || 16000));
  const priceIn = Math.max(0, parseFloat($('#priceIn').value) || 0);
  const priceOut = Math.max(0, parseFloat($('#priceOut').value) || 0);
  settings = await ipc.saveSettings({ apiKey: key || undefined, model, thinking: $('#thinkingSelect').value, maxTokens, priceIn, priceOut });
  updateBadge();
  fillSettingsForm();
  setMsg('Saved.', 'ok');
  setTimeout(() => show('home'), 500);
});

$('#clearKey').addEventListener('click', async () => {
  if (!confirm('Remove the saved API key from this computer?')) return;
  settings = await ipc.clearKey();
  models = [];
  updateBadge();
  fillSettingsForm();
});

// ---------- Home: start sessions ----------
const attached = { practice: [], fit: [] };

function renderFiles(kind) {
  const ul = kind === 'practice' ? $('#practiceFiles') : $('#fitFiles');
  ul.innerHTML = attached[kind]
    .map((f, i) => {
      const cost = f.tokens
        ? ` <span class="muted">· ≈ ${fmt(f.tokens)} tokens sent with every request (≈ ${money(f.costFirst)} the first time, then ≈ ${money(f.costTurn)} per turn from cache)</span>`
        : '';
      return `<li><span>📄 ${esc(f.name)}${cost}</span><button data-rm="${i}" title="Remove">✕</button></li>`;
    })
    .join('');
  ul.onclick = (e) => {
    const i = e.target.dataset.rm;
    if (i === undefined) return;
    attached[kind].splice(Number(i), 1);
    renderFiles(kind);
  };
  if (kind === 'fit') $('#startFit').disabled = attached.fit.length === 0;
}

async function attach(kind) {
  try {
    const files = await ipc.pickFiles();
    attached[kind].push(...files);
    renderFiles(kind);
  } catch (err) {
    alert(cleanErr(err));
  }
}
$('#attachPractice').addEventListener('click', () => attach('practice'));
$('#attachFit').addEventListener('click', () => attach('fit'));

// ---------- Training engine: adaptive level, exam readiness, recommendation ----------
// Everything is derived from the question log, so clearing history resets it.
const LEVELS = [
  null,
  { name: 'Foundation', desc: 'Real exam difficulty', mix: 'Exam-level only.' },
  { name: 'Developing', desc: 'Mostly exam-level, some Expert', mix: 'Difficulty mix: about 60% Exam-level and 40% Expert, no Diabolical.' },
  { name: 'Proficient', desc: 'Exam-level, Expert and Diabolical', mix: '' }, // the prompt's default mix
  { name: 'Advanced', desc: 'Expert and Diabolical', mix: 'Difficulty mix: about 60% Expert and 40% Diabolical, no Exam-level.' },
  { name: 'Master', desc: 'Diabolical only', mix: 'Diabolical only.' },
];
const LEVEL_WINDOW = 8; // judged on the last 8 answers
const LEVEL_UP = 6; // 6/8 correct → harder
const LEVEL_DOWN = 3; // 3/8 or fewer → easier
const READY_TARGET = 80;
// Missing a hard practice question is weaker evidence of missing a real exam question.
const WRONG_CREDIT = { 'Exam-level': 0, Expert: 0.2, Diabolical: 0.35 };
const DOMAIN_TARGET = { 1: 11, 2: 7, 3: 8, 4: 8, 5: 6 }; // refilled by applyCert()
const MAX_Q_SECONDS = 600; // longer gaps are idle time, not thinking time

let qCache = []; // question log, kept in sync locally so level changes are seen instantly
let training = { level: 1 };

// Answered or skipped questions with a valid task statement like "1.4", oldest first.
const doneQs = (qs) =>
  qs.filter((q) => q.mode === 'practice' && (q.status === 'answered' || q.status === 'skipped') && isTask(q.task_statement));

// Replays the answer history: a sliding window of 8; a level change starts a fresh window.
function trainingLevel(done) {
  let level = 1;
  let win = [];
  for (const q of done) {
    win.push(q.isCorrect ? 1 : 0);
    if (win.length < LEVEL_WINDOW) continue;
    const correct = win.reduce((a, b) => a + b, 0);
    if (correct >= LEVEL_UP && level < 5) {
      level++;
      win = [];
    } else if (correct <= LEVEL_DOWN && level > 1) {
      level--;
      win = [];
    } else {
      win.shift();
    }
  }
  return { level, window: win };
}

function readiness(done) {
  const per = {};
  let total = 0;
  for (const d of DOMAINS) {
    const qs = done.filter((q) => q.task_statement[0] === String(d)).slice(-30);
    const credit = qs.reduce((a, q) => a + (q.isCorrect ? 1 : q.status === 'skipped' ? 0 : WRONG_CREDIT[q.difficulty] || 0), 0);
    const score = qs.length ? credit / qs.length : 0;
    const coverage = Math.min(1, qs.length / DOMAIN_TARGET[d]);
    per[d] = { asked: qs.length, score, coverage, value: score * coverage };
    total += (DOMAIN_WEIGHT[d] / 100) * per[d].value;
  }
  // The domain costing the most readiness points.
  const gap = [...DOMAINS].sort((a, b) => DOMAIN_WEIGHT[b] * (1 - per[b].value) - DOMAIN_WEIGHT[a] * (1 - per[a].value))[0];
  return { pct: Math.round(100 * total), per, gap };
}

const stageOf = (p) => (p >= READY_TARGET ? 'Exam ready' : p >= 65 ? 'Almost ready' : p >= 40 ? 'Building' : 'Getting started');

function timeStats(done) {
  const secs = done.map((q) => q.seconds).filter((s) => s > 0);
  const recent = secs.slice(-30);
  return {
    total: secs.reduce((a, s) => a + Math.min(s, MAX_Q_SECONDS), 0),
    avg: recent.length ? Math.round(recent.reduce((a, s) => a + Math.min(s, MAX_Q_SECONDS), 0) / recent.length) : 0,
  };
}
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const duration = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.round(s / 60)}m`);

function recommend(st, rd) {
  const g = rd.gap;
  const gp = rd.per[g];
  if (st.total < 5) return { length: '5', focus: 'all', why: 'Start with a quick drill so the app can measure your level.' };
  if (gp.coverage < 1) {
    return { length: '5', focus: 'domain', domain: g, why: `Domain ${g} (${DOMAIN_WEIGHT[g]}% of the exam) needs more practice: ${gp.asked} of ${DOMAIN_TARGET[g]} questions answered.` };
  }
  if (st.weak.length) return { length: '5', focus: 'weak', why: `${st.weak.length} task statement${st.weak.length > 1 ? 's are' : ' is'} below 70%: ${st.weak.map((w) => w.task).join(', ')}.` };
  if (rd.pct >= READY_TARGET) return { length: 'mock', focus: 'all', why: 'You are in the exam-ready zone. Check it under exam conditions.' };
  return { length: '10', focus: 'domain', domain: g, why: `Domain ${g} is holding your readiness back (score ${Math.round(100 * gp.score)}%).` };
}

// Semicircle gauge with subtle calibrated track & crisp 80% threshold marker.
function gaugeHtml(pct, mark) {
  const len = Math.PI * 52;
  const v = Math.max(0, Math.min(100, pct)) / 100;
  const a = Math.PI * (1 - mark / 100);
  const x = (r) => (64 + Math.cos(a) * r).toFixed(1);
  const y = (r) => (64 - Math.sin(a) * r).toFixed(1);
  const arc = 'M 12 64 A 52 52 0 0 1 116 64';
  return `<div class="gauge${pct >= mark ? ' done' : ''}" role="img" aria-label="${pct}%, target ${mark}%">
    <svg viewBox="0 0 128 74" aria-hidden="true">
      <path d="${arc}" class="g-track"/>
      ${v ? `<path d="${arc}" class="g-fill" stroke-dasharray="${(len * v).toFixed(1)} ${len.toFixed(1)}"/>` : ''}
      <line x1="${x(43)}" y1="${y(43)}" x2="${x(61)}" y2="${y(61)}" class="g-mark"/>
    </svg>
    <div class="g-val">${pct}%</div></div>`;
}

// Shared readiness block for Home and Progress.
function readinessHTML(rd, lv, ts) {
  const L = LEVELS[lv.level];
  const correct = lv.window.reduce((a, b) => a + b, 0);
  const left = LEVEL_WINDOW - lv.window.length;
  const pips = Array.from({ length: LEVEL_WINDOW }, (_, i) => {
    const v = lv.window[i];
    return `<i class="${v === 1 ? 'ok' : v === 0 ? 'bad' : ''}"></i>`;
  }).join('');
  const levelHint =
    lv.level === 5 && lv.window.length < LEVEL_WINDOW
      ? 'Top level. Keep your accuracy up.'
      : !lv.window.length
        ? `Answer ${LEVEL_WINDOW} questions for your first level check (${LEVEL_UP}/${LEVEL_WINDOW} needed to level up).`
        : left > 0
        ? `${correct}/${lv.window.length} correct so far. ${left} more answer${left > 1 ? 's' : ''} before the next level check (${LEVEL_UP}/${LEVEL_WINDOW} needed to level up).`
        : `${correct}/${LEVEL_WINDOW} in your last ${LEVEL_WINDOW}. ${LEVEL_UP} needed to level up.`;
  const g = rd.per[rd.gap];
  const hint =
    rd.pct >= READY_TARGET
      ? 'You are in the exam-ready zone across the weighted domains.'
      : g.coverage < 1
        ? `Biggest gain: answer ${DOMAIN_TARGET[rd.gap] - g.asked} more Domain ${rd.gap} question${DOMAIN_TARGET[rd.gap] - g.asked > 1 ? 's' : ''} (${esc(DOMAIN_NAMES[rd.gap])}).`
        : `Biggest gain: raise Domain ${rd.gap} (${esc(DOMAIN_NAMES[rd.gap])}), now scoring ${Math.round(100 * g.score)}%.`;
  const note = 'A practice estimate from accuracy, difficulty and coverage per domain, weighted like the exam. Not a predicted exam score.';
  return `<div class="rc-grid">
    <div class="rc-main rc-gauge">
      ${gaugeHtml(rd.pct, READY_TARGET)}
      <div class="rc-gauge-text">
        <div class="eyebrow" title="${note}">Exam readiness <span class="info">ⓘ</span></div>
        <span class="ready-stage">${stageOf(rd.pct)}</span>
        <span class="muted small">Exam-ready zone starts at ${READY_TARGET}% (the tick)</span>
        <div class="level-chip" title="${esc(L.desc)}">Level ${lv.level} · ${L.name}</div>
      </div>
    </div>
    <div class="rc-side small">
      <p>${hint}</p>
      <div class="level-row"><span class="pips">${pips}</span><span class="muted">${levelHint}</span></div>
      ${ts.avg ? `<div class="muted">⏱ Average ${clock(ts.avg)} per question · ${duration(ts.total)} trained</div>` : ''}
    </div>
  </div>`;
}

// ---------- Home: session builder (type → focus → difficulty) ----------
const plan = { source: 'curriculum', length: '5', focus: 'all', level: 'adaptive' };
let sourceTouched = false; // until the user picks, the source follows whether the bank has questions
let weakTasks = [];
let rec = null;

function pick(group, value) {
  plan[group] = value;
  $$(`[data-group="${group}"] .choice`).forEach((b) => b.classList.toggle('sel', b.dataset.value === value));
  renderPlan();
}

$$('.choices').forEach((box) =>
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.choice');
    if (!b || b.disabled) return;
    if (box.dataset.group === 'source') sourceTouched = true;
    pick(box.dataset.group, b.dataset.value);
  })
);
$('#domainSel').addEventListener('change', renderPlan);
$('#scenarioSel').addEventListener('change', renderPlan);

function renderPlan() {
  const mock = plan.length === 'mock' || plan.length === 'exam';
  $('#stepFocus').classList.toggle('off', mock);
  $('#stepLevel').classList.toggle('off', mock);
  $('#mockNote').hidden = !mock;
  $('#mockNote').textContent =
    plan.length === 'exam'
      ? `Like the real exam: ${CERT.items} questions in ${CERT.minutes} minutes${SCENARIOS.length ? ' from 4 random scenarios' : ''}, in the official domain split. Move freely between questions, change answers, flag questions for review, and submit when ready. The clock keeps running if you leave.`
      : `A mock exam copies the real exam: ${SCENARIOS.length ? '4 random scenarios, ' : ''}the official domain split, Exam-level and Expert questions only, and no feedback until the end.`;
  $('#domainSel').hidden = mock || plan.focus !== 'domain';
  $('#scenarioSel').hidden = mock || plan.focus !== 'scenario';
  const offline = plan.source !== 'live';
  // "Practice all" only makes sense offline; live sessions fall back to a quick drill.
  $('#lenAll').hidden = !offline;
  $('#focusMissed').hidden = !offline;
  $('#lenExam').hidden = !offline || !canExamSim();
  if (!offline && plan.length === 'all') return pick('length', '5');
  if ((!offline || !canExamSim()) && plan.length === 'exam') return pick('length', 'mock');
  if (!SCENARIOS.length && plan.focus === 'scenario') return pick('focus', 'all');
  if (!offline && plan.focus === 'missed') return pick('focus', 'all');
  const srcPrefix = plan.source === 'curriculum' ? 'From curriculum pool · ' : plan.source === 'bank' ? 'From your custom bank · ' : 'Live with Claude · ';
  $('#planSummary').textContent = srcPrefix + planText().summary + (offline ? bankAvailability() : '');
  $('#startTraining').textContent = offline ? 'Start instantly →' : 'Start training →';
}

// Builds the request sent to Claude (in the prompt's own command words) plus a title and summary.
function planText() {
  const p = plan;
  const n = p.length === 'exam' ? CERT.items : p.length === 'mock' ? 20 : p.length === 'all' ? 'all' : Number(p.length);
  const kind = { 5: 'Quick drill', 10: 'Quiz', mock: 'Mock exam', all: 'Practice all', exam: 'Exam simulation' }[p.length];
  const parts = [];
  const title = [kind];
  const summary = [`${n} questions`];

  if (p.length === 'exam') {
    summary.push(`${CERT.minutes} minutes`, ...(SCENARIOS.length ? ['4 random scenarios'] : []), 'official domain split');
  } else if (p.length === 'mock') {
    parts.push('Mock exam.');
    summary.push('real exam format');
  } else {
    if (p.focus === 'domain') {
      const d = $('#domainSel').value;
      parts.push(`Domain ${d}.`);
      title.push(`Domain ${d}`);
      summary.push(`Domain ${d}: ${DOMAIN_NAMES[d]}`);
    } else if (p.focus === 'scenario') {
      const s = $('#scenarioSel').value;
      parts.push(`Focus on the "${s}" scenario.`);
      title.push(s);
      summary.push(s);
    } else if (p.focus === 'weak' && weakTasks.length) {
      parts.push(`Target my weak task statements: ${weakTasks.join(', ')}. Spread the questions across them, each from a fresh angle${SCENARIOS.length ? ', using a different scenario where the pairing rules allow' : ''}.`);
      title.push('Weak areas');
      summary.push(`weak areas (${weakTasks.join(', ')})`);
    } else if (p.focus === 'missed') {
      title.push('Review mistakes');
      summary.push('questions you got wrong last time');
    } else {
      summary.push('all domains');
    }
    if (p.level === 'adaptive') {
      const L = LEVELS[training.level];
      if (L.mix) parts.push(L.mix);
      title.push(`Level ${training.level}`);
      summary.push(`adaptive: Level ${training.level} ${L.name}`);
    } else {
      parts.push(`${p.level} only.`);
      title.push(p.level);
      summary.push(`${p.level} only`);
    }
    parts.push(p.length === '10' ? 'Quiz me.' : `Generate ${n} questions.`);
  }
  if ($('#staticList').checked) {
    parts.unshift('Static list.');
    summary.push('printable list');
  }
  return { request: parts.join(' '), title: title.join(' · '), summary: summary.join(' · ') };
}
$('#staticList').addEventListener('change', renderPlan);

$('#startTraining').addEventListener('click', () => {
  const { request, title } = planText();
  if (plan.source !== 'live' && plan.length === 'exam') return startExam();
  if (plan.source !== 'live') {
    return startBankSession({ ...plan, domain: $('#domainSel').value, scenario: $('#scenarioSel').value, title });
  }
  startPractice(request, title, plan.level === 'adaptive' && plan.length !== 'mock');
});

function applyRec(r) {
  pick('length', r.length);
  if (r.domain) $('#domainSel').value = r.domain;
  pick('focus', r.focus);
  pick('level', 'adaptive');
}
$('#readyCard').addEventListener('click', (e) => {
  if (!e.target.closest('#startRec') || !rec) return;
  applyRec(rec);
  $('#startTraining').click();
});

// Clicking a domain in the readiness panel preselects it in the builder.
$('#readiness').addEventListener('click', (e) => {
  const row = e.target.closest('[data-domain]');
  if (!row) return;
  if (plan.length === 'mock') pick('length', '5');
  $('#domainSel').value = row.dataset.domain;
  pick('focus', 'domain');
  show('train');
  $('.train').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#startCustom').addEventListener('click', () => {
  const t = $('#customPractice').value.trim();
  if (t) startPractice(t, 'Custom practice');
});
$('#customPractice').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('#startCustom').click();
});

function startPractice(request, title, adaptive = false) {
  const content = attached.practice.map((f) => f.block);
  if (content.length) request = `The official exam guide is attached.\n\n${request}`;
  content.push({ type: 'text', text: request });
  startChat('practice', `${CERT.id} Practice · ${title}`, content, request, adaptive);
}

$('#startFit').addEventListener('click', () => {
  const names = attached.fit.map((f) => f.name).join(', ');
  const text = `I've attached ${attached.fit.length} official exam guide(s): ${names}. Please begin.`;
  startChat('fit', 'Certification Fit Evaluator', [...attached.fit.map((f) => f.block), { type: 'text', text }], text);
});

// ---------- Per-session randomization ----------
// The prompts use a fixed answer-position sequence and tend to repeat favourite examples.
// Each session gets its own random plan, sent as an extra system block.
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Balanced A/B/C/D positions (each letter equally often per block of 8), never 3 in a row.
function answerSequence(n) {
  const seq = [];
  while (seq.length < n) {
    let block;
    do {
      block = shuffle(['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D']);
    } while (block.some((l, i) => {
      const s = seq.concat(block);
      const k = seq.length + i;
      return k >= 2 && s[k] === s[k - 1] && s[k] === s[k - 2];
    }));
    seq.push(...block);
  }
  return seq.slice(0, n);
}

const SCENARIOS = [
  'Customer Support Resolution Agent',
  'Code Generation with Claude Code',
  'Multi-Agent Research System',
  'Developer Productivity with Claude',
  'Claude Code for Continuous Integration',
  'Structured Data Extraction',
];
const TASKS = { 1: 7, 2: 5, 3: 6, 4: 6, 5: 6 };

function sessionPlan(mode, past) {
  const seq = answerSequence(40).map((l, i) => `Q${i + 1} ${l}`).join(' · ');
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const lines = [
    '## Session randomization (generated by the app for this session only)',
    `- Answer positions: IGNORE the fixed sequence in the prompt. Use this one instead: ${seq}. After Q40, restart from Q1. Never mention this sequence.`,
  ];
  if (mode === 'practice') {
    const scen = shuffle(SCENARIOS);
    const tasks = Object.entries(TASKS)
      .map(([d, n]) => `D${d}: ${shuffle(Array.from({ length: n }, (_, i) => `${d}.${i + 1}`)).join(', ')}`)
      .join(' | ');
    if (scen.length) {
      lines.push(`- Scenario rotation order: ${scen.join(' → ')}. Follow it (pairing rules still win). For a mock exam, use the first four as the randomly drawn scenarios.`);
    }
    lines.push(`- Task-statement order: when choosing a task statement within a domain, take the next unused one in this order: ${tasks}.`);
  }
  // Concepts already asked in earlier sessions of this mode (most recent 80).
  const prior = (past || []).filter((q) => q.mode === mode && q.concept).slice(-80);
  if (prior.length) {
    lines.push(
      `- Already asked in earlier sessions — do NOT reuse these concepts, stems or scenario details. The same task statement is fine, but take a different angle and a different concept pair:`,
      ...prior.map((q) => `  - [${q.task_statement}${q.scenario ? ' · ' + q.scenario : ''}] ${q.concept}`)
    );
  }
  lines.push(
    `- Variety seed ${seed}: invent fresh numbers, failure symptoms and situations for every question (no company or product names). Do not fall back on your most typical example for a task statement, and vary which concept pair is in tension.`
  );
  return lines.join('\n');
}

// ---------- Chat engine ----------
const chat = {
  sessionId: null,
  mode: null,
  title: '',
  plan: '',
  messages: [],
  pending: null, // { toolUses: [...], askEl } when waiting on the user
  openQ: null, // logged question awaiting the user's answer
  running: false,
  requestId: null,
  usage: { in: 0, out: 0, cacheRead: 0, cost: 0 },
};
const freshUsage = () => ({ in: 0, out: 0, cacheRead: 0, cost: 0 });

async function startChat(mode, title, firstContent, displayText, adaptive = false) {
  if (needLive(mode === 'fit' ? 'The certification evaluator' : 'Live practice with Claude')) return;
  // An offline bank session has nothing in flight and its answers are already saved.
  if (chat.mode && !chat.offline) {
    if (!confirm(`End the current session (“${chat.title}”) and start a new one?`)) return;
    if (chat.running) await ipc.abort(chat.requestId);
  }
  const past = await ipc.listQuestions();
  qCache = past;
  $('#composer').hidden = false;
  $('#sessionBar').hidden = true;
  Object.assign(chat, {
    offline: false,
    bank: null,
    sessionId: `s${Date.now()}`,
    mode,
    title,
    plan: sessionPlan(mode, past),
    messages: [],
    pending: null,
    openQ: null,
    repairs: 0,
    running: false,
    requestId: null,
    usage: freshUsage(),
    adaptive,
    level: trainingLevel(doneQs(past)).level,
    levelNote: '',
    awaitingFeedback: false,
    noFeedback: mode === 'fit' || /mock exam/i.test(displayText), // these hold feedback until the end
    activeMs: 0,
    activeSince: null,
    localNext: null,
    localNextRow: null,
  });
  $('#chatTitle').textContent = title;
  $('#log').innerHTML = '';
  updateUsage();
  show('chat');
  addUser(displayText);
  chat.messages.push({ role: 'user', content: firstContent });
  runTurn();
}

async function endChat() {
  chat.mode = null;
  chat.running = false;
  chat.pending = null;
  chat.openQ = null;
  chat.offline = false;
  chat.bank = null;
  chat.localNext = null;
  chat.localNextRow = null;
  $('#composer').hidden = false;
  $('#sessionBar').hidden = true;
  sessionCache = null;
  await ipc.clearSession();
  show('home');
}

$('#endChat').addEventListener('click', async () => {
  if (chat.running) {
    if (!confirm('A response is in progress. End the session anyway?')) return;
    await ipc.abort(chat.requestId);
  } else if (chat.messages.length > 2 && !confirm('End this session? It can no longer be resumed.')) {
    return;
  } else if (chat.offline && chat.bank && chat.bank.done > 0 && chat.bank.done < chat.bank.n) {
    if (!confirm('End this session now? Your answers so far are saved.')) return;
  }
  endChat();
});

$('#stopBtn').addEventListener('click', () => chat.requestId && ipc.abort(chat.requestId));

// Free-text input. If buttons are pending, the text answers the pending tool call.
$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#input').value.trim();
  if (!text || chat.running) return;
  $('#input').value = '';
  addUser(text);
  if (chat.localNext != null) return sendLocalNext(text, true);
  if (chat.pending) {
    if (chat.openQ && chat.pending.letterAsk) {
      const letters = parseLetters(text);
      if (letters) answerQuestion(letters);
      else if (/^skip\b/i.test(text)) answerQuestion(null);
    }
    resolvePending(`The user did not click a button; they typed: "${text}"`);
  } else {
    chat.messages.push({ role: 'user', content: text });
    runTurn();
  }
});

// "B", "b", "A and C", "A, C", "A+C" → ['A'] / ['A','C']
function parseLetters(text) {
  const m = text.match(/^\s*([A-D])\s*(?:(?:,|\+|&|and)?\s*([A-D]))?\s*\.?$/i);
  if (!m) return null;
  return [m[1], m[2]].filter(Boolean).map((l) => l.toUpperCase());
}

// Active time: the clock runs only while it's the user's turn, never while Claude is writing.
const activeNow = () => (chat.activeMs || 0) + (chat.activeSince ? Date.now() - chat.activeSince : 0);

function setRunning(on) {
  chat.running = on;
  if (on && chat.activeSince) {
    chat.activeMs += Date.now() - chat.activeSince;
    chat.activeSince = null;
  } else if (!on && chat.mode && !chat.activeSince) {
    chat.activeSince = Date.now();
  }
  $('#stopBtn').hidden = !on;
  $('#composer button').disabled = on;
  $('#input').placeholder = on ? 'Claude is writing…' : 'Click an answer above, or type a letter or a question';
}

async function runTurn() {
  setRunning(true);
  const requestId = `r${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  chat.requestId = requestId;

  const bubble = addAssistant('');
  const body = bubble.querySelector('.md');
  let streamed = '';
  let raf = 0;
  // Until the question text starts streaming: a live timer. (Thinking stays hidden on purpose:
  // a summary could reveal the answer before the question appears.)
  const started = Date.now();
  const renderWaiting = () => {
    if (streamed) return;
    const secs = Math.floor((Date.now() - started) / 1000);
    body.innerHTML = `<div class="thinking-live"><span class="typing">${chat.messages.length <= 1 ? 'Preparing your first question' : 'Thinking'}</span> <span class="muted small">${secs}s</span></div>`;
  };
  renderWaiting();
  const tick = setInterval(renderWaiting, 1000);
  const offText = ipc.onDelta(({ requestId: id, delta }) => {
    if (id !== requestId) return;
    streamed += delta;
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        body.innerHTML = md(streamed) + '<span class="typing"></span>';
        scrollDown();
      });
    }
  });
  // The question arrives in the button tool's `message`; show it as it streams.
  const offMsg = ipc.onMessage(({ requestId: id, text }) => {
    if (id !== requestId) return;
    streamed = text;
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        body.innerHTML = md(streamed) + '<span class="typing"></span>';
        scrollDown();
      });
    }
  });
  const off = () => {
    offMsg();
    offText();
    clearInterval(tick);
  };

  try {
    const res = await ipc.send({ requestId, mode: chat.mode, messages: chat.messages, plan: chat.plan, costSoFar: chat.usage.cost });
    off();
    cancelAnimationFrame(raf);
    if (!chat.mode || chat.requestId !== requestId) return; // session ended or replaced while waiting
    chat.messages.push({ role: 'assistant', content: res.content });
    addUsage(res.usage, res.cost);

    const text = visibleContent(res.content);
    if (text.trim()) body.innerHTML = md(text);
    else bubble.remove();

    if (res.stop_reason === 'max_tokens') {
      addNotice('The response hit the max-token limit. Raise it in Settings, or type “continue”.');
    }

    const toolUses = res.content.filter((b) => b.type === 'tool_use');
    setRunning(false);
    if (toolUses.length) handleTools(toolUses, false, text);
    saveSession();
    scrollDown();
  } catch (err) {
    off();
    cancelAnimationFrame(raf);
    if (chat.requestId !== requestId) return; // a newer session owns the UI now
    bubble.remove();
    setRunning(false);
    if (!chat.mode) return;
    const aborted = /abort/i.test(String(err && err.message));
    addError(aborted ? 'Stopped.' : cleanErr(err), () => runTurn());
  }
}

const isLetterAsk = (q) => q && Array.isArray(q.options) && q.options.length === 4 && q.options.every((o) => /^[A-D]$/.test(o));

// What the user should see for one assistant response. Opus 5.5 / Sonnet 5.5 return text written
// between tool calls as hidden thinking blocks, so the button tool's `message` field is the
// reliable channel; plain text is only a fallback (e.g. a first turn with no tool calls).
function visibleContent(content) {
  const messages = content
    .filter((b) => b.type === 'tool_use' && b.name === 'ask_user_input_v0')
    .map((b) => String((b.input && b.input.message) || '').trim())
    .filter(Boolean);
  if (messages.length) return messages.join('\n\n');
  return content.filter((b) => b.type === 'text').map((b) => b.text).join('\n\n');
}

const MISSING_QUESTION_REPLY =
  'ERROR — not an answer. The user sees answer buttons but no question: the question was not in the `message` field. ' +
  'Call log_question and ask_user_input_v0 again now, with the complete question (header block, stem, and options A–D in full) in ask_user_input_v0.message. Same question, same answer key.';

const MISSING_FEEDBACK_REPLY =
  'ERROR — not an answer. The user answered the question, but no explanation was shown. ' +
  'Call ask_user_input_v0 again with the same buttons, and put 1–2 sentences on why the correct answer is right in its `message` field (the app already showed right/wrong and the letter).';

// replay = true when rebuilding a resumed session: don't log again, don't auto-continue.
// visibleText = the text Claude wrote in this response (used to catch a missing question).
function handleTools(toolUses, replay, visibleText = '') {
  const asks = toolUses.filter((t) => t.name === 'ask_user_input_v0');
  const logs = toolUses.filter((t) => t.name === 'log_question');
  const askQs = asks.flatMap((t) => (t.input && t.input.questions) || []);

  // Answer buttons with no question on screen: ask Claude to resend it (once per question).
  if (!replay && askQs.length === 1 && isLetterAsk(askQs[0]) && !/(^|\n)\s*[*_]*[A-D][).:]/.test(visibleText)) {
    if ((chat.repairs || 0) < 1) {
      chat.repairs = (chat.repairs || 0) + 1;
      addNotice('The question text was missing — asking Claude to show it again…');
      const content = toolUses.map((t) => ({
        type: 'tool_result',
        tool_use_id: t.id,
        content: t.name === 'ask_user_input_v0' ? MISSING_QUESTION_REPLY : t.name === 'log_question' ? 'Not logged yet — log it again with the re-sent question.' : 'OK',
      }));
      chat.messages.push({ role: 'user', content });
      runTurn();
      return;
    }
    addNotice('Claude still did not show the question text. Type “show the question” to ask again.');
  }
  chat.repairs = 0;

  // The user answered but Claude replied with buttons and no explanation: ask for it (once).
  const wantedFeedback = chat.awaitingFeedback;
  chat.awaitingFeedback = false;
  if (!replay && wantedFeedback && asks.length && !logs.length && visibleText.trim().length < 80) {
    addNotice('The explanation was missing — asking Claude for it…');
    const content = toolUses.map((t) => ({ type: 'tool_result', tool_use_id: t.id, content: t.name === 'ask_user_input_v0' ? MISSING_FEEDBACK_REPLY : 'OK' }));
    chat.messages.push({ role: 'user', content });
    runTurn();
    return;
  }

  if (toolUses.some((t) => t.name === 'save_session_result')) addNotice('✓ Result saved to Progress');

  if (!replay) {
    for (const t of logs) {
      // A previously logged question that never got an answer is closed as unanswered.
      if (chat.openQ) closeQuestion(chat.openQ, { status: 'unanswered' });
      chat.openQ = logQuestion(t);
    }
  }

  if (!asks.length) {
    chat.pending = { toolUses, askEl: null, letterAsk: false };
    resolvePending(null);
    return;
  }
  // Render all questions from all ask calls in one widget.
  const questions = asks.flatMap((t) => (t.input && Array.isArray(t.input.questions) ? t.input.questions : []));
  // Eager-streamed tool input isn't validated by the API: a cut-off call can arrive without buttons.
  if (!replay && !questions.some((q) => q && Array.isArray(q.options) && q.options.length)) {
    addNotice('The answer buttons did not arrive — asking Claude to resend them…');
    chat.pending = { toolUses, askEl: null, letterAsk: false };
    resolvePending('ERROR — the buttons could not be shown because the tool input was incomplete. Call ask_user_input_v0 again with the same message and options.');
    return;
  }
  const letterAsk = questions.length === 1 && isLetterAsk(questions[0]);
  const askEl = renderAsk(questions, (answers) => {
    addUser(answers.map((a) => a.selected.join(' + ')).join(' · '));
    const rec = letterAsk ? chat.openQ : null;
    if (rec) answerQuestion(answers[0].selected);
    const lines = answers.map((a) => `${a.question} ${a.selected.join(', ')}`).join('\n');
    if (rec && localNextOk(rec)) return showLocalNext(lines);
    resolvePending(lines);
  });
  chat.pending = { toolUses, askEl, letterAsk };
}

// ---------- Local "What next?" menu (live practice) ----------
// The app already shows right/wrong, the key and Claude's `why`, so a separate API turn just to
// show "Next question / Explain in depth" is wasted. The app shows those buttons itself and sends
// the answer and the choice to Claude in one tool result (see APP_ADDENDUM in main.js).
const localNextOk = (rec) => chat.mode === 'practice' && !chat.offline && !chat.noFeedback && !!rec.why;

function showLocalNext(answerText) {
  if (chat.pending && chat.pending.askEl) disableAsk(chat.pending.askEl);
  chat.localNext = answerText;
  chat.localNextRow = actionRow(
    [
      ['next', 'Next question →', true],
      ['explain', '🔍 Explain in depth'],
    ],
    (act) => sendLocalNext(act === 'next' ? '➡️ Next question' : '🔍 Explain in depth', false)
  );
  $('#input').placeholder = 'Pick an option above, or type a question';
}

function sendLocalNext(choice, typed) {
  const answer = chat.localNext;
  if (answer == null || chat.running) return;
  chat.localNext = null;
  if (chat.localNextRow) closeRow(chat.localNextRow);
  chat.localNextRow = null;
  if (!typed) addUser(choice);
  resolvePending(`${answer}\n\n${typed ? `Then the user typed: "${choice}"` : `What next? ${choice}`}`);
}

// Build one user message with a tool_result for every tool_use in the last assistant turn.
function resolvePending(answerText) {
  const { toolUses, askEl } = chat.pending;
  if (askEl) disableAsk(askEl);
  chat.pending = null;
  if (answerText && chat.levelNote) answerText += `\n\n${chat.levelNote}`;
  chat.levelNote = '';
  const reply = { ask_user_input_v0: answerText || 'No answer.', save_session_result: 'Saved to history.', log_question: 'Logged.' };
  const content = toolUses.map((t) => ({ type: 'tool_result', tool_use_id: t.id, content: reply[t.name] || 'OK' }));
  chat.messages.push({ role: 'user', content });
  runTurn();
}

// ---------- Question log ----------
function logQuestion(t) {
  const q = t.input || {};
  const rec = {
    id: t.id,
    sessionId: chat.sessionId,
    date: new Date().toISOString(),
    mode: chat.mode,
    model: settings.model,
    number: q.number ?? null,
    task_statement: String(q.task_statement || '').trim(),
    domain: q.domain || '',
    scenario: q.scenario || '',
    difficulty: q.difficulty || '',
    format: q.format || ((q.correct || []).length > 1 ? 'select_two' : 'single'),
    concept: q.concept || '',
    why: q.why || '',
    correct: (q.correct || []).map((l) => String(l).toUpperCase()).sort(),
    selected: null,
    status: 'open',
    isCorrect: null,
    startActive: activeNow(), // question clock starts once the question is on screen
  };
  ipc.upsertQuestion(rec);
  qCache.push(rec);
  return rec;
}

// letters = array of selected letters, or null for a skip.
function answerQuestion(letters) {
  const rec = chat.openQ;
  if (!rec) return;
  const sel = letters ? letters.map((l) => l.toUpperCase()).sort() : null;
  closeQuestion(rec, {
    selected: sel,
    status: sel ? 'answered' : 'skipped',
    isCorrect: !!sel && sel.join() === rec.correct.join(),
    seconds: Math.max(1, Math.round((rec.startActive != null ? activeNow() - rec.startActive : Date.now() - Date.parse(rec.date)) / 1000)),
  });
  chat.openQ = null;
  if (!chat.noFeedback) {
    if (chat.pending && chat.pending.askEl) markAnswer(chat.pending.askEl, rec);
    addVerdict(rec);
    chat.awaitingFeedback = !rec.why; // only chase Claude for an explanation if the log had none
  }
  checkLevel();
}

// Colours the answer buttons: correct letter(s) green, a wrong pick red.
function markAnswer(askEl, rec) {
  askEl.querySelectorAll('.opt').forEach((b) => {
    const l = b.textContent.trim();
    if (rec.correct.includes(l)) b.classList.add('right');
    else if (rec.selected && rec.selected.includes(l)) b.classList.add('wrong');
  });
}

// The app's own verdict, straight from the logged answer key, plus Claude's one-line why.
function addVerdict(rec) {
  if (!rec.correct.length) return;
  const key = rec.correct.map((l) => `<span class="key">${esc(l)}</span>`).join(' ');
  const session = qCache.filter((q) => q.sessionId === chat.sessionId && (q.status === 'answered' || q.status === 'skipped'));
  const score = `Score ${session.filter((q) => q.isCorrect).length}/${session.length}`;
  // The task statement is revealed only now: shown before the answer it would give the answer away.
  const task = isTask(rec.task_statement) ? `Task ${esc(rec.task_statement)} ${esc(TASK_NAMES[rec.task_statement] || '')} · ` : '';
  const meta = `<span class="muted">${task}${score}${rec.seconds ? ` · ⏱ ${clock(rec.seconds)}` : ''}</span>`;
  const head =
    rec.status === 'skipped'
      ? `<b>Skipped</b> · correct answer ${key}`
      : rec.isCorrect
        ? `<b>✓ Correct</b> · ${key}`
        : `<b>✗ Incorrect</b> · you chose ${esc(rec.selected.join(' + '))} · correct answer ${key}`;
  const el = document.createElement('div');
  el.className = `verdict ${rec.isCorrect ? 'ok' : 'bad'}`;
  el.innerHTML = `<div class="v-head"><span>${head}</span>${meta}</div>${rec.why ? `<div class="v-why">${inline(rec.why)}</div>` : ''}`;
  $('#log').appendChild(el);
  if (!rec.isCorrect) addStudyGuide(rec); // which lesson, rule and trap to study (guide.js)
  scrollDown();
}

// Level changes take effect immediately: a notice, and in adaptive sessions a note to Claude.
function checkLevel() {
  if (chat.mode !== 'practice' || !chat.level) return;
  const lv = trainingLevel(doneQs(qCache)).level;
  if (lv === chat.level) return;
  const up = lv > chat.level;
  const L = LEVELS[lv];
  addNotice(up ? `⬆ Level up! You reached Level ${lv} · ${L.name}. Questions get harder from here.` : `⬇ Level ${lv} · ${L.name}. Easing off a little to rebuild accuracy.`);
  chat.level = lv;
  training.level = lv;
  if (chat.adaptive && !chat.noFeedback) {
    chat.levelNote = `(App note, not from the user: the learner's level changed to ${lv} of 5. For all remaining questions in this session use this difficulty: ${L.mix || 'the default mix (Exam-level, Expert, Diabolical)'} Do not mention this note; you may say the difficulty is ${up ? 'going up' : 'easing'}.)`;
  }
}

function closeQuestion(rec, patch) {
  Object.assign(rec, patch, { answeredAt: new Date().toISOString() });
  ipc.upsertQuestion(rec);
}

// ---------- Resume ----------
function saveSession() {
  if (!chat.mode) return;
  const { sessionId, mode, title, plan, messages, usage, openQ, adaptive, noFeedback } = chat;
  const elapsed = Math.round(activeNow() / 1000);
  sessionCache = { sessionId, mode, title, plan, messages, usage, openQ, adaptive, noFeedback, elapsed, model: settings.model, savedAt: new Date().toISOString() };
  ipc.saveSession(sessionCache);
}

function refreshResumeBannerSync(s = sessionCache) {
  const el = $('#resumeBanner');
  if (!el) return;
  if (chat.mode) {
    // A live session: offer a way back instead of a resume.
    el.hidden = false;
    $('#resumeLabel').textContent = 'Session in progress';
    $('#resumeText').textContent = chat.title;
    $('#resumeBtn').textContent = 'Back to session';
    $('#discardBtn').hidden = true;
    return;
  }
  el.hidden = !s;
  $('#resumeLabel').textContent = 'Unfinished session';
  $('#resumeBtn').textContent = 'Resume';
  $('#discardBtn').hidden = false;
  if (s) $('#resumeText').textContent = `${s.title} · last activity ${new Date(s.savedAt).toLocaleString()}`;
}

async function refreshResumeBanner() {
  if (examDataReady) refreshResumeBannerSync(sessionCache);
  if (chat.mode) return refreshResumeBannerSync();
  const s = await ipc.loadSession();
  sessionCache = s || null;
  refreshResumeBannerSync(sessionCache);
}

$('#resumeBtn').addEventListener('click', async () => {
  if (chat.mode) return show('chat');
  const s = await ipc.loadSession();
  if (!s) return refreshResumeBanner();
  qCache = await ipc.listQuestions();
  // The saved openQ is a copy; point it at the cached record so answers update both.
  const openQ = s.openQ && (qCache.find((q) => q.id === s.openQ.id) || s.openQ);
  Object.assign(chat, {
    adaptive: !!s.adaptive,
    noFeedback: !!s.noFeedback,
    level: trainingLevel(doneQs(qCache)).level,
    levelNote: '',
    awaitingFeedback: false,
    activeMs: (s.elapsed || 0) * 1000,
    activeSince: Date.now(),
    sessionId: s.sessionId,
    mode: s.mode,
    title: s.title,
    plan: s.plan,
    messages: s.messages,
    usage: s.usage || freshUsage(),
    openQ: openQ || null,
    pending: null,
    running: false,
    requestId: null,
  });
  $('#chatTitle').textContent = s.title;
  updateUsage();
  rebuildLog();
  show('chat');
});

$('#discardBtn').addEventListener('click', async () => {
  if (!confirm('Discard the unfinished session?')) return;
  sessionCache = null;
  await ipc.clearSession();
  refreshResumeBannerSync(null);
});

// Re-render the transcript from the saved messages and re-open the last pending buttons.
function rebuildLog() {
  $('#log').innerHTML = '';
  const msgs = chat.messages;
  const names = {}; // tool_use id -> tool name
  msgs.forEach((m) => Array.isArray(m.content) && m.content.forEach((b) => b.type === 'tool_use' && (names[b.id] = b.name)));
  msgs.forEach((m, i) => {
    const isLast = i === msgs.length - 1;
    if (m.role === 'user') {
      if (typeof m.content === 'string') return addUser(m.content);
      for (const b of m.content) {
        if (b.type === 'text') addUser(b.text);
        else if (b.type === 'tool_result' && names[b.tool_use_id] === 'ask_user_input_v0') addUser(answerDisplay(String(b.content)));
      }
      if (isLast) addError('The last request did not finish.', () => runTurn());
      return;
    }
    const text = visibleContent(m.content);
    if (text.trim()) addAssistant(text);
    const toolUses = m.content.filter((b) => b.type === 'tool_use');
    if (!toolUses.length) return;
    if (isLast) {
      handleTools(toolUses, true); // re-opens the buttons as pending
    } else {
      const qs = toolUses.filter((t) => t.name === 'ask_user_input_v0').flatMap((t) => t.input.questions || []);
      if (qs.length) disableAsk(renderAsk(qs, () => {}));
      if (toolUses.some((t) => t.name === 'save_session_result')) addNotice('✓ Result saved to Progress');
    }
  });
  addNotice('Session resumed.');
  scrollDown();
}

function answerDisplay(content) {
  const typed = content.match(/they typed: "([\s\S]*)"$/);
  if (typed) return typed[1];
  return content
    .split('\n')
    .map((l) => l.replace(/^.*?[?:]\s*/, ''))
    .join(' · ');
}

function renderAsk(questions, onDone) {
  const wrap = document.createElement('div');
  wrap.className = 'ask';
  const state = questions.map(() => new Set());
  const needsSubmit = questions.length > 1 || questions.some((q) => q.type === 'multi_select');

  questions.forEach((q, qi) => {
    const qEl = document.createElement('div');
    qEl.className = 'q';
    qEl.innerHTML = esc(q.question) + (q.type === 'multi_select' ? '<span class="hint">select all that apply</span>' : '');
    const opts = document.createElement('div');
    opts.className = 'opts';
    (q.options || []).forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = o;
      b.addEventListener('click', () => {
        if (wrap.classList.contains('done') || chat.running) return;
        const set = state[qi];
        if (q.type === 'multi_select') {
          set.has(o) ? set.delete(o) : set.add(o);
          b.classList.toggle('sel', set.has(o));
        } else {
          set.clear();
          set.add(o);
          opts.querySelectorAll('.opt').forEach((x) => x.classList.toggle('sel', x === b));
        }
        if (!needsSubmit) finish();
        else submit.disabled = state.some((s) => s.size === 0);
      });
      opts.appendChild(b);
    });
    wrap.append(qEl, opts);
  });

  const submit = document.createElement('button');
  submit.type = 'button';
  submit.className = 'primary';
  submit.textContent = 'Submit';
  submit.disabled = true;
  submit.addEventListener('click', finish);
  if (needsSubmit) wrap.appendChild(submit);

  function finish() {
    if (wrap.classList.contains('done')) return;
    const answers = questions.map((q, i) => ({
      question: q.question,
      selected: (q.options || []).filter((o) => state[i].has(o)),
    }));
    onDone(answers);
  }

  $('#log').appendChild(wrap);
  scrollDown();
  return wrap;
}

function disableAsk(el) {
  el.classList.add('done');
  el.querySelectorAll('button').forEach((b) => (b.disabled = true));
}

// ---------- Log helpers ----------
function addAssistant(text) {
  const el = document.createElement('div');
  el.className = 'bubble assistant';
  el.innerHTML = `<div class="md">${md(text)}</div>`;
  $('#log').appendChild(el);
  scrollDown();
  return el;
}
function addUser(text) {
  const el = document.createElement('div');
  el.className = 'bubble user';
  el.innerHTML = `<div>${esc(text)}</div>`;
  $('#log').appendChild(el);
  scrollDown();
}
function addNotice(text) {
  const el = document.createElement('div');
  el.className = 'bubble system';
  el.textContent = text;
  $('#log').appendChild(el);
}
function addError(text, retry) {
  const el = document.createElement('div');
  el.className = 'bubble error';
  el.textContent = text;
  if (retry) {
    const b = document.createElement('button');
    b.className = 'secondary';
    b.textContent = 'Retry';
    b.onclick = () => {
      el.remove();
      retry();
    };
    el.appendChild(b);
  }
  $('#log').appendChild(el);
  scrollDown();
}
function scrollDown() {
  const log = $('#log');
  log.scrollTop = log.scrollHeight;
}
function addUsage(u, cost) {
  if (!u) return;
  chat.usage.in += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
  chat.usage.cacheRead += u.cache_read_input_tokens || 0;
  chat.usage.out += u.output_tokens || 0;
  chat.usage.cost += cost || 0;
  setSpend(getSpend() + (cost || 0));
  updateUsage();
}
function updateUsage() {
  const { in: i, out, cacheRead, cost } = chat.usage;
  $('#costChip').textContent = `≈ ${money(cost)}`;
  $('#costChip').title = `Estimated cost of this session. All training so far: ≈ ${money(getSpend())}`;
  $('#usage').textContent = i ? `${fmt(i)} in (${fmt(cacheRead)} cached) / ${fmt(out)} out tokens` : '';
}

// Running total of API spend across all sessions (this computer only; reset with history).
function getSpend() {
  try {
    return parseFloat(localStorage.getItem('totalSpend')) || 0;
  } catch {
    return 0;
  }
}
function setSpend(v) {
  try {
    localStorage.setItem('totalSpend', String(v));
  } catch {}
}
const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const money = (n) => `$${(n || 0).toFixed(n < 1 ? 3 : 2)}`;

function cleanErr(err) {
  const m = String((err && err.message) || err);
  return m.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

// ---------- Progress stats (from the question log, practice mode only) ----------
const DOMAIN_NAMES = {
  1: 'Agentic Architecture',
  2: 'Tool Design & MCP',
  3: 'Claude Code Config',
  4: 'Prompt Eng. & Output',
  5: 'Context & Reliability',
};

function practiceStats(qs) {
  // Answered or skipped questions with a valid task statement like "1.4". Skips count as wrong.
  const done = qs.filter((q) => q.mode === 'practice' && (q.status === 'answered' || q.status === 'skipped') && isTask(q.task_statement));
  const recent = done.slice(-300);
  const tally = (key) => {
    const m = {};
    for (const q of recent) {
      const k = key(q);
      m[k] = m[k] || { asked: 0, correct: 0, last: '' };
      m[k].asked++;
      if (q.isCorrect) m[k].correct++;
      m[k].last = q.date;
    }
    return m;
  };
  const byDomain = tally((q) => q.task_statement[0]);
  const byTask = tally((q) => q.task_statement);
  const weak = Object.entries(byTask)
    .map(([task, s]) => ({ task, ...s, acc: s.correct / s.asked }))
    .filter((t) => t.acc < 0.7)
    .sort((a, b) => a.acc - b.acc || b.asked - a.asked || b.last.localeCompare(a.last))
    .slice(0, 5);
  const correct = recent.filter((q) => q.isCorrect).length;
  return { total: done.length, recentCount: recent.length, correct, byDomain, weak };
}

const DOMAIN_WEIGHT = { 1: 27, 2: 18, 3: 20, 4: 20, 5: 15 };

// Dashboard: headline stats, per-domain readiness, weak-area availability.
function refreshHomeSync(qs = qCache, hist = histCache, sess = sessionCache) {
  qCache = qs;
  histCache = hist;
  sessionCache = sess;
  const st = practiceStats(qs);
  const done = doneQs(qs);
  const lv = trainingLevel(done);
  const rd = readiness(done);
  const ts = timeStats(done);
  training = { level: lv.level };
  const pct = (c, a) => (a ? Math.round((100 * c) / a) : 0);

  $('#statAnswered').textContent = st.total;
  $('#statAccuracy').textContent = st.recentCount ? `${pct(st.correct, st.recentCount)}%` : '—';
  $('#statSessions').textContent = hist.length;
  $('#statTime').textContent = ts.total ? duration(ts.total) : '—';
  // First run with spend tracking: seed it from the costs already saved with finished sessions.
  try {
    if (localStorage.getItem('totalSpend') === null) setSpend(hist.reduce((a, h) => a + (h.cost || 0), 0));
  } catch {}
  $('#statSpend').textContent = `≈ ${money(getSpend())}`;
  $('#statSpend').closest('.stat').hidden = !getSpend() && !hasLive(); // offline-only users never spend
  $('#adaptiveText').textContent = `Level ${lv.level} · ${LEVELS[lv.level].desc}`;

  $('#readiness').innerHTML = DOMAINS
    .map((d) => {
      const s = st.byDomain[d] || { asked: 0, correct: 0 };
      const p = pct(s.correct, s.asked);
      const score = s.asked ? `${p}% <span class="muted">(${s.correct}/${s.asked})</span>` : '<span class="muted">not started</span>';
      return `<button class="dom-row" data-domain="${d}" title="Train Domain ${d}">
        <span class="dom-name"><b>D${d}</b> ${esc(DOMAIN_NAMES[d])} <span class="muted small">${DOMAIN_WEIGHT[d]}% of exam</span></span>
        <span class="dom-score small">${score}</span>
        <span class="bar"><i style="width:${p}%"></i></span>
      </button>`;
    })
    .join('');

  weakTasks = st.weak.map((w) => w.task);
  const hasWeak = weakTasks.length > 0;
  $('#focusWeak').disabled = !hasWeak;
  $('#startWeak').disabled = !hasWeak;
  $('#weakText').textContent = hasWeak
    ? weakTasks.join(', ')
    : st.total
      ? 'None below 70% right now'
      : 'Unlocks after a few answers';
  if (!hasWeak && plan.focus === 'weak') pick('focus', 'all');

  rec = recommend(st, rd);
  const kind = { 5: 'Quick drill', 10: 'Quiz', mock: 'Mock exam' }[rec.length];
  const focus = rec.focus === 'domain' ? `Domain ${rec.domain}: ${DOMAIN_NAMES[rec.domain]}` : rec.focus === 'weak' ? 'Weak areas' : 'All domains';
  const level = rec.length === 'mock' ? 'exam format' : `Level ${lv.level} · ${LEVELS[lv.level].name}`;
  $('#readyCard').innerHTML = `${readinessHTML(rd, lv, ts)}
    <div class="rec">
      <div><div class="eyebrow">Recommended next session</div><b>${esc(kind)} · ${esc(focus)} · ${esc(level)}</b><div class="small muted">${esc(rec.why)}</div></div>
      <button id="startRec" class="primary big">Start →</button>
    </div>`;
  trainStats = st;
  renderTrainTop();
  renderPlan();
  renderHomeHead(rd);
  renderRecent(hist);
  renderBankCard();
  if (typeof renderPathCardSync === 'function' && typeof learn !== 'undefined' && learn.loaded) renderPathCardSync();
  refreshResumeBannerSync(sess);
  refreshExamBanner();
}

async function refreshHome() {
  if (examDataReady && typeof learn !== 'undefined' && learn.loaded) {
    refreshHomeSync(qCache, histCache, sessionCache);
    Promise.all([ipc.listQuestions(), ipc.listHistory(), ipc.loadSession()]).then(([qs, hist, sess]) => {
      const qChanged = qs.length !== qCache.length || (qs.length && qs[qs.length - 1]?.answeredAt !== qCache[qCache.length - 1]?.answeredAt);
      const hChanged = hist.length !== histCache.length || (hist.length && hist[0]?.date !== histCache[0]?.date);
      const sChanged = (sess && sess.savedAt) !== (sessionCache && sessionCache.savedAt);
      if (qChanged || hChanged || sChanged) {
        refreshHomeSync(qs, hist, sess || null);
      }
    });
    return;
  }
  const [qs, hist, sess] = await Promise.all([ipc.listQuestions(), ipc.listHistory(), ipc.loadSession()]);
  if (typeof refreshBankData === 'function') await refreshBankData();
  if (typeof loadLearn === 'function') await loadLearn();
  if (typeof syncBankSource === 'function') syncBankSource();
  refreshHomeSync(qs, hist, sess || null);
}

// ---------- Train: today's goal, streak and one-click quick starts ----------
let trainStats = null;
function dailyProgress() {
  const goal = Number(getStore('dailyGoal', 20)) || 20;
  const per = {};
  const right = {};
  for (const q of qCache) {
    if (q.status !== 'answered' || !q.answeredAt) continue;
    const k = new Date(q.answeredAt).toDateString();
    per[k] = (per[k] || 0) + 1;
    if (q.isCorrect) right[k] = (right[k] || 0) + 1;
  }
  const now = new Date();
  const key = (d) => d.toDateString();
  const today = per[key(now)] || 0;
  // Streak = days in a row the goal was met. Today counts once it's met; until then it doesn't break the streak.
  let streak = 0;
  const d = new Date();
  if (today < goal) d.setDate(d.getDate() - 1);
  while ((per[key(d)] || 0) >= goal) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  // Best streak ever: walk every day from the first answer to today.
  let best = 0;
  let run = 0;
  const first = Math.min(...Object.keys(per).map((k) => Date.parse(k)), now.getTime());
  for (const c = new Date(first); c <= now; c.setDate(c.getDate() + 1)) {
    run = (per[key(c)] || 0) >= goal ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Last 7 days, oldest first, for the week strip.
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const w = new Date();
    w.setDate(w.getDate() - i);
    week.push({ date: w, n: per[key(w)] || 0 });
  }
  return { goal, today, correct: right[key(now)] || 0, streak, best, week };
}

// Lowest-scoring domain with at least 3 answers, so one unlucky miss doesn't count.
function weakestDomain() {
  let weak = null;
  for (const d of DOMAINS) {
    const s = trainStats && trainStats.byDomain[d];
    if (s && s.asked >= 3 && (!weak || s.correct / s.asked < weak.acc)) weak = { d, acc: s.correct / s.asked };
  }
  return weak;
}

function renderTrainTop() {
  if (!$('#todayBox')) return;
  const { goal, today, correct, streak, best, week } = dailyProgress();
  const done = today >= goal;
  const p = Math.min(100, Math.round((100 * today) / goal));
  const left = goal - today;
  const days = week
    .map(({ date, n }, i) => {
      const h = Math.min(100, Math.round((100 * n) / goal));
      const label = date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      return `<span class="wk-day${n >= goal ? ' hit' : ''}${i === 6 ? ' now' : ''}" title="${esc(label)}: ${n} answered"><i style="--h:${h}"></i><em>${esc(date.toLocaleDateString([], { weekday: 'narrow' }))}</em></span>`;
    })
    .join('');
  $('#todayBox').innerHTML = `<div class="today-main">
      <div class="today-ring${done ? ' done' : ''}" style="--p:${p}"><b>${today}</b><span>of ${goal}</span></div>
      <div class="today-txt">
        <b>${done ? 'Goal done for today 🎉' : "Today's goal"}</b>
        <span class="small muted">${today ? `${correct} of ${today} correct` : 'Nothing answered yet today'}${done ? '' : ` · ${left} to go`}</span>
        <button class="${done ? 'secondary' : 'primary'} small-btn" data-qs="goal" data-n="${done ? 5 : Math.min(left, 20)}"${allOfflineItems().length ? '' : ' disabled'}>${done ? '+5 bonus questions' : `Finish today's goal (${Math.min(left, 20)}) →`}</button>
      </div>
    </div>
    <div class="today-week">
      <div class="wk-days" aria-label="Last 7 days">${days}</div>
      <div class="wk-foot small">
        <span>${streak ? `🔥 <b>${streak}</b>-day streak` : '<span class="muted">No streak yet</span>'}${best > streak ? ` <span class="muted">· best ${best}</span>` : ''}</span>
        <label class="tiny muted today-goal">Goal <select id="goalSel">${[10, 20, 30, 50].map((n) => `<option${n === goal ? ' selected' : ''}>${n}</option>`).join('')}</select>/day</label>
      </div>
    </div>`;

  const offlineN = allOfflineItems().length;
  const empty = !offlineN;
  const diagPool = offlineN ? buildDiagnosticPool(allOfflineItems()) : [];
  const weak = weakestDomain();
  const due = empty ? 0 : srsSummary().due.length;
  const saved = empty ? 0 : savedItems().length;
  const card = (id, ico, tone, title, sub, off) =>
    `<button class="qs-card" data-qs="${id}"${off ? ' disabled' : ''}><span class="h-ico ${tone}">${ico}</span><span class="qs-txt"><b>${title}</b><span class="small muted">${sub}</span></span></button>`;
  $('#quickStarts').innerHTML = [
    card('warm', '⚡', 't-gold', 'Warm-up', '5 questions, all domains', empty),
    card('diag', '🧭', 't-purple', 'Diagnostic', diagPool.length ? `${diagPool.length} Qs across all ${DOMAINS.length} domains` : 'Loading curriculum…', !diagPool.length),
    card('weak', '◎', 't-green', 'Weakest domain', weak ? `D${weak.d} ${esc(DOMAIN_NAMES[weak.d])} · ${Math.round(weak.acc * 100)}%` : 'Answer a few questions first', empty || !weak),
    card('review', '↻', 't-berry', 'Review due', due ? `${due} missed question${due === 1 ? '' : 's'} due today` : 'Nothing due today', !due),
    card('saved', '★', 't-purple', 'Saved questions', saved ? `${saved} saved` : 'Click ☆ Save on a question', !saved),
    card('mock', '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>', 't-teal', canExamSim() ? 'Exam simulation' : 'Mock exam', canExamSim() ? `${CERT.items} questions · ${CERT.minutes} min` : '20 questions, real format', empty),
  ].join('');
}

$('#screen-train').addEventListener('change', (e) => {
  if (e.target.id !== 'goalSel') return;
  setStore('dailyGoal', Number(e.target.value));
  renderTrainTop();
});
$('#screen-train').addEventListener('click', (e) => {
  const c = e.target.closest('[data-qs]');
  if (!c || c.disabled) return;
  const offlineSrc = bank.items.length ? 'bank' : 'curriculum';
  const go = (length, focus) => {
    sourceTouched = true;
    pick('source', offlineSrc);
    pick('length', length);
    pick('focus', focus);
    pick('level', 'adaptive');
    $('#startTraining').click();
  };
  const q = c.dataset.qs;
  if (q === 'diag') {
    const items = buildDiagnosticPool(allOfflineItems());
    if (!items.length) return;
    return startBankSession({ length: String(items.length), focus: 'diagnostic', items, level: 'Exam-level', mock: true, isDiagnostic: true, title: 'Baseline diagnostic' });
  }
  if (q === 'goal') {
    const n = Number(c.dataset.n) || 5;
    return startBankSession({ length: String(n), focus: 'all', source: offlineSrc, level: 'adaptive', title: "Today's goal" });
  }
  if (q === 'warm') return go('5', 'all');
  if (q === 'weak') {
    const weak = weakestDomain();
    if (!weak) return;
    $('#domainSel').value = weak.d;
    return go('10', 'domain');
  }
  if (q === 'review') return $('#srsStart').click();
  if (q === 'saved') {
    const items = savedItems();
    if (items.length) startBankSession({ length: String(items.length), focus: 'saved', items, level: 'adaptive', title: 'Saved questions' });
    return;
  }
  if (q === 'mock') go(canExamSim() ? 'exam' : 'mock', 'all');
});

// Home header: greeting, exam countdown and readiness in one line.
function renderHomeHead(rd) {
  const h = new Date().getHours();
  $('#homeHello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const date = getStore(typeof examStoreKey === 'function' ? examStoreKey('examDate') : 'examDate', '');
  const days = date ? Math.round((new Date(`${date}T00:00:00`) - new Date(new Date().toDateString())) / 864e5) : null;
  const when =
    days == null ? 'No exam date yet. <button class="linkish" data-go-to="learn">Set one in Learn</button> for a countdown and daily plan.'
    : days > 1 ? `<b>${days} days</b> to your exam (${esc(fmtDay(date))}).`
    : days === 1 ? '<b>Your exam is tomorrow.</b>'
    : days === 0 ? '<b>Your exam is today.</b> Good luck!'
    : 'Your exam date has passed. Set a new one in Learn if you are retaking.';
  $('#homeSub').innerHTML = `${when} Readiness <b>${rd.pct}%</b>.`;
}

// Home: the last three finished sessions; Progress has the full list.
function renderRecent(hist) {
  const list = hist.slice(0, 3);
  $('#recentList').innerHTML = list.length
    ? list
        .map((s) => {
          const pct = s.answered ? Math.round((100 * s.correct) / s.answered) : 0;
          const tone = pct >= 80 ? 'ok' : pct >= 60 ? 'mid' : 'bad';
          return `<div class="recent-row">
            <div class="recent-txt"><b>${esc(s.title || s.kind)}</b><span class="small muted">${new Date(s.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${s.correct}/${s.answered} correct</span></div>
            <span class="recent-pct ${tone}">${pct}%</span>
          </div>`;
        })
        .join('')
    : '<p class="muted small">No finished sessions yet. Your last three show up here.</p>';
}

$('#startWeak').addEventListener('click', () => {
  if (!weakTasks.length) return;
  if (plan.length === 'mock') pick('length', '5');
  pick('focus', 'weak');
  $('#startTraining').click();
});

function pillarsHtml(done) {
  const ls = typeof learn !== 'undefined' && Array.isArray(learn.lessons) ? learn.lessons : [];
  if (!ls.length) return '';
  const readN = ls.filter((l) => readLessons().has(l.id)).length;
  const scores = typeof labScores === 'function' ? labScores() : {};
  let labsTotal = 0;
  let labsDone = 0;
  for (const l of ls) {
    const labs = (l.study && l.study.labs) || [];
    labsTotal += labs.length;
    labs.forEach((_, i) => { if (scores[l.id] && scores[l.id][i] != null) labsDone++; });
  }
  const drillAll = typeof drillCards === 'function' ? drillCards() : [];
  const dBox = typeof drillStore === 'function' ? drillStore() : {};
  const drillMastered = drillAll.filter((c) => dBox[c.id] && dBox[c.id].box >= 3).length;
  const fcStat = typeof flashStats === 'function' ? flashStats() : { mastered: 0, total: 0 };
  const activeTotal = drillAll.length + fcStat.total;
  const activeMastered = drillMastered + fcStat.mastered;
  const rd = readiness(done);
  const ts = timeStats(done);
  const secPerQ = Math.round((((CERT && CERT.minutes) || 120) * 60) / ((CERT && CERT.items) || 60));
  const row = (ico, title, cur, tot, pct, btnLabel, act) => `<div class="pillar">
    <div class="pillar-top"><b>${ico} ${title}</b><span class="small muted">${tot ? `${cur}/${tot}` : `${pct}%`}</span></div>
    <div class="bar"><i class="${pctTone(pct)}" style="width:${Math.min(100, pct)}%"></i></div>
    <button class="ghost small-btn" data-pgo="${act}">${btnLabel} →</button>
  </div>`;
  return `<div class="overview pillars-card">
    <h2 class="card-h"><span class="h-ico t-green">🎯</span>4-Pillar Exam Readiness Checklist</h2>
    <div class="pillars-grid">
      ${row('📖', 'Lessons studied', readN, ls.length, ls.length ? Math.round((100 * readN) / ls.length) : 0, 'Open Learn', 'learn')}
      ${row('🧪', 'Scenario labs solved', labsDone, labsTotal, labsTotal ? Math.round((100 * labsDone) / labsTotal) : 0, 'Open Cram & Labs', 'cram')}
      ${row('🃏', 'Rules & flashcards', activeMastered, activeTotal, activeTotal ? Math.round((100 * activeMastered) / activeTotal) : 0, 'Study flashcards', 'cards')}
      <div class="pillar">
        <div class="pillar-top"><b>⏱️ Practice readiness</b><span class="small muted">${rd.pct}% (target 80%)</span></div>
        <div class="bar"><i class="${pctTone(rd.pct)}" style="width:${rd.pct}%"></i></div>
        <div class="tiny muted">${ts.avg ? `Avg ${clock(ts.avg)}/Q (exam budget ${clock(secPerQ)}/Q)` : `Target pace ${clock(secPerQ)}/Q`}</div>
        <button class="ghost small-btn" data-pgo="diag">Run diagnostic →</button>
      </div>
    </div>
  </div>`;
}

function renderProgressOverview(qs) {
  const st = practiceStats(qs);
  const box = $('#overview');
  const done = doneQs(qs);
  const pillars = pillarsHtml(done);
  if (!st.total) {
    box.innerHTML = `${pillars}<div class="overview prog-empty">
      <h2>No practice questions answered yet</h2>
      <p class="muted">Run a quick diagnostic or warm-up using the built-in curriculum questions and this page fills in: readiness score, training level, accuracy per domain, weakest task statements and your sessions.</p>
      <button class="primary" id="progStart">Start a 5-question warm-up →</button>
    </div>`;
    return;
  }
  const pct = (c, a) => (a ? Math.round((100 * c) / a) : 0);
  const doms = DOMAINS
    .map((d) => {
      const s = st.byDomain[d] || { asked: 0, correct: 0 };
      const p = pct(s.correct, s.asked);
      return `<div class="pd-row${s.asked ? '' : ' none'}">
        <span class="pd-name"><b>D${d}</b> ${esc(DOMAIN_NAMES[d])}</span>
        <div class="bar"><i class="${pctTone(p)}" style="width:${p}%"></i></div>
        <span class="pd-score">${s.asked ? `${s.correct}/${s.asked} <span class="recent-pct ${pctTone(p)}">${p}%</span>` : '<span class="muted small">not yet</span>'}</span>
      </div>`;
    })
    .join('');
  const weak = st.weak.length
    ? `<div class="pd-weak"><span class="small muted">Weakest task statements</span><div class="pd-chips">${st.weak
        .map((w) => `<button class="pd-chip" data-study="${esc(w.task)}" title="${esc(TASK_NAMES[w.task] || '')} · open the lesson"><b>${esc(w.task)}</b> ${w.correct}/${w.asked}</button>`)
        .join('')}</div></div>`
    : '';
  box.innerHTML = `${pillars}<div class="overview">${readinessHTML(readiness(done), trainingLevel(done), timeStats(done))}</div>
  <div class="overview prog-dom">
    <div class="pd-head">
      <h2 class="card-h"><span class="h-ico t-teal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/></svg></span>By domain</h2>
      <div class="pd-kpis">
        <div><b>${st.total}</b><span class="muted small">answered</span></div>
        <div><b>${pct(st.correct, st.recentCount)}%</b><span class="muted small">correct, last ${st.recentCount}</span></div>
      </div>
    </div>
    <div class="pd-list">${doms}</div>
    ${weak}
    <p class="muted tiny">Practice questions are deliberately harder than the real exam, so these numbers run low on purpose. Skips count as wrong.</p>
  </div>`;
}

// ---------- API usage breakdown (from the per-request log kept by main.js) ----------
function renderUsage(usage, qs) {
  const box = $('#usageBox');
  if (!usage.length) {
    if (!hasLive()) return (box.innerHTML = ''); // offline only: nothing to report
    box.innerHTML = '<div class="overview"><h2>API usage</h2><p class="muted small">A cost breakdown appears here after your next request.</p></div>';
    return;
  }
  const sum = (k) => usage.reduce((a, r) => a + (r[k] || 0), 0);
  const total = sum('cost');
  const parts = [
    ['Output (incl. thinking)', 'costOutput', 'output', 'out'],
    ['Cache writes', 'costWrite', 'cacheWrite', 'write'],
    ['Uncached input', 'costInput', 'input', 'in'],
    ['Cache reads', 'costRead', 'cacheRead', 'read'],
  ];
  const since = usage[0].date;
  const answered = qs.filter((q) => q.answeredAt && q.answeredAt >= since && (q.status === 'answered' || q.status === 'skipped')).length;
  const pct = (v) => (total ? Math.round((100 * v) / total) : 0);
  const bar = parts.map(([, k, , cls]) => `<i class="u-${cls}" style="width:${pct(sum(k))}%"></i>`).join('');
  const rows = parts
    .map(([label, k, tok, cls]) => `<tr><td><span class="dot u-${cls}"></span>${label}</td><td>${fmt(sum(tok))} tokens</td><td>≈ ${money(sum(k))}</td><td>${pct(sum(k))}%</td></tr>`)
    .join('');
  const recent = usage
    .slice(-8)
    .reverse()
    .map(
      (r) =>
        `<tr><td>${new Date(r.date).toLocaleTimeString()}</td><td>${fmt(r.input + r.cacheWrite + r.cacheRead)} in · ${fmt(r.cacheRead)} cached</td><td>${fmt(r.output)} out</td><td>≈ ${money(r.cost)}</td></tr>`
    )
    .join('');
  box.innerHTML = `<div class="overview">
    <h2>API usage</h2>
    <div class="stats">
      <div class="stat"><b>≈ ${money(total)}</b><span class="muted small">${usage.length} requests since ${new Date(since).toLocaleDateString()}</span></div>
      <div class="stat"><b>≈ ${money(total / usage.length)}</b><span class="muted small">per request</span></div>
      ${answered ? `<div class="stat"><b>≈ ${money(total / answered)}</b><span class="muted small">per answered question</span></div>` : ''}
    </div>
    <div class="u-bar">${bar}</div>
    <table class="u-table">${rows}</table>
    <details class="more"><summary>Last ${Math.min(8, usage.length)} requests</summary><table class="u-table">${recent}</table></details>
    <p class="muted small">Output includes Claude's hidden thinking. To spend less, set Quality vs. cost to Low in Settings, or use Sonnet 5.5 for drills. Estimates use the prices in Settings.</p>
  </div>`;
}

// ---------- History ----------
let histFilter = 'all';
$('#histFilters')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-histf]');
  if (!b) return;
  histFilter = b.dataset.histf;
  $$('#histFilters button').forEach((x) => x.classList.toggle('on', x === b));
  renderHistory();
});
$('#overview').addEventListener('click', (e) => {
  const p = e.target.closest('[data-pgo]');
  if (p) {
    const a = p.dataset.pgo;
    if (a === 'learn') return (learn.view = 'overview'), show('learn');
    if (a === 'cram') return (learn.view = 'cram'), show('learn');
    if (a === 'cards') return (learn.view = 'cards'), show('learn');
    if (a === 'diag') return show('train'), $('#quickStarts [data-qs="diag"]')?.click();
  }
  if (!e.target.closest('#progStart')) return;
  $('[data-go="train"]').click();
  $('#quickStarts [data-qs="warm"]')?.click();
});
function renderHistorySync(rawList = histCache, qs = qCache, usage = usageCache) {
  histCache = rawList;
  qCache = qs;
  usageCache = usage;
  const list = histFilter === 'exam' ? rawList.filter((h) => h.kind === 'mock_exam') : histFilter === 'practice' ? rawList.filter((h) => h.kind !== 'mock_exam') : rawList;
  renderUsage(usage, qs);
  renderProgressOverview(qs);
  renderInsights(qs);
  const box = $('#historyList');
  $('#sessCount').textContent = rawList.length ? `· ${list.length}${histFilter !== 'all' ? ` of ${rawList.length}` : ''}` : '';
  if (!list.length) {
    box.innerHTML = '<p class="muted small">No finished sessions match this filter yet. Results are saved automatically when a quiz or exam ends.</p>';
    return;
  }
  box.innerHTML = list
    .map((h) => {
      const pct = h.answered ? Math.round((100 * h.correct) / h.answered) : 0;
      const doms = (h.by_domain || [])
        .map((d) => {
          const p = d.asked ? Math.round((100 * d.correct) / d.asked) : 0;
          return `<div class="dom">${esc(d.domain)} — ${d.correct}/${d.asked}<div class="bar"><i class="${pctTone(p)}" style="width:${p}%"></i></div></div>`;
        })
        .join('');
      const missedChips = (h.missed_task_statements || []).length
        ? `<div class="small"><b>Missed:</b><span class="pd-chips inline-chips">${h.missed_task_statements.map((t) => `<button class="pd-chip small-chip" data-study="${esc(t)}" title="Open lesson ${esc(t)}">${esc(t)}</button>`).join('')}</span></div>`
        : '';
      const extra = [
        h.recommendation && `<div><b>Recommendation:</b> ${esc(h.recommendation)}</div>`,
        missedChips,
        h.focus_next && `<div class="small"><b>Focus next:</b> ${esc(h.focus_next)}</div>`,
      ]
        .filter(Boolean)
        .join('');
      const d = new Date(h.date);
      const meta = [h.model && esc(h.model), h.skipped && `${h.skipped} skipped`, h.cost != null && `≈ ${money(h.cost)}`].filter(Boolean).join(' · ');
      const scoreTag = h.scaledScore != null ? ` · ${h.scaledScore}/1000 ${h.passed ? 'PASS' : 'FAIL'}` : '';
      const head = `<span class="sess-date"><b>${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</b><span>${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span></span>
          <span class="sess-txt"><b>${esc(h.title || h.kind)}</b><span class="muted small">${h.correct}/${h.answered} correct${scoreTag}${meta ? ` · ${meta}` : ''}</span></span>
          <span class="recent-pct ${pctTone(pct)}">${pct}%</span>`;
      return doms || extra
        ? `<details class="sess"><summary>${head}<svg class="sess-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></summary>
          <div class="sess-body">${doms ? `<div class="doms">${doms}</div>` : ''}${extra}</div></details>`
        : `<div class="sess"><div class="sess-row">${head}<span class="sess-chev"></span></div></div>`;
    })
    .join('');
}

async function renderHistory() {
  if (examDataReady && typeof learn !== 'undefined' && learn.loaded) {
    renderHistorySync(histCache, qCache, usageCache);
    Promise.all([ipc.listHistory(), ipc.listQuestions(), ipc.listUsage()]).then(([rawList, qs, usage]) => {
      const changed =
        rawList.length !== histCache.length ||
        qs.length !== qCache.length ||
        usage.length !== usageCache.length ||
        (rawList.length && rawList[0]?.date !== histCache[0]?.date) ||
        (qs.length && qs[qs.length - 1]?.answeredAt !== qCache[qCache.length - 1]?.answeredAt);
      if (changed && $('#screen-history')?.classList.contains('active')) renderHistorySync(rawList, qs, usage);
      else {
        histCache = rawList;
        qCache = qs;
        usageCache = usage;
      }
    });
    return;
  }
  await loadLearn();
  const [rawList, qs, usage] = await Promise.all([ipc.listHistory(), ipc.listQuestions(), ipc.listUsage()]);
  renderHistorySync(rawList, qs, usage);
}

const pctTone = (p) => (p >= 80 ? 'ok' : p >= 60 ? 'mid' : 'bad');

// Weak task-statement chips open their lesson.
$('#overview').addEventListener('click', (e) => {
  const b = e.target.closest('[data-study]');
  if (b) openLesson(b.dataset.study);
});

async function resetHistory() {
  if (!confirm('Reset all progress?\n\nThis deletes every saved session result and the question log, and clears your curriculum progress (lessons read, quiz and scenario-lab scores, rule-drill cards, lesson notes). Your readiness, level, weak areas, time stats and repeat-avoidance all start over. Your exam date and settings are kept. This cannot be undone.')) return false;
  await Promise.all([ipc.clearHistory(), ipc.clearQuestions(), ipc.clearUsage()]);
  qCache = [];
  histCache = [];
  usageCache = [];
  training = { level: 1 };
  setSpend(0);
  resetLearnProgress(); // learn.js: lessons read, steps, quiz/lab scores, drill boxes
  return true;
}
$('#historyList')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-study]');
  if (b) openLesson(b.dataset.study);
});
$('#clearHistory').addEventListener('click', async () => (await resetHistory()) && renderHistory());
$('#resetProgress').addEventListener('click', async () => {
  if (await resetHistory()) setMsg('Progress and history reset.', 'ok');
});
$('#exportBackup')?.addEventListener('click', () => typeof exportStudyBackup === 'function' && exportStudyBackup().catch((err) => alert(cleanErr(err))));
$('#importBackup')?.addEventListener('click', () => typeof importStudyBackup === 'function' && importStudyBackup().catch((err) => alert(cleanErr(err))));

// ---------- Global Search Palette (Ctrl+K) & Keyboard Shortcuts Modal (?) ----------
const CMD_SCOPES = [
  ['all', 'All'],
  ['lessons', 'Lessons'],
  ['rules', 'Rules & Traps'],
  ['glossary', 'Glossary'],
  ['questions', 'Questions'],
  ['actions', 'Actions'],
];
const cmdState = { scope: 'all', items: [], sel: 0 };

function hiText(text, query, maxLen = 112) {
  const s = String(text || '')
    .replace(/`+/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const q = String(query || '').trim();
  if (!s) return '';
  let view = s;
  if (s.length > maxLen) {
    const idx = q ? s.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (idx > Math.floor(maxLen * 0.45)) {
      const start = Math.max(0, idx - Math.floor(maxLen * 0.3));
      view = (start > 0 ? '…' : '') + s.slice(start, start + maxLen - 2) + (start + maxLen - 2 < s.length ? '…' : '');
    } else {
      view = s.slice(0, maxLen - 1) + '…';
    }
  }
  if (!q) return esc(view);
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
  return view
    .split(re)
    .map((part, i) => (i % 2 ? `<mark class="cmd-hl">${esc(part)}</mark>` : esc(part)))
    .join('');
}

function cmdCandidates(query) {
  const q = query.trim().toLowerCase();
  const buckets = { actions: [], lessons: [], rules: [], glossary: [], questions: [] };
  const actions = [
    { cat: 'actions', sec: 'Quick actions', ico: '⚡', kind: 'Action', title: 'Start 5-question warm-up', sub: 'Quick offline practice across all domains', run: () => { show('train'); $('#quickStarts [data-qs="warm"]')?.click(); } },
    { cat: 'actions', sec: 'Quick actions', ico: '🧭', kind: 'Action', title: 'Run baseline diagnostic', sub: '2 questions per domain to pinpoint weak spots', run: () => { show('train'); $('#quickStarts [data-qs="diag"]')?.click(); } },
    { cat: 'actions', sec: 'Quick actions', ico: '⚡', kind: 'Action', title: 'Open Rule drill', sub: 'Spaced-repetition flashcards built from exam traps', run: () => { learn.view = 'drill'; show('learn'); } },
    { cat: 'actions', sec: 'Quick actions', ico: '🃏', kind: 'Action', title: 'Open Active-recall flashcards', sub: 'Self-test decision rules, quick recall, and glossary', run: () => { learn.view = 'cards'; show('learn'); } },
    { cat: 'actions', sec: 'Quick actions', ico: '🎯', kind: 'Action', title: 'Open Exam cram sheet', sub: 'Your flagged watchlist, notes, tips & decision rules', run: () => { learn.view = 'cram'; show('learn'); } },
    { cat: 'actions', sec: 'Quick actions', ico: '🖨️', kind: 'Action', title: 'Print 1-page cheat sheet', sub: 'Decision rules and weakest traps formatted for print', run: () => typeof printSheet === 'function' && printSheet('rules') },
    { cat: 'actions', sec: 'Quick actions', ico: '⏱️', kind: 'Action', title: `Start ${CERT ? CERT.id : ''} Exam simulation`, sub: `${(CERT && CERT.items) || 60} questions · ${(CERT && CERT.minutes) || 120} minutes timed`, run: () => startExam() },
    { cat: 'actions', sec: 'Quick actions', ico: '⌨️', kind: 'Action', title: 'Keyboard shortcuts (?)', sub: 'View all keyboard controls across Train, Exam & Learn', run: () => openKeysModal() },
  ];
  for (const a of actions) {
    if (!q || `${a.title} ${a.sub}`.toLowerCase().includes(q)) buckets.actions.push(a);
  }

  const ls = typeof learn !== 'undefined' && Array.isArray(learn.lessons) ? learn.lessons : [];
  for (const l of ls) {
    const hay = `${l.id} ${l.title} ${l.summary || ''} ${(l.keyPoints || []).join(' ')}`.toLowerCase();
    if (!q || hay.includes(q)) {
      buckets.lessons.push({
        cat: 'lessons',
        sec: 'Lessons',
        dom: l.domain,
        ico: `D${l.domain}`,
        kind: `Task ${l.id}`,
        title: `${l.id} · ${l.title}`,
        sub: l.summary || l.rule || '',
        run: () => openLesson(l.id),
      });
    }
    const traps = (l.traps || []).map((t) => t.wrong).join(' · ');
    const ruleHay = `${l.id} ${l.title} ${l.rule || ''} ${l.examTip || ''} ${traps}`.toLowerCase();
    if (!q || ruleHay.includes(q)) {
      buckets.rules.push({
        cat: 'rules',
        sec: 'Decision rules & traps',
        dom: l.domain,
        ico: '⚖️',
        kind: `Rule ${l.id}`,
        title: `${l.id} · ${l.rule || l.title}`,
        sub: q && traps.toLowerCase().includes(q) ? traps : l.examTip || traps || l.title,
        run: () => {
          if (typeof saveStep === 'function') saveStep(l.id, 3);
          openLesson(l.id);
        },
      });
    }
  }

  const gl = typeof learn !== 'undefined' && Array.isArray(learn.glossary) ? learn.glossary : [];
  for (const g of gl) {
    if (!q || `${g.term} ${g.def}`.toLowerCase().includes(q)) {
      const dom = Number(String(g.task || '1')[0]) || 1;
      buckets.glossary.push({
        cat: 'glossary',
        sec: 'Glossary',
        dom,
        ico: '📖',
        kind: `Glossary · ${g.task || ''}`,
        title: g.term,
        sub: g.def,
        run: () => (g.task ? openLesson(g.task) : ((learn.view = 'glossary'), show('learn'))),
      });
    }
  }

  const qs = typeof allOfflineItems === 'function' ? allOfflineItems() : [];
  for (const it of qs) {
    const hay = `${it.task_statement} ${it.concept || ''} ${it.scenario || ''} ${it.question}`.toLowerCase();
    if (!q || hay.includes(q)) {
      buckets.questions.push({
        cat: 'questions',
        sec: 'Practice questions',
        dom: Number(String(it.task_statement || '1')[0]) || 1,
        ico: '❓',
        kind: `Question ${it.task_statement}`,
        title: it.question,
        sub: `${it.scenario || ''} · ${it.difficulty}`,
        run: () => startBankSession({ length: '1', focus: 'retry', items: [it], level: 'adaptive', title: `Question ${it.task_statement}` }),
      });
    }
  }

  const counts = {
    lessons: buckets.lessons.length,
    rules: buckets.rules.length,
    glossary: buckets.glossary.length,
    questions: buckets.questions.length,
    actions: buckets.actions.length,
    all: buckets.actions.length + buckets.lessons.length + buckets.rules.length + buckets.glossary.length + buckets.questions.length,
  };

  let items;
  if (cmdState.scope !== 'all') {
    items = buckets[cmdState.scope].slice(0, 60);
  } else if (!q) {
    items = [...buckets.actions.slice(0, 8), ...buckets.lessons.slice(0, 12)];
  } else {
    items = [
      ...buckets.lessons.slice(0, 8),
      ...buckets.rules.slice(0, 6),
      ...buckets.glossary.slice(0, 6),
      ...buckets.questions.slice(0, 6),
      ...buckets.actions.slice(0, 4),
    ];
  }
  return { items, counts };
}

function renderCmd() {
  const query = $('#cmdInput').value;
  if ($('#cmdClear')) $('#cmdClear').hidden = !query;
  const { items, counts } = cmdCandidates(query);
  cmdState.items = items;
  if (cmdState.sel >= items.length) cmdState.sel = 0;

  $('#cmdTabs').innerHTML = CMD_SCOPES.map(([k, lb]) => {
    const n = counts[k] || 0;
    return `<button type="button" class="cmd-tab${cmdState.scope === k ? ' active' : ''}" data-cmdscope="${k}" role="tab" aria-selected="${cmdState.scope === k}">${lb}<span>${n}</span></button>`;
  }).join('');

  let lastSec = '';
  $('#cmdList').innerHTML = items.length
    ? items
        .map((it, i) => {
          const secHead = it.sec !== lastSec ? ((lastSec = it.sec), `<div class="cmd-sec">${esc(it.sec)}</div>`) : '';
          const domStyle = it.dom ? ` style="--dc: var(--d${it.dom})"` : '';
          const sel = i === cmdState.sel;
          return `${secHead}<button type="button" class="cmd-item${sel ? ' sel' : ''}" data-cmd="${i}" role="option" aria-selected="${sel}"${domStyle}>
            <span class="cmd-ico${it.dom ? ' dom' : ''}">${esc(it.ico || '•')}</span>
            <span class="cmd-item-main">
              <b>${hiText(it.title, query, 96)}</b>
              <span class="small muted">${hiText(it.sub, query, 118)}</span>
            </span>
            <span class="cmd-item-tag">${esc(it.kind)}</span>
            ${sel ? '<kbd class="cmd-enter">↵</kbd>' : ''}
          </button>`;
        })
        .join('')
    : '<div class="cmd-empty muted">No matching lessons, rules, glossary terms, or questions.<div class="tiny" style="margin-top:4px">Try another keyword or switch tabs with <kbd>Tab</kbd>.</div></div>';

  if ($('#cmdCount')) {
    const total = counts[cmdState.scope] || 0;
    $('#cmdCount').textContent = items.length < total ? `Showing ${items.length} of ${total}` : `${items.length} match${items.length === 1 ? '' : 'es'}`;
  }
}

async function openCmd(initialScope = 'all') {
  closeExamMenu();
  closeScaleMenu();
  if (typeof loadLearn === 'function') await loadLearn();
  $('#keysModal').hidden = true;
  $('#cmdModal').hidden = false;
  $('#cmdInput').value = '';
  cmdState.scope = initialScope;
  cmdState.sel = 0;
  renderCmd();
  $('#cmdInput').focus();
}
function closeModals() {
  $('#cmdModal').hidden = true;
  $('#keysModal').hidden = true;
}
function openKeysModal() {
  closeExamMenu();
  closeScaleMenu();
  $('#cmdModal').hidden = true;
  $('#keysModal').hidden = false;
}
$('#openSearch')?.addEventListener('click', () => openCmd());
$('#openKeys')?.addEventListener('click', openKeysModal);
$('#closeCmd')?.addEventListener('click', closeModals);
$('#closeKeys')?.addEventListener('click', closeModals);
$('#cmdClear')?.addEventListener('click', () => {
  $('#cmdInput').value = '';
  cmdState.sel = 0;
  renderCmd();
  $('#cmdInput').focus();
});
$('#cmdTabs')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cmdscope]');
  if (!b) return;
  cmdState.scope = b.dataset.cmdscope;
  cmdState.sel = 0;
  renderCmd();
  $('#cmdInput').focus();
});
$('#cmdModal')?.addEventListener('click', (e) => {
  if (e.target === $('#cmdModal')) return closeModals();
  const b = e.target.closest('[data-cmd]');
  if (!b) return;
  const item = cmdState.items[Number(b.dataset.cmd)];
  closeModals();
  if (item) item.run();
});
$('#keysModal')?.addEventListener('click', (e) => { if (e.target === $('#keysModal')) closeModals(); });
$('#cmdInput')?.addEventListener('input', () => { cmdState.sel = 0; renderCmd(); });
$('#cmdInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const cur = CMD_SCOPES.findIndex(([k]) => k === cmdState.scope);
    const next = (cur + (e.shiftKey ? -1 : 1) + CMD_SCOPES.length) % CMD_SCOPES.length;
    cmdState.scope = CMD_SCOPES[next][0];
    cmdState.sel = 0;
    return renderCmd();
  }
  if (e.key === 'ArrowDown') (e.preventDefault(), (cmdState.sel = Math.min(cmdState.items.length - 1, cmdState.sel + 1)), renderCmd(), $('#cmdList .sel')?.scrollIntoView({ block: 'nearest' }));
  else if (e.key === 'ArrowUp') (e.preventDefault(), (cmdState.sel = Math.max(0, cmdState.sel - 1)), renderCmd(), $('#cmdList .sel')?.scrollIntoView({ block: 'nearest' }));
  else if (e.key === 'Enter') {
    e.preventDefault();
    const item = cmdState.items[cmdState.sel];
    closeModals();
    if (item) item.run();
  }
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    if (e.key.toLowerCase() === 'k') {
      e.preventDefault();
      return $('#cmdModal').hidden ? openCmd() : closeModals();
    }
    if (e.key === '=' || e.key === '+') {
      e.preventDefault();
      return stepUiScale(0.05);
    }
    if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      return stepUiScale(-0.05);
    }
    if (e.key === '0') {
      e.preventDefault();
      return setUiScale(1);
    }
  }
  if (e.key === 'Escape' && ($('#topScaleMenu') && !$('#topScaleMenu').hidden)) {
    e.preventDefault();
    return closeScaleMenu(true);
  }
  if (e.key === 'Escape' && ($('#topExamMenu') && !$('#topExamMenu').hidden)) {
    e.preventDefault();
    return closeExamMenu(true);
  }
  if (e.key === 'Escape' && (!$('#cmdModal').hidden || !$('#keysModal').hidden)) {
    e.preventDefault();
    return closeModals();
  }
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === '?') (e.preventDefault(), $('#keysModal').hidden ? openKeysModal() : closeModals());
    else if (e.key === '/') (e.preventDefault(), openCmd());
  }
});
let wheelZoomAt = 0;
window.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelZoomAt < 70 || !e.deltaY) return;
    wheelZoomAt = now;
    stepUiScale(e.deltaY < 0 ? 0.05 : -0.05);
  },
  { passive: false }
);

// ---------- Timer ----------
setInterval(() => {
  if (!chat.mode) return ($('#timer').textContent = '');
  const now = activeNow();
  const q = chat.openQ && chat.openQ.startActive != null ? ` · this question ${clock((now - chat.openQ.startActive) / 1000)}` : '';
  const secPerQ = Math.round((((CERT && CERT.minutes) || 120) * 60) / ((CERT && CERT.items) || 60));
  const budget = chat.bank && chat.bank.mock ? ` / ${clock(chat.bank.n * secPerQ)}` : '';
  $('#timer').textContent = `⏱ ${clock(now / 1000)}${budget}${q}${chat.running ? ' · paused while Claude writes' : ''}`;
  $('#timer').classList.toggle('over', !!budget && now / 1000 > chat.bank.n * secPerQ);
}, 1000);

// ---------- Boot ----------
// Starts after every script (bank.js, learn.js, …) has run: they define functions the home screen uses.
window.addEventListener('DOMContentLoaded', async function init() {
  syncRailState(getStore('railCollapsed', false));
  [settings, CERTS, appInfoCache] = await Promise.all([ipc.getSettings(), ipc.listExams(), window.api.appInfo()]);
  applyAppearance(settings);
  syncQuickThemeBtn();
  applyCert(CERTS.find((e) => e.id === settings.exam) || CERTS[0]);
  updateBadge();
  if (appInfoCache && $('#appVer')) $('#appVer').textContent = `v${appInfoCache.appVersion.split('.').slice(0, 2).join('.')}`;
  await preloadExamData();
  show('home', { initial: true });
  document.documentElement.classList.remove('app-booting');
  if (settings.hasKey) loadModels(true); // fill display names in the background
});
