// Bundles all 5 Claude certifications & 139 guided lessons from ../data/ into
// app/src/main/assets/ccc_bundle.json for the native Kotlin & Jetpack Compose Android app.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const OUT = path.join(__dirname, 'android', 'app', 'src', 'main', 'assets', 'ccc_bundle.json');

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const pkg = readJson(path.join(ROOT, 'package.json'));
const exams = readJson(path.join(DATA, 'exams.json'))
  .slice()
  .sort((a, b) => (a.tier || 99) - (b.tier || 99));

if (exams.length !== 5) {
  throw new Error(`Expected 5 exams in data/exams.json, found ${exams.length}`);
}

const normalizeFacts = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const keys = [
    'items', 'scoredItems', 'minutes', 'fee', 'validity', 'format',
    'structure', 'delivery', 'passing', 'reporting', 'registration',
    'cancellation', 'identification', 'accommodations', 'retake',
    'renewal', 'audience', 'prerequisites',
  ];
  const out = {};
  for (const k of keys) {
    if (raw[k] !== undefined && raw[k] !== null) out[k] = String(raw[k]);
  }
  return out;
};

const curricula = {};
let totalLessons = 0;
let totalQuizzes = 0;
let totalLabs = 0;

for (const exam of exams) {
  let c;
  if (exam.id === 'CCAR-F') {
    const learn = readJson(path.join(DATA, 'learn.json'));
    const ex = readJson(path.join(DATA, 'exam.json'));
    const studyDir = path.join(DATA, 'study');
    const studyMap = {};
    for (const f of fs.readdirSync(studyDir).filter((n) => n.endsWith('.json')).sort()) {
      for (const s of readJson(path.join(studyDir, f))) {
        if (s && s.id) studyMap[s.id] = s;
      }
    }
    const lessons = (learn.lessons || []).map((l) => ({
      ...l,
      study: studyMap[l.id] || l.study || null,
    }));
    c = {
      source: learn.source || '',
      lessons,
      glossary: learn.glossary || [],
      primer: learn.primer || [],
      path: (ex.domains || []).map((d) => ({
        id: d.id,
        short: d.short || '',
        intro: d.intro || '',
        icon: d.icon || '',
        blurb: d.blurb || '',
      })),
      handsOn: ex.handsOn || [],
      facts: normalizeFacts(ex.facts),
      scenarios: ex.scenarios || [],
      inScope: ex.inScope || [],
      outScope: ex.outScope || [],
    };
  } else {
    const cdir = path.join(DATA, 'curricula', exam.id);
    const meta = readJson(path.join(cdir, 'meta.json'));
    const lessons = [];
    const domainFiles = fs
      .readdirSync(cdir)
      .filter((f) => /^d\d+\.json$/.test(f))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const f of domainFiles) {
      for (const l of readJson(path.join(cdir, f))) {
        if (l && l.id) lessons.push(l);
      }
    }
    lessons.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    c = {
      source: meta.source || '',
      lessons,
      glossary: meta.glossary || [],
      primer: meta.primer || [],
      path: meta.path || [],
      handsOn: meta.handsOn || [],
      facts: normalizeFacts(meta.facts),
      scenarios: meta.scenarios || [],
      inScope: meta.inScope || [],
      outScope: meta.outScope || [],
    };
  }

  curricula[exam.id] = c;
  totalLessons += c.lessons.length;
  for (const l of c.lessons) {
    const st = l.study || {};
    totalQuizzes += (st.quiz || []).length;
    totalLabs += (st.labs || []).length;
  }
}

if (totalLessons !== 139) {
  throw new Error(`Expected 139 total lessons across 5 exams, found ${totalLessons}`);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const bundle = {
  appVersion: pkg.version || '2.2.0',
  exams,
  curricula,
};
fs.writeFileSync(OUT, JSON.stringify(bundle));

const summary = exams.map((e) => `${e.id}: ${curricula[e.id].lessons.length} lessons`).join('; ');
console.log(`Bundled native assets -> ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(1)} KB)`);
console.log(`5 exams, ${totalLessons} lessons, ${totalQuizzes} quizzes, ${totalLabs} labs (${totalQuizzes + totalLabs} items). ${summary}`);
