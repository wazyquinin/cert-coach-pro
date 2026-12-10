/* Claude Cert Coach — Sync: keeps progress, the question log, and generated questions and lessons the same
 * on every device, through one secret gist on the learner's GitHub account (GitHub device flow, gist scope).
 * Three-way merge against the last synced copy, so deletions (Reset history, unflagging a lesson) carry over.
 * Never synced: settings, the API key, unfinished sessions, usage costs. Uses globals from app.js, learn.js, exam.js. */
'use strict';

const SYNC = {
  clientId: 'Ov23liAvi7Qt5S8Iqlp3', // OAuth App "Claude Cert Coach" (device flow on); not a secret
  file: 'claude-cert-coach-sync.json',
  running: null,
  last: 0,
  pendingReload: false,
  device: null, // { user_code, verification_uri } while connecting
  state: { connected: false },
  msg: '',
};
// Curriculum progress kept in localStorage (learn.js). examState (an exam in progress) and totalSpend stay per device.
const SYNC_STORE = /^((lessonsRead|lessonStep|quizScores|labScores|drillBoxes|flashBoxes|handsOn|lessonFlags|lastLesson|lessonNotes|examDate|savedQs)(:.+)?|learnFocus|quickRead|dailyGoal|codeLang)$/;
const SYNC_KEYS = {
  'history.json': (h) => `${h.exam || ''}|${h.date}|${h.kind}|${h.title}`,
  'questions.json': (q) => q.id,
  'question-bank.json': (q) => q.id,
};

// ---------- Merge ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const canon = (v) => JSON.stringify(v, (_k, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const same = (a, b) => canon(a) === canon(b);
const stampOf = (x) => Date.parse((x && (x.updatedAt || x.date || x.createdAt)) || '') || 0;

