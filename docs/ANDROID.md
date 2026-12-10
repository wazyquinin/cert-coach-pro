# Native Android Engineering Guide

[← Back to README](../README.md)

Starting in **v2.2.0**, the Android companion (`io.github.wazyquinin.claudecertcoach`) is a **100% native Kotlin & Jetpack Compose** application compiled with Gradle Kotlin DSL (`mobile/android/`), replacing the earlier Capacitor/WebView wrapper.

---

## Tech Stack & Build Configuration

| Component | Version / Configuration |
|---|---|
| **Android Gradle Plugin** | `9.5.1` *(with built-in Kotlin compilation)* |
| **Gradle Wrapper** | `9.9.1` |
| **Kotlin & Compiler Plugins** | `2.4.21` (`org.jetbrains.kotlin.plugin.compose`, `org.jetbrains.kotlin.plugin.serialization`) |
| **Jetpack Compose BOM** | `2026.09.00` (Material 3, Foundation, Animation, UI) |
| **Coroutines & Serialization** | `kotlinx-coroutines-android:1.11.0`, `kotlinx-serialization-json:1.13.0` |
| **SDK Levels** | `compileSdk = 37`, `minSdk = 26`, `targetSdk = 36`, `versionCode = 9`, `versionName = "2.4.0"` |
| **Java Target** | JDK 21 (`JavaVersion.VERSION_21`) |

---

## Asset Bundling Pipeline (`bundle-data.cjs`)

Rather than duplicating JSON files into the Android tree by hand, [`mobile/bundle-data.cjs`](../mobile/bundle-data.cjs) is registered as the Gradle `generateStudyBundle` task (`preBuild.dependsOn("generateStudyBundle")` in `mobile/android/app/build.gradle.kts`):

1. Reads `package.json` (`appVersion`) and `data/exams.json` sorted ascending by `tier` (`1..5`).
2. Assembles `CCAR-F` from `data/learn.json`, `data/study/d1..d5.json`, and `data/exam.json`.
3. Assembles `CCAO-F`, `CCDV-F`, `CCDV-P`, and `CCAR-P` from `data/curricula/<ID>/meta.json` and `d*.json`.
4. Normalizes polymorphic `facts` fields (`items`, `scoredItems`, `minutes`, `fee`) into clean JSON strings for strongly typed Kotlin deserialization.
5. Verifies `5` exams and `139` total lessons (`21 + 24 + 30 + 25 + 39`), then emits `mobile/android/app/src/main/assets/ccc_bundle.json` (~3.4 MB, gitignored).

Run the bundler standalone anytime:

```bash
node mobile/bundle-data.cjs
```

---

## Package Structure

```text
mobile/android/app/src/main/java/io/github/wazyquinin/claudecertcoach/
├── MainActivity.kt                  SplashScreen, edge-to-edge Scaffold, SAF file pickers, BackHandler
├── audio/
│   ├── AudioTutorEngine.kt          SpeechClean + conversational lesson & cram audio script builder
│   └── AudioTutorManager.kt         Offline TextToSpeech controller (neural voices, speed, auto-next)
├── model/Models.kt                  @Serializable schemas for bundle, bank, backup, sync & UI state
├── domain/ExamEngine.kt             Item synthesis, apportionment, scoring, adaptive drills & validation
├── data/StudyRepository.kt          Atomic local storage compatible with desktop SYNC_STORE keys
├── sync/GitHubSyncManager.kt        HttpsURLConnection Device Flow OAuth + 3-way Gist merge
├── viewmodel/CoachViewModel.kt      StateFlow store + coroutine 1-second exam timer
└── ui/
    ├── theme/AtelierTheme.kt        Light/Dark Atelier palettes, Sans/Serif typography & UI scale
    ├── components/
    │   ├── AtelierDatePickerDialog.kt Native Material 3 DatePickerDialog with quick presets & Clear/Save
    │   ├── AtelierIcons.kt          Vector icons with zero material-icons-extended bloat
    │   ├── MarkdownAndDiagrams.kt   Block Markdown, tables, fenced code blocks & hub/flow/compare diagrams
    │   └── AppChrome.kt             Top bar brand mark, Bottom nav, ExamSwitcher, Typography & Search sheets
    └── screens/
        ├── HomeScreen.kt            Readiness gauge, streak/goal stats, priority tasks & recent sessions
        ├── LearnScreen.kt           Curriculum overview, 5-step lessons, Labs, Drill, Flashcards, Cram & Glossary
        ├── TrainScreen.kt           Source & difficulty selectors, drill launchers & domain drills
        ├── PracticeSessionScreen.kt Distractor strikethrough, Select TWO, bookmarking & rationale cards
        ├── ExamSimScreen.kt         Pearson VUE check-in, scenario brief, whiteboard, contrast schemes & pilot report
        ├── BankScreen.kt            SAF JSON import/export, offline browser & custom bank clearing
        ├── ProgressScreen.kt        4-pillar checklist, task heatmap, domain mastery & session log
        └── SettingsScreen.kt        Tier-ordered exams, track guide, display settings, Sync & file backups
```

---

## Building, Testing & Installing

### Prerequisites
- **JDK 21** (do not use JDK 25+ with AGP 9.5).
- **Android SDK** with platform `android-37` and build-tools `35.0.0+`.
- **Node.js 18+** on `PATH` for `generateStudyBundle`.

### Run Unit Tests & Build Debug APK

```bash
cd mobile/android
JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=$HOME/Android/Sdk ./gradlew testDebugUnitTest assembleDebug
```

> **Note on IPv4-only networks:** If `./gradlew` times out resolving dependencies over IPv6, pass `GRADLE_OPTS="-Djava.net.preferIPv4Stack=true" JAVA_OPTS="-Djava.net.preferIPv4Stack=true"`.

### Automated Verification
[`NativeAppVerificationTest.kt`](../mobile/android/app/src/test/java/io/github/wazyquinin/claudecertcoach/NativeAppVerificationTest.kt) validates against the real bundled `ccc_bundle.json`:
- Deserialization of all 5 exams ordered `Tier 1 → Tier 5`, 139 lessons, and 864 synthesized quiz/lab items.
- Exact `60`/`70` domain-weighted exam simulation assembly and `100–1000` scaled scoring (`720` pass threshold).
- Adaptive practice selection, Leitner drill progression, flashcard filtering, and readiness metrics.
- `claude-cert-coach-bank`, `claude-cert-coach-backup`, and three-way Gist merge compatibility.

### Install via `adb`

```bash
adb install -r mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

If upgrading from a pre-v2.2.0 Capacitor APK signed with a different debug keystore:
1. Open the old app → **Settings → Sync → Download backup** (or push to GitHub Gist).
2. Uninstall the old app.
3. Install `CertCoachPro-2.4.0.apk` (`versionCode = 9`, preserving package ID `io.github.wazyquinin.claudecertcoach`) and restore your backup or reconnect Gist Sync if moving from v1 WebView.
