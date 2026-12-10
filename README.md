<div align="center">

<img src="src/assets/icon.svg" width="112" alt="Cert Coach Pro logo" />

# Cert Coach Pro

**Independent, offline-first desktop, native Android & web study companion across all five Claude certification tracks.**

> **Independent & Unofficial Study Companion:** *Cert Coach Pro* is not affiliated with, endorsed by, sponsored by, or certified by **Anthropic, PBC**. `"Claude"` and `"Anthropic"` are trademarks of Anthropic, PBC. All lessons, scenario labs, flashcards, and practice questions are independently authored educational content.

[![Version](https://img.shields.io/badge/version-2.4.0-C15F3C?style=for-the-badge)](CHANGELOG.md)
[![Live Web App](https://img.shields.io/badge/Website_%26_Web_App-Live-297A4B?style=for-the-badge)](https://wazyquinin.github.io/cert-coach-pro/)
[![Certifications](https://img.shields.io/badge/certifications-5_tracks-D97757?style=for-the-badge)](data/exams.json)
[![Curriculum](https://img.shields.io/badge/curriculum-139_lessons_%C2%B7_864_items-3C6E58?style=for-the-badge)](docs/STUDY_GUIDE.md)
[![License](https://img.shields.io/badge/license-MIT-5A5A52?style=for-the-badge)](LICENSE)

[![Electron](https://img.shields.io/badge/Desktop-Electron_44-47848F?style=flat-square&logo=electron&logoColor=white)](docs/ARCHITECTURE.md)
[![Kotlin](https://img.shields.io/badge/Android-Kotlin_2.4-7F52FF?style=flat-square&logo=kotlin&logoColor=white)](docs/ANDROID.md)
[![Jetpack Compose](https://img.shields.io/badge/UI-Jetpack_Compose_M3-4285F4?style=flat-square&logo=jetpackcompose&logoColor=white)](docs/ANDROID.md)
[![Claude API](https://img.shields.io/badge/Claude_API-Optional-D97757?style=flat-square&logo=anthropic&logoColor=white)](docs/ARCHITECTURE.md#prompt-caching--batch-api-economics)

![Windows](https://img.shields.io/badge/Windows-0078D4?style=flat-square&logo=windows&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-000000?style=flat-square&logo=apple&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-FCC624?style=flat-square&logo=linux&logoColor=black)
![Android](https://img.shields.io/badge/Android-3DDC84?style=flat-square&logo=android&logoColor=white)

[Live Website](https://wazyquinin.github.io/cert-coach-pro/) · [Web Study App](https://wazyquinin.github.io/cert-coach-pro/app/) · [Downloads](#-downloads-and-quick-start) · [Certifications](#-supported-certifications) · [Listen Mode](#-key-capabilities) · [Docs](#-documentation)

<br />

<img src="docs/screenshots/home.png" width="880" alt="Cert Coach Pro desktop Home dashboard showing readiness gauge, study path, domain progress, and recent sessions" />

</div>

---

## 🎯 Supported Certifications

All five Anthropic Claude certification tracks are ordered from **easiest (Tier 1)** to **toughest (Tier 5)** in the exam switcher and settings. Each certification maintains isolated progress, domain weights, lesson curricula, flashcards, question banks, and saved exam states.

| Tier | Code | Certification | Audience Focus | Domains | Lessons | Quiz + Lab Items | Official Exam Format | Fee |
|:---:|---|---|---|---|---:|---:|---|---:|
| **Tier 1** | `CCAO-F` | **Associate – Foundations** | Business, ops, HR, PM & non-code productivity | 6 | 21 | 126 | 70 items (60 scored) · 120 min | `$99` |
| **Tier 2** | `CCDV-F` | **Developer – Foundations** | Core APIs, tool use, SDKs & app workflows | 8 | 24 | 144 | 70 items (60 scored) · 120 min | `$125` |
| **Tier 3** | `CCAR-F` | **Architect – Foundations** | Multi-agent orchestration, MCP & Claude Code | 5 | 30 | 210 | 60 items · 120 min | `$125` |
| **Tier 4** | `CCDV-P` | **Developer – Professional** | Production reliability, evals, security & SRE | 8 | 25 | 150 | 70 items (60 scored) · 120 min | `$175` |
| **Tier 5** | `CCAR-P` | **Architect – Professional** | Enterprise systems, governance & scale design | 7 | 39 | 234 | 70 items (60 scored) · 120 min | `$175` |
| **Total** | **5 Exams** | **Full Catalog** | **Foundations through Enterprise Architecture** | **34** | **139** | **864** | **Passing scaled score: 720 / 1,000** | — |

> **Seamless upgrades:** *Cert Coach Pro* preserves your Android package ID (`io.github.wazyquinin.claudecertcoach`) and automatically migrates desktop settings/data from earlier `Claude Cert Coach Pro` installations.

---

## ✨ Key Capabilities

<table>
<tr>
<td width="50%" valign="top">

### 📖 139 Guided 5-Step Lessons
One comprehensive lesson per official task statement across all 5 exams:
1. **Learn** — Plain-English explanation, mental model, visual architecture diagrams (`hub`, `flow`, `compare`), deep dives, *Myths vs. Facts*, and a real-world story.
2. **Example** — Annotated **Python, C#, and TypeScript** snippets (or workplace prompts for `CCAO-F`).
3. **Playground** — **308 Scenario Labs** with option-by-option mock execution traces and architectural takeaways.
4. **Revise** — Core decision rules, exam traps, quick-recall checks, confusion flags, and personal notes.
5. **Quiz** — **556 Lesson Quiz** questions with instant scoring.

</td>
<td width="50%" valign="top">

### ⏱️ Pearson VUE / OnVUE Mock Exam & Adaptive Train
- **100% Offline Out of the Box:** Practise immediately with **864** built-in curriculum quiz & scenario lab items, or import custom shared banks (`data/default-bank.json` ships clean with 0 pre-seeded bank items).
- **Authentic Pearson VUE / OnVUE Exam Mode (`v2.4.0`):** Chrome-less full-screen locked shell, Pre-Exam Candidate Check-In gate before the **120-minute** timer starts, contiguous Case-Study / Split-Pane Scenario Briefs, Radio (`○`) vs. Checkbox (`☐`) controls with `Incomplete (1/2)` warnings, Digital Whiteboard (`W`), Stem Text Highlighter (`H`), distractor strikethrough (`Shift+A–D`), Hide Timer toggle, Pause Curtain, and 3 Contrast Schemes (`Standard Light`, `White on Black`, `Yellow on Black`).
- **Psychometric Scoring & Adaptive Training:** 70-item tracks sample `60 scored + 10 unscored pretest` items (`CCAR-F` scores all `60`), producing a **`100–1,000` Candidate Score Report** (`720` pass gauge). Includes adaptive quick drills (`5`), quizzes (`10`), weakest-area focus, mini mocks (`20`), Leitner **Rule Drill**, **Flashcards**, and **48-Hour Cram Sheet**.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📱 100% Native Kotlin & Jetpack Compose Android
Rebuilt from the ground up with **Kotlin 2.4**, **Jetpack Compose**, and **Material 3** — no WebView wrapper. Runs completely offline with full feature parity across all 5 exams, interactive diagrams, labs, flashcards, cram share sheet, timed exam simulation, and Storage Access Framework JSON import/export.

</td>
<td width="50%" valign="top">

### 🎧 Offline Listen Mode (Conversational Audio Tutor) & Browser App
- **Native Android & Desktop Audio Tutor:** Tap **Listen** inside any lesson or **Cram Sheet** to hear conversational audio walkthroughs (`SpeechClean` converts tables and identifiers like `stop_reason` / `CLAUDE.md` into clear English; Android uses local neural TTS, Desktop supports 1-click **Piper ONNX Neural TTS**).
- **Live GitHub Pages Web App:** Launch **[Cert Coach Pro Web](https://wazyquinin.github.io/cert-coach-pro/app/)** directly in any browser with all 139 lessons, 864 offline items, and Listen Mode.
- **Cross-Device Sync & Optional Claude API:** Private GitHub Gist three-way merge plus optional Anthropic Batch API on desktop.

</td>
</tr>
</table>

<div align="center">
<img src="docs/screenshots/exam-pearson.png" width="99%" alt="Cert Coach Pro v2.4.0 Pearson VUE / OnVUE split-pane Mock Exam Simulator" />
<img src="docs/screenshots/learn.png" width="49%" alt="Desktop Learn workspace showing 5-step guided lesson, Listen Mode, and sidebar" />
<img src="docs/screenshots/progress-dark.png" width="49%" alt="Desktop Progress screen in Dark Atelier theme with 4-pillar readiness checklist" />
<img src="docs/screenshots/bank-dark.png" width="49%" alt="Desktop Bank browser in Dark Atelier theme" />
<img src="docs/screenshots/phone-home.png" width="24%" alt="Native Kotlin Android Home screen with readiness gauge and domain progress" />
<img src="docs/screenshots/phone-learn.png" width="24%" alt="Native Kotlin Android Learn 5-step lesson screen" />
<img src="docs/screenshots/phone-listen.png" width="24%" alt="Native Kotlin Android Offline Listen Mode active with docked mini bar" />
</div>

---

## 🚀 Downloads and Quick Start

### Option A: Prebuilt Releases (`v2.4.0`) & Live Web App

- 🌐 **Use in Browser (Zero Install):** **[wazyquinin.github.io/cert-coach-pro](https://wazyquinin.github.io/cert-coach-pro/)** (Landing site, full Windows/macOS/Linux install guide & **[Live Web App](https://wazyquinin.github.io/cert-coach-pro/app/)**)
- 📦 **Download Desktop & Android Installers** from **[GitHub Releases](https://github.com/wazyquinin/cert-coach-pro/releases/latest)**:

| Platform | Release Asset | Installation |
|---|---|---|
| ![Windows](https://img.shields.io/badge/-Windows-0078D4?style=flat-square&logo=windows&logoColor=white) **Windows 10/11 (x64)** | `CertCoachPro-Setup-2.4.0-x64.exe` | Run the NSIS installer (if SmartScreen prompts, choose **More info → Run anyway**). |
| ![macOS](https://img.shields.io/badge/-macOS-000000?style=flat-square&logo=apple&logoColor=white) **macOS (M1–M4 / Intel)** | `CertCoachPro-2.4.0-mac-arm64.dmg`<br/>`CertCoachPro-2.4.0-mac-x64.dmg` | Drag **Cert Coach Pro.app** to **Applications**; run `xattr -cr "/Applications/Cert Coach Pro.app"` or confirm via **Privacy & Security → Open Anyway**. |
| ![Linux](https://img.shields.io/badge/-Linux-FCC624?style=flat-square&logo=linux&logoColor=black) **Linux x64** | `CertCoachPro-2.4.0-x86_64.AppImage` | `chmod +x CertCoachPro-2.4.0-x86_64.AppImage && ./CertCoachPro-2.4.0-x86_64.AppImage` |
| ![Android](https://img.shields.io/badge/-Android-3DDC84?style=flat-square&logo=android&logoColor=white) **Android 8.0+** | `CertCoachPro-2.4.0.apk` | Open on phone and allow *Install unknown apps*. Upgrades cleanly in place over `v2.2.x` / `v2.3.x` (`io.github.wazyquinin.claudecertcoach`). |

### Option B: Run Desktop From Source

> **Requires:** [Node.js](https://nodejs.org/) 18 or newer.

```bash
git clone https://github.com/wazyquinin/cert-coach-pro.git
cd cert-coach-pro
npm install
npm start
```

Everything works offline with zero API configuration. To enable optional live Claude features on desktop, open **Settings → Claude connection**, paste your Anthropic API key, click **Load models**, pick a model, and click **Save**:

| Model Tier | Recommended Usage |
|---|---|
| **Opus** | Best accuracy on complex multi-domain exam blueprints and nuanced distractors. |
| **Sonnet** | Balanced speed and cost for daily drills and lesson follow-ups. |
| **Haiku** | Not recommended for full exam-style item generation. |

---

## 📦 Build Desktop Installers

Desktop installers are packaged with [electron-builder](https://www.electron.build/) into `dist/`. Build each target on its native OS:

| Platform | Command | Output Artifact |
|---|---|---|
| Windows (NSIS) | `npm run dist:win` | `dist/Cert Coach Pro Setup 2.4.0.exe` |
| macOS (DMG) | `npm run dist:mac` | `dist/Cert Coach Pro-2.4.0.dmg` |
| Linux (AppImage) | `npm run dist -- --linux AppImage` | `dist/Cert Coach Pro-2.4.0.AppImage` |

---

## 📱 Native Android App

The Android companion ([`mobile/android/`](mobile/android/)) is a **100% native Kotlin 2.4 & Jetpack Compose (Material 3)** application compiled directly against the shared `data/` curriculum without any WebView wrapper. See **[docs/ANDROID.md](docs/ANDROID.md)** for full engineering details.

**Requirements:**
- **JDK 21** (AGP 9.5 requires Java 17–21; newer JDKs such as 25 are unsupported).
- **Node.js 18+** (executed automatically during Gradle `preBuild` via `mobile/bundle-data.cjs` to bundle `data/` into `assets/ccc_bundle.json`).
- **Android SDK** (`compileSdk 37`, `minSdk 26`, `targetSdk 36`).

```bash
cd mobile/android
JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=$HOME/Android/Sdk ./gradlew testDebugUnitTest assembleDebug
```

Outputs:
- APK: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`
- Unit Test Report: `mobile/android/app/build/test-results/testDebugUnitTest/`

---

## 🔄 Sync Between Devices

Desktop Electron and Native Android share an identical **three-way merge protocol** through one secret gist (`claude-cert-coach-sync.json`) on your own GitHub account:

```mermaid
flowchart LR
    D["Shared data/<br/>(5 Exams · 139 Lessons)"] --> E["Desktop Electron App<br/>(src/)"]
    D --> A["Native Kotlin Android<br/>(mobile/)"]
    E <-- "3-way merge<br/>claude-cert-coach-sync.json" --> G[("Secret GitHub Gist<br/>gist OAuth scope only")]
    A <-- "3-way merge<br/>claude-cert-coach-sync.json" --> G
    style D fill:#F3F1EA,stroke:#66645E,color:#181816
    style G fill:#C15F3C,stroke:#8E3F23,color:#FFFFFF
    style E fill:#FAF9F5,stroke:#C15F3C,color:#181816
    style A fill:#FAF9F5,stroke:#C15F3C,color:#181816
```

1. Open **Settings → Sync** and choose **Connect GitHub Account**.
2. Copy the displayed 8-character Device Flow code and authorize it at `github.com/login/device`.
3. Repeat on your second device using the same GitHub account.

| Synced Across Devices | Kept Strictly Local Per Device |
|---|---|
| Lessons read, step checkpoints, quiz & lab scores | Anthropic API key (`safeStorage` OS keychain on desktop) |
| Flashcards, spaced-repetition drill boxes & hands-on checks | GitHub OAuth token |
| Lesson flags, personal notes, saved questions & exam date | UI preferences (theme, UI scale, font, code language) |
| Practice history, answered log & custom question banks | In-progress paused exam timers & API spend counters |

---

## 📚 Documentation

| Document | Audience | Contents |
|---|---|---|
| **[Architecture & Internals](docs/ARCHITECTURE.md)** | Engineers & Reviewers | Electron IPC boundaries, Native Android MVVM/Compose architecture, prompt caching, Batch API & security invariants |
| **[Learner & Exam Study Guide](docs/STUDY_GUIDE.md)** | Exam Candidates | Choosing among all 5 certifications, 5-stage study plan, adaptive difficulty, readiness scoring & keyboard shortcuts |
| **[Native Android Engineering](docs/ANDROID.md)** | Android Developers | Kotlin/Compose stack, `bundle-data.cjs` build integration, unit test suite, `adb` sideloading & SAF file schemas |
| **[Sync & Data Reference](docs/SYNC_AND_DATA.md)** | Power Users & Integrators | Storage paths, `SYNC_STORE` key specs, 3-way merge rules, and portable JSON schemas for banks & backups |
| **[Contributing & Content Guide](docs/CONTRIBUTING.md)** | Contributors | Adding curriculum lessons/diagrams, enforcing `src/bank-style.js` rules, running audits & release checklists |
| **[Changelog](CHANGELOG.md)** | Everyone | Release history across `v2.4.0`, `v2.3.2`, `v2.3.1`, `v2.3.0`, `v2.2.x`, `v2.1.0`, and `v2.0.0` |

---

## 🔐 Where Data Lives

| Platform | Location | Sensitive Credentials |
|---|---|---|
| **Windows** | `%APPDATA%\Cert Coach Pro` | Encrypted via Windows DPAPI (`safeStorage`) |
| **macOS** | `~/Library/Application Support/Cert Coach Pro` | Encrypted via macOS Keychain (`safeStorage`) |
| **Linux** | `~/.config/Cert Coach Pro` | Encrypted via OS Secret Service (`safeStorage`) |
| **Android** | Internal app `filesDir` (`io.github.wazyquinin.claudecertcoach`) | Private sandboxed app storage |

---

## 🗂️ Project Structure

```text
src/
├── main.js                          Electron main process: IPC, OS keychain, Anthropic SDK, Batch API, GitHub sync
├── preload.js                       Context-isolated bridge exposing window.api & TTS hooks
├── tts-engine.js                    Offline Piper ONNX neural voice manager & OS speech fallback
├── bank-style.js                    Official item-style rules shared with audit scripts
├── assets/                          Window & topbar brand icons
└── renderer/                        Atelier Desktop UI (exam.js Pearson VUE simulator + listen.js Audio Tutor)
website/                             GitHub Pages landing page (index.html, site.css) + browser adapter (web-api.js)
data/
├── exams.json                       Metadata, domain weights, and tasks for all 5 certifications
├── learn.json & exam.json           CCAR-F guided lessons, glossary, primer & policies
├── study/d1..d5.json                CCAR-F deep study content, diagrams, Scenario Labs & quizzes
├── curricula/<ID>/                  CCAO-F, CCDV-F, CCDV-P, CCAR-P meta.json & per-domain lesson packs
└── default-bank.json                Clean custom bank template (0 pre-seeded items)
mobile/
├── bundle-data.cjs                  Generates native app asset bundle (ccc_bundle.json) from data/
└── android/                         100% Native Kotlin 2.4 + Jetpack Compose (Material 3) Gradle project
    └── app/src/
        ├── main/java/io/github/wazyquinin/claudecertcoach/
        │   ├── audio/               AudioTutorEngine.kt & AudioTutorManager.kt (offline neural TTS)
        │   ├── model/Models.kt              Kotlinx.serialization models for exams, curricula & sync
        │   ├── domain/ExamEngine.kt         Apportionment, scoring, adaptive batches, drill, search & validation
        │   ├── data/StudyRepository.kt      Desktop-compatible persistence, JSON banks & backups
        │   ├── sync/GitHubSyncManager.kt    Native HttpsURLConnection Device Flow & 3-way Gist merge
        │   ├── viewmodel/CoachViewModel.kt  Reactive state & coroutine exam clock
        │   ├── ui/theme & ui/components/    Atelier color system, markdown/diagram renderers & chrome
        │   ├── ui/screens/                  Home, Learn, Train, Practice, ExamSim, Bank, Progress, Settings
        │   └── MainActivity.kt              SplashScreen, edge-to-edge host, SAF launchers & BackHandler
        └── test/java/.../NativeAppVerificationTest.kt   JVM unit tests over full bundled curriculum
prompts/                             Exam agent system prompts & certification blueprints (CCAO-F..CCAR-P)
scripts/                             Validation & build tooling (check-study.js, audit-bank.js, build-website.cjs)
docs/                                Engineering & user guides + docs/screenshots/
```

---

<div align="center">

Made by **Wasim Latheef Ahamed** · [MIT License](LICENSE)

<sub>Independent & Unofficial Study Companion: Not affiliated with, endorsed by, sponsored by, or certified by Anthropic, PBC. "Claude" and "Anthropic" are trademarks of Anthropic, PBC.</sub>

</div>
