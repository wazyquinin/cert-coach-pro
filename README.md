<div align="center">

<img src="src/assets/icon.svg" width="112" alt="Claude Cert Coach Pro logo" />

# Claude Cert Coach Pro

**Study, practise and track your way to the Claude certification exams. Offline first, on desktop and Android.**

[![Version](https://img.shields.io/badge/version-2.1.0-C15F3C?style=for-the-badge)](package.json)
[![Exams](https://img.shields.io/badge/exams-5_certifications-D97757?style=for-the-badge)](data/exams.json)
[![License](https://img.shields.io/badge/license-MIT-5A5A52?style=for-the-badge)](LICENSE)

[![Electron](https://img.shields.io/badge/Electron-44-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?style=flat-square&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![Claude API](https://img.shields.io/badge/Claude_API-optional-D97757?style=flat-square&logo=anthropic&logoColor=white)](https://docs.claude.com/)
![Windows](https://img.shields.io/badge/Windows-0078D4?style=flat-square&logo=windows&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-000000?style=flat-square&logo=apple&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-FCC624?style=flat-square&logo=linux&logoColor=black)
![Android](https://img.shields.io/badge/Android-3DDC84?style=flat-square&logo=android&logoColor=white)

[Download](https://github.com/wazyquinin/claudecodecertificate/releases/latest) · [Features](#-features) · [Quick start](#-quick-start) · [Installers](#-build-installers) · [Android](#-android-app) · [Sync](#-sync-between-devices) · [Docs](#-in-depth)

<br />

<img src="docs/screenshots/home.png" width="860" alt="Home: readiness gauge, study path and recent sessions" />

</div>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🎯 Train
Quick drills, baseline diagnostics, quizzes, and mock exams **100% offline out of the box** using 864 curriculum quiz & scenario lab items — or from your custom **question bank** (generated in bulk at 50% off with the Batch API or imported from a shared bank file) or live with Claude. Includes distractor strikethrough, adaptive level (1–5), spaced repetition, and a *recommended next session*.

</td>
<td width="50%" valign="top">

### 📖 Learn
**139 guided lessons across all 5 certifications** (ordered easiest → toughest: `CCAO-F`, `CCDV-F`, `CCAR-F`, `CCDV-P`, `CCAR-P`), one per task statement. Each has five steps: Learn, Example (Python / C# / TypeScript for technical tracks; workplace workflows for `CCAO-F`), Playground, Revise and Quiz, plus a rule drill, active-recall flashcards, an exam cram sheet, hands-on exercises, a glossary and printable cheat sheets.

</td>
</tr>
<tr>
<td valign="top">

### ⏱️ Exam simulation
**60–70 questions in 120 minutes** matching each exam's official item count, scored/unscored structure and domain weights, with option strikethrough, real-time pacing, clock-freezing pause mode, flags, palette/review filtering, and one-click missed-item remediation.

</td>
<td valign="top">

### 📊 Progress
A 4-pillar exam readiness checklist (lessons, labs, flashcards & traps, timed pace), weighted domain readiness gauge, weakest task statements, streaks, charts, and task heatmap.

</td>
</tr>
<tr>
<td valign="top">

### 🔄 Sync
Keeps progress, answers, notes and generated content the same on your **computer and phone**, through a private gist on your own GitHub account.

</td>
<td valign="top">

### ✨ Live with Claude *(optional)*
Add an API key for fresh questions, bank generation with the **Batch API** (50% cheaper), *Ask Claude about this*, generated lessons and the certification fit evaluator.

</td>
</tr>
</table>

> **Runs next to v1.** Pro has its own name, app ID and data folder, so it installs alongside the original *Claude Cert Coach* without touching its data.

**Exams (ordered easiest → toughest):** All 5 certifications include full 5-step interactive curricula, interactive scenario labs, rule drills, glossaries, hands-on exercises and printable cheat sheets: Associate – Foundations (`CCAO-F`, Tier 1 · 21 lessons), Developer – Foundations (`CCDV-F`, Tier 2 · 24 lessons), Architect – Foundations (`CCAR-F`, Tier 3 · 30 lessons), Developer – Professional (`CCDV-P`, Tier 4 · 25 lessons), and Architect – Professional (`CCAR-P`, Tier 5 · 39 lessons). Each exam keeps its own progress. Switch between them from the top bar or **Settings → Exam**.

<div align="center">
<img src="docs/screenshots/learn.png" width="49%" alt="Learn: a guided lesson" />
<img src="docs/screenshots/progress-dark.png" width="49%" alt="Progress in dark mode" />
<img src="docs/screenshots/bank-dark.png" width="49%" alt="Bank browser in dark mode" />
<img src="docs/screenshots/phone-home.png" width="24%" alt="Android: Home" />
<img src="docs/screenshots/phone-learn.png" width="24%" alt="Android: Learn drawer" />
</div>

---

## 🚀 Quick start

> **Prebuilt downloads:** Grab the latest Android APK (`ClaudeCertCoachPro-2.1.0.apk`) or Linux AppImage (`ClaudeCertCoachPro-2.1.0-x86_64.AppImage`) from [GitHub Releases](https://github.com/wazyquinin/claudecodecertificate/releases/latest). To run or build from source instead, follow the steps below.

> **Requires** [Node.js](https://nodejs.org/) 18 or newer.

```bash
git clone https://github.com/wazyquinin/claudecodecertificate.git
cd claudecodecertificate
npm install
npm start
```

The app works **fully offline with no API key**. To use the live features, open **Settings → Claude connection**, paste your Anthropic API key, click **Load models**, pick a model and click **Save**.

| Model  | Use for |
|--------|---------|
| **Opus**   | Recommended. It follows the long exam rule set most reliably and writes the hardest fair distractors. |
| **Sonnet** | Faster and cheaper. Good for daily drills. |
| **Haiku**  | Not recommended for question generation. |

---

## 📦 Build installers

The installers are built with [electron-builder](https://www.electron.build/) and written to `dist/`. Build each one **on its own OS**.

| Platform | Command | Output |
|---|---|---|
| ![Windows](https://img.shields.io/badge/-Windows-0078D4?style=flat-square&logo=windows&logoColor=white) | `npm run dist:win` | `dist/Claude Cert Coach Pro Setup 2.1.0.exe` (NSIS installer) |
| ![macOS](https://img.shields.io/badge/-macOS-000000?style=flat-square&logo=apple&logoColor=white) | `npm run dist:mac` | `dist/Claude Cert Coach Pro-2.1.0.dmg` |
| ![Linux](https://img.shields.io/badge/-Linux-FCC624?style=flat-square&logo=linux&logoColor=black) | `npm run dist -- --linux AppImage` | `dist/Claude Cert Coach Pro-2.1.0.AppImage` |
| ![Android](https://img.shields.io/badge/-Android-3DDC84?style=flat-square&logo=android&logoColor=white) | see [Android app](#-android-app) | `mobile/android/app/build/outputs/apk/debug/app-debug.apk` |

```bash
npm install          # once
npm run dist -- --linux AppImage   # or: npm run dist:win / npm run dist:mac
```

- Every installer bundles `src/`, `prompts/` and `data/`, so it ships with the built-in question bank and lessons.
- **Linux:** make the AppImage executable, then run it: `chmod +x "dist/Claude Cert Coach Pro-2.1.0.AppImage"`.
- **Windows and macOS** builds are not code-signed. Windows SmartScreen shows *More info → Run anyway*. On macOS, right-click the app → **Open** the first time.

<details>
<summary><b>App icon</b></summary>

The icon source is `build/icon.svg`. To change it, edit `scripts/icon-svg.js` and regenerate:

```bash
node scripts/icon-svg.js build/icon.svg
npx electron scripts/icon-render.js "$PWD/build/icon.svg" "$PWD/build"
```

This writes `build/icon.png` (1024 px) and `build/icon.ico` (16–256 px), which electron-builder uses for the installers. Next:
- Copy `build/icon.svg` to `src/assets/icon.svg` (the top-bar icon).
- Save a 256 px PNG as `src/assets/icon.png` (the window icon).

Run the commands from a normal terminal. In VS Code's terminal, clear `ELECTRON_RUN_AS_NODE` first.

</details>

---

## 📱 Android app

The Android app is the same app packaged with [Capacitor](https://capacitorjs.com/). It works **offline only**: all 5 certifications, all 139 guided lessons, Scenario Labs, Rule drill, Flashcards, Exam cram sheet, Exam simulation, Bank import/export, Backup/restore, theme/scale controls, Progress, and GitHub Sync all work, while live Claude API generation stays on the desktop.

**Requirements:**
- JDK 21 (Newer JDKs, such as 25, don't work with the Android Gradle plugin).
- The Android SDK, with `ANDROID_HOME` set (usually `~/Android/Sdk`).

```bash
cd mobile
npm ci
JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=$HOME/Android/Sdk npm run build
```

`npm run build` does three things:
1. `build-web.cjs` copies the desktop UI into `mobile/www`, bundles all 5 certifications, exams, and 139 lessons with per-exam metadata, converts dark theme tokens, and adds the phone layout (`mobile.css`), offline `window.api` (`mobile-api.js`), lesson drawer, and Android back-gesture navigation (`mobile-learn.js`).
2. `cap sync android` copies `mobile/www` into `mobile/android/app/src/main/assets/public`.
3. `gradlew assembleDebug` builds `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

**Install:** copy the APK to the phone (USB, a cloud drive, or `tailscale file cp`) and open it. Allow *Install unknown apps* for your file manager when Android asks. Installing a newer APK over the old one keeps your data.

> The APK is debug-signed, which is fine for sideloading to yourself and your team. A Play Store release would need a release keystore.

---

## 🔄 Sync between devices

Sync keeps the desktop app and the Android app in step through **one secret gist on your own GitHub account**.

```mermaid
flowchart LR
    A["🖥️ Desktop app"] <-- "three-way merge" --> G[("🔒 Secret gist<br/>claude-cert-coach-sync.json")]
    P["📱 Android app"] <-- "three-way merge" --> G
    style G fill:#D97757,stroke:#B9532F,color:#fff
    style A fill:#F0EEE6,stroke:#B9532F,color:#141413
    style P fill:#F0EEE6,stroke:#B9532F,color:#141413
```

**Connect:**
1. Go to **Settings → Sync → Connect GitHub**.
2. The app shows a code, copies it, and opens `github.com/login/device`.
3. Paste the code and approve. Do the same on each device.

| Synced ✅ | Never synced ❌ |
|---|---|
| Session history and every answered question | Your Anthropic API key |
| Questions and lessons generated with your key | Settings (model, theme, prices) |
| Lessons read, flags, notes, quiz and lab scores | An unfinished exam or session |
| Rule-drill cards, hands-on ticks, exam date, daily goal | Cost tracking |

- **When:** on start, when you return to the app, when you leave it, every minute, and when you tap **Sync now**.
- **How changes merge:** each device compares its data with the last synced copy, so deletions carry over too. For example, *Reset history* on one device clears it on the other. If the same item changed on both devices, the newer one wins.
- **Applying changes:** when a sync brings in changes, the app reloads and stays on the screen you were on. It waits while you're in a session, an exam, a quiz or typing.
- **Security:** the token has the `gist` scope only. On desktop it's stored encrypted with the OS keychain; on Android it stays in the app's own storage. It is never written to the gist.
- **Teams:** each person signs in with their own GitHub account and gets their own private gist, so nobody sees anyone else's data. To share generated questions, use **Bank → Export** and **Import**.

---

## 📚 In depth

<details>
<summary><b>🎯 Train: sessions, adaptive level and readiness</b></summary>

<br />

Build a session in three steps:
1. **Type:** Quick drill 5, Quiz 10, Mock exam 20 or Exam simulation.
2. **What to train:** all domains, one domain, one scenario, your weak areas or review mistakes.
3. **Difficulty:** Adaptive, Mixed, Exam-level, Expert or Diabolical.

**Right or wrong, instantly.** After each answer the app shows ✓ / ✗, the correct letter and the time you took, read straight from the answer key, then the explanation.

**Adaptive level (1–5).** You start at Level 1 (real exam difficulty). The app checks your last 8 answers: 6 or more correct moves you up, 3 or fewer moves you down. The levels are Foundation, Developing, Proficient, Advanced and Master.

**Exam readiness gauge (0–100%).** For each domain it combines:
- your accuracy on the last 30 questions
- coverage: about 40 answers, split in exam proportions.

Domains are weighted like the exam, and the tick at 80% marks the exam-ready zone. It is a practice estimate, not a predicted exam score.

**Recommended next session.** One click trains whatever is holding your readiness back: a domain with too few answers, your weak task statements, your lowest domain, or a mock exam once you're in the exam-ready zone.

**Spaced repetition.** A missed bank question comes back **1, 3 and 7 days later** until you've answered it correctly at three reviews in a row.

**Resume.** An unfinished session is saved after every turn. If you close the app, a banner offers to resume or discard it.

</details>

<details>
<summary><b>⏱️ Exam simulation</b></summary>

<br />

**60–70 questions in 120 minutes** in the active exam's official item count and domain weights (for `CCAR-F`: 60 questions across 4 random scenarios in the 16 / 11 / 12 / 12 / 9 split; for the other four exams: 70 items, 60 scored). Questions show only their scenario, as on the exam.

- Move freely between questions, change answers, **cross out distractors** (right-click or <kbd>Shift+A–D</kbd>), **flag** for review, and **pause** (<kbd>P</kbd>) to freeze the timer.
- Keyboard: <kbd>A</kbd>–<kbd>D</kbd> to answer, <kbd>Shift+A</kbd>–<kbd>D</kbd> cross out, <kbd>F</kbd> flag, <kbd>R</kbd> review, <kbd>P</kbd> pause, <kbd>←</kbd> <kbd>→</kbd> move.
- **Review & submit** filters unanswered and flagged questions, highlighting unanswered items (which count as wrong).
- Live pacing indicator compares your progress against the official time budget (`On pace` / `ahead` / `behind`).
- **Results:** percent per domain, time used, filtered review (`All`, `Missed & skipped`, `Flagged`), 1-click **Drill missed**, and lesson links for every missed task statement.
- No scaled score is invented. The real exam reports 100–1,000 with a pass mark of 720.

</details>

<details>
<summary><b>📖 Learn tab</b></summary>

<br />

**139 lessons across all 5 certifications** (ordered easiest → toughest: `CCAO-F`: 21, `CCDV-F`: 24, `CCAR-F`: 30, `CCDV-P`: 25, `CCAR-P`: 39) — one per official task statement — plus a quick reference (one decision rule per task statement), a searchable glossary and official exam policies/scope.

**Each lesson has five steps:**
1. **📖 Learn:** plain words with an analogy, official guide outline, a diagram, a deep dive, *Myth vs fact* cards and a real-world story.
2. **💻 Example:** an annotated example in Python, C# or TypeScript (or workplace prompt/workflow examples for `CCAO-F`).
3. **🧪 Playground:** 2–3 exam-style scenario labs per lesson, with animated mock runs of each option.
4. **📝 Revise:** the decision rule, key points, common traps, an exam tip and quick-recall cards.
5. **🎯 Quiz:** 4 questions. 3 of 4 right marks the lesson read.

**More study tools:**
- **Study path:** *Next on your path* follows each exam's recommended domain order.
- **Mastery meter:** Basics → Exam-level → Expert → Diabolical. Get 75% right to unlock the next level.
- **⚡ Rule drill & 🃏 Active-recall flashcards:** spaced-repetition rule-drill traps plus self-test flashcards across decision rules, quick recall, and glossary terms.
- **🎯 Exam cram sheet:** a 48-hour final review grouping your flagged lessons, personal notes, weak traps, exam-day policies, and every decision rule.
- **📅 Exam date and daily plan:** a per-exam countdown and today's tasks.
- **🖨️ Printable study pack:** choose a compact 1-page rules sheet or the full cram pack including your personal notes and exam tips.
- **🔎 Search everything (`Ctrl+K`) & Quick exam switcher:** jump instantly to any lesson, rule, glossary term, question, or study action from the top bar.
- **🛠️ Hands-on exercises:** each guide's practical projects as checklists.

`CCAR-F` content lives in `data/learn.json`, `data/exam.json` and `data/study/d1–d5.json`; the other four curricula live in `data/curricula/<examId>/` (`meta.json` + `d*.json`). After editing study files, run `node scripts/check-study.js` to validate all 139 lessons.

</details>

<details>
<summary><b>🗃️ Offline question bank</b></summary>

<br />

- **Default bank:** `data/default-bank.json` starts empty (0 pre-banked questions). Out-of-the-box offline practice uses the **Curriculum pool** (quizzes & scenario labs across all 139 lessons), or you can generate your own bank with your API key or import one shared by a teammate.
- **Generate more with your key:** use the Batch API, which is 50% cheaper and usually returns within an hour. Choose 10–100 questions, a focus and a difficulty mix. The app checks running batches every minute and imports the results automatically.
- **Browse:** the **Bank** tab searches curriculum and custom questions, filters by source/domain/difficulty/result, lets you ★ Save questions for targeted review, and launches focused sessions.
- **Share & Backup:** **Export** writes a shareable bank file (`Import` supports single-exam and multi-exam exports). **Settings → Your data → Backup & restore** exports or restores a single portable JSON backup of all progress, notes, flashcards, saved questions, and banks across all 5 exams. To fold generated questions into the built-in bank, run `node scripts/build-default-bank.js`.
- **Question style:** `src/bank-style.js` enforces the guide's item style:
  - a second-person stem with no invented company names
  - Select TWO stated in the stem when it applies
  - options of similar length, so the key doesn't stand out.

  To check a bank file, run `node scripts/audit-bank.js <file>`.

</details>

<details>
<summary><b>💸 Cost and caching (live features)</b></summary>

<br />

- **Prompt caching:** the system prompt and any attached guides are cached for 1 hour, and the conversation so far is cached for 5 minutes. Earlier turns are billed at the cache-read rate.
- **One API call per question:** your answer and your next choice go to Claude in a single request.
- **Cost estimate:** the chat header shows the session's estimated cost, and each Progress entry shows what that session cost. Prices are prefilled per model; you can edit them in Settings.
- **Quality vs. cost:** in **Settings → Advanced** you set the effort level. Medium is the default.
- **Randomized sessions:** each session shuffles answer positions, the scenario order and the task-statement order, and uses a variety seed.

</details>

<details>
<summary><b>🧩 Editing the prompts</b></summary>

<br />

The system prompts are in `prompts/`. Edit them, then restart the app. The app appends an *App integration* section to each prompt (see `src/main.js`).

Keep user-facing text in `ask_user_input_v0.message`. On Claude Opus 5.5 and Sonnet 5.5, text written between tool calls comes back as thinking blocks, not visible text.

</details>

---

## 🔐 Where data lives

| | Location |
|---|---|
| Windows | `%APPDATA%\Claude Cert Coach Pro` |
| macOS | `~/Library/Application Support/Claude Cert Coach Pro` |
| Linux | `~/.config/Claude Cert Coach Pro` |
| Android | App storage (removed when you uninstall) |

- The API key is encrypted with the OS keychain when one is available.
- The key is sent only to `api.anthropic.com`, from the main process, so the UI never sees it.
- The GitHub sync token is stored the same way.

---

## 🗂️ Project structure

```text
src/main.js              Electron main: settings, key storage, Claude API calls, bank batches, sync transport
src/preload.js           Safe IPC bridge (window.api)
src/renderer/            UI: app.js (core), bank.js (offline bank), learn.js (Learn), exam.js (exam simulation),
                         insights.js (charts), browse.js (bank browser), sync.js (GitHub gist sync)
src/bank-style.js        Question-style rules shared by generation, scripts and the Android app
data/                    Exams, built-in bank, lessons and study material
prompts/                 System prompts
mobile/                  Android app: build-web.cjs, mobile-api.js (offline window.api), phone CSS and Capacitor project
build/                   Installer icons (SVG, PNG, ICO)
scripts/                 Icon generator, bank builder and audit, study checks
docs/screenshots/        README images
```

---

<div align="center">

Made by **Wasim Latheef Ahamed** · [MIT License](LICENSE)

<sub>Not affiliated with Anthropic. Practice questions are deliberately harder than the real exam.</sub>

</div>
