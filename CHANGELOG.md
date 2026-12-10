# Changelog

All notable changes to **Claude Cert Coach Pro** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.4.0] - 2026-12-10

### Added
- **Pearson VUE / OnVUE Mock Exam Mode (Desktop, Live Web App & Native Android)**:
  - **Chrome-Less Exam Shell & Check-In Gate**: Starting an exam hides app sidebars/audio controls and opens a **Candidate Check-In & Instructions** gate (`60` or `70` items, `120 min`, `720 / 1,000` scaled passing mark) before starting the countdown (`Begin Timed Exam`).
  - **Split-Pane Scenario Briefs Grouped by Case Study**: Related questions sharing a case study are grouped contiguously and paired with a scrollable left-hand **Case-Study / Scenario Brief** pane (collapsible card on Android).
  - **Authentic Controls & Psychometric Scoring**: Radio (`○`) vs. multi-select (`☐`) checkboxes with `Incomplete (1 of 2 selected)` tracking in Navigator and Review, **OnVUE Digital Whiteboard** scratchpad, **Stem Highlighter**, **Hide Timer**, **3 Contrast Schemes** (`Standard Light`, `White on Black`, `Yellow on Black`), **`60 scored + 10 unscored pretest`** scoring on 70-question exams, and a **Candidate Score Report** with passing-cut gauge.

---

## [2.3.2] - 2026-12-10

### Added
- **Expanded Website & Cross-Platform GitHub Installation Portal (`website/`)**: Added interactive OS installation tabs (`Windows 10/11`, `macOS Apple Silicon & Intel`, `Linux x86_64`, `Android 8.0+`, and `Clone/Build + SHA-256 Checksums`) with one-click copyable CLI blocks, OS-specific SmartScreen/Gatekeeper/FUSE guidance, full 5-certification domain weight comparison matrix, 5-stage study roadmap, platform capability matrix, keyboard shortcut reference, Listen Mode showcase, gallery (including `phone-listen.png`), and 6-item FAQ.
- **Automated Win / macOS / Linux GitHub Release Builds (`.github/workflows/release.yml`, `scripts/build-release-assets.cjs`)**: Multi-OS GitHub Actions matrix compiling and publishing Windows NSIS (`CertCoachPro-Setup-2.3.2-x64.exe`), macOS Apple Silicon & Intel DMGs (`CertCoachPro-2.3.2-mac-arm64.dmg` / `mac-x64.dmg`), and Linux AppImage (`CertCoachPro-2.3.2-x86_64.AppImage`) automatically on tagged releases.

---

## [2.3.1] - 2026-12-10

### Fixed
- **Default Light Mode Enforced Across All Surfaces**: Replaced passive `@media (prefers-color-scheme: dark)` CSS overrides with explicit `[data-theme="dark"]` (`website/`) and `[data-theme-effect="dark"]` (`src/renderer/` & `/app/`) selectors so OS/browser dark mode no longer forces dark mode by default on the GitHub Pages website, live Web App, or Desktop app.
- **Website Header Theme Toggle & Instant Web App Theme Init**: Added `website/theme.js` + header Moon/Sun switcher on the GitHub Pages landing site and synchronous Light-first initialization in `website/web-api.js` and `src/main.js`.
- **Android Light Splash & System Bars**: Switched `styles.xml` (`Theme.Material.Light.NoActionBar`, `#FAF9F5` launch/status colors) and `AtelierTheme.kt` (`WindowCompat.getInsetsController`) so Android always boots and renders system bar icons in Light Mode by default until Dark or Match System is selected.

---

## [2.3.0] - 2026-12-10

