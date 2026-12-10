/* Claude Cert Coach — Learn tab for the exams without built-in lessons (Developer – Foundations/Professional, Associate, Architect – Professional).
 * Offline it shows the official outline: every domain and task statement with the guide's own description, your
 * progress per task, and practice from your bank or live. "Generate lesson" asks Claude (your API key) to write a
 * lesson from the guide text. main.js saves it per exam, so it opens offline afterwards and also feeds the study
 * guide after a wrong answer (guide.js). Reuses the Learn layout and helpers from learn.js; learn.view holds the
 * open task. Uses globals from app.js, bank.js and learn.js. */
'use strict';

const writing = new Set(); // task statements with a lesson request in flight
const taskIds = (d) => Array.from({ length: TASKS[d] }, (_, j) => `${d}.${j + 1}`);
const allTaskIds = () => DOMAINS.flatMap(taskIds);
function certTask(id) {
  const [d, t] = id.split('.').map(Number);
  return CERT.domains[d - 1].tasks[t - 1];
}

async function renderLearnOther() {
  await loadLearn();
  qCache = await ipc.listQuestions();
  if (!bank.items.length) await refreshBank();
  otherNav();
  isTask(learn.view) ? otherTask(learn.view) : otherOverview();
}

function otherNav() {
  const read = readLessons();
  const stats = taskStats();
  const doms = DOMAINS.map((d) => {
    const ids = taskIds(d);
    const items = ids
      .map((id) => {
        const s = stats[id];
        return `<button class="ln-item${read.has(id) ? ' read' : ''}${learn.view === id ? ' active' : ''}" data-lesson="${id}">
          <span class="ln-check">${read.has(id) ? '✓' : ''}</span><span class="ln-title" title="${esc(TASK_NAMES[id])}"><span class="ln-id">${id}</span> ${esc(TASK_NAMES[id])}</span>${
            lessonById(id) ? '<span class="ln-saved" title="Lesson saved">📄</span>' : ''
          }${s ? `<span class="ln-pct ${s.pct >= 70 ? 'ok' : 'bad'}" title="Recent accuracy on practice questions">${s.pct}%</span>` : ''}</button>`;
      })
      .join('');
    const r = ids.filter((id) => read.has(id)).length;
    return `<div class="ln-dom" style="--dc: var(--d${d})"><div class="ln-dom-h"><span><i class="ln-dot"></i>D${d} ${esc(DOMAIN_NAMES[d])}</span><span>${r}/${ids.length}</span></div>${items}</div>`;
  }).join('');
  $('#learnNav').innerHTML = `<div class="ln-group">${lnTopBtn('overview', 'Curriculum')}</div>${doms}`;
}

