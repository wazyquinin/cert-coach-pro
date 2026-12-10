package io.github.wazyquinin.claudecertcoach.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.github.wazyquinin.claudecertcoach.audio.AudioTutorEngine
import io.github.wazyquinin.claudecertcoach.audio.AudioTutorManager
import io.github.wazyquinin.claudecertcoach.audio.AudioTutorUiState
import io.github.wazyquinin.claudecertcoach.data.StudyRepository
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.AnsweredRecord
import io.github.wazyquinin.claudecertcoach.model.AppSettings
import io.github.wazyquinin.claudecertcoach.model.CurriculumData
import io.github.wazyquinin.claudecertcoach.model.ExamProgressSnapshot
import io.github.wazyquinin.claudecertcoach.model.ExamScoreReport
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.ExamSpec
import io.github.wazyquinin.claudecertcoach.model.FlashcardItem
import io.github.wazyquinin.claudecertcoach.model.HistoryEntry
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeQuestion
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.model.ReadinessSummary
import io.github.wazyquinin.claudecertcoach.model.RuleDrillCard
import io.github.wazyquinin.claudecertcoach.model.SearchHit
import io.github.wazyquinin.claudecertcoach.model.SyncMeta
import io.github.wazyquinin.claudecertcoach.sync.DeviceFlowCode
import io.github.wazyquinin.claudecertcoach.sync.GitHubSyncManager
import io.github.wazyquinin.claudecertcoach.ui.components.MainTab
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Instant

enum class LearnSubView {
    OVERVIEW,
    LESSON,
    DRILL,
    FLASHCARDS,
    CRAM,
    HANDS_ON,
    GLOSSARY,
}

data class RuleDrillSession(
    val queue: List<String> = emptyList(),
    val index: Int = 0,
    val shown: Boolean = false,
    val got: Int = 0,
    val missed: List<String> = emptyList(),
    val requeued: Set<String> = emptySet(),
)

data class FlashcardSession(
    val deckFilter: String = "all", // all, rule, check, glossary
    val domainFilter: Int? = null,
    val unmasteredOnly: Boolean = false,
    val queue: List<String> = emptyList(),
    val index: Int = 0,
    val shown: Boolean = false,
)

data class PracticeSessionState(
    val title: String,
    val kind: String,
    val items: List<PracticeQuestion>,
    val index: Int = 0,
    val chosen: Set<String> = emptySet(),
    val strikes: Map<Int, Set<String>> = emptyMap(),
    val locked: Boolean = false,
    val correctCount: Int = 0,
    val missedIds: List<String> = emptyList(),
    val finished: Boolean = false,
)

data class CoachUiState(
    val currentTab: MainTab = MainTab.HOME,
    val exams: List<ExamSpec> = emptyList(),
    val lessonCounts: Map<String, Int> = emptyMap(),
    val activeExam: ExamSpec = ExamSpec(id = "CCAR-F", name = "Architect – Foundations"),
    val curriculum: CurriculumData = CurriculumData(),
    val settings: AppSettings = AppSettings(),
    val progress: ExamProgressSnapshot = ExamProgressSnapshot(),
    val curriculumQuestions: List<PracticeQuestion> = emptyList(),
    val customBank: List<PracticeQuestion> = emptyList(),
    val answered: List<AnsweredRecord> = emptyList(),
    val history: List<HistoryEntry> = emptyList(),
    val readiness: ReadinessSummary = ReadinessSummary(
        overallPct = 0,
        lessonsDone = 0,
        lessonsTotal = 0,
        labsDone = 0,
        labsTotal = 0,
        flashcardsMastered = 0,
        flashcardsTotal = 0,
        trapsMastered = 0,
        trapsTotal = 0,
        handsOnDone = 0,
        handsOnTotal = 0,
        questionsAnsweredToday = 0,
        dailyGoal = 20,
        streakDays = 0,
        pillars = emptyList(),
        domains = emptyList(),
        weakestTasks = emptyList(),
    ),
    val allRuleCards: List<RuleDrillCard> = emptyList(),
    val allFlashcards: List<FlashcardItem> = emptyList(),
    val learnView: LearnSubView = LearnSubView.OVERVIEW,
    val activeLessonId: String? = null,
    val activeLessonStep: Int = 0,
    val ruleDrill: RuleDrillSession? = null,
    val flashcards: FlashcardSession = FlashcardSession(),
    val savedExamSim: ExamSimState? = null,
    val activeExamSim: ExamSimState? = null,
    val activeExamReport: ExamScoreReport? = null,
    val examSimRemainingMs: Long = 0L,
    val examSimInReview: Boolean = false,
    val practiceSession: PracticeSessionState? = null,
    val syncMeta: SyncMeta = SyncMeta(),
    val deviceFlow: DeviceFlowCode? = null,
    val syncBusy: Boolean = false,
    val syncMessage: String = "",
    val toastMessage: String? = null,
    val searchQuery: String = "",
    val searchHits: List<SearchHit> = emptyList(),
    val audioState: AudioTutorUiState = AudioTutorUiState(),
)

