// Real-exam style checks for bank questions, shared by generation (main.js) and scripts/audit-bank.js.
// The official guide's sample items (CCA-F Exam Guide v0.1): one correct answer and three distractors,
// a second-person stem ("Your agent…", "You want to…") with no invented company names, ending in a
// question, and four options of similar length, the key not given away by being the longest.

const LONGEST_KEY_RATIO = 1.15; // key may be at most 15% longer than the longest distractor

// Opens like "At Kestrel Freight," or "Halvern Logistics' agent…" (Claude/Anthropic product names are fine).
const COMPANY_OPENING = /^(?:(?:At|In|For) [A-Z][\w&'-]*(?:\s[A-Z][\w&'-]*)*,|(?!Claude\b|Anthropic\b)[A-Z][\w&-]*(?:\s[A-Z][\w&-]*)*'s?\s)/;

// Returns a list of style problems (empty when the question looks like a real exam item).
function styleIssues(q) {
  const issues = [];
  const stem = String(q.question || '').trim();
  const keys = q.correct || [];
  if (q.format !== 'single' || keys.length !== 1) issues.push('multi-answer');
  if (!/\?\s*$/.test(stem)) issues.push('no-question');
  if (!/\b(you|your|you're|you've)\b/i.test(stem)) issues.push('not-second-person');
  if (COMPANY_OPENING.test(stem)) issues.push('company-name');
  const len = (l) => String((q.options || {})[l] || '').length;
  const others = ['A', 'B', 'C', 'D'].filter((l) => !keys.includes(l));
  const longestKey = Math.max(...keys.map(len));
  const longestOther = Math.max(...others.map(len));
  if (longestOther && longestKey > longestOther * LONGEST_KEY_RATIO) issues.push('key-longest');
  return issues;
}

// Cosmetic only: reported, but not a reason to reject or filter a question.
const SOFT_ISSUES = new Set();
const hardIssues = (q) => styleIssues(q).filter((i) => !SOFT_ISSUES.has(i));

module.exports = { styleIssues, hardIssues, SOFT_ISSUES, LONGEST_KEY_RATIO };