function otherOverview() {
  const read = readLessons();
  const stats = taskStats();
  const ids = allTaskIds();
  const done = ids.filter((id) => read.has(id)).length;
  const pct = ids.length ? Math.round((100 * done) / ids.length) : 0;
  const cards = DOMAINS.map((d) => {
    const ts = taskIds(d);
    const r = ts.filter((id) => read.has(id)).length;
    const saved = ts.filter((id) => lessonById(id)).length;
    const answered = ts.reduce((a, id) => a + ((stats[id] || {}).asked || 0), 0);
    return `<button class="dom-card" style="--dc: var(--d${d})" data-lesson="${ts.find((id) => !read.has(id)) || ts[0]}">
      <div class="dc-top"><span class="dc-icon">${d}</span><span class="dc-code">Domain ${d}</span><span class="dc-weight">${DOMAIN_WEIGHT[d]}% of exam</span></div>
      <div class="dc-title">${esc(DOMAIN_FULL[d])}</div>
      <div class="dc-desc">${plural(ts.length, 'task statement')} · ${saved ? `${plural(saved, 'lesson')} saved` : 'no lessons yet'}</div>
      <div class="dc-bar"><i style="width:${(100 * r) / ts.length}%"></i></div>
      <div class="dc-foot"><span>${r}/${ts.length} read</span><span>${plural(answered, 'answer')}</span></div>
    </button>`;
  }).join('');
  $('#learnMain').innerHTML = `<div class="lv">
    <div class="ov-hero">
      <div class="ov-ring" style="--p:${pct}"><div><b>${pct}%</b><span>${done}/${ids.length} read</span></div></div>
      <div class="ov-text">
        <div class="eyebrow">${esc(CERT.id)} curriculum</div>
        <h1>Learn the ${esc(CERT.id)} exam, one task at a time</h1>
        <p>The official outline has ${plural(ids.length, 'task statement')} in ${plural(DOMAINS.length, 'domain')}. ${learn.lessons.some((l) => l.builtIn) ? 'Open a task to read what the guide expects and its lesson. The lessons come with the app, so they work offline with no API key.' : 'Open a task to see what the guide expects. When you want depth, have Claude write a lesson on it: it is saved on this computer and opens offline afterwards.'} Then practise the task.</p>
        <div class="row wrap"><button class="ghost" data-pdf="${esc(CERT.id)}">Open the official guide ↗</button></div>
      </div>
    </div>
    <div class="facts"><span><b>${CERT.items}</b> questions${CERT.scoredItems ? ` (${CERT.scoredItems} scored)` : ''}</span><span><b>${CERT.minutes}</b> minutes</span><span><b>720</b>/1000 to pass</span><span><b>${ids.length}</b> task statements</span><span><b>${learn.lessons.length}</b> of ${ids.length} lessons saved</span></div>
    <h2 class="ov-h">Domains</h2>
    <div class="dom-cards">${cards}</div>
  </div>`;
}

function otherTask(id) {
  const d = Number(id.split('.')[0]);
  const t = certTask(id);
  const l = lessonById(id);
  const read = readLessons().has(id);
  const ids = allTaskIds();
  const next = ids[ids.indexOf(id) + 1];
  // Opened from a mistake (guide.js): highlight the trap that was picked.
  const f = learn.focus && learn.focus.task === id ? learn.focus : null;
  learn.focus = null;
  const hlTrap = f ? f.trap : -1;
  const banner = !f
    ? ''
    : `<div class="focus-banner"><div><b>Studying a mistake.</b> ${
        l ? `${hlTrap >= 0 ? 'The trap you picked is highlighted below. ' : ''}Read the key points and the decision rule, then practise again.` : 'Read what the guide expects, generate a lesson if you want depth, then practise again.'
      }</div>${f.from === 'session' ? '<button class="secondary small-btn" data-guide="back">← Back to session</button>' : ''}</div>`;
  $('#learnMain').innerHTML = `<div class="lv lsn" style="--dc: var(--d${d})">
    <div class="crumbs"><a data-view="overview">${esc(CERT.id)}</a> <span>/</span> D${d} ${esc(DOMAIN_NAMES[d])} <span>/</span> ${id}</div>
    ${banner}
    <header class="lsn-head">
      <div class="chips"><span class="chip dom-chip">Domain ${d} · ${DOMAIN_WEIGHT[d]}%</span><span class="chip">Task ${id}${t.weight ? ` · ${t.weight}% of exam` : ''}</span><span class="chip read-chip"${read ? '' : ' hidden'}>✓ Read</span></div>
      <h1>${l ? inline(l.title) : esc(t.name)}</h1>
      ${l ? `<p class="lesson-sum">${inline(l.summary)}</p>` : ''}
    </header>
    <div class="callout official"><div class="eyebrow">From the official guide</div><b>${esc(t.name)}</b>${t.desc ? `<div class="official-desc">${esc(t.desc)}</div>` : ''}</div>
    ${l ? `${learnPanel(l)}${revisePanel(l, hlTrap, f)}${lessonMeta(l)}` : genCard(id)}
    ${otherPractise(id)}
    ${next ? `<div class="step-foot"><span class="st-count"></span><button class="primary" data-lesson="${next}">Next task: ${next} →</button></div>` : ''}
  </div>`;
  $('#learnMain').scrollTop = 0;
  const target = $('#learnMain .trap.hl');
  if (target) target.scrollIntoView({ block: 'center' });
}

