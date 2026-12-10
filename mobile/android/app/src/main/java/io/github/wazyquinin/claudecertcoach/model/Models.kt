package io.github.wazyquinin.claudecertcoach.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class StudyBundle(
    val appVersion: String = "2.4.0",
    val exams: List<ExamSpec> = emptyList(),
    val curricula: Map<String, CurriculumData> = emptyMap(),
)

@Serializable
data class ExamSpec(
    val id: String,
    val name: String,
    val tier: Int = 1,
    val level: String = "Foundations",
    val toughness: String = "",
    val version: String = "1.0",
    val effective: String = "",
    val items: Int = 60,
    val scoredItems: Int? = null,
    val minutes: Int = 120,
    val fee: Int = 99,
    val format: String = "",
    val guideUrl: String = "",
    val audience: String = "",
    val blueprint: String = "",
    val domains: List<ExamDomain> = emptyList(),
    val scenarios: List<ExamScenarioSpec> = emptyList(),
)

@Serializable
data class ExamDomain(
    val name: String,
    val short: String = "",
    val weight: Int = 0,
    val tasks: List<ExamTask> = emptyList(),
)

@Serializable
data class ExamTask(
    val name: String,
    val officialTitle: String = "",
    val desc: String = "",
)

@Serializable
data class ExamScenarioSpec(
    val name: String,
    val domains: List<Int> = emptyList(),
)

@Serializable
data class CurriculumData(
    val source: String = "",
    val lessons: List<Lesson> = emptyList(),
    val glossary: List<GlossaryTerm> = emptyList(),
    val primer: List<PrimerItem> = emptyList(),
    val path: List<PathDomain> = emptyList(),
    val handsOn: List<HandsOnExercise> = emptyList(),
    val facts: ExamFacts? = null,
    val scenarios: List<ScenarioBrief> = emptyList(),
    val inScope: List<String> = emptyList(),
    val outScope: List<String> = emptyList(),
)

@Serializable
data class ExamFacts(
    val items: String = "",
    val scoredItems: String = "",
    val minutes: String = "",
    val fee: String = "",
    val validity: String = "",
    val format: String = "",
    val structure: String = "",
    val delivery: String = "",
    val passing: String = "",
    val reporting: String = "",
    val registration: String = "",
    val cancellation: String = "",
    val identification: String = "",
    val accommodations: String = "",
    val retake: String = "",
    val renewal: String = "",
    val audience: String = "",
    val prerequisites: String = "",
)

@Serializable
data class PathDomain(
    val id: Int = 1,
    val short: String = "",
    val intro: String = "",
    val icon: String = "",
    val blurb: String = "",
)

@Serializable
data class PrimerItem(
    val term: String,
    val plain: String,
)

@Serializable
data class GlossaryTerm(
    val term: String,
    val def: String,
    val task: String = "",
    val plain: String = "",
    val code: List<String> = emptyList(),
    val words: List<String> = emptyList(),
)

@Serializable
data class HandsOnExercise(
    val id: String,
    val title: String,
    val objective: String = "",
    val domains: List<Int> = emptyList(),
    val topics: List<String> = emptyList(),
    val steps: List<String> = emptyList(),
)

@Serializable
data class ScenarioBrief(
    val name: String,
    val text: String = "",
)

@Serializable
data class Lesson(
    val id: String,
    val domain: Int = 1,
    val title: String,
    val summary: String = "",
    val keyPoints: List<String> = emptyList(),
    val traps: List<TrapItem> = emptyList(),
    val rule: String = "",
    val scenarios: List<String> = emptyList(),
    val examTip: String = "",
    val study: LessonStudy? = null,
)

@Serializable
data class TrapItem(
    val wrong: String,
    val why: String,
)

@Serializable
data class LessonStudy(
    val id: String = "",
    val plain: String = "",
    val analogy: String = "",
    val diagram: DiagramData? = null,
    val sections: List<SectionItem> = emptyList(),
    val misconceptions: List<MythItem> = emptyList(),
    val scenario: ScenarioStory? = null,
    val example: CodeExample? = null,
    val labs: List<LabItem> = emptyList(),
    val checks: List<CheckItem> = emptyList(),
    val quiz: List<QuizItem> = emptyList(),
    val currentNote: String = "",
)

@Serializable
data class SectionItem(
    val h: String,
    val body: String,
)

@Serializable
data class MythItem(
    val myth: String,
    val fact: String,
)

@Serializable
data class CheckItem(
    val q: String,
    val a: String,
)

@Serializable
data class ScenarioStory(
    val title: String = "",
    val story: String = "",
)