class CoachViewModel(application: Application) : AndroidViewModel(application) {

    val repo = StudyRepository(application)
    private val syncManager = GitHubSyncManager(repo)
    private val audioTutor = AudioTutorManager(
        context = application,
        onLessonFinished = { finishedId -> handleAudioLessonFinished(finishedId) },
        onToast = { msg -> showToast(msg) },
    )

    private val _ui = MutableStateFlow(CoachUiState())
    val ui: StateFlow<CoachUiState> = _ui.asStateFlow()

    private var timerJob: Job? = null
    private var deviceFlowCancelled = false

    init {
        refreshAll(initialBoot = true)
        audioTutor.state
            .onEach { a -> _ui.update { it.copy(audioState = a) } }
            .launchIn(viewModelScope)
    }

    override fun onCleared() {
        super.onCleared()
        timerJob?.cancel()
        audioTutor.shutdown()
    }

    fun refreshAll(initialBoot: Boolean = false) {
        val bundle = repo.loadBundle()
        val settings = repo.getSettings()
        val exam = repo.getExam(settings.exam)
        val curriculum = repo.getCurriculum(exam.id)
        val progress = repo.getProgress(exam.id)
        val customBank = repo.getCustomBank(exam.id)
        val curriculumQs = ExamEngine.synthesizeCurriculumQuestions(exam, curriculum)
        val answered = repo.getAnswered(exam.id)
        val history = repo.getHistory(exam.id)
        val readiness = ExamEngine.computeReadiness(
            exam = exam,
            curriculum = curriculum,
            progress = progress,
            answered = answered,
            history = history,
            dailyGoal = settings.dailyGoal,
        )
        val drillCards = ExamEngine.buildRuleDrillCards(curriculum)
        val flashCards = ExamEngine.buildFlashcards(exam, curriculum)
        val savedSim = repo.loadExamSim(exam.id)?.takeIf { !it.submitted }
        val lessonCounts = bundle.exams.associate { it.id to (bundle.curricula[it.id]?.lessons?.size ?: 0) }
        val syncMeta = repo.getSyncMeta()

        _ui.update { prev ->
            val fcFiltered = filterFlashcards(flashCards, progress.flashBoxes, prev.flashcards)
            val updatedFc = if (prev.flashcards.queue.isEmpty() || prev.activeExam.id != exam.id) {
                prev.flashcards.copy(queue = fcFiltered.map { it.id }, index = 0, shown = false)
            } else {
                prev.flashcards
            }
            prev.copy(
                exams = bundle.exams,
                lessonCounts = lessonCounts,
                activeExam = exam,
                curriculum = curriculum,
                settings = settings,
                progress = progress,
                curriculumQuestions = curriculumQs,
                customBank = customBank,
                answered = answered,
                history = history,
                readiness = readiness,
                allRuleCards = drillCards,
                allFlashcards = flashCards,
                flashcards = updatedFc,
                savedExamSim = savedSim,
                syncMeta = syncMeta,
                learnView = if (!initialBoot && prev.activeExam.id != exam.id) LearnSubView.OVERVIEW else prev.learnView,
                activeLessonId = if (!initialBoot && prev.activeExam.id != exam.id) null else prev.activeLessonId,
                ruleDrill = if (!initialBoot && prev.activeExam.id != exam.id) null else prev.ruleDrill,
                searchHits = if (prev.searchQuery.isNotBlank()) {
                    ExamEngine.searchAll(prev.searchQuery, exam, curriculum, curriculumQs + customBank)
                } else {
                    emptyList()
                },
            )
        }
    }

    fun clearToast() {
        _ui.update { it.copy(toastMessage = null) }
    }

    fun showToast(msg: String) {
        _ui.update { it.copy(toastMessage = msg) }
    }

    fun selectTab(tab: MainTab) {
        _ui.update { it.copy(currentTab = tab) }
    }

    fun switchExam(examId: String) {
        repo.saveSettings { it.copy(exam = examId) }
        refreshAll()
        showToast("Switched to $examId")
    }

    fun updateTheme(theme: String) {
        repo.saveSettings { it.copy(theme = theme) }
        refreshAll()
    }

    fun toggleTheme() {
        val next = if (_ui.value.settings.theme == "dark") "light" else "dark"
        updateTheme(next)
    }