function genCard(id) {
  const busy = writing.has(id);
  return `<div class="card gen-lesson">
    <div><b>No lesson for ${id} yet</b>
      <p class="muted">Claude can write one from the official guide text: the idea in plain words, a deep dive, myths, a real-world situation, key points, common traps, a decision rule and quick-recall questions. It takes one request with your API key and is saved on this computer, so it opens offline afterwards.</p></div>
    <button class="primary" data-act="gen" ${busy ? 'disabled' : ''}>${busy ? 'Writing the lesson…' : '✨ Generate lesson'}</button>
  </div>`;
}

function lessonMeta(l) {
  const busy = writing.has(l.id);
  return `<div class="lsn-meta"><span class="small muted">Written by ${esc(l.model || 'Claude')} on ${new Date(l.createdAt).toLocaleDateString()} from the official guide text. Check anything that matters against the guide.</span>
    ${hasLive() ? `<button class="ghost small-btn" data-act="gen" title="Asks Claude again and replaces this lesson" ${busy ? 'disabled' : ''}>${busy ? 'Rewriting…' : '↻ Rewrite lesson'}</button>` : ''}</div>`;
}

function otherPractise(id) {
  const read = readLessons().has(id);
  const s = taskStats()[id];
  const n = bankFor(id).length;
  return `<div class="card lesson-practice">
    <div><b>Practise ${id} with exam questions</b><div class="small muted">${plural(n, 'question')} in your bank${s ? ` · you've answered ${s.asked}, ${s.pct}% correct recently` : ' · not practised yet'}</div></div>
    <div class="row wrap">
      <button class="ghost" data-act="toggle-read">${read ? 'Mark as unread' : '✓ Mark as read'}</button>
      ${n ? `<button class="secondary" data-act="practise">Practise ${plural(n, 'bank question')} →</button>` : ''}
      <button class="primary" data-act="live">5 live questions on ${id} →</button>
    </div>
  </div>`;
}

async function writeLesson(id) {
  if (writing.has(id) || needLive('Lesson writing')) return;
  writing.add(id);
  redrawOther(id);
  try {
    const l = await ipc.generateLesson(id);
    learn.lessons = [...learn.lessons.filter((x) => x.id !== id), l];
    setSpend(getSpend() + (l.cost || 0));
    toast(`Lesson ${id} saved. It opens offline from now on.`);
  } catch (err) {
    toast(cleanErr(err));
  } finally {
    writing.delete(id);
    redrawOther(id);
  }
}
// The request can outlive a tab change: redraw only while the Learn tab is showing.
function redrawOther(id) {
  if (architect() || learn.lessons.some((l) => l.study) || !$('#screen-learn').classList.contains('active')) return;
  otherNav();
  if (learn.view === id) otherTask(id);
}

$('#screen-learn').addEventListener('click', (e) => {
  if (architect() || learn.lessons.some((l) => l.study)) return; // learn.js handles full curricula
  const b = e.target.closest('[data-lesson], [data-view], [data-act]');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.lesson || d.view) {
    learn.view = d.lesson || d.view;
    return renderLearnOther();
  }
  if (d.act === 'toggle-read') {
    const on = !readLessons().has(learn.view);
    setRead(learn.view, on);
    markReadUi(on);
    return otherNav();
  }
  if (d.act === 'practise') return practiseTask(learn.view);
  if (d.act === 'live') return startPractice(`Generate 5 questions, all on task statement ${learn.view} (${TASK_NAMES[learn.view]}), each from a fresh angle.`, `Task ${learn.view}`);
  if (d.act === 'gen') return writeLesson(learn.view);
});
