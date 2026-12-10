# Sync Protocol & Portable Data Formats

[← Back to README](../README.md)

Both the Electron desktop app and the native Kotlin Android app persist data locally first and speak the exact same **JSON backup** and **GitHub Secret Gist three-way merge** formats.

---

## Local Storage Locations

### Desktop (`app.getPath('userData')` + Renderer `localStorage`)
- **Windows:** `%APPDATA%\Cert Coach Pro\` *(auto-migrates from legacy `Claude Cert Coach Pro`)*
- **macOS:** `~/Library/Application Support/Cert Coach Pro/`
- **Linux:** `~/.config/Cert Coach Pro/`

### Android (`context.filesDir`)
- Stored privately in `/data/data/io.github.wazyquinin.claudecertcoach/files/`:
  - `settings_native.json`
  - `sync_store.json` (keyed identically to desktop `SYNC_STORE`)
  - `sync_meta.json` (GitHub OAuth token, login, gistId, and last-synced base snapshot)
  - `history.json`, `questions.json`, `question-bank.json`
  - `exam_sim_<EXAM_ID>.json` (active exam simulation timer & answers)

---

## Three-Way GitHub Gist Sync (`claude-cert-coach-sync.json`)

```mermaid
flowchart TD
    L["Local State<br/>(files + sync_store)"] --> M["3-Way Merge<br/>merge3 / mergeFiles"]
    B["Last Synced Base<br/>(stored locally per device)"] --> M
    R["Remote Secret Gist<br/>(claude-cert-coach-sync.json)"] --> M
    M -->|"Changed locally"| AL["Update Local Storage"]
    M -->|"Changed remotely or new"| AR["PATCH Secret Gist & Save Base"]
```

### Authentication & Cloud Reset
Both platforms use **GitHub OAuth Device Flow** (`client_id`: `Ov23liAvi7Qt5S8Iqlp3`, scope: `gist` only). Tokens are never uploaded into the gist payload.

To wipe old synced data cleanly across devices (so an older secret gist does not re-populate a freshly connected device), use **Settings → Sync → Reset Cloud Gist** (**Reset Cloud Gist & Local Data** on Android), which clears local progress across all 5 certifications and overwrites `claude-cert-coach-sync.json` with an empty state.

### Merge Semantics
1. **Per-exam store (`SYNC_STORE` keys)**:
   - Arrays of primitive IDs (`lessonsRead`, `lessonFlags`, `savedQs:<id>`): sets unioned while preserving explicit deletions recorded relative to `base`.
   - Keyed maps (`quizScores`, `labScores`, `drillBoxes`, `flashBoxes`, `handsOn`, `lessonNotes`, `lessonStep`): three-way object key merge; concurrent conflicting leaf edits resolve to local.
2. **Record lists (`files`)**:
   - `history.json`: keyed by `${exam}|${date}|${kind}|${title}`, capped at newest `500` entries.
   - `questions.json`: keyed by `id`, capped at latest `3,000` entries (newest timestamp wins on conflict).
   - `question-bank.json`: keyed by `id`, preserving user-imported or Batch-API-generated questions.

### Canonical `SYNC_STORE` Keys
For backward compatibility with v2.0, `CCAR-F` uses bare keys while `CCAO-F`, `CCDV-F`, `CCDV-P`, and `CCAR-P` append `:<EXAM_ID>` (`savedQs:<EXAM_ID>` always includes the suffix):

| Key Pattern | Type | Contents |
|---|---|---|
| `lessonsRead[:ID]` | `string[]` | Completed lesson IDs (`"1.1"`, `"2.3"`, …) |
| `lessonStep[:ID]` | `map<string, int>` | Last visited step index (`0..4`) per lesson |
| `quizScores[:ID]` | `map<string, {score, total, at}>` | Lesson quiz scores |
| `labScores[:ID]` | `map<string, map<string, bool>>` | First-attempt Scenario Lab verdicts per lesson (`"0"`, `"1"`) |
| `drillBoxes[:ID]` | `map<string, {box, due}>` | Leitner Rule Drill box (`0..4`) & next due timestamp |
| `flashBoxes[:ID]` | `map<string, int>` | Mastered review counts per flashcard ID |
| `handsOn[:ID]` | `map<string, bool>` | Checked hands-on steps (`"ex1:0": true`) |
| `lessonFlags[:ID]` | `string[]` | Lessons marked as confusing |
| `lessonNotes[:ID]` | `map<string, string>` | Personal learner notes per lesson |
| `lastLesson[:ID]` | `string` | Most recently opened lesson ID |
| `examDate[:ID]` | `string` | Target exam date (`YYYY-MM-DD`) |
| `savedQs:<ID>` | `string[]` | Starred/bookmarked practice questions |
| `dailyGoal`, `codeLang` | `int`, `string` | Global study preferences |

---

## Portable JSON Schemas

### 1. Question Bank Export (`claude-cert-coach-bank`)

Used by **Bank → Export / Import** on both desktop and Android, and validated by `scripts/audit-bank.js`:

```json
{
  "format": "claude-cert-coach-bank",
  "version": 1,
  "exportedAt": "2026-12-10T15:00:00.000Z",
  "count": 1,
  "questions": [
    {
      "id": "custom-1",
      "exam": "CCAR-F",
      "task_statement": "1.1",
      "scenario": "Agentic Support Workflow",
      "difficulty": "Exam-level",
      "format": "single",
      "question": "Your agent stops after one tool call because an early text summary arrived. What should drive termination?",
      "options": {
        "A": "Check whether stop_reason equals end_turn",
        "B": "Parse assistant text for completion keywords",
        "C": "Hardcode a fixed iteration limit of three turns",
        "D": "End whenever content includes a paragraph"
      },
      "correct": ["A"],
      "why": "stop_reason is the explicit structured loop-control signal.",
      "concept": "Agentic Loop Control"
    }
  ]
}
```

Accepted formats: `single` (`correct.length == 1`) or `select_two` (`correct.length == 2`); difficulties: `Exam-level`, `Expert`, `Diabolical`.

### 2. Full Study Backup (`claude-cert-coach-backup`)

Used by **Settings → Backup & Restore**:

```json
{
  "format": "claude-cert-coach-backup",
  "version": 1,
  "exportedAt": "2026-12-10T15:00:00.000Z",
  "files": {
    "history.json": [],
    "questions.json": [],
    "question-bank.json": []
  },
  "store": {
    "lessonsRead": ["1.1"],
    "dailyGoal": 20
  }
}
```