    fun updateUiScale(scale: Float) {
        val rounded = (kotlin.math.round(scale * 20f) / 20f).coerceIn(0.90f, 1.20f)
        repo.saveSettings { it.copy(uiScale = rounded) }
        _ui.update { it.copy(settings = it.settings.copy(uiScale = rounded)) }
    }

    fun setFontSerif(serif: Boolean) {
        repo.saveSettings { it.copy(fontSerif = serif) }
        _ui.update { it.copy(settings = it.settings.copy(fontSerif = serif)) }
    }

    fun setCodeLang(lang: String) {
        repo.saveSettings { it.copy(codeLang = lang) }
        refreshAll()
    }

    fun setDailyGoal(goal: Int) {
        repo.saveSettings { it.copy(dailyGoal = goal) }
        refreshAll()
    }

    fun setExamDate(date: String) {
        repo.setExamDate(_ui.value.activeExam.id, date)
        refreshAll()
        if (_ui.value.syncMeta.token.isNotBlank() && !_ui.value.syncBusy) syncNow()
    }

    fun updateSearchQuery(query: String) {
        val st = _ui.value
        val hits = ExamEngine.searchAll(
            query = query,
            exam = st.activeExam,
            curriculum = st.curriculum,
            bank = st.customBank + st.curriculumQuestions,
        )
        _ui.update { it.copy(searchQuery = query, searchHits = hits) }
    }

    // ---------- Learn Navigation & Actions ----------
    fun openLearnView(view: LearnSubView) {
        _ui.update { it.copy(currentTab = MainTab.LEARN, learnView = view) }
    }

    fun openLesson(lessonId: String, stepIndex: Int? = null) {
        val examId = _ui.value.activeExam.id
        val step = stepIndex ?: (_ui.value.progress.lessonStep[lessonId] ?: 0)
        repo.setLessonStep(examId, lessonId, step.coerceIn(0, 4))
        refreshAll()
        _ui.update {
            it.copy(
                currentTab = MainTab.LEARN,
                learnView = LearnSubView.LESSON,
                activeLessonId = lessonId,
                activeLessonStep = step.coerceIn(0, 4),
            )
        }
    }

    fun setLessonStep(step: Int) {
        val lessonId = _ui.value.activeLessonId ?: return
        val clamped = step.coerceIn(0, 4)
        repo.setLessonStep(_ui.value.activeExam.id, lessonId, clamped)
        _ui.update { it.copy(activeLessonStep = clamped) }
        refreshAll()
    }

    fun toggleLessonRead(lessonId: String) {
        val cur = lessonId in _ui.value.progress.lessonsRead
        repo.setLessonRead(_ui.value.activeExam.id, lessonId, !cur)
        refreshAll()
    }

    fun toggleLessonFlag(lessonId: String) {
        repo.toggleLessonFlag(_ui.value.activeExam.id, lessonId)
        refreshAll()
    }

    fun saveLessonNote(lessonId: String, note: String) {
        repo.setLessonNote(_ui.value.activeExam.id, lessonId, note)
        refreshAll()
    }

    fun recordLabResult(lessonId: String, labIndex: Int, passed: Boolean) {
        repo.recordLabAttempt(_ui.value.activeExam.id, lessonId, labIndex, passed)
        refreshAll()
    }

    fun recordLessonQuizResult(lessonId: String, score: Int, total: Int) {
        val examId = _ui.value.activeExam.id
        repo.recordQuizScore(examId, lessonId, score, total)
        val lesson = _ui.value.curriculum.lessons.find { it.id == lessonId }
        val pct = if (total > 0) ((score * 100.0) / total).toInt() else 0
        repo.addHistory(
            HistoryEntry(
                exam = examId,
                date = Instant.now().toString(),
                kind = "lesson-quiz",
                title = "Lesson $lessonId ${lesson?.title ?: ""}".trim(),
                correct = score,
                total = total,
                pct = pct,
            )
        )
        refreshAll()
    }

    fun toggleHandsOnStep(exerciseId: String, stepIndex: Int) {
        repo.toggleHandsOnStep(_ui.value.activeExam.id, exerciseId, stepIndex)
        refreshAll()
    }

    // ---------- Rule Drill ----------
    fun startRuleDrill() {
        val st = _ui.value
        if (st.allRuleCards.isEmpty()) return
        val q = ExamEngine.pickRuleDrillQueue(
            cards = st.allRuleCards,
            drillBoxes = st.progress.drillBoxes,
            quizScores = st.progress.quizScores,
        )
        _ui.update {
            it.copy(
                currentTab = MainTab.LEARN,
                learnView = LearnSubView.DRILL,
                ruleDrill = RuleDrillSession(queue = q),
            )
        }
    }

    fun revealRuleDrill() {
        _ui.update { it.copy(ruleDrill = it.ruleDrill?.copy(shown = true)) }
    }

