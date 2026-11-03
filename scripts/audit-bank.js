// Audits a question bank against the real exam's item style (see src/bank-style.js).
//
//   node scripts/audit-bank.js [bank.json] [--out clean.json]
//
// bank.json defaults to this computer's generated bank (%APPDATA%/Claude Cert Coach/question-bank.json).
// It may be a plain array or an export file. --out writes an export file with only the questions
// that pass, ready to share; the input file is never changed.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { styleIssues, keyLongestShare, SOFT_ISSUES } = require('../src/bank-style');

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
const appData = process.env.APPDATA || path.join(os.homedir(), 'Library', 'Application Support');
const file = args[0] || path.join(appData, 'Claude Cert Coach', 'question-bank.json');

const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const items = Array.isArray(raw) ? raw : raw.questions || [];
const count = (key) => items.reduce((m, q) => ((m[q[key]] = (m[q[key]] || 0) + 1), m), {});

const byIssue = {};
const clean = [];
for (const q of items) {
  const issues = styleIssues(q);
  issues.forEach((i) => (byIssue[i] = (byIssue[i] || 0) + 1));
  if (!issues.some((i) => !SOFT_ISSUES.has(i))) clean.push(q);
}

console.log(`${file}\n${items.length} questions\n`);
console.log('Format:    ', count('format'));
console.log('Difficulty:', count('difficulty'));
console.log('Scenario:  ', count('scenario'));
console.log('\nStyle issues (a question can have several):');
const LABELS = {
  'key-count': 'key count does not match the format (1, or 2 for Select TWO)',
  'count-not-stated': 'Select TWO stem does not say how many to pick',
  'no-question': 'stem does not end with a question',
  'not-second-person': 'stem not written to "you" / "your"',
  'company-name': 'stem opens with an invented company name',
  'key-longest': 'key clearly the longest option',
};
for (const [k, label] of Object.entries(LABELS)) console.log(`  ${k.padEnd(18)} ${label.padEnd(48)} ${byIssue[k] || 0}`);
const share = keyLongestShare(items);
if (share !== null) console.log(`\nKey is the longest option in ${Math.round(100 * share)}% of single-answer items (chance: 25%; far from it is a length tell)`);
console.log(`\n${clean.length} pass, ${items.length - clean.length} flagged`);

if (out) {
  const questions = clean.map(({ builtIn, batchId, ...q }) => q);
  const exp = { format: 'claude-cert-coach-bank', version: 1, exportedAt: new Date().toISOString(), count: questions.length, questions };
  fs.writeFileSync(out, JSON.stringify(exp, null, 2));
  console.log(`Wrote ${questions.length} questions to ${out}`);
}
