// Validates study curricula across all 5 exams:
// - CCAR-F: data/learn.json + data/study/*.json + data/exam.json
// - Other exams (CCDV-F, CCAO-F, CCAR-P, CCDV-P): data/curricula/<examId>/meta.json + d*.json
//
// Run:
//   node scripts/check-study.js                              (all 5 exams)
//   node scripts/check-study.js CCAR-F                       (one exam)
//   node scripts/check-study.js data/study/d1.json           (single CCAR-F study file)
//   node scripts/check-study.js data/curricula/CCDV-F/d1.json (single curriculum domain file)
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const EXAMS = JSON.parse(fs.readFileSync(path.join(DATA, 'exams.json'), 'utf8'));
const CCARF_SCENARIOS = [
  'Customer Support Resolution Agent',
  'Code Generation with Claude Code',
  'Multi-Agent Research System',
  'Developer Productivity with Claude',
  'Claude Code for Continuous Integration',
  'Structured Data Extraction',
];
const TRACE_WHO = new Set(['user', 'claude', 'tool', 'app', 'hook', 'system']);

function expectedTasks(exam) {
  const out = [];
  exam.domains.forEach((d, di) => d.tasks.forEach((_, ti) => out.push(`${di + 1}.${ti + 1}`)));
  return out;
}

function validateStudyBlock(errors, prefix, id, s, opts) {
  const err = (m) => errors.push(`${prefix} ${id}: ${m}`);
  for (const k of ['plain', 'analogy']) if (typeof s[k] !== 'string' || !s[k].trim()) err(`missing ${k}`);
  const sec = s.sections || [];
  if (sec.length < 3 || sec.some((x) => !x.h || !x.body)) err('needs 3+ sections with h and body');
  for (const x of sec) {
    if (x.body && !/^\*\*[^*]+\*\*/.test(x.body.trim())) err(`section "${x.h}" body must start with **One-sentence takeaway.**`);
  }
  const ex = s.example;
  if (!ex || !ex.code || !ex.title) err('missing example.title or example.code');
  else {
    if (opts.noCodeLangs && (['python', 'csharp', 'typescript'].includes(ex.lang) || ex.variants)) {
      err('CCAO-F example must be prompt/markdown/text, not programming code');
    }
    if (!opts.noCodeLangs && ex.lang === 'python' && !(ex.variants && ex.variants.csharp && ex.variants.typescript)) {
      err('python example needs csharp + typescript variants');
    }
    if (!Array.isArray(ex.notes) || ex.notes.length < 2) err('example needs 2+ notes');
  }

  const labs = s.labs || [];
  if (opts.exactLabs != null && labs.length !== opts.exactLabs) err(`needs exactly ${opts.exactLabs} labs`);
  else if (opts.minLabs != null && labs.length < opts.minLabs) err(`needs at least ${opts.minLabs} labs`);

  labs.forEach((lab, li) => {
    const at = `lab ${li + 1}`;
    if (opts.strictScenarios && !CCARF_SCENARIOS.includes(lab.scenario)) {
      err(`${at}: scenario "${lab.scenario}" is not one of the 6 official scenarios`);
    } else if (!lab.scenario || typeof lab.scenario !== 'string') {
      err(`${at}: missing scenario`);
    }
    for (const k of ['title', 'context', 'question', 'takeaway']) if (!lab[k]) err(`${at}: missing ${k}`);
    const lopts = lab.options || [];
    if (lopts.length !== 4) err(`${at}: needs 4 options`);
    const good = lopts.map((o, i) => (o.result === 'good' ? i : -1)).filter((i) => i >= 0);
    if (good.length !== 1 || good[0] !== lab.answer) err(`${at}: needs exactly one good option, at index "answer"`);
    for (const o of lopts) {
      if (!['good', 'bad'].includes(o.result)) err(`${at}: bad result "${o.result}"`);
      if (!o.text || !(o.trace || []).length || !o.verdict || !o.why) err(`${at}: option "${(o.text || '').slice(0, 30)}" incomplete`);
      if (opts.noCodeLangs && (['python', 'csharp', 'typescript'].includes(o.lang) || o.variants)) {
        err(`${at}: CCAO-F lab option must not use programming code`);
      }
      if (!opts.noCodeLangs && o.code && o.lang === 'python' && !(o.variants && o.variants.csharp && o.variants.typescript)) {
        err(`${at}: python code needs csharp + typescript variants`);
      }
      for (const t of o.trace || []) {
        if (!t.who || !t.text) err(`${at}: empty trace step`);
        else if (!TRACE_WHO.has(t.who)) err(`${at}: invalid trace who "${t.who}"`);
      }
    }
  });

  if (!Array.isArray(s.checks) || s.checks.length < 2 || s.checks.some((c) => !c.q || !c.a)) err('needs 2+ checks with q and a');

  const d = s.diagram;
  if (!d) err('missing diagram');
  else if (d.type === 'flow') {
    if (!(d.steps || []).length || d.steps.some((x) => !x.label)) err('flow diagram needs labelled steps');
    if (d.loop && !(d.steps[d.loop.from] && d.steps[d.loop.to])) err('flow loop points outside steps');
  } else if (d.type === 'hub') {
    if (!d.center || !d.center.label || !(d.spokes || []).length) err('hub diagram needs center and spokes');
  } else if (d.type === 'compare') {
    if (!d.left || !d.right || !(d.left.items || []).length || !(d.right.items || []).length) err('compare diagram needs left and right items');
  } else err(`unknown diagram type "${d.type}"`);

  const qz = s.quiz || [];
  if (qz.length !== 4) err('quiz needs 4 questions');
  for (const q of qz) {
    if (!q.q || !q.why || (q.options || []).length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      err(`quiz question incomplete: "${(q.q || '').slice(0, 40)}"`);
    }
  }
  if ((s.misconceptions || []).length < 2 || s.misconceptions.some((m) => !m.myth || !m.fact)) err('needs 2+ misconceptions with myth and fact');
  if (!s.scenario || !s.scenario.title || !s.scenario.story) err('missing scenario title/story');
}