### Added
- **Rebrand to Cert Coach Pro & Repository Relocation**: Renamed project and public repository from `claudecodecertificate` to [`cert-coach-pro`](https://github.com/wazyquinin/cert-coach-pro) with automatic Electron `userData` migration and preserved Android `applicationId` (`io.github.wazyquinin.claudecertcoach`) for seamless in-place updates.
- **Explicit Non-Affiliation & Trademark Disclaimers**: Added an `Unofficial` header badge and clear non-affiliation notices across Desktop, Native Android, GitHub Pages Website, Web App, and README/docs confirming the app is an independent educational companion not affiliated with, endorsed by, or certified by Anthropic, PBC.
- **Offline Listen Mode ("Conversational Audio Tutor")**:
  - **Native Android (`AudioTutorEngine.kt`, `AudioTutorManager.kt`)**: Conversational audio tutor across all 139 lessons and Cram Rule playlists using local offline English neural TTS voices with playback speed (`0.85×–1.75×`), chapter seek, voice switcher, auto-next lesson, and a docked `AudioTutorMiniBar`.
  - **Desktop Electron (`src/tts-engine.js`, `src/renderer/listen.js`)**: One-click downloadable **Piper Neural ONNX TTS** (`en_US-lessac-medium`, local inside `userData/piper/`) with background pre-fetching plus instant OS speech / `espeak-ng` fallback.
- **GitHub Pages Landing Website + Live Web Study App**: Built `website/`, `scripts/build-website.cjs`, and `.github/workflows/pages.yml` deploying both the product portal and a full client-side Web App (`/app/`) supporting all 5 certifications, 139 lessons, 864 quiz/lab items, and browser Listen Mode.

---

## [2.2.2] - 2026-12-10

### Added
- **Native Material 3 Date Picker (`AtelierDatePickerDialog.kt`)**: Replaced the plain-text `YYYY-MM-DD` target exam date input in **Settings → Appearance** and **Home** with a native Material 3 `DatePickerDialog` (`DatePicker`), formatted human-readable dates (`Thu, Jan 14, 2027`), quick `+14d` / `+30d` / `+60d` / `+90d` presets, and one-tap **Clear** / **Save**.
- **Full Block & Table Markdown Engine (`MarkdownAndDiagrams.kt`)**: Added native `MarkdownTableCard` rendering for curriculum comparison tables (`CCAR-F 3.2`, `3.6`), multi-line fenced `CodeSnippetCard` extraction inside lesson sections, hanging-indent bullet/numbered lists, nested inline code inside `**bold**` spans, safe multiplication `*` preservation, Markdown link label styling, and `InlineMarkdownText` across Bank previews, Glossary terms, Diagrams, Labs, and Settings.
- **Native Top-Bar Vector Emblem & Curriculum / Bank Polish**: Added full-bleed vector Graduation Cap + Sunburst `PRO` drawable (`ic_brand_mark.xml`) in `AtelierTopBar`, a collapsible **Official exam facts & policies** card in **Learn**, a **Practise Filtered** quick-launch CTA in **Bank**, and Android `ClipboardManager` adoption replacing deprecated `LocalClipboardManager`.

### Fixed
- Eliminated stray plain-text backticks (`claude-cert-coach-sync.json`, `.json`, task titles, lab verdicts, diagrams, and search subtitles) via `ExamEngine.stripMarkdownInline` and `RichMarkdownText`/`InlineMarkdownText`.
- Replaced remaining plain-text ASCII arrows and comparisons (`->`, `<-`, `>=`) across all Android Compose screens with typographic Unicode (`→`, `←`, `≥`).

---

## [2.2.1] - 2026-12-10

### Added
- **Cloud Gist & All-Data Reset Controls**: Added **Reset Cloud Gist & Local Data** (and **Reset All Local Data**) in Android **Settings → Sync & Backup** and **Reset cloud gist** in Desktop **Settings → Sync** so learners can cleanly wipe older synced gists instead of merging stale data back on reconnect.
- **Inline Exam-Date Editor on Android Home**: Tapping the Home exam-date pill opens a dialog with `YYYY-MM-DD` input, `+14d` / `+30d` / `+60d` / `+90d` presets, **Save**, and **Clear Date**.

### Fixed
- **Past Exam-Date Badge**: Replaced the misleading green `"Exam passed"` badge in Android `HomeScreen` when a target date is in the past with an amber tappable `"Date passed · Update"` chip.
- **Sync & Reset Compatibility**: Included `examDate` in per-exam resets on both Desktop and Android, deleted empty `examDate` keys instead of writing `""` so 3-way merge propagates date removals, and decoded Desktop `lastLesson` `{id, step}` objects cleanly in `StudyRepository.kt`.

---

## [2.2.0] - 2026-12-10

### Added
- **100% Native Kotlin & Jetpack Compose Android App** (`mobile/android/`): Rewrote the mobile companion cleanly from scratch with Kotlin `2.4.21`, Jetpack Compose BOM `2026.09.00`, Material 3, `kotlinx.serialization`, and Kotlin Coroutines (`versionCode = 3`, `minSdk = 26`, `compileSdk = 37`). Zero WebView or Capacitor runtime dependency.
- **Native Curriculum Diagrams & Scenario Labs**: Built native Compose renderers for `hub`, `flow`, and `compare` diagrams, horizontal multi-language code viewers (`Python` / `C#` / `TypeScript`) with one-tap copy, interactive Scenario Labs with execution traces, and lesson quizzes.
- **Native Exam & Practice Simulators**: Added full `120`-minute timed exam simulation with domain-weighted item selection, pause curtain, question flagging, palette grid filter, `100–1000` scaled scoring (`720` passing mark), and one-tap remediation.
- **Native GitHub Device Flow Sync & SAF Backups**: Built `GitHubSyncManager.kt` over `HttpsURLConnection` with full three-way gist merge (`claude-cert-coach-sync.json`) and Android Storage Access Framework JSON import/export for question banks and portable backups.
- **JVM Verification Suite**: Added `NativeAppVerificationTest.kt` verifying all 5 exams, 139 lessons, 864 synthesized quiz/lab items, domain apportionment, scoring, backups, and 3-way merge behavior.
- **Engineering & Learner Documentation Suite**: Added `docs/ARCHITECTURE.md`, `docs/STUDY_GUIDE.md`, `docs/ANDROID.md`, `docs/SYNC_AND_DATA.md`, `docs/CONTRIBUTING.md`, `CHANGELOG.md`, and refreshed desktop & native Android screenshots in `docs/screenshots/`.

### Changed
- Replaced `mobile/build-web.cjs` + Capacitor wrapper with [`mobile/bundle-data.cjs`](mobile/bundle-data.cjs) integrated directly into Gradle's `preBuild` (`generateStudyBundle` task).
- Updated root `package.json`, `package-lock.json`, and `README.md` to version `2.2.0`.

---

## [2.1.0] - 2026-12-10

### Added
- **Full Multi-Certification Support (`CCAO-F` through `CCAR-P`)**: Expanded from `CCAR-F` alone to all **5 official Claude certifications** ordered from easiest (Tier 1) to toughest (Tier 5), with **139 guided 5-step lessons** (`21 + 24 + 30 + 25 + 39`) and **864 built-in offline quiz & Scenario Lab items**.
- **Study Toolkit Expansion**: Added active-recall **Flashcards** (rules, quick recall, glossary), **Rule Drill** spaced repetition, **48-Hour Exam Cram Sheet**, printable 1-page / full study packs, global `Ctrl+K` search modal, UI scaling (`90%–120%`), Sans/Serif typography toggle, and isolated per-exam progress storage.
- **Zero-Jump Motion & Adaptive Android Launcher**: Polished tab/exam switching transitions (`stage-enter`, preserved scroll/gutter stability) and updated the Pro graduation-cap adaptive launcher icon.

### Changed
- Cleared pre-banked copyrighted/sample bank items from `data/default-bank.json` (`0` pre-seeded bank items), routing out-of-the-box offline practice through the curriculum quiz & Scenario Lab pool plus user-generated or imported banks.

---

## [2.0.0] - 2026-11-03

### Added
- Initial release of **Claude Cert Coach Pro** (`claude-cert-coach`, separate app ID so it runs alongside v1).
- Desktop Electron app with Anthropic Atelier UI, offline bank mode, optional Claude API & Batch API generation, full `CCAR-F` 5-step Learn curriculum, timed exam simulator, Progress charts, and GitHub Secret Gist cross-device sync.
- Initial Android offline companion packaged with Capacitor.
