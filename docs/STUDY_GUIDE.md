# Learner & Exam Study Guide

[← Back to README](../README.md)

This guide covers choosing the right certification track, preparing efficiently using **Cert Coach Pro**'s 5-stage workflow (including **Offline Listen Mode**), understanding readiness scoring, and navigating quickly on desktop, Android, and Web.

---

## 1. Choosing Your Certification Track

The app orders all five official certifications from **Tier 1 (Easiest / No-Code)** to **Tier 5 (Toughest / Enterprise Architecture)**:

| Tier | Certification | Ideal Candidate Profile | Core Exam Emphasis |
|:---:|---|---|---|
| **1** | **CCAO-F** · Associate – Foundations | Business analysts, PMs, ops, HR, educators & non-coding teams | Prompt decomposition, Claude Projects & Skills, connectors, hallucination checks, delegation & escalation |
| **2** | **CCDV-F** · Developer – Foundations | Application & backend engineers integrating Claude APIs | Messages API, tool schemas, structured outputs, error recovery, SDK hooks & context management |
| **3** | **CCAR-F** · Architect – Foundations | Tech leads & AI engineers designing multi-step agents | Agentic loops (`stop_reason`), coordinator–subagent patterns, MCP servers, `CLAUDE.md` hierarchy & CI |
| **4** | **CCDV-P** · Developer – Professional | Senior engineers & SREs operating production LLM pipelines | Automated evals, regression harnesses, latency/cost optimization, guardrails & production observability |
| **5** | **CCAR-P** · Architect – Professional | Principal architects & AI platform leads | Multi-tenant governance, enterprise security boundaries, distributed agent topologies & organizational scale |

**Where to start:**
- If you are non-technical or new to structured Claude workflows, start with **`CCAO-F`**.
- If you write application code with Claude SDKs, start with **`CCDV-F`**, then advance to **`CCAR-F`** or **`CCDV-P`**.
- You can switch tracks anytime from the top-bar certification pill or **Settings → Exam** without losing progress in other exams.

---

## 2. Recommended 5-Stage Preparation Workflow

### Stage 1: Set Target Date & Measure Baseline
1. Open **Settings → Appearance** (or Home on desktop) and set your **Target Exam Date**.
2. Review **Learn → Overview → Start Here Primer** to lock in foundational mental models.
3. Run a **Quick Drill (5 Qs)** or **Standard Quiz (10 Qs)** to establish a baseline before diving deep.

### Stage 2: Work Domain by Domain Through All 5 Lesson Steps
For each task statement (e.g., `1.1`, `1.2`, …):
1. **Learn**: Focus on the *In Plain Words* summary, architecture diagram, and *Myths vs. Facts* table.
2. **Example**: Toggle **Python / C# / TypeScript** (or workflow examples on `CCAO-F`) matching your primary language.
3. **Playground (Scenario Labs)**: Commit to an answer before running the simulation; inspect why suboptimal candidates fail in the execution trace.
4. **Revise**: Internalize the single-sentence **Decision Rule** and the top exam traps. Flag tricky lessons (`⚑`) and jot concise memory hooks in **Personal Notes**.
5. **Quiz**: Score **3/4 or better** (75%+) to mark the task complete.
6. **Listen Mode (Audio Tutor)**: Tap **🎧 Listen** on any lesson header or **Cram Sheet** to listen hands-free with conversational explanations, speed controls, and auto-advance.

### Stage 3: Build Reflexes With Rule Drill & Flashcards
- **⚡ Rule Drill**: Displays a tempting candidate mistake; recall the exact decision rule that beats it. Cards use Leitner spaced-repetition intervals (`1 → 3 → 7 → 14 → 30 days`), and missed cards return immediately at the end of the round.
- **🃏 Flashcards**: Filter by **Decision rules**, **Quick recall**, or **Glossary** (plus *Unmastered only* and domain filters) for rapid daily review.

### Stage 4: Close Weakest Tasks in Train & Bank
- Use **Train → Weakest Areas** to target low-accuracy and unread task statements.
- Use **Right-click / Cross (`Shift+A–D`)** during practice to actively eliminate distractors just like on test day.
- Star (`★`) tough edge-case items so you can drill **Bookmarked** questions later.

### Stage 5: Timed Exam Simulations & Final 48-Hour Cram Sheet
1. Switch to **Exam Simulation** (`60` or `70` questions, `120` minutes) to practice inside the **Pearson VUE / OnVUE Mock Shell**: start at the pre-exam check-in gate, read case-study questions alongside the split-pane **Scenario Brief**, use the **Digital Whiteboard**, **Stem Highlighter**, **Hide Timer**, or **Contrast Schemes**, and check **Incomplete (`1/2`)** warnings in Navigator before submitting (`70`-item tracks mirror Pearson VUE's `60` scored + `10` unscored pretest split).
2. Watch your pacing (`~1:43`–`2:00` per question depending on track) and flag uncertain items instead of stalling.
3. Aim for **`>= 720` scaled (`100–1,000`)** on your **Candidate Score Report** across at least two full simulations before exam day.
4. Spend the final 48 hours on **Learn → Exam Cram Sheet** (which automatically gathers your flagged lessons, personal notes, and lowest-accuracy rules — printable on desktop or shareable as plain text on Android).

---

## 3. Readiness Gauge & 4-Pillar Checklist

Your readiness score (`0–100%`) is weighted strictly by the active exam's official domain percentages:
- **80%+** enters the exam-ready zone on the dashboard gauge.
- Progress combines **Guided Lessons Completed** + **Quiz Accuracy**, supplemented by the **4-Pillar Checklist**:
  1. Guided lessons completed
  2. Scenario labs simulated
  3. Flashcards & Rule Drill traps mastered (`>= 80%`)
  4. Passing timed mock exam reached (`>= 720 / 1,000`)

---

## 4. Keyboard Shortcuts & Gestures

### Desktop Keyboard Shortcuts

| Context | Shortcut | Action |
|---|---|---|
| **Global** | `Ctrl+K` / `Cmd+K` | Open Search Everything modal |
| **Global** | `?` | Open Keyboard Shortcuts overlay |
| **Global** | `Esc` | Close active modal, drawer, or popover |
| **Practice / Exam** | `A`, `B`, `C`, `D` | Select or toggle option A–D |
| **Practice / Exam** | `Shift+A` .. `Shift+D` | Cross out / un-cross option A–D |
| **Practice / Exam** | `←` / `→` | Previous / Next question |
| **Exam Simulation** | `F` | Flag / unflag current question |
| **Exam Simulation** | `P` | Pause or resume exam timer |
| **Exam Simulation** | `R` | Open Review & Submit screen |
| **Lesson Reader** | `[` / `]` | Previous / Next lesson step (`1..5`) |
| **Rule Drill / Flashcards** | `Space` | Flip card / reveal answer |
| **Rule Drill / Flashcards** | `1` / `2` | Grade card as *Missed* (`1`) or *Got it* (`2`) |

### Native Android Gestures
- **System Back Gesture / Button**: Closes active Exam Simulation or Practice Session cleanly, steps back from Learn sub-views (`Lesson` / `Drill` / `Flashcards` / `Cram` / `Glossary`) to the Curriculum Overview, or returns from any top-level tab back to **Home**.
- **Top Bar Controls**: Search icon (`GlobalSearchSheet`), Certification Pill (`CCAO-F · T1` .. `CCAR-P · T5`), `Aa` typography scaling (`90%–120%` + Clean Sans / Editorial Serif), and Light/Dark toggle.