    fun gradeRuleDrill(gotIt: Boolean) {
        val st = _ui.value
        val d = st.ruleDrill ?: return
        val id = d.queue.getOrNull(d.index) ?: return
        repo.updateDrillBox(st.activeExam.id, id, gotIt)
        val nextMissed = if (!gotIt && id !in d.missed) d.missed + id else d.missed
        val shouldRequeue = !gotIt && id !in d.requeued
        val nextQueue = if (shouldRequeue) d.queue + id else d.queue
        val nextRequeued = if (shouldRequeue) d.requeued + id else d.requeued
        _ui.update {
            it.copy(
                ruleDrill = d.copy(
                    queue = nextQueue,
                    index = d.index + 1,
                    shown = false,
                    got = if (gotIt) d.got + 1 else d.got,
                    missed = nextMissed,
                    requeued = nextRequeued,
                )
            )
        }
        refreshAll()
    }

    // ---------- Flashcards ----------
    private fun filterFlashcards(
        all: List<FlashcardItem>,
        boxes: Map<String, Int>,
        fc: FlashcardSession,
    ): List<FlashcardItem> = all.filter { card ->
        (fc.deckFilter == "all" || card.kind == fc.deckFilter) &&
            (fc.domainFilter == null || card.domain == fc.domainFilter) &&
            (!fc.unmasteredOnly || (boxes[card.id] ?: 0) < 1)
    }

    fun updateFlashcardFilter(
        deckFilter: String = _ui.value.flashcards.deckFilter,
        domainFilter: Int? = _ui.value.flashcards.domainFilter,
        unmasteredOnly: Boolean = _ui.value.flashcards.unmasteredOnly,
        shuffle: Boolean = false,
    ) {
        val st = _ui.value
        val next = st.flashcards.copy(
            deckFilter = deckFilter,
            domainFilter = domainFilter,
            unmasteredOnly = unmasteredOnly,
            index = 0,
            shown = false,
        )
        var ids = filterFlashcards(st.allFlashcards, st.progress.flashBoxes, next).map { it.id }
        if (shuffle) ids = ids.shuffled()
        _ui.update { it.copy(flashcards = next.copy(queue = ids)) }
    }

    fun flipFlashcard() {
        _ui.update { it.copy(flashcards = it.flashcards.copy(shown = !it.flashcards.shown)) }
    }

    fun moveFlashcard(delta: Int) {
        val fc = _ui.value.flashcards
        if (fc.queue.isEmpty()) return
        val nextIdx = (fc.index + delta).coerceIn(0, fc.queue.lastIndex)
        _ui.update { it.copy(flashcards = fc.copy(index = nextIdx, shown = false)) }
    }

    fun gradeFlashcard(mastered: Boolean) {
        val st = _ui.value
        val fc = st.flashcards
        val id = fc.queue.getOrNull(fc.index) ?: return
        repo.updateFlashBox(st.activeExam.id, id, mastered)
        _ui.update { it.copy(flashcards = fc.copy(index = fc.index + 1, shown = false)) }
        refreshAll()
    }

    // ---------- Practice Session ----------
    fun startPractice(
        mode: PracticeMode,
        source: PracticeSource = PracticeSource.ALL_OFFLINE,
        level: Int = 0,
        domainFilter: Int? = null,
        taskOnly: String? = null,
        customCount: Int? = null,
        customIds: List<String>? = null,
    ) {
        val st = _ui.value
        val allPool = st.customBank + st.curriculumQuestions
        val items = when {
            !customIds.isNullOrEmpty() -> {
                val byId = allPool.associateBy { it.id }
                customIds.mapNotNull { byId[it] }
            }
            !taskOnly.isNullOrBlank() -> {
                allPool.filter { it.taskStatement == taskOnly }.shuffled().take(customCount ?: 10)
            }
            else -> {
                val weakIds = st.readiness.weakestTasks.map { it.taskId }.toSet()
                ExamEngine.selectPracticeBatch(
                    mode = mode,
                    source = source,
                    level = level,
                    domainFilter = domainFilter,
                    customBank = st.customBank,
                    curriculumPool = st.curriculumQuestions,
                    answered = st.answered,
                    savedIds = st.progress.savedQs,
                    weakTaskIds = weakIds,
                    countOverride = customCount,
                )
            }
        }
        if (items.isEmpty()) {
            showToast("No matching questions available in this filter.")
            return
        }
        val title = when {
            !taskOnly.isNullOrBlank() -> "Task $taskOnly Practice"
            domainFilter != null -> "Domain $domainFilter Focus"
            else -> mode.label
        }
        _ui.update {
            it.copy(
                practiceSession = PracticeSessionState(
                    title = title,
                    kind = mode.name.lowercase(),
                    items = items,
                )
            )
        }
    }