function validateCcarf(onlyFile) {
  const errors = [];
  const learn = JSON.parse(fs.readFileSync(path.join(DATA, 'learn.json'), 'utf8'));
  const ids = learn.lessons.map((l) => l.id);
  const seen = {};
  const studyDir = path.join(DATA, 'study');
  const files = fs.readdirSync(studyDir).filter((f) => f.endsWith('.json') && (!onlyFile || f === path.basename(onlyFile))).sort();
  if (onlyFile && !files.length) return { count: 0, errors: [`CCAR-F: file not found ${onlyFile}`] };

  for (const f of files) {
    let arr;
    try {
      arr = JSON.parse(fs.readFileSync(path.join(studyDir, f), 'utf8'));
    } catch (e) {
      errors.push(`CCAR-F ${f}: invalid JSON (${e.message})`);
      continue;
    }
    for (const s of arr) {
      const id = s.id || `${f}?`;
      seen[id] = (seen[id] || 0) + 1;
      if (!ids.includes(id)) errors.push(`CCAR-F ${id}: not a lesson id`);
      validateStudyBlock(errors, 'CCAR-F', id, s, { exactLabs: 3, strictScenarios: true, noCodeLangs: false });
    }
  }
  if (!onlyFile) {
    for (const id of ids) if (seen[id] !== 1) errors.push(`CCAR-F ${id}: ${seen[id] ? `appears ${seen[id]} times` : 'missing'}`);
  }
  return { count: Object.keys(seen).length, errors };
}

