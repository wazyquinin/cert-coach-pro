# Contributing & Content Authoring Guide

[← Back to README](../README.md)

Contributions covering curriculum accuracy updates, new Scenario Labs, UI refinements, or Android/Desktop bug fixes are welcome under the [MIT License](../LICENSE).

---

## Development Setup

```bash
git clone https://github.com/wazyquinin/claudecodecertificate.git
cd claudecodecertificate
npm install
npm start
```

For Android development, see [docs/ANDROID.md](ANDROID.md).

---

## Automated Quality Gates

Always run these verification checks before committing changes:

### 1. Study Content Integrity (All 5 Exams · 139 Lessons)
```bash
node scripts/check-study.js
```
Validates that every task statement in `data/exams.json` has a matching lesson, 5-step study block (`plain`, `analogy`, `diagram`, `sections`, `misconceptions`, `scenario`, `example`, `labs`, `checks`, `quiz`), valid diagram keys, non-empty answer keys, and valid C#/TypeScript/Python syntax structures where provided.

### 2. Question Bank Style & Cleanliness Audit
```bash
node scripts/audit-bank.js data/default-bank.json
```
Checks question files against the rules in [`src/bank-style.js`](../src/bank-style.js):
- `key-count`: `correct.length` matches `single` (`1`) or `select_two` (`2`).
- `count-not-stated`: `select_two` stems explicitly tell the candidate to choose two.
- `no-question`: stems end cleanly with a question mark/prompt.
- `not-second-person`: written directly to `"you"` / `"your"`.
- `company-name`: avoids invented fictional company names in scenario stems.
- `key-longest`: ensures the correct answer is not noticeably longer than distractors.

> **Important repository policy:** `data/default-bank.json` stays clean with `0` pre-seeded questions. Do not commit copyrighted or scraped exam dumps.

### 3. JavaScript Syntax & Native Android Tests
```bash
node -e "const vm=require('vm'),fs=require('fs'),path=require('path'); for(const d of ['src','src/renderer','mobile']){for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.js')||x.endsWith('.cjs'))){new vm.Script(fs.readFileSync(path.join(d,f),'utf8'),{filename:path.join(d,f)});}} console.log('JS_SYNTAX_OK');"
cd mobile/android && ./gradlew testDebugUnitTest assembleDebug
```

---

## Editing Curriculum Files

- **`CCAR-F`**: Edit `data/learn.json`, `data/exam.json`, and `data/study/d1..d5.json`.
- **`CCAO-F`, `CCDV-F`, `CCDV-P`, `CCAR-P`**: Edit `data/curricula/<EXAM_ID>/meta.json` and `d1..dN.json`.

### Diagram Schema Reference
All lessons support three structured visual diagram types rendered identically on Electron Desktop and Jetpack Compose Android:
1. **`hub`**: `{ type: "hub", title, center: { label, note, kind }, spokes: [{ label, note, kind }] }`
2. **`flow`**: `{ type: "flow", title, steps: [{ label, note, kind }], loop?: { from, to, label } }`
3. **`compare`**: `{ type: "compare", title, left: { title, tone, items }, right: { title, tone, items } }`

---

## Regenerating App Icons (Desktop)

Icon artwork originates from `scripts/icon-svg.js`:

```bash
node scripts/icon-svg.js build/icon.svg
npx electron scripts/icon-render.js "$PWD/build/icon.svg" "$PWD/build"
```

---

## Pull Request Checklist
1. `node scripts/check-study.js` exits `0` (`ALL OK: 139 total lessons verified with 0 errors.`).
2. `node scripts/audit-bank.js data/default-bank.json` exits `0` (`0 questions`, `0 flagged`).
3. If `mobile/` or `data/` changed, `cd mobile/android && ./gradlew testDebugUnitTest assembleDebug` passes cleanly.
4. Keep `README.md` and `docs/*.md` updated if CLI flags, file schemas, or exam metadata change.
