# System Architecture & Technical Internals

[← Back to README](../README.md)

This document explains how **Cert Coach Pro** (an independent, unofficial study companion) shares one canonical dataset across its Electron desktop application, native Kotlin/Jetpack Compose Android companion, and GitHub Pages Web App while preserving offline autonomy, clean process isolation, and cross-device sync compatibility.

---

## High-Level System Topology

```mermaid
flowchart TB
    subgraph Shared["Shared Curriculum & Rule Source (Repository Root)"]
        DATA["data/exams.json · data/learn.json<br/>data/study/*.json · data/curricula/*"]
        PROMPTS["prompts/ · prompts/blueprints/*.md"]
        STYLE["src/bank-style.js"]
    end

    subgraph Desktop["Electron 44 Desktop App (Windows · macOS · Linux)"]
        MAIN["src/main.js (Node.js Main Process)<br/>IPC Handlers · safeStorage · Anthropic SDK · Batch Poller"]
        PRELOAD["src/preload.js<br/>Context-Isolated window.api"]
        RENDERER["src/renderer/<br/>Vanilla JS + Marked + DOMPurify + Atelier CSS"]
        MAIN <--> PRELOAD <--> RENDERER
    end

    subgraph Android["Native Android App (Kotlin 2.4 + Jetpack Compose)"]
        BUNDLER["mobile/bundle-data.cjs<br/>(Gradle preBuild generateStudyBundle)"]
        ASSET["assets/ccc_bundle.json (3.4 MB)"]
        REPO["StudyRepository + ExamEngine + GitHubSyncManager"]
        VM["CoachViewModel (StateFlow + Coroutines)"]
        UI["Jetpack Compose Material 3 Screens (AtelierTheme)"]
        BUNDLER --> ASSET --> REPO <--> VM <--> UI
    end

    subgraph External["External Services (HTTPS Allowlisted)"]
        CLAUDE["api.anthropic.com<br/>(Optional: Live Sessions & Batch API)"]
        GH["github.com · api.github.com<br/>(Optional: Device OAuth & Secret Gist)"]
    end

    DATA --> MAIN
    PROMPTS --> MAIN
    STYLE --> MAIN
    DATA --> BUNDLER
    MAIN <-->|"API Key in OS Keychain"| CLAUDE
    MAIN <-->|"Gist OAuth Token"| GH
    REPO <-->|"Gist OAuth Token"| GH
```

---

## Single Source of Truth (`data/`)

All certification blueprints, domain weightings, task descriptions, glossary entries, hands-on exercises, code samples, and quiz/lab items live strictly under `data/`:

- **`data/exams.json`**: Canonical array of all 5 exams sorted in `tier` order `1..5` (`CCAO-F`, `CCDV-F`, `CCAR-F`, `CCDV-P`, `CCAR-P`), including official item counts (`items`, `scoredItems`), `minutes`, `fee`, `domains[]` (`weight`, `tasks[]`), `scenarios[]`, and `guideUrl`.
- **`data/learn.json` + `data/exam.json` + `data/study/d1..d5.json`**: Curriculum store for `CCAR-F` (`30` lessons).
- **`data/curricula/<EXAM_ID>/meta.json` + `d*.json`**: Per-exam curriculum packs for `CCAO-F` (`21` lessons), `CCDV-F` (`24` lessons), `CCDV-P` (`25` lessons), and `CCAR-P` (`39` lessons).
- **`data/default-bank.json`**: Clean custom question bank slot (`0` pre-seeded items by design so the out-of-the-box offline pool derives cleanly from the 864 curriculum quiz/lab items without copyrighted external banks).

Whenever any lesson or metadata file changes:
- Desktop reads `data/` live via `src/main.js` IPC handlers.
- Android rebuilds `assets/ccc_bundle.json` automatically during Gradle `preBuild` via `mobile/bundle-data.cjs`.

---

## Desktop Electron Architecture (`src/`)