    fun togglePracticeOption(letter: String) {
        val p = _ui.value.practiceSession ?: return
        if (p.locked || p.finished) return
        val q = p.items.getOrNull(p.index) ?: return
        val next = if (q.format == "select_two") {
            val cur = p.chosen.toMutableSet()
            if (letter in cur) cur.remove(letter) else if (cur.size < 2) cur.add(letter)
            cur
        } else {
            setOf(letter)
        }
        _ui.update { it.copy(practiceSession = p.copy(chosen = next)) }
    }

    fun togglePracticeStrike(letter: String) {
        val p = _ui.value.practiceSession ?: return
        if (p.locked) return
        val cur = p.strikes[p.index].orEmpty().toMutableSet()
        if (letter in cur) cur.remove(letter) else cur.add(letter)
        _ui.update { it.copy(practiceSession = p.copy(strikes = p.strikes + (p.index to cur))) }
    }

    fun submitPracticeAnswer() {
        val st = _ui.value
        val p = st.practiceSession ?: return
        val q = p.items.getOrNull(p.index) ?: return
        val need = if (q.format == "select_two") 2 else 1
        if (p.chosen.size < need || p.locked) return

        val picked = p.chosen.sorted()
        val isCorrect = picked == q.correct.sorted()
        repo.upsertAnswered(
            AnsweredRecord(
                id = q.id,
                exam = st.activeExam.id,
                taskStatement = q.taskStatement,
                difficulty = q.difficulty,
                isCorrect = isCorrect,
                chosen = picked,
                date = Instant.now().toString(),
            )
        )
        _ui.update {
            it.copy(
                practiceSession = p.copy(
                    locked = true,
                    correctCount = if (isCorrect) p.correctCount + 1 else p.correctCount,
                    missedIds = if (!isCorrect) p.missedIds + q.id else p.missedIds,
                )
            )
        }
        refreshAll()
    }

    fun nextPracticeQuestion() {
        val st = _ui.value
        val p = st.practiceSession ?: return
        val nextIndex = p.index + 1
        if (nextIndex >= p.items.size) {
            val total = p.items.size.coerceAtLeast(1)
            val pct = ((p.correctCount * 100.0) / total).toInt()
            repo.addHistory(
                HistoryEntry(
                    exam = st.activeExam.id,
                    date = Instant.now().toString(),
                    kind = p.kind,
                    title = p.title,
                    correct = p.correctCount,
                    total = p.items.size,
                    pct = pct,
                )
            )
            _ui.update { it.copy(practiceSession = p.copy(finished = true)) }
            refreshAll()
        } else {
            _ui.update {
                it.copy(
                    practiceSession = p.copy(
                        index = nextIndex,
                        chosen = emptySet(),
                        locked = false,
                    )
                )
            }
        }
    }

    fun closePractice() {
        _ui.update { it.copy(practiceSession = null) }
    }

    fun toggleSavedQuestion(questionId: String) {
        repo.toggleSavedQuestion(_ui.value.activeExam.id, questionId)
        refreshAll()
    }

    // ---------- Full Timed Exam Simulator ----------
    fun startNewExamSimulation() {
        val st = _ui.value
        val pool = st.customBank + st.curriculumQuestions
        if (pool.size < st.activeExam.items) {
            showToast("Exam needs ${st.activeExam.items} questions (${pool.size} available).")
            return
        }
        audioStop()
        val poolById = pool.associateBy { it.id }
        val ids = ExamEngine.buildExamSimulation(
            exam = st.activeExam,
            pool = pool,
            answered = st.answered,
            curriculumScenarios = st.curriculum.scenarios,
        )
        val unscored = ExamEngine.pickUnscoredPilotIndices(st.activeExam, ids, poolById)
        val scenSet = (st.curriculum.scenarios.map { it.name } + st.activeExam.scenarios.map { it.name }).toSet()
        val activeScenarios = ids.mapNotNull { poolById[it]?.scenario?.takeIf { s -> s in scenSet } }.distinct()
        val now = System.currentTimeMillis()
        val deadline = now + st.activeExam.minutes * 60_000L
        val sim = ExamSimState(
            id = "x$now",
            examId = st.activeExam.id,
            startedAt = now,
            deadline = deadline,
            ids = ids,
            visitAt = now,
            scenarios = activeScenarios,
            unscoredIndices = unscored,
            startedClock = false,
        )
        repo.saveExamSim(sim)
        activateExamSim(sim)
    }

    fun beginExamClock() {
        val st = _ui.value
        val sim = st.activeExamSim ?: return
        if (sim.startedClock) return
        val now = System.currentTimeMillis()
        val started = sim.copy(
            startedClock = true,
            startedAt = now,
            deadline = now + st.activeExam.minutes * 60_000L,
            visitAt = now,
        )
        repo.saveExamSim(started)
        activateExamSim(started)
    }