@Serializable
data class DiagramData(
    val type: String = "",
    val title: String = "",
    val center: DiagramNode? = null,
    val spokes: List<DiagramNode> = emptyList(),
    val steps: List<DiagramNode> = emptyList(),
    val loop: DiagramLoop? = null,
    val left: DiagramSide? = null,
    val right: DiagramSide? = null,
)

@Serializable
data class DiagramNode(
    val label: String = "",
    val note: String = "",
    val kind: String = "",
)

@Serializable
data class DiagramLoop(
    val from: Int = 0,
    val to: Int = 0,
    val label: String = "",
)

@Serializable
data class DiagramSide(
    val title: String = "",
    val tone: String = "",
    val items: List<String> = emptyList(),
)

@Serializable
data class CodeExample(
    val title: String = "",
    val lang: String = "",
    val code: String = "",
    val notes: List<String> = emptyList(),
    val variants: Map<String, String> = emptyMap(),
)

@Serializable
data class LabItem(
    val scenario: String = "",
    val title: String = "",
    val context: String = "",
    val question: String = "",
    val options: List<LabOption> = emptyList(),
    val answer: Int = 0,
    val takeaway: String = "",
)

@Serializable
data class LabOption(
    val text: String = "",
    val lang: String = "",
    val code: String = "",
    val trace: List<TraceStep> = emptyList(),
    val result: String = "",
    val verdict: String = "",
    val why: String = "",
    val variants: Map<String, String> = emptyMap(),
)

@Serializable
data class TraceStep(
    val who: String = "",
    val text: String = "",
)

@Serializable
data class QuizItem(
    val q: String = "",
    val options: List<String> = emptyList(),
    val answer: Int = 0,
    val why: String = "",
)

@Serializable
data class PracticeQuestion(
    val id: String,
    val exam: String = "CCAR-F",
    val fromCurriculum: Boolean = false,
    val curKind: String = "",
    @SerialName("task_statement")
    val taskStatement: String,
    val scenario: String = "",
    val difficulty: String = "Exam-level",
    val format: String = "single",
    val question: String,
    val options: Map<String, String> = emptyMap(),
    val correct: List<String> = emptyList(),
    val why: String = "",
    val concept: String = "",
    val explanation: String = "",
    val model: String? = null,
    val createdAt: String? = null,
)

@Serializable
data class BankExportPayload(
    val format: String = "claude-cert-coach-bank",
    val version: Int = 1,
    val exportedAt: String = "",
    val count: Int = 0,
    val questions: List<PracticeQuestion> = emptyList(),
)

@Serializable
data class BackupPayload(
    val format: String = "claude-cert-coach-backup",
    val version: Int = 1,
    val exportedAt: String = "",
    val files: Map<String, JsonElement> = emptyMap(),
    val store: Map<String, JsonElement> = emptyMap(),
)

@Serializable
data class AnsweredRecord(
    val id: String,
    val exam: String = "CCAR-F",
    @SerialName("task_statement")
    val taskStatement: String = "",
    val difficulty: String = "Exam-level",
    val isCorrect: Boolean = false,
    val chosen: List<String> = emptyList(),
    val date: String = "",
    val updatedAt: String = "",
)

@Serializable
data class HistoryEntry(
    val exam: String = "CCAR-F",
    val date: String = "",
    val kind: String = "quiz",
    val title: String = "",
    val correct: Int = 0,
    val total: Int = 0,
    val pct: Int = 0,
    val passed: Boolean? = null,
    val scaledScore: Int? = null,
)

@Serializable
data class QuizScore(
    val score: Int = 0,
    val total: Int = 0,
    val at: Long = 0L,
)

@Serializable
data class DrillBox(
    val box: Int = 0,
    val due: Long = 0L,
)

@Serializable
data class ExamSimState(
    val id: String,
    val examId: String,
    val startedAt: Long,
    val deadline: Long,
    val pausedAt: Long? = null,
    val ids: List<String> = emptyList(),
    val answers: Map<Int, List<String>> = emptyMap(),
    val flags: Set<Int> = emptySet(),
    val strikes: Map<Int, Set<String>> = emptyMap(),
    val spentMs: Map<Int, Long> = emptyMap(),
    val current: Int = 0,
    val visitAt: Long = 0L,
    val submitted: Boolean = false,
    val scenarios: List<String> = emptyList(),
    val unscoredIndices: Set<Int> = emptySet(),
    val startedClock: Boolean = true,
    val hideTimer: Boolean = false,
    val whiteboard: String = "",
    val colorScheme: String = "light",
)