### Process Isolation & IPC Bridge
- **`src/main.js`**: Runs in Node.js with `contextIsolation: true` and `nodeIntegration: false`. Manages window creation, `nativeTheme` + `webContents.setZoomFactor` scaling, atomic JSON persistence in `app.getPath('userData')`, encrypted credential storage via Electron's `safeStorage`, Anthropic API streaming, Message Batches polling, and HTTPS GitHub API transport.
- **`src/preload.js`**: Exposes a strictly typed surface on `window.api` using `ipcRenderer.invoke` / scoped event listeners. No raw `fs`, `path`, or `Buffer` primitives leak to the renderer.
- **`src/renderer/`**: Zero-bundler modular Vanilla JS (`app.js`, `learn.js`, `bank.js`, `exam.js`, `browse.js`, `insights.js`, `guide.js`, `sync.js`, `listen.js`) styled with design-token CSS in `styles.css` (`Anthropic Atelier` light & dark palettes). All model/markdown output is parsed with `marked` and sanitized with `DOMPurify` prior to DOM insertion.

### Prompt Caching & Batch API Economics
When an optional Anthropic API key is configured on desktop:
- **Interactive Sessions**: System prompts and official exam blueprints use Anthropic prompt caching (`1h` TTL on static instructions/guides, `5m` TTL on conversation history), minimizing token cost across multi-turn practice rounds.
- **Batch Bank Generation**: Requests 10–100 targeted questions per job via the Message Batches API (`50%` lower token pricing), polls asynchronously every minute (`pollBank`), validates output against `src/bank-style.js`, and merges passing items directly into the learner's local question bank.

---

## Native Android Architecture (`mobile/android/`)

The Android app follows clean **MVVM + Unidirectional Data Flow** using Kotlin and Jetpack Compose:

1. **Data & Serialization (`model/Models.kt`, `data/StudyRepository.kt`)**:
   - Uses `kotlinx.serialization.json` with tolerant decoding (`ignoreUnknownKeys = true`, `coerceInputValues = true`) to load `ccc_bundle.json` once into memory.
   - Persists progress under the exact `SYNC_STORE` keys used by desktop (`lessonsRead`, `quizScores`, `labScores`, `drillBoxes`, `flashBoxes`, `handsOn`, `lessonFlags`, `lessonNotes`, `examDate`, `savedQs:<id>`) so backups and GitHub gists interchange seamlessly across OSes.
2. **Pure Domain Engine (`domain/ExamEngine.kt`)**:
   - Synthesizes the **864** offline practice items (`556` quiz + `308` labs) deterministically at load time.
   - Implements largest-remainder domain apportionment (`apportionDomains`), timed exam assembly (`buildExamSimulation`), `100–1000` scaled score evaluation (`scoreExam`), Leitner Rule Drill queue scheduling, 4-pillar readiness analytics (`computeReadiness`), and bank import/style validation.
   - Completely free of Android framework dependencies — tested directly on the JVM via JUnit 4.
3. **Reactive State (`viewmodel/CoachViewModel.kt`)**:
   - Holds an immutable `StateFlow<CoachUiState>` updated on every learner interaction and runs the coroutine exam simulation countdown clock.
4. **Anthropic Atelier Compose UI (`ui/`)**:
   - `AtelierTheme` maps Light (`#FAF9F5` parchment, `#C15F3C` terracotta, `#3C6E58` sage) and Dark (`#141413` charcoal, `#D97757` warm terracotta, `#6BB291` sage) tokens onto Material 3, with `LocalDensity` scaling (`0.90f..1.20f`) and `Sans` / `Serif` font switching.

---

## Security Invariants

1. **Strict Host Allowlists**: GitHub sync HTTP transports (both `src/main.js` and `GitHubSyncManager.kt`) validate `https://` and restrict requests strictly to `github.com`, `api.github.com`, and `gist.githubusercontent.com`.
2. **Credentials Never Leave the Device's Secret Store**: Anthropic API keys stay strictly inside Electron main (`safeStorage`) and are never exposed to renderer state or synced to GitHub gists. GitHub OAuth `gist`-scoped tokens stay strictly local (`sync.json` / `sync_meta.json`).
3. **Zero Bundled Tracking or Telemetry**: No analytics SDKs, crash telemetry reporters, or third-party ad networks exist anywhere in either binary.