    fun resumeExamSimulation() {
        val saved = _ui.value.savedExamSim ?: return
        audioStop()
        val now = System.currentTimeMillis()
        val resumed = saved.copy(visitAt = now)
        activateExamSim(resumed)
        if (resumed.startedClock && resumed.pausedAt == null && now >= resumed.deadline) {
            submitExamSimulation()
        }
    }

    fun discardSavedExamSimulation() {
        repo.clearExamSim(_ui.value.activeExam.id)
        timerJob?.cancel()
        _ui.update {
            it.copy(
                savedExamSim = null,
                activeExamSim = null,
                activeExamReport = null,
                examSimInReview = false,
            )
        }
        refreshAll()
    }

    private fun activateExamSim(sim: ExamSimState) {
        val rem = if (!sim.startedClock) {
            _ui.value.activeExam.minutes * 60_000L
        } else {
            (sim.deadline - (sim.pausedAt ?: System.currentTimeMillis())).coerceAtLeast(0L)
        }
        _ui.update {
            it.copy(
                activeExamSim = sim,
                activeExamReport = null,
                examSimInReview = false,
                examSimRemainingMs = rem,
            )
        }
        startExamClockLoop()
    }

    private fun startExamClockLoop() {
        timerJob?.cancel()
        timerJob = viewModelScope.launch {
            while (true) {
                val sim = _ui.value.activeExamSim ?: break
                if (sim.submitted) break
                val rem = if (!sim.startedClock) {
                    _ui.value.activeExam.minutes * 60_000L
                } else {
                    val now = sim.pausedAt ?: System.currentTimeMillis()
                    (sim.deadline - now).coerceAtLeast(0L)
                }
                _ui.update { it.copy(examSimRemainingMs = rem) }
                if (sim.startedClock && sim.pausedAt == null && rem <= 0L) {
                    submitExamSimulation()
                    break
                }
                delay(1000L)
            }
        }
    }

    private fun commitCurrentQuestionTime(sim: ExamSimState): ExamSimState {
        if (!sim.startedClock || sim.pausedAt != null || sim.submitted) return sim
        val now = System.currentTimeMillis()
        val elapsed = (now - sim.visitAt).coerceAtLeast(0L)
        val cur = sim.spentMs[sim.current] ?: 0L
        return sim.copy(
            spentMs = sim.spentMs + (sim.current to (cur + elapsed)),
            visitAt = now,
        )
    }