function validateCurriculum(exam, onlyFile) {
  const errors = [];
  const cdir = path.join(DATA, 'curricula', exam.id);
  const validIds = expectedTasks(exam);
  const validSet = new Set(validIds);
  const noCodeLangs = exam.id === 'CCAO-F';
  const err = (m) => errors.push(`${exam.id}: ${m}`);

  if (!fs.existsSync(cdir)) {
    err(`missing directory data/curricula/${exam.id}`);
    return { count: 0, errors };
  }

  if (!onlyFile) {
    const mp = path.join(cdir, 'meta.json');
    if (!fs.existsSync(mp)) err('missing meta.json');
    else {
      let meta;
      try {
        meta = JSON.parse(fs.readFileSync(mp, 'utf8'));
      } catch (e) {
        err(`meta.json invalid JSON (${e.message})`);
        meta = null;
      }
      if (meta) {
        if (!meta.facts || typeof meta.facts !== 'object') err('meta.json missing facts');
        else {
          for (const k of ['format', 'passing', 'delivery', 'registration', 'cancellation', 'identification', 'accommodations', 'retake', 'renewal', 'audience']) {
            if (!meta.facts[k]) err(`meta.json facts missing "${k}"`);
          }
        }
        const pdoms = (meta.path || []).map((p) => p.id);
        if (pdoms.length !== exam.domains.length) err(`meta.json path has ${pdoms.length} domains, expected ${exam.domains.length}`);
        for (let d = 1; d <= exam.domains.length; d++) {
          const p = (meta.path || []).find((x) => x.id === d);
          if (!p || !p.short || !p.intro || !p.icon || !p.blurb) err(`meta.json path domain ${d} incomplete`);
        }
        if (!Array.isArray(meta.glossary) || meta.glossary.length < 18) err('meta.json needs 18+ glossary entries');
        else {
          for (const g of meta.glossary) {
            if (!g.term || !g.def || !validSet.has(g.task)) err(`meta.json glossary invalid entry "${g && g.term}"`);
          }
        }
        if (!Array.isArray(meta.primer) || meta.primer.length < 5 || meta.primer.some((p) => !p.term || !p.plain)) {
          err('meta.json needs 5+ primer items with term and plain');
        }
        if (!Array.isArray(meta.handsOn) || meta.handsOn.length < 3) err('meta.json needs 3+ handsOn exercises');
        else {
          for (const h of meta.handsOn) {
            if (!h.id || !h.title || !h.objective || !(h.steps || []).length || !(h.topics || []).length) err(`meta.json handsOn "${h && h.id}" incomplete`);
            for (const t of h.topics || []) if (!validSet.has(t)) err(`meta.json handsOn "${h.id}" unknown topic "${t}"`);
          }
        }
        if (!Array.isArray(meta.inScope) || meta.inScope.length < 5) err('meta.json needs 5+ inScope items');
        if (!Array.isArray(meta.outScope) || meta.outScope.length < 3) err('meta.json needs 3+ outScope items');
      }
    }
  }

  const files = onlyFile
    ? [path.basename(onlyFile)]
    : fs.readdirSync(cdir).filter((f) => /^d\d+\.json$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const seen = {};
  let lessonCount = 0;
  for (const f of files) {
    const fp = path.join(cdir, f);
    if (!fs.existsSync(fp)) {
      err(`file not found ${f}`);
      continue;
    }
    let arr;
    try {
      arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch (e) {
      err(`${f}: invalid JSON (${e.message})`);
      continue;
    }
    if (!Array.isArray(arr)) {
      err(`${f}: expected array of lessons`);
      continue;
    }
    for (const l of arr) {
      lessonCount++;
      const id = l.id || `${f}?`;
      seen[id] = (seen[id] || 0) + 1;
      if (!validSet.has(id)) err(`${id}: not a valid task id for ${exam.id}`);
      if (l.domain !== Number(String(id).split('.')[0])) err(`${id}: domain ${l.domain} mismatches id`);
      for (const k of ['title', 'summary', 'rule', 'examTip']) if (typeof l[k] !== 'string' || !l[k].trim()) err(`${id}: missing ${k}`);
      if (!Array.isArray(l.keyPoints) || l.keyPoints.length < 4 || l.keyPoints.some((x) => !x || typeof x !== 'string')) {
        err(`${id}: needs 4+ keyPoints`);
      }
      if (!Array.isArray(l.traps) || l.traps.length < 3 || l.traps.some((t) => !t.wrong || !t.why)) {
        err(`${id}: needs 3+ traps with wrong and why`);
      }
      if (!l.study || typeof l.study !== 'object') err(`${id}: missing study block`);
      else validateStudyBlock(errors, exam.id, id, l.study, { minLabs: 2, strictScenarios: false, noCodeLangs });
    }
  }

  if (!onlyFile) {
    for (const id of validIds) {
      if (seen[id] !== 1) err(`${id}: ${seen[id] ? `appears ${seen[id]} times` : 'missing'}`);
    }
  }
  return { count: lessonCount, errors };
}

const arg = process.argv[2];
const allErrors = [];
let totalLessons = 0;

if (!arg) {
  for (const exam of EXAMS) {
    const res = exam.id === 'CCAR-F' ? validateCcarf(null) : validateCurriculum(exam, null);
    totalLessons += res.count;
    allErrors.push(...res.errors);
    if (!res.errors.length) console.log(`OK ${exam.id}: ${res.count} lessons validated`);
  }
} else if (EXAMS.some((e) => e.id === arg)) {
  const exam = EXAMS.find((e) => e.id === arg);
  const res = exam.id === 'CCAR-F' ? validateCcarf(null) : validateCurriculum(exam, null);
  totalLessons += res.count;
  allErrors.push(...res.errors);
  if (!res.errors.length) console.log(`OK ${exam.id}: ${res.count} lessons validated`);
} else {
  const norm = arg.replace(/\\/g, '/');
  const m = norm.match(/curricula\/([^/]+)\/(d\d+\.json)$/);
  if (m) {
    const exam = EXAMS.find((e) => e.id === m[1]);
    if (!exam) allErrors.push(`Unknown exam in path: ${arg}`);
    else {
      const res = validateCurriculum(exam, m[2]);
      totalLessons += res.count;
      allErrors.push(...res.errors);
    }
  } else {
    const res = validateCcarf(norm);
    totalLessons += res.count;
    allErrors.push(...res.errors);
  }
}

if (allErrors.length) {
  console.error(allErrors.join('\n'));
  process.exit(1);
}
console.log(`ALL OK: ${totalLessons} total lessons verified with 0 errors.`);
