/* Claude Cert Coach — question bank browser: search and filter every bank question, preview it with
 * the answer hidden until revealed, and practise any filtered set. Offline; uses bank.js globals. */
'use strict';

const browse = { source: 'all', q: '', domain: '', diff: '', status: '', open: null, revealed: new Set(), limit: 40 };

function browseStatus(it, stats, due) {
  const s = stats[it.id];
  if (due.has(it.id)) return 'due';
  if (!s) return 'unseen';
  return s.lastCorrect ? 'correct' : 'missed';
}
const STATUS_LABEL = { unseen: 'Unseen', missed: 'Missed last time', correct: 'Correct last time', due: 'Due for review' };

function browseSourcePool() {
  if (browse.source === 'curriculum') return curriculumItems();
  if (browse.source === 'bank') return bank.items;
  if (browse.source === 'saved') return savedItems();
  return allOfflineItems();
}

function browseFiltered() {
  const stats = bankStats();
  const due = new Set(srsSummary().due.map((it) => it.id));
  const q = browse.q.trim().toLowerCase();
  return browseSourcePool()
    .map((it) => ({ it, status: browseStatus(it, stats, due) }))
    .filter(({ it, status }) => {
      if (browse.domain && it.task_statement[0] !== browse.domain) return false;
      if (browse.diff && it.difficulty !== browse.diff) return false;
      if (browse.status && status !== browse.status) return false;
      if (!q) return true;
      return `${it.task_statement} ${it.scenario} ${it.question} ${Object.values(it.options).join(' ')} ${it.concept}`.toLowerCase().includes(q);
    })
    .sort((a, b) => a.it.task_statement.localeCompare(b.it.task_statement, undefined, { numeric: true }));
}

