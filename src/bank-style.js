// Real-exam style checks for bank questions, shared by generation (main.js) and scripts/audit-bank.js.
// The official guide (CCAR-F Exam Guide v1.1 and sibling exam guides): multiple-choice and multiple-response items, each stating how
// many responses to select. Here that means one key and three distractors, or Select TWO with the stem
// saying so. Stems are second person ("Your agent…", "You want to…") with no invented company names and
// end in a question. Options are of similar length, the key not given away by being the longest.

const LONGEST_KEY_RATIO = 1.15; // key may be at most 15% longer than the longest distractor

// Opens like "At Kestrel Freight," or "Halvern Logistics' agent…" (Claude/Anthropic product names are fine).
const COMPANY_OPENING = /^(?:(?:At|In|For) [A-Z][\w&'-]*(?:\s[A-Z][\w&'-]*)*,|(?!Claude\b|Anthropic\b)[A-Z][\w&-]*(?:\s[A-Z][\w&-]*)*'s?\s)/;

// Returns a list of style problems (empty when the question looks like a real exam item).
function styleIssues(q) {
  const issues = [];
  const stem = String(q.question || '').trim();
  const keys = q.correct || [];
  const two = q.format === 'select_two';
  if (keys.length !== (two ? 2 : 1) || !['single', 'select_two'].includes(q.format)) issues.push('key-count');
  // The guide: each item states how many responses to select.
  if (two && !/\b(two|TWO)\b/.test(stem)) issues.push('count-not-stated');
  if (!/\?\s*(\(Select TWO\.?\))?\s*$/i.test(stem)) issues.push('no-question');
  if (!/\b(you|your|you're|you've)\b/i.test(stem)) issues.push('not-second-person');
  if (COMPANY_OPENING.test(stem)) issues.push('company-name');
  const len = (l) => String((q.options || {})[l] || '').length;
  const others = ['A', 'B', 'C', 'D'].filter((l) => !keys.includes(l));
  const longestKey = Math.max(...keys.map(len));
  const longestOther = Math.max(...others.map(len));
  if (longestOther && longestKey > longestOther * LONGEST_KEY_RATIO) issues.push('key-longest');
  return issues;
}

// Bank-level length tell: how often the (first) key is the strictly longest option. Chance is 25% for
// single-answer items; far below that means "skip the longest option" works as a trick.
function keyLongestShare(items) {
  const single = items.filter((q) => q.format === 'single' && (q.correct || []).length === 1);
  if (!single.length) return null;
  const longest = single.filter((q) => {
    const len = (l) => String((q.options || {})[l] || '').length;
    const k = q.correct[0];
    return ['A', 'B', 'C', 'D'].every((l) => l === k || len(l) < len(k));
  }).length;
  return longest / single.length;
}

// Cosmetic only: reported, but not a reason to reject or filter a question.
const SOFT_ISSUES = new Set();
const hardIssues = (q) => styleIssues(q).filter((i) => !SOFT_ISSUES.has(i));

module.exports = { styleIssues, hardIssues, keyLongestShare, SOFT_ISSUES, LONGEST_KEY_RATIO };