// Generic three-way merge for localStorage values: sets of ids, maps by lesson id, or plain values.
function merge3(b, l, r) {
  if (same(l, r)) return l;
  if (same(l, b)) return r;
  if (same(r, b)) return l;
  if (Array.isArray(l) && Array.isArray(r) && [...l, ...r].every((x) => typeof x !== 'object')) {
    const base = new Set(Array.isArray(b) ? b : []);
    const ls = new Set(l);
    const rs = new Set(r);
    return [...new Set([...l, ...r])].filter((x) => !(base.has(x) && (!ls.has(x) || !rs.has(x))));
  }
  if (isObj(l) && isObj(r)) {
    const bo = isObj(b) ? b : {};
    const out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const v = merge3(bo[k], l[k], r[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return l === undefined ? r : l; // both changed: this device wins
}
// One record (a session, an answer, a question, a lesson): whole-record three-way, newest wins on a clash.
function pickRecord(b, l, r) {
  if (same(l, r)) return l;
  if (same(l, b)) return r;
  if (same(r, b)) return l;
  if (!l) return r;
  if (!r) return l;
  return stampOf(r) > stampOf(l) ? r : l;
}
function mergeList(b, l, r, keyOf) {
  const map = (a) => new Map((Array.isArray(a) ? a : []).map((x) => [keyOf(x), x]));
  const [B, L, R] = [map(b), map(l), map(r)];
  const out = [];
  for (const k of new Set([...L.keys(), ...R.keys()])) {
    const v = pickRecord(B.get(k), L.get(k), R.get(k));
    if (v) out.push(v);
  }
  return out;
}
function mergeKeyed(b, l, r) {
  const [B, L, R] = [b, l, r].map((x) => (isObj(x) ? x : {}));
  const out = {};
  for (const k of new Set([...Object.keys(L), ...Object.keys(R)])) {
    const v = pickRecord(B[k], L[k], R[k]);
    if (v) out[k] = v;
  }
  return out;
}
function mergeFiles(b, l, r) {
  const out = {};
  for (const f of new Set([...Object.keys(l), ...Object.keys(r)])) {
    out[f] = SYNC_KEYS[f] ? mergeList(b[f], l[f], r[f], SYNC_KEYS[f]) : mergeKeyed(b[f], l[f], r[f]);
  }
  // Same order and caps as main.js.
  if (out['history.json']) out['history.json'] = out['history.json'].sort((x, y) => stampOf(y) - stampOf(x)).slice(0, 500);
  if (out['questions.json']) out['questions.json'] = out['questions.json'].sort((x, y) => stampOf(x) - stampOf(y)).slice(-3000);
  return out;
}

// ---------- Local data ----------
async function syncLocal() {
  const store = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!SYNC_STORE.test(k)) continue;
      try {
        store[k] = JSON.parse(localStorage.getItem(k));
      } catch {}
    }
  } catch {}
  return { files: await ipc.syncFiles(), store };
}
async function syncApplyLocal(local, merged) {
  const files = {};
  for (const [f, v] of Object.entries(merged.files)) if (!same(v, local.files[f])) files[f] = v;
  if (Object.keys(files).length) await ipc.syncApply(files);
  try {
    for (const k of Object.keys(local.store)) if (!(k in merged.store)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(merged.store)) if (!same(v, local.store[k])) localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

// ---------- GitHub ----------
const GH = 'https://api.github.com';
async function gh(method, url, body) {
  const res = await ipc.syncFetch({ method, url, body, auth: true });
  if (res.status === 401) throw new Error('GitHub access was revoked. Disconnect and connect again.');
  return res;
}
async function findGist() {
  for (let page = 1; page <= 5; page++) {
    const res = await gh('GET', `${GH}/gists?per_page=100&page=${page}`);
    if (res.status !== 200 || !Array.isArray(res.data)) throw new Error(`GitHub error ${res.status}.`);
    const g = res.data.find((x) => x.files && x.files[SYNC.file]);
    if (g) return g.id;
    if (res.data.length < 100) return null;
  }
  return null;
}
async function readGist(id) {
  const res = await gh('GET', `${GH}/gists/${id}`);
  if (res.status === 404) return { missing: true };
  if (res.status !== 200) throw new Error(`GitHub error ${res.status}.`);
  const f = res.data.files && res.data.files[SYNC.file];
  if (!f) return { missing: true };
  let content = f.content;
  if (f.truncated) content = (await ipc.syncFetch({ method: 'GET', url: f.raw_url })).data;
  if (typeof content === 'string') content = JSON.parse(content);
  return { data: content };
}
async function writeGist(id, data) {
  const files = { [SYNC.file]: { content: JSON.stringify({ format: 'claude-cert-coach-sync', v: 1, updatedAt: new Date().toISOString(), ...data }) } };
  const res = id
    ? await gh('PATCH', `${GH}/gists/${id}`, { files })
    : await gh('POST', `${GH}/gists`, { description: 'Claude Cert Coach sync (do not edit)', public: false, files });
  if (res.status !== 200 && res.status !== 201) throw new Error(`GitHub error ${res.status} while saving.`);
  return res.data.id;
}

// ---------- Sync run ----------
async function runSync() {
  const st = await ipc.syncGet();
  if (!st.connected) return;
  let id = st.gistId || (await findGist());
  let remote = null;
  if (id) {
    const r = await readGist(id);
    if (r.missing) id = null;
    else remote = r.data;
  }
  const local = await syncLocal();
  const base = (remote && st.base) || { files: {}, store: {} }; // new gist: nothing to delete against
  const merged = remote
    ? { files: mergeFiles(base.files || {}, local.files, remote.files || {}), store: merge3(base.store || {}, local.store, remote.store || {}) || {} }
    : local;
  const changedHere = !same(merged.files, local.files) || !same(merged.store, local.store);
  if (changedHere) await syncApplyLocal(local, merged);
  if (!remote || !same(merged.files, remote.files) || !same(merged.store, remote.store)) id = await writeGist(id, merged);
  SYNC.state = await ipc.syncSet({ gistId: id, base: merged, lastSync: new Date().toISOString() });
  if (changedHere) syncReload();
}
function syncNow(force) {
  if (SYNC.running) return SYNC.running;
  if (!force && Date.now() - SYNC.last < 15000) return Promise.resolve();
  SYNC.last = Date.now();
  SYNC.running = runSync()
    .then(() => (SYNC.msg = ''))
    .catch((e) => (SYNC.msg = /fetch|network|ENOTFOUND|timed out|Unable to resolve/i.test(e.message) ? 'Offline. Will sync when back online.' : e.message))
    .finally(() => {
      SYNC.running = null;
      renderSync();
    });
  renderSync();
  return SYNC.running;
}

// Pulled changes show after a reload; wait while a session, an exam, a quiz or typing is in progress.
const syncBusy = () => !!(chat.mode || examActive() || learn.quiz || learn.lab || learn.drill || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ''));
function syncReload() {
  if (syncBusy()) return void (SYNC.pendingReload = true);
  try {
    const screen = document.querySelector('.screen.active')?.id.replace('screen-', '') || '';
    const tab = document.querySelector('#screen-settings .set-card:not([hidden])')?.id || '';
    sessionStorage.setItem('syncScreen', JSON.stringify({ screen, tab }));
  } catch {}
  location.reload();
}

// ---------- Connect (device flow) ----------
async function syncConnect() {
  SYNC.msg = '';
  const res = await ipc.syncFetch({ method: 'POST', url: 'https://github.com/login/device/code', body: { client_id: SYNC.clientId, scope: 'gist' } });
  if (res.status !== 200 || !res.data.device_code) throw new Error('GitHub did not start the sign-in. Try again.');
  const d = res.data;
  SYNC.device = { user_code: d.user_code, verification_uri: d.verification_uri };
  renderSync();
  openGitHub();
  let wait = (d.interval || 5) * 1000;
  const until = Date.now() + (d.expires_in || 900) * 1000;
  while (SYNC.device && Date.now() < until) {
    await new Promise((r) => setTimeout(r, wait));
    if (!SYNC.device) return;
    const t = await ipc.syncFetch({
      method: 'POST',
      url: 'https://github.com/login/oauth/access_token',
      body: { client_id: SYNC.clientId, device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' },
    });
    if (t.data && t.data.connected) {
      SYNC.device = null;
      const me = await gh('GET', `${GH}/user`);
      SYNC.state = await ipc.syncSet({ login: (me.data && me.data.login) || '' });
      await syncNow(true);
      return;
    }
    const err = t.data && t.data.error;
    if (err === 'slow_down') wait += 5000;
    else if (err !== 'authorization_pending') throw new Error(err === 'access_denied' ? 'Sign-in was cancelled on GitHub.' : 'The code expired. Try again.');
  }
  if (SYNC.device) throw new Error('The code expired. Try again.');
}
function openGitHub() {
  const d = SYNC.device;
  if (!d) return;
  navigator.clipboard?.writeText(d.user_code).catch(() => {});
  if (ipc.openExternal) ipc.openExternal(d.verification_uri);
  else window.open(d.verification_uri);
}

// ---------- Settings card ----------
function syncAgo(iso) {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (!(s >= 0)) return 'never';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}
function renderSync() {
  const body = document.getElementById('syncBody');
  if (!body) return;
  const st = SYNC.state;
  const pill = document.getElementById('syncPill');
  pill.textContent = SYNC.running ? 'Syncing…' : st.connected ? 'On' : 'Off';
  pill.classList.toggle('ok', !!st.connected);
  if (SYNC.device) {
    body.innerHTML = `<div class="sync-code"><span class="muted small">Enter this code on GitHub (copied for you):</span><b>${esc(SYNC.device.user_code)}</b><span class="muted small">Waiting for GitHub…</span></div>
      <div class="row"><button id="syncOpen">Open GitHub again</button><button class="ghost" id="syncCancel">Cancel</button></div>`;
  } else if (st.connected) {
    body.innerHTML = `<div class="sync-row"><div>Connected as <b>@${esc(st.login || 'GitHub')}</b><div class="muted small">Last synced ${st.lastSync ? syncAgo(st.lastSync) : 'never'}. Syncs on open, when you come back to the app, and every minute.</div></div>
      <div class="row wrap"><button id="syncRun"${SYNC.running ? ' disabled' : ''}>Sync now</button><button class="ghost" id="syncReset"${SYNC.running ? ' disabled' : ''}>Reset cloud gist</button><button class="ghost" id="syncOff">Disconnect</button></div></div>`;
  } else {
    body.innerHTML = `<button class="primary" id="syncConnect">Connect GitHub</button>`;
  }
  const msg = document.getElementById('syncMsg');
  msg.textContent = SYNC.msg;
  msg.className = SYNC.msg ? 'msg err' : 'msg';
}
async function resetCloudSync() {
  if (SYNC.running) return;
  if (!confirm('Reset your GitHub sync gist and clear all synced progress, notes, exam dates, history and custom banks across all 5 exams on this device? This cannot be undone.')) return;
  const st = await ipc.syncGet();
  if (!st.connected) return;
  SYNC.running = Promise.resolve();
  SYNC.msg = 'Resetting cloud gist…';
  renderSync();
  try {
    const id = await writeGist(st.gistId || (await findGist()), { files: { 'history.json': [], 'questions.json': [], 'question-bank.json': [] }, store: {} });
    const progressRe = /^((lessonsRead|lessonStep|quizScores|labScores|drillBoxes|flashBoxes|handsOn|lessonFlags|lastLesson|lessonNotes|examDate|savedQs)(:.+)?)$/;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && progressRe.test(k)) localStorage.removeItem(k);
    }
    const existing = await ipc.syncFiles();
    const wipedFiles = { 'history.json': [], 'questions.json': [], 'question-bank.json': [] };
    for (const k of Object.keys(existing || {})) if (k.startsWith('lessons-')) wipedFiles[k] = {};
    await ipc.syncApply(wipedFiles);
    const emptyBase = { files: { 'history.json': [], 'questions.json': [], 'question-bank.json': [] }, store: {} };
    SYNC.state = await ipc.syncSet({ gistId: id, base: emptyBase, lastSync: new Date().toISOString() });
    SYNC.msg = '';
    toast('✓ Cloud gist and local study data reset.');
    syncReload();
  } catch (err) {
    SYNC.msg = err.message || 'Could not reset cloud gist.';
  } finally {
    SYNC.running = null;
    renderSync();
  }
}
document.getElementById('set-sync')?.addEventListener('click', async (e) => {
  const id = e.target.closest('button')?.id;
  if (id === 'syncConnect') {
    syncConnect().catch((err) => {
      SYNC.device = null;
      SYNC.msg = err.message;
      renderSync();
    });
  } else if (id === 'syncOpen') openGitHub();
  else if (id === 'syncCancel') {
    SYNC.device = null;
    renderSync();
  } else if (id === 'syncRun') syncNow(true);
  else if (id === 'syncReset') resetCloudSync();
  else if (id === 'syncOff') {
    SYNC.state = await ipc.syncDisconnect();
    SYNC.msg = '';
    renderSync();
  }
});