function renderBrowseSync() {
  const sel = (id, opts, val) =>
    `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const curN = curriculumItems().length;
  const bankN = bank.items.length;
  const savedN = savedItems().length;
  const hasFilter = !!(browse.q || browse.source !== 'all' || browse.domain || browse.diff || browse.status);
  $('#browseHead').innerHTML = `<div class="crumbs">Question bank</div>
    <h1>Browse offline questions</h1>
    <div class="browse-filters">
      <div class="search-field browse-search">
        <svg class="search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="bSearch" placeholder="Search questions, options, scenarios or concepts…" value="${esc(browse.q)}" autocomplete="off" />
        <button id="bClear" class="search-clear" type="button" data-bclear${browse.q ? '' : ' hidden'} aria-label="Clear search">✕</button>
      </div>
      <div class="browse-selects">
        ${sel('bSource', [['all', `All offline (${allOfflineItems().length})`], ['curriculum', `Curriculum (${curN})`], ['bank', `Custom bank (${bankN})`], ['saved', `★ Saved (${savedN})`]], browse.source)}
        ${sel('bDomain', [['', 'All domains'], ...DOMAINS.map((d) => [String(d), `D${d} ${DOMAIN_NAMES[d]}`])], browse.domain)}
        ${sel('bDiff', [['', 'Any difficulty'], ['Exam-level', 'Exam-level'], ['Expert', 'Expert'], ['Diabolical', 'Diabolical']], browse.diff)}
        ${sel('bStatus', [['', 'Any result'], ['unseen', 'Unseen'], ['missed', 'Missed last time'], ['correct', 'Correct last time'], ['due', 'Due for review']], browse.status)}
        <button id="bReset" class="ghost small-btn" type="button" data-breset${hasFilter ? '' : ' hidden'}>Reset filters</button>
      </div>
    </div>`;
  renderBrowseList();
}

async function renderBrowse() {
  const warm = typeof learn !== 'undefined' && learn.loaded && learn.examId === (CERT && CERT.id) && typeof examDataReady !== 'undefined' && examDataReady;
  if (warm) {
    renderBrowseSync();
    ipc.listQuestions().then((qs) => {
      const prevLen = qCache.length;
      qCache = qs;
      if (qs.length !== prevLen && $('#screen-browse')?.classList.contains('active')) renderBrowseSync();
    });
    return;
  }
  if (!bank.items.length) await refreshBank();
  if (typeof loadLearn === 'function') await loadLearn();
  qCache = await ipc.listQuestions();
  renderBrowseSync();
}

function renderBrowseList() {
  const rows = browseFiltered();
  const shown = rows.slice(0, browse.limit);
  const list = shown
    .map(({ it, status }) => {
      const open = browse.open === it.id;
      const revealed = browse.revealed.has(it.id);
      const stem = it.question; // closed rows are cut to one line by CSS, so wide windows show more
      const kindBadge = it.fromCurriculum ? (it.curKind === 'lab' ? 'Scenario lab' : 'Curriculum quiz') : 'Custom bank';
      return `<div class="b-item${open ? ' open' : ''}" data-id="${esc(it.id)}">
        <button class="b-row" data-toggle="${esc(it.id)}">
          <span class="chip">${esc(it.task_statement)}</span>
          <span class="b-stem">${inline(stem)}</span>
          <span class="chip ${diffClass(it.difficulty)}">${esc(it.difficulty)}</span>
          <span class="b-status s-${status}">${STATUS_LABEL[status]}</span>
        </button>
        ${
          open
            ? `<div class="b-body">
            <div class="q-meta"><span>${kindBadge}</span>${it.scenario ? `<span>${esc(it.scenario)}</span>` : ''}<span>D${it.task_statement[0]} ${esc(DOMAIN_FULL[it.task_statement[0]])}</span><span>${esc(it.task_statement)} ${esc(TASK_NAMES[it.task_statement] || '')}</span>${it.format === 'select_two' ? '<span>Select TWO</span>' : ''}</div>
            ${optionsHTML(it)}
            ${revealed ? `${it.why ? `<div class="v-why">${inline(it.why)}</div>` : ''}${it.explanation ? `<div class="q-explain md">${md(it.explanation)}</div>` : ''}` : ''}
            <div class="row wrap">
              <button class="secondary" data-reveal="${esc(it.id)}">${revealed ? 'Hide answer' : 'Reveal answer'}</button>
              ${saveBtn(it.id)}
              <button class="ghost" data-practise-one="${esc(it.id)}">Practise this question</button>
              <button class="ghost" data-study="${esc(it.task_statement)}">📖 Lesson ${esc(it.task_statement)}</button>
            </div>
          </div>`
            : ''
        }
      </div>`;
    })
    .join('');
  $('#browseList').innerHTML = `<div class="b-bar"><span class="muted">${rows.length} question${rows.length === 1 ? '' : 's'}${rows.length > shown.length ? ` · showing ${shown.length}` : ''}</span>
      <button class="primary" data-practise-all ${rows.length ? '' : 'disabled'}>Practise ${Math.min(rows.length, 20)} of these →</button></div>
    ${list || '<div class="empty">No questions match these filters.</div>'}
    ${rows.length > shown.length ? '<button class="secondary b-more" data-more>Show more</button>' : ''}`;
  // Answer stays hidden until revealed; disabled options can't be "answered" here.
  $$('#browseList .b-body').forEach((body) => {
    const id = body.closest('.b-item').dataset.id;
    const it = findOfflineItem(id);
    body.querySelectorAll('.q-opt').forEach((b) => (b.disabled = true));
    if (browse.revealed.has(id) && it) revealOptions(body, it, null);
  });
}

$('#screen-browse').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.bclear !== undefined) {
    browse.q = '';
    browse.limit = 40;
    if ($('#bSearch')) $('#bSearch').value = '';
    if ($('#bClear')) $('#bClear').hidden = true;
    if ($('#bReset')) $('#bReset').hidden = !(browse.source !== 'all' || browse.domain || browse.diff || browse.status);
    renderBrowseList();
    return $('#bSearch')?.focus();
  }
  if (b.dataset.breset !== undefined) {
    Object.assign(browse, { source: 'all', q: '', domain: '', diff: '', status: '', limit: 40 });
    return renderBrowse();
  }
  if (b.dataset.toggle) {
    browse.open = browse.open === b.dataset.toggle ? null : b.dataset.toggle;
    return renderBrowseList();
  }
  if (b.dataset.reveal) {
    const id = b.dataset.reveal;
    browse.revealed.has(id) ? browse.revealed.delete(id) : browse.revealed.add(id);
    return renderBrowseList();
  }
  if (b.dataset.study) return openLesson(b.dataset.study);
  if (b.dataset.more !== undefined) {
    browse.limit += 40;
    return renderBrowseList();
  }
  if (b.dataset.save) {
    toggleSaved(b.dataset.save);
    return renderBrowseList();
  }
  if (b.dataset.practiseOne) {
    const it = findOfflineItem(b.dataset.practiseOne);
    if (!it) return;
    return startBankSession({ length: '1', focus: 'retry', items: [it], level: 'adaptive', title: `Question ${it.task_statement}` });
  }
  if (b.dataset.practiseAll !== undefined) {
    const items = browseFiltered().map((r) => r.it);
    if (!items.length) return;
    return startBankSession({ length: String(Math.min(20, items.length)), focus: 'browse', items, level: 'adaptive', title: 'From the bank browser' });
  }
});
$('#screen-browse').addEventListener('input', (e) => {
  const map = { bSearch: 'q', bSource: 'source', bDomain: 'domain', bDiff: 'diff', bStatus: 'status' };
  if (!map[e.target.id]) return;
  browse[map[e.target.id]] = e.target.value;
  browse.limit = 40;
  if ($('#bClear')) $('#bClear').hidden = !browse.q;
  if ($('#bReset')) $('#bReset').hidden = !(browse.q || browse.source !== 'all' || browse.domain || browse.diff || browse.status);
  renderBrowseList();
});