@Serializable
data class AppSettings(
    val exam: String = "CCAR-F",
    val theme: String = "light",
    val uiScale: Float = 1.0f,
    val fontSerif: Boolean = false,
    val codeLang: String = "python",
    val dailyGoal: Int = 20,
)

@Serializable
data class SyncMeta(
    val token: String = "",
    val login: String = "",
    val gistId: String = "",
    val lastSync: String = "",
    val baseFiles: Map<String, JsonElement> = emptyMap(),
    val baseStore: Map<String, JsonElement> = emptyMap(),
)

data class ExamProgressSnapshot(
    val lessonsRead: Set<String> = emptySet(),
    val lessonStep: Map<String, Int> = emptyMap(),
    val quizScores: Map<String, QuizScore> = emptyMap(),
    val labScores: Map<String, Map<String, Boolean>> = emptyMap(),
    val drillBoxes: Map<String, DrillBox> = emptyMap(),
    val flashBoxes: Map<String, Int> = emptyMap(),
    val handsOnDone: Map<String, Boolean> = emptyMap(),
    val lessonFlags: Set<String> = emptySet(),
    val lastLesson: String = "",
    val lessonNotes: Map<String, String> = emptyMap(),
    val examDate: String = "",
    val savedQs: Set<String> = emptySet(),
)

data class RuleDrillCard(
    val id: String,
    val lessonId: String,
    val lessonTitle: String,
    val domain: Int,
    val rule: String,
    val wrong: String,
    val why: String,
)

data class FlashcardItem(
    val id: String,
    val kind: String, // "rule", "check", "glossary"
    val kindLabel: String,
    val task: String,
    val domain: Int,
    val front: String,
    val back: String,
    val extra: String = "",
)

data class ReadinessPillar(
    val label: String,
    val detail: String,
    val done: Boolean,
    val progress: Float,
)

data class DomainReadiness(
    val domainId: Int,
    val name: String,
    val shortName: String,
    val weight: Int,
    val lessonsDone: Int,
    val lessonsTotal: Int,
    val accuracyPct: Int?,
    val answeredCount: Int,
    val readinessPct: Int,
)

data class WeakTaskInfo(
    val taskId: String,
    val title: String,
    val domain: Int,
    val accuracyPct: Int?,
    val answeredCount: Int,
    val isRead: Boolean,
)

data class ReadinessSummary(
    val overallPct: Int,
    val lessonsDone: Int,
    val lessonsTotal: Int,
    val labsDone: Int,
    val labsTotal: Int,
    val flashcardsMastered: Int,
    val flashcardsTotal: Int,
    val trapsMastered: Int,
    val trapsTotal: Int,
    val handsOnDone: Int,
    val handsOnTotal: Int,
    val questionsAnsweredToday: Int,
    val dailyGoal: Int,
    val streakDays: Int,
    val pillars: List<ReadinessPillar>,
    val domains: List<DomainReadiness>,
    val weakestTasks: List<WeakTaskInfo>,
)

data class DomainExamResult(
    val domainId: Int,
    val name: String,
    val weight: Int,
    val correct: Int,
    val total: Int,
    val pct: Int,
)

data class ExamScoreReport(
    val correct: Int,
    val total: Int,
    val pct: Int,
    val scaledScore: Int,
    val passed: Boolean,
    val totalTimeMs: Long,
    val avgTimePerQMs: Long,
    val domains: List<DomainExamResult>,
    val missedIds: List<String>,
    val scoredCorrect: Int = correct,
    val scoredTotal: Int = total,
    val pilotCorrect: Int = 0,
    val pilotTotal: Int = 0,
)

enum class PracticeSource {
    ALL_OFFLINE,
    CURRICULUM,
    CUSTOM_BANK,
}

enum class PracticeMode(val label: String, val subtitle: String, val defaultCount: Int) {
    QUICK("Quick Drill", "5 targeted items · 3 min", 5),
    QUIZ("Standard Quiz", "10 adaptive items · 8 min", 10),
    WEAKEST("Weakest Areas", "10 items from low-accuracy & unread tasks", 10),
    MINI_MOCK("Mini Mock", "20 balanced exam-style items", 20),
    SAVED("Bookmarked", "Review questions you starred", 15),
    DOMAIN("Domain Focus", "10 items from a single domain", 10),
}

enum class SearchHitKind {
    LESSON,
    GLOSSARY,
    QUESTION,
    HANDS_ON,
}

data class SearchHit(
    val kind: SearchHitKind,
    val title: String,
    val subtitle: String,
    val badge: String,
    val lessonId: String? = null,
    val stepIndex: Int = 0,
    val questionId: String? = null,
)