async function exportStudyBackup() {
  const files = await ipc.syncFiles();
  const store = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && SYNC_STORE.test(k)) {
      try {
        store[k] = JSON.parse(localStorage.getItem(k));
      } catch {}
    }
  }
  const r = await ipc.exportBackup({ files, store });
  if (r) toast('✓ Full study progress backup exported.');
  return r;
}
async function importStudyBackup() {
  const r = await ipc.importBackup();
  if (!r) return null;
  if (r.store && typeof r.store === 'object') {
    for (const [k, v] of Object.entries(r.store)) {
      if (!SYNC_STORE.test(k)) continue;
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    }
  }
  toast('✓ Study backup restored. Reloading…');
  setTimeout(() => location.reload(), 500);
  return r;
}

// ---------- Schedule ----------
(async () => {
  SYNC.state = await ipc.syncGet();
  renderSync();
  try {
    const back = JSON.parse(sessionStorage.getItem('syncScreen') || 'null');
    sessionStorage.removeItem('syncScreen');
    if (back && back.screen)
      setTimeout(() => {
        show(back.screen);
        if (back.screen === 'settings' && back.tab) showSetTab(back.tab);
      }, 300);
  } catch {}
  if (!SYNC.state.connected) return;
  setTimeout(() => syncNow(true), 1500);
})();
const syncTick = () => {
  if (!SYNC.state.connected) return;
  if (SYNC.pendingReload && !syncBusy()) return syncReload();
  syncNow();
};
window.addEventListener('focus', syncTick);
document.addEventListener('visibilitychange', syncTick); // Android: on resume, and when leaving the app
window.addEventListener('blur', syncTick);
setInterval(() => document.visibilityState === 'visible' && syncTick(), 60000);