    fun examGoTo(index: Int) {
        val sim = _ui.value.activeExamSim ?: return
        val timed = commitCurrentQuestionTime(sim)
        val next = timed.copy(current = index.coerceIn(0, (timed.ids.size - 1).coerceAtLeast(0)))
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next, examSimInReview = false) }
    }

    fun examToggleAnswer(letter: String, format: String) {
        val sim = _ui.value.activeExamSim ?: return
        if (sim.submitted || sim.pausedAt != null) return
        val cur = sim.answers[sim.current].orEmpty().toMutableList()
        if (format == "select_two") {
            if (letter in cur) cur.remove(letter) else if (cur.size < 2) cur.add(letter)
        } else {
            cur.clear()
            cur.add(letter)
        }
        val next = sim.copy(answers = sim.answers + (sim.current to cur.sorted()))
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examToggleStrike(letter: String) {
        val sim = _ui.value.activeExamSim ?: return
        if (sim.submitted || sim.pausedAt != null) return
        val cur = sim.strikes[sim.current].orEmpty().toMutableSet()
        if (letter in cur) cur.remove(letter) else cur.add(letter)
        val next = sim.copy(strikes = sim.strikes + (sim.current to cur))
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examToggleFlag() {
        val sim = _ui.value.activeExamSim ?: return
        if (sim.submitted || sim.pausedAt != null) return
        val nextFlags = if (sim.current in sim.flags) sim.flags - sim.current else sim.flags + sim.current
        val next = sim.copy(flags = nextFlags)
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examTogglePause() {
        val sim = _ui.value.activeExamSim ?: return
        if (sim.submitted) return
        val now = System.currentTimeMillis()
        val next = if (sim.pausedAt == null) {
            commitCurrentQuestionTime(sim).copy(pausedAt = now)
        } else {
            val pausedDur = (now - sim.pausedAt).coerceAtLeast(0L)
            sim.copy(deadline = sim.deadline + pausedDur, pausedAt = null, visitAt = now)
        }
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examSetReview(inReview: Boolean) {
        val sim = _ui.value.activeExamSim ?: return
        val next = commitCurrentQuestionTime(sim)
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next, examSimInReview = inReview) }
    }

    fun examToggleHideTimer() {
        val sim = _ui.value.activeExamSim ?: return
        val next = sim.copy(hideTimer = !sim.hideTimer)
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examUpdateWhiteboard(text: String) {
        val sim = _ui.value.activeExamSim ?: return
        val next = sim.copy(whiteboard = text)
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun examCycleColorScheme() {
        val sim = _ui.value.activeExamSim ?: return
        val nextMode = when (sim.colorScheme) {
            "light" -> "dark"
            "dark" -> "yellow"
            else -> "light"
        }
        val next = sim.copy(colorScheme = nextMode)
        repo.saveExamSim(next)
        _ui.update { it.copy(activeExamSim = next) }
    }

    fun submitExamSimulation() {
        val st = _ui.value
        val sim = st.activeExamSim ?: return
        if (sim.submitted) return
        timerJob?.cancel()
        val finalized = commitCurrentQuestionTime(sim).copy(submitted = true, pausedAt = null)
        val poolById = (st.customBank + st.curriculumQuestions).associateBy { it.id }
        val report = ExamEngine.scoreExam(st.activeExam, finalized, poolById)

        val nowIso = Instant.now().toString()
        finalized.ids.forEachIndexed { idx, qId ->
            val q = poolById[qId] ?: return@forEachIndexed
            val picked = finalized.answers[idx].orEmpty().sorted()
            repo.upsertAnswered(
                AnsweredRecord(
                    id = q.id,
                    exam = st.activeExam.id,
                    taskStatement = q.taskStatement,
                    difficulty = q.difficulty,
                    isCorrect = picked.isNotEmpty() && picked == q.correct.sorted(),
                    chosen = picked,
                    date = nowIso,
                )
            )
        }
        repo.addHistory(
            HistoryEntry(
                exam = st.activeExam.id,
                date = nowIso,
                kind = "exam",
                title = "${st.activeExam.id} Full Exam Simulation",
                correct = report.correct,
                total = report.total,
                pct = report.pct,
                passed = report.passed,
                scaledScore = report.scaledScore,
            )
        )
        repo.clearExamSim(st.activeExam.id)
        _ui.update {
            it.copy(
                activeExamSim = finalized,
                activeExamReport = report,
                savedExamSim = null,
                examSimInReview = false,
            )
        }
        refreshAll()
    }

    fun exitExamSimulation() {
        timerJob?.cancel()
        _ui.update {
            it.copy(
                activeExamSim = null,
                activeExamReport = null,
                examSimInReview = false,
            )
        }
        refreshAll()
    }

    // ---------- Bank & Backup Import/Export ----------
    fun importBankFromJson(rawJson: String) {
        val st = _ui.value
        runCatching {
            val result = ExamEngine.validateAndNormalizeBankImport(
                rawJson = rawJson,
                defaultExamId = st.activeExam.id,
                exams = st.exams,
                existing = st.customBank + st.curriculumQuestions,
            )
            repo.addCustomBankQuestions(result.added)
            refreshAll()
            showToast("Imported ${result.added.size} question(s) (${result.skipped} skipped).")
        }.onFailure { err ->
            showToast(err.message ?: "Import failed.")
        }
    }

    fun exportActiveBankJson(): String {
        val st = _ui.value
        return ExamEngine.exportBankJson(st.activeExam.id, st.customBank)
    }

    fun clearActiveCustomBank() {
        repo.clearCustomBank(_ui.value.activeExam.id)
        refreshAll()
        showToast("Cleared custom bank for ${_ui.value.activeExam.id}.")
    }

    fun exportBackupJson(): String = repo.exportBackupJson()

    fun importBackupJson(rawJson: String) {
        runCatching {
            repo.importBackupJson(rawJson)
            refreshAll()
            showToast("Study backup restored.")
        }.onFailure { err ->
            showToast(err.message ?: "Could not restore backup.")
        }
    }

    fun resetProgressForActiveExam() {
        val exId = _ui.value.activeExam.id
        repo.resetProgressForExam(exId)
        refreshAll()
        showToast("Reset progress for $exId.")
        if (_ui.value.syncMeta.token.isNotBlank() && !_ui.value.syncBusy) syncNow()
    }

    fun wipeAllLocalData() {
        repo.wipeAllSyncedData()
        refreshAll()
        showToast("All local study data reset.")
        if (_ui.value.syncMeta.token.isNotBlank() && !_ui.value.syncBusy) syncNow()
    }

    fun resetCloudAndLocalData() {
        if (_ui.value.syncBusy) return
        viewModelScope.launch {
            _ui.update { it.copy(syncBusy = true, syncMessage = "Resetting cloud sync gist...") }
            runCatching {
                syncManager.resetCloudAndLocal()
            }.onSuccess { outcome ->
                refreshAll()
                _ui.update {
                    it.copy(
                        syncMeta = outcome.meta,
                        syncBusy = false,
                        syncMessage = outcome.message,
                        toastMessage = "Cloud sync gist & local data reset.",
                    )
                }
            }.onFailure { err ->
                _ui.update {
                    it.copy(
                        syncBusy = false,
                        syncMessage = err.message ?: "Reset failed.",
                    )
                }
            }
        }
    }

    // ---------- GitHub Gist Sync ----------
    fun startGitHubDeviceFlow() {
        if (_ui.value.syncBusy) return
        deviceFlowCancelled = false
        viewModelScope.launch {
            _ui.update { it.copy(syncBusy = true, syncMessage = "Starting GitHub sign-in...") }
            runCatching {
                val code = syncManager.startDeviceFlow()
                _ui.update { it.copy(deviceFlow = code, syncMessage = "Authorize on GitHub using code ${code.userCode}") }
                syncManager.awaitDeviceToken(code) { deviceFlowCancelled }
            }.onSuccess { meta ->
                _ui.update { it.copy(deviceFlow = null, syncMeta = meta, syncMessage = "Connected as ${meta.login}. Syncing...") }
                syncNowInternal()
            }.onFailure { err ->
                _ui.update {
                    it.copy(
                        deviceFlow = null,
                        syncBusy = false,
                        syncMessage = err.message ?: "GitHub sign-in failed.",
                    )
                }
            }
        }
    }

    fun cancelGitHubDeviceFlow() {
        deviceFlowCancelled = true
        _ui.update { it.copy(deviceFlow = null, syncBusy = false, syncMessage = "") }
    }

    fun syncNow() {
        if (_ui.value.syncBusy) return
        viewModelScope.launch {
            _ui.update { it.copy(syncBusy = true, syncMessage = "Syncing with GitHub Gist...") }
            syncNowInternal()
        }
    }

    private suspend fun syncNowInternal() {
        runCatching {
            syncManager.syncNow()
        }.onSuccess { outcome ->
            refreshAll()
            _ui.update {
                it.copy(
                    syncMeta = outcome.meta,
                    syncBusy = false,
                    syncMessage = outcome.message,
                )
            }
        }.onFailure { err ->
            _ui.update {
                it.copy(
                    syncBusy = false,
                    syncMessage = err.message ?: "Sync failed.",
                )
            }
        }
    }

    fun disconnectGitHub() {
        repo.clearSyncMeta()
        _ui.update {
            it.copy(
                syncMeta = SyncMeta(),
                deviceFlow = null,
                syncMessage = "Disconnected from GitHub.",
            )
        }
    }

    // ---------- Offline Audio Tutor (Listen Mode) ----------
    fun startLessonAudio(lessonId: String) {
        val st = _ui.value
        if (st.audioState.active && st.audioState.lessonId == lessonId && !st.audioState.isPlaylist) {
            audioTutor.togglePlayPause()
            return
        }
        val lesson = st.curriculum.lessons.find { it.id == lessonId } ?: return
        val segments = AudioTutorEngine.buildLessonSegments(st.activeExam, lesson)
        val title = "${lesson.id} ${ExamEngine.taskDisplayName(st.activeExam, lesson)}"
        audioTutor.playSegments(
            title = title,
            lessonId = lesson.id,
            isPlaylist = false,
            segments = segments,
        )
    }

    fun startCramAudio(domainFilter: Int? = null) {
        val st = _ui.value
        val segments = AudioTutorEngine.buildCramPlaylist(st.activeExam, st.curriculum.lessons, domainFilter)
        val label = if (domainFilter == null) "${st.activeExam.id} Rules & Traps" else "${st.activeExam.id} Domain $domainFilter Rules"
        audioTutor.playSegments(
            title = label,
            lessonId = null,
            isPlaylist = true,
            segments = segments,
        )
    }

    private fun handleAudioLessonFinished(finishedId: String?) {
        val st = _ui.value
        val idx = st.curriculum.lessons.indexOfFirst { it.id == finishedId }
        val next = if (idx >= 0) st.curriculum.lessons.getOrNull(idx + 1) else null
        if (next != null) {
            openLesson(next.id, 0)
            startLessonAudio(next.id)
        } else {
            audioTutor.stop()
            showToast("Finished listening through ${st.activeExam.id}.")
        }
    }

    fun audioTogglePlay() = audioTutor.togglePlayPause()
    fun audioPrev() = audioTutor.seekRelative(-1)
    fun audioNext() = audioTutor.seekRelative(1)
    fun audioCycleSpeed() = audioTutor.cycleSpeed()
    fun audioToggleAutoNext() = audioTutor.toggleAutoNext()
    fun audioCycleVoice() = audioTutor.cycleVoice()
    fun audioStop() = audioTutor.stop()
}
