package io.github.wazyquinin.claudecertcoach.domain

import io.github.wazyquinin.claudecertcoach.model.AnsweredRecord
import io.github.wazyquinin.claudecertcoach.model.BankExportPayload
import io.github.wazyquinin.claudecertcoach.model.CurriculumData
import io.github.wazyquinin.claudecertcoach.model.DomainExamResult
import io.github.wazyquinin.claudecertcoach.model.DomainReadiness
import io.github.wazyquinin.claudecertcoach.model.DrillBox
import io.github.wazyquinin.claudecertcoach.model.ExamDomain
import io.github.wazyquinin.claudecertcoach.model.ExamProgressSnapshot
import io.github.wazyquinin.claudecertcoach.model.ExamScoreReport
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.ExamSpec
import io.github.wazyquinin.claudecertcoach.model.FlashcardItem
import io.github.wazyquinin.claudecertcoach.model.HistoryEntry
import io.github.wazyquinin.claudecertcoach.model.Lesson
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeQuestion
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.model.ReadinessPillar
import io.github.wazyquinin.claudecertcoach.model.ReadinessSummary
import io.github.wazyquinin.claudecertcoach.model.RuleDrillCard
import io.github.wazyquinin.claudecertcoach.model.ScenarioBrief
import io.github.wazyquinin.claudecertcoach.model.SearchHit
import io.github.wazyquinin.claudecertcoach.model.SearchHitKind
import io.github.wazyquinin.claudecertcoach.model.WeakTaskInfo
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.random.Random

object ExamEngine {

    val LETTERS = listOf("A", "B", "C", "D")
    val DRILL_DAYS = listOf(1, 3, 7, 14, 30)
    private val VALID_DIFFS = setOf("Exam-level", "Expert", "Diabolical")
    private val VALID_FORMATS = setOf("single", "select_two")
    private val TASK_REGEX = Regex("^[1-9]\\.[1-9][0-9]?$")

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
        encodeDefaults = true
    }

    private val DISPLAY_DATE_FMT = DateTimeFormatter.ofPattern("EEE, MMM d, yyyy", Locale.US)
    private val MD_LINK_REGEX = Regex("!?\\[([^\\]]+)]\\([^)]+\\)")
    private val MD_BOLD_REGEX = Regex("\\*\\*(.+?)\\*\\*")
    private val MD_ITALIC_REGEX = Regex("(?<![\\w*])\\*([^\\s*][^*\\n]*?[^\\s*]|[^\\s*])\\*(?![\\w*])")

    fun stripMarkdownInline(text: String): String {
        if (text.isEmpty()) return ""
        val out = StringBuilder(text.length)
        var i = 0
        val n = text.length
        while (i < n) {
            if (text[i] == '`') {
                var openLen = 0
                while (i + openLen < n && text[i + openLen] == '`') openLen++
                val delimiter = "`".repeat(openLen)
                val closeIdx = text.indexOf(delimiter, i + openLen)
                if (closeIdx > i + openLen) {
                    val inner = text.substring(i + openLen, closeIdx)
                        .let { if (openLen >= 2) it.trim() else it }
                    out.append(inner)
                    i = closeIdx + openLen
                } else if (openLen >= 3) {
                    val lineEnd = text.indexOf('\n', i + openLen).let { if (it == -1) n else it }
                    val singleEnd = text.indexOf('`', i + openLen).takeIf { it in (i + openLen + 1)..minOf(lineEnd, i + openLen + 24) }
                    if (singleEnd != null) {
                        out.append(text.substring(i + openLen, singleEnd).trim())
                        i = singleEnd + 1
                    } else {
                        var j = i + openLen
                        while (j < n && (text[j].isLetterOrDigit() || text[j] == '_' || text[j] == '-')) j++
                        if (j > i + openLen) {
                            out.append(text.substring(i + openLen, j))
                            i = j
                        } else {
                            i += openLen
                        }
                    }
                } else {
                    i += openLen
                }
            } else {
                // Consume maximal non-backtick chunk and strip markdown formatting only outside code spans
                val nextTick = text.indexOf('`', i).let { if (it == -1) n else it }
                val chunk = text.substring(i, nextTick)
                    .replace(MD_LINK_REGEX, "$1")
                    .replace(MD_BOLD_REGEX, "$1")
                    .replace(MD_ITALIC_REGEX, "$1")
                    .replace("**", "")
                out.append(chunk)
                i = nextTick
            }
        }
        return out.toString()
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    fun taskDisplayName(exam: ExamSpec, lesson: Lesson): String {
        val parts = lesson.id.split('.')
        val dIdx = parts.getOrNull(0)?.toIntOrNull()?.minus(1) ?: -1
        val tIdx = parts.getOrNull(1)?.toIntOrNull()?.minus(1) ?: -1
        val taskName = exam.domains.getOrNull(dIdx)?.tasks?.getOrNull(tIdx)?.name
        return stripMarkdownInline(taskName ?: lesson.title)
    }

    fun synthesizeCurriculumQuestions(
        exam: ExamSpec,
        curriculum: CurriculumData,
    ): List<PracticeQuestion> {
        val domainNames = exam.domains.mapIndexed { idx, d -> (idx + 1) to d.name }.toMap()
        val out = ArrayList<PracticeQuestion>(curriculum.lessons.size * 6)

        for (lesson in curriculum.lessons) {
            val study = lesson.study ?: continue
            val dName = domainNames[lesson.domain] ?: "Domain ${lesson.domain}"
            val scenarios = lesson.scenarios.ifEmpty { listOf(dName) }

            study.quiz.forEachIndexed { qi, q ->
                if (q.q.isBlank() || q.options.size != 4) return@forEachIndexed
                val ans = LETTERS.getOrElse(q.answer) { "A" }
                val explanation = buildList {
                    if (lesson.rule.isNotBlank()) add("**Decision rule:** ${lesson.rule}")
                    if (q.why.isNotBlank()) add(q.why)
                    if (lesson.examTip.isNotBlank()) add("**Exam tip:** ${lesson.examTip}")
                }.joinToString("\n\n")

                out.add(
                    PracticeQuestion(
                        id = "cur:${exam.id}:${lesson.id}:q$qi",
                        exam = exam.id,
                        fromCurriculum = true,
                        curKind = "quiz",
                        taskStatement = lesson.id,
                        scenario = scenarios[qi % scenarios.size].ifBlank { dName },
                        difficulty = "Exam-level",
                        format = "single",
                        question = q.q,
                        options = mapOf(
                            "A" to q.options[0],
                            "B" to q.options[1],
                            "C" to q.options[2],
                            "D" to q.options[3],
                        ),
                        correct = listOf(ans),
                        why = q.why,
                        concept = lesson.title,
                        explanation = explanation,
                    )
                )
            }

            study.labs.forEachIndexed { li, lab ->
                if (lab.question.isBlank() || lab.options.size != 4) return@forEachIndexed
                val ans = LETTERS.getOrElse(lab.answer) { "A" }
                val win = lab.options.getOrNull(lab.answer)
                val traceMd = win?.trace.orEmpty().joinToString("\n") { "- **${it.who}:** ${it.text}" }
                val optsMd = lab.options.mapIndexed { oi, opt ->
                    "- **${LETTERS.getOrElse(oi) { "?" }} (${opt.verdict}):** ${opt.why}"
                }.joinToString("\n")
                val explanation = buildList {
                    if (lab.takeaway.isNotBlank()) add("**Takeaway:** ${lab.takeaway}")
                    if (traceMd.isNotBlank()) add("**Winning execution trace:**\n$traceMd")
                    if (optsMd.isNotBlank()) add("**Option breakdown:**\n$optsMd")
                }.joinToString("\n\n")

                out.add(
                    PracticeQuestion(
                        id = "cur:${exam.id}:${lesson.id}:l$li",
                        exam = exam.id,
                        fromCurriculum = true,
                        curKind = "lab",
                        taskStatement = lesson.id,
                        scenario = lab.scenario.ifBlank { dName },
                        difficulty = "Expert",
                        format = "single",
                        question = if (lab.context.isNotBlank()) "${lab.context}\n\n${lab.question}" else lab.question,
                        options = mapOf(
                            "A" to lab.options[0].text,
                            "B" to lab.options[1].text,
                            "C" to lab.options[2].text,
                            "D" to lab.options[3].text,
                        ),
                        correct = listOf(ans),
                        why = listOfNotNull(
                            win?.verdict?.takeIf { it.isNotBlank() },
                            win?.why?.takeIf { it.isNotBlank() },
                        ).joinToString(" — "),
                        concept = if (lab.title.isNotBlank()) "${lesson.title} · ${lab.title}" else lesson.title,
                        explanation = explanation,
                    )
                )
            }
        }
        return out
    }

    fun buildRuleDrillCards(curriculum: CurriculumData): List<RuleDrillCard> {
        val out = ArrayList<RuleDrillCard>()
        for (lesson in curriculum.lessons) {
            lesson.traps.forEachIndexed { idx, trap ->
                if (trap.wrong.isBlank() && trap.why.isBlank()) return@forEachIndexed
                out.add(
                    RuleDrillCard(
                        id = "${lesson.id}:$idx",
                        lessonId = lesson.id,
                        lessonTitle = lesson.title,
                        domain = lesson.domain,
                        rule = lesson.rule,
                        wrong = trap.wrong,
                        why = trap.why,
                    )
                )
            }
        }
        return out
    }

    fun pickRuleDrillQueue(
        cards: List<RuleDrillCard>,
        drillBoxes: Map<String, DrillBox>,
        quizScores: Map<String, io.github.wazyquinin.claudecertcoach.model.QuizScore>,
        nowMs: Long = System.currentTimeMillis(),
        limit: Int = 8,
    ): List<String> {
        val scored = cards.map { card ->
            val box = drillBoxes[card.id]
            val due = box != null && box.due <= nowMs
            val isNew = box == null
            val qz = quizScores[card.lessonId]
            val weakLesson = qz != null && qz.total > 0 && (qz.score.toDouble() / qz.total) < 0.75
            val priority = when {
                due -> 0
                isNew && weakLesson -> 1
                isNew -> 2
                else -> 3
            }
            Triple(priority, box?.due ?: 0L, card.id)
        }
        return scored
            .sortedWith(compareBy<Triple<Int, Long, String>> { it.first }.thenBy { it.second }.thenBy { Random.nextDouble() })
            .take(limit)
            .map { it.third }
    }

    fun buildFlashcards(exam: ExamSpec, curriculum: CurriculumData): List<FlashcardItem> {
        val out = ArrayList<FlashcardItem>()
        for (lesson in curriculum.lessons) {
            val tName = taskDisplayName(exam, lesson)
            if (lesson.rule.isNotBlank()) {
                out.add(
                    FlashcardItem(
                        id = "fc:${lesson.id}:rule",
                        kind = "rule",
                        kindLabel = "Decision rule",
                        task = lesson.id,
                        domain = lesson.domain,
                        front = "Task ${lesson.id} ($tName): what is the core decision rule?",
                        back = lesson.rule,
                        extra = if (lesson.examTip.isNotBlank()) "Exam tip: ${lesson.examTip}" else "",
                    )
                )
            }
            lesson.study?.checks.orEmpty().forEachIndexed { ci, chk ->
                if (chk.q.isBlank() || chk.a.isBlank()) return@forEachIndexed
                out.add(
                    FlashcardItem(
                        id = "fc:${lesson.id}:chk$ci",
                        kind = "check",
                        kindLabel = "Quick recall",
                        task = lesson.id,
                        domain = lesson.domain,
                        front = chk.q,
                        back = chk.a,
                    )
                )
            }
        }
        curriculum.glossary.forEachIndexed { gi, g ->
            if (g.term.isBlank() || g.def.isBlank()) return@forEachIndexed
            val dom = g.task.substringBefore('.').toIntOrNull() ?: 1
            out.add(
                FlashcardItem(
                    id = "fc:gl:$gi:${g.task.ifBlank { "1" }}",
                    kind = "glossary",
                    kindLabel = "Glossary term",
                    task = g.task.ifBlank { "$dom.1" },
                    domain = dom,
                    front = g.term,
                    back = g.def,
                    extra = if (g.plain.isNotBlank() && g.plain != g.def) g.plain else "",
                )
            )
        }
        return out
    }

    /**
     * Largest-remainder domain apportionment matching desktop app.js `apportion()`.
     */
    fun apportionDomains(totalItems: Int, domains: List<ExamDomain>): Map<Int, Int> {
        if (domains.isEmpty() || totalItems <= 0) return emptyMap()
        val weightSum = domains.sumOf { max(0, it.weight) }.coerceAtLeast(1)
        val raw = domains.mapIndexed { idx, d ->
            val exact = totalItems * (max(0, d.weight).toDouble() / weightSum)
            val whole = floor(exact).toInt()
            Triple(idx + 1, whole, exact - whole)
        }.toMutableList()
        var rem = totalItems - raw.sumOf { it.second }
        val byRemainder = raw.indices.sortedByDescending { raw[it].third }
        var k = 0
        while (rem > 0 && byRemainder.isNotEmpty()) {
            val i = byRemainder[k % byRemainder.size]
            val cur = raw[i]
            raw[i] = Triple(cur.first, cur.second + 1, cur.third)
            rem--
            k++
        }
        return raw.associate { it.first to it.second }
    }

    fun buildExamSimulation(
        exam: ExamSpec,
        pool: List<PracticeQuestion>,
        answered: List<AnsweredRecord>,
        random: Random = Random.Default,
        curriculumScenarios: List<ScenarioBrief> = emptyList(),
    ): List<String> {
        val targetCount = exam.items.coerceAtMost(pool.size)
        if (targetCount <= 0) return emptyList()

        val seenCounts = answered.groupingBy { it.id }.eachCount()
        fun rank(q: PracticeQuestion): Double {
            val curBias = if (q.fromCurriculum) 0.5 else 0.0
            val diffBias = if (q.difficulty == "Diabolical") 2.0 else 0.0
            val seenBias = if ((seenCounts[q.id] ?: 0) > 0) 1.5 else 0.0
            return curBias + diffBias + seenBias + random.nextDouble()
        }

        val allScenarioNames = curriculumScenarios.map { it.name }.filter { it.isNotBlank() }.toSet()
            .ifEmpty { exam.scenarios.map { it.name }.toSet() }
        val drawnScenarios = if (exam.scenarios.size > 4) {
            exam.scenarios.shuffled(random).take(4).map { it.name }
        } else {
            emptyList()
        }
        val drawnSet = drawnScenarios.toSet()

        val targets = apportionDomains(targetCount, exam.domains)
        val picked = LinkedHashSet<PracticeQuestion>(targetCount)

        for ((domId, need) in targets) {
            val inDomain = pool.filter { it.taskStatement.startsWith("$domId.") && it !in picked }
            val ordered = if (drawnSet.isEmpty()) {
                inDomain.sortedBy { rank(it) }
            } else {
                val own = inDomain.filter { it.scenario in drawnSet }.sortedBy { rank(it) }
                val other = inDomain.filter { it.scenario !in drawnSet }.sortedBy { rank(it) }
                own + other
            }
            var domCount = 0
            for (q in ordered) {
                if (picked.size >= targetCount || domCount >= need) break
                if (picked.add(q)) domCount++
            }
        }

        if (picked.size < targetCount) {
            for (q in pool.filter { it !in picked }.sortedBy { rank(it) }) {
                if (picked.size >= targetCount) break
                picked.add(q)
            }
        }

        // Order contiguously by matching Scenario Block so case-study items stay grouped together.
        val groups = linkedMapOf<String, MutableList<PracticeQuestion>>()
        val standalone = mutableListOf<PracticeQuestion>()
        for (q in picked) {
            if (q.scenario.isNotBlank() && q.scenario in allScenarioNames) {
                groups.getOrPut(q.scenario) { mutableListOf() }.add(q)
            } else {
                standalone.add(q)
            }
        }
        val groupKeys = if (drawnScenarios.isNotEmpty()) {
            drawnScenarios.filter { it in groups } + groups.keys.filter { it !in drawnSet }.shuffled(random)
        } else {
            groups.keys.shuffled(random)
        }
        val finalOrder = ArrayList<String>(targetCount)
        for (k in groupKeys) {
            finalOrder.addAll(groups.getValue(k).shuffled(random).map { it.id })
        }
        finalOrder.addAll(standalone.shuffled(random).map { it.id })
        return finalOrder
    }

    fun pickUnscoredPilotIndices(
        exam: ExamSpec,
        ids: List<String>,
        poolById: Map<String, PracticeQuestion>,
        random: Random = Random.Default,
    ): Set<Int> {
        val scoredTarget = exam.scoredItems?.takeIf { it in 1 until ids.size } ?: return emptySet()
        val pilotNeed = ids.size - scoredTarget
        val pilotTargets = apportionDomains(pilotNeed, exam.domains)
        val chosen = LinkedHashSet<Int>(pilotNeed)
        for ((domId, need) in pilotTargets) {
            val domIndices = ids.indices.filter { idx ->
                (poolById[ids[idx]]?.taskStatement?.substringBefore('.')?.toIntOrNull() ?: 1) == domId
            }.shuffled(random)
            for (idx in domIndices.take(need)) {
                chosen.add(idx)
            }
        }
        if (chosen.size < pilotNeed) {
            for (idx in ids.indices.shuffled(random)) {
                if (chosen.size >= pilotNeed) break
                chosen.add(idx)
            }
        }
        return chosen
    }

    fun isQuestionIncomplete(q: PracticeQuestion?, picked: List<String>?): Boolean {
        return q?.format == "select_two" && (picked?.size ?: 0) == 1
    }

    fun scoreExam(
        exam: ExamSpec,
        state: ExamSimState,
        poolById: Map<String, PracticeQuestion>,
    ): ExamScoreReport {
        var rawCorrectCount = 0
        var scoredCorrectCount = 0
        var scoredTotalCount = 0
        var pilotCorrectCount = 0
        var pilotTotalCount = 0
        val domCorrect = mutableMapOf<Int, Int>()
        val domTotal = mutableMapOf<Int, Int>()
        val missed = mutableListOf<String>()
        val hasPilots = state.unscoredIndices.isNotEmpty()

        state.ids.forEachIndexed { idx, qId ->
            val q = poolById[qId] ?: return@forEachIndexed
            val dom = q.taskStatement.substringBefore('.').toIntOrNull() ?: 1
            val isPilot = hasPilots && idx in state.unscoredIndices
            val picked = state.answers[idx].orEmpty().sorted()
            val right = q.correct.sorted()
            val ok = picked.isNotEmpty() && picked == right

            if (ok) rawCorrectCount++ else missed.add(q.id)

            if (isPilot) {
                pilotTotalCount++
                if (ok) pilotCorrectCount++
            } else {
                scoredTotalCount++
                domTotal[dom] = (domTotal[dom] ?: 0) + 1
                if (ok) {
                    scoredCorrectCount++
                    domCorrect[dom] = (domCorrect[dom] ?: 0) + 1
                }
            }
        }

        val total = state.ids.size.coerceAtLeast(1)
        val effTotal = scoredTotalCount.coerceAtLeast(1)
        val effCorrect = if (hasPilots) scoredCorrectCount else rawCorrectCount
        val pct = ((effCorrect * 100.0) / effTotal).roundToInt()
        val scaledScore = (100 + ((effCorrect.toDouble() / effTotal) * 900.0)).roundToInt().coerceIn(100, 1000)
        val totalTime = state.spentMs.values.sum()
        val avgTime = totalTime / total
        val domainResults = exam.domains.mapIndexed { idx, d ->
            val dId = idx + 1
            val c = domCorrect[dId] ?: 0
            val t = domTotal[dId] ?: 0
            DomainExamResult(
                domainId = dId,
                name = d.short.ifBlank { d.name },
                weight = d.weight,
                correct = c,
                total = t,
                pct = if (t > 0) ((c * 100.0) / t).roundToInt() else 0,
            )
        }

        return ExamScoreReport(
            correct = rawCorrectCount,
            total = state.ids.size,
            pct = pct,
            scaledScore = scaledScore,
            passed = scaledScore >= 720,
            totalTimeMs = totalTime,
            avgTimePerQMs = avgTime,
            domains = domainResults,
            missedIds = missed,
            scoredCorrect = effCorrect,
            scoredTotal = if (hasPilots) scoredTotalCount else state.ids.size,
            pilotCorrect = pilotCorrectCount,
            pilotTotal = pilotTotalCount,
        )
    }

    fun selectPracticeBatch(
        mode: PracticeMode,
        source: PracticeSource,
        level: Int, // 0 = Balanced, 1..5 adaptive
        domainFilter: Int?, // null = all
        customBank: List<PracticeQuestion>,
        curriculumPool: List<PracticeQuestion>,
        answered: List<AnsweredRecord>,
        savedIds: Set<String>,
        weakTaskIds: Set<String> = emptySet(),
        countOverride: Int? = null,
        random: Random = Random.Default,
    ): List<PracticeQuestion> {
        val pool = when (source) {
            PracticeSource.CURRICULUM -> curriculumPool
            PracticeSource.CUSTOM_BANK -> customBank
            PracticeSource.ALL_OFFLINE -> {
                val seen = customBank.map { it.id }.toHashSet()
                customBank + curriculumPool.filter { it.id !in seen }
            }
        }
        var candidates = if (domainFilter != null) {
            pool.filter { it.taskStatement.startsWith("$domainFilter.") }
        } else {
            pool
        }
        if (mode == PracticeMode.SAVED) {
            candidates = candidates.filter { it.id in savedIds }
        } else if (mode == PracticeMode.WEAKEST && weakTaskIds.isNotEmpty()) {
            val weakOnly = candidates.filter { it.taskStatement in weakTaskIds }
            if (weakOnly.isNotEmpty()) candidates = weakOnly
        }
        if (candidates.isEmpty()) return emptyList()

        val lastById = answered.associateBy { it.id }
        val targetCount = (countOverride ?: mode.defaultCount).coerceAtMost(candidates.size)

        fun diffScore(q: PracticeQuestion): Double {
            val targetWeight = when (level) {
                1 -> if (q.difficulty == "Exam-level") 0.0 else 1.5
                2 -> if (q.difficulty == "Exam-level") 0.2 else if (q.difficulty == "Expert") 0.4 else 1.5
                3 -> if (q.difficulty == "Expert") 0.1 else 0.7
                4 -> if (q.difficulty == "Expert" || q.difficulty == "Diabolical") 0.1 else 1.0
                5 -> if (q.difficulty == "Diabolical") 0.0 else 1.2
                else -> if (q.difficulty == "Exam-level") 0.2 else 0.35
            }
            val rec = lastById[q.id]
            val masteryPenalty = when {
                rec == null -> 0.0
                !rec.isCorrect -> 0.25
                else -> 2.0
            }
            return targetWeight + masteryPenalty + random.nextDouble() * 0.45
        }

        return candidates.sortedBy { diffScore(it) }.take(targetCount)
    }

    fun computeReadiness(
        exam: ExamSpec,
        curriculum: CurriculumData,
        progress: ExamProgressSnapshot,
        answered: List<AnsweredRecord>,
        history: List<HistoryEntry>,
        dailyGoal: Int,
        todayDate: LocalDate = LocalDate.now(),
    ): ReadinessSummary {
        val lessons = curriculum.lessons
        val totalLessons = lessons.size.coerceAtLeast(1)
        val lessonsDone = lessons.count { it.id in progress.lessonsRead }

        var labsTotal = 0
        var labsDone = 0
        for (l in lessons) {
            val count = l.study?.labs?.size ?: 0
            labsTotal += count
            val doneMap = progress.labScores[l.id].orEmpty()
            for (i in 0 until count) {
                if (doneMap.containsKey(i.toString())) labsDone++
            }
        }

        val flashcards = buildFlashcards(exam, curriculum)
        val fcMastered = flashcards.count { (progress.flashBoxes[it.id] ?: 0) >= 1 }
        val drillCards = buildRuleDrillCards(curriculum)
        val trapsMastered = drillCards.count { (progress.drillBoxes[it.id]?.box ?: 0) >= 3 }

        val handsOnTotal = curriculum.handsOn.sumOf { it.steps.size }
        val handsOnDone = curriculum.handsOn.sumOf { ex ->
            ex.steps.indices.count { i -> progress.handsOnDone["${ex.id}:$i"] == true }
        }

        val taskAcc = answered
            .groupBy { it.taskStatement }
            .mapValues { (_, list) ->
                val recent = list.takeLast(30)
                if (recent.isEmpty()) 0 else ((recent.count { it.isCorrect } * 100.0) / recent.size).roundToInt()
            }
        val taskCounts = answered.groupingBy { it.taskStatement }.eachCount()

        val domMetrics = exam.domains.mapIndexed { idx, d ->
            val domId = idx + 1
            val domLessons = lessons.filter { it.domain == domId }
            val domRead = domLessons.count { it.id in progress.lessonsRead }
            val domAns = answered.filter { it.taskStatement.startsWith("$domId.") }
            val domAcc = if (domAns.isEmpty()) null else ((domAns.count { it.isCorrect } * 100.0) / domAns.size).roundToInt()
            val lessonPct = if (domLessons.isEmpty()) 100 else ((domRead * 100.0) / domLessons.size).roundToInt()
            val readiness = if (domAcc != null) (0.5 * lessonPct + 0.5 * domAcc).roundToInt() else (0.5 * lessonPct).roundToInt()
            DomainReadiness(
                domainId = domId,
                name = d.name,
                shortName = d.short.ifBlank { d.name },
                weight = d.weight,
                lessonsDone = domRead,
                lessonsTotal = domLessons.size,
                accuracyPct = domAcc,
                answeredCount = domAns.size,
                readinessPct = readiness.coerceIn(0, 100),
            )
        }

        val totalWeight = domMetrics.sumOf { max(1, it.weight) }.coerceAtLeast(1)
        val overallPct = (domMetrics.sumOf { it.readinessPct * max(1, it.weight) }.toDouble() / totalWeight)
            .roundToInt()
            .coerceIn(0, 100)

        val todayStr = todayDate.toString()
        val questionsToday = answered.count { it.date.startsWith(todayStr) }
        val activeDays = (answered.mapNotNull { parseLocalDate(it.date) } + history.mapNotNull { parseLocalDate(it.date) })
            .toSortedSet()
        var streak = 0
        var cursor = if (todayDate in activeDays) todayDate else todayDate.minusDays(1)
        while (cursor in activeDays) {
            streak++
            cursor = cursor.minusDays(1)
        }

        val mockPassed = history.any { (it.kind == "exam" || it.kind == "mock") && (it.passed == true || it.pct >= 72) }
        val recallDone = fcMastered + trapsMastered
        val recallTotal = (flashcards.size + drillCards.size).coerceAtLeast(1)
        val pillars = listOf(
            ReadinessPillar(
                label = "Guided lessons",
                detail = "$lessonsDone/${lessons.size} completed",
                done = lessons.isNotEmpty() && lessonsDone >= lessons.size,
                progress = lessonsDone.toFloat() / totalLessons,
            ),
            ReadinessPillar(
                label = "Scenario labs",
                detail = "$labsDone/$labsTotal simulated",
                done = labsTotal > 0 && labsDone >= labsTotal,
                progress = if (labsTotal > 0) labsDone.toFloat() / labsTotal else 0f,
            ),
            ReadinessPillar(
                label = "Flashcards & traps",
                detail = "$recallDone/$recallTotal mastered",
                done = recallDone >= (recallTotal * 0.8f),
                progress = recallDone.toFloat() / recallTotal,
            ),
            ReadinessPillar(
                label = "Timed mock exam",
                detail = if (mockPassed) "Passing score (≥ 720) reached" else "Score ≥ 720 on a full mock",
                done = mockPassed,
                progress = if (mockPassed) 1f else 0f,
            ),
        )

        val weakTasks = lessons.map { l ->
            WeakTaskInfo(
                taskId = l.id,
                title = taskDisplayName(exam, l),
                domain = l.domain,
                accuracyPct = taskAcc[l.id],
                answeredCount = taskCounts[l.id] ?: 0,
                isRead = l.id in progress.lessonsRead,
            )
        }.sortedWith(
            compareBy<WeakTaskInfo> { it.accuracyPct ?: 50 }
                .thenBy { if (it.isRead) 1 else 0 }
                .thenBy { it.taskId }
        ).take(6)

        return ReadinessSummary(
            overallPct = overallPct,
            lessonsDone = lessonsDone,
            lessonsTotal = lessons.size,
            labsDone = labsDone,
            labsTotal = labsTotal,
            flashcardsMastered = fcMastered,
            flashcardsTotal = flashcards.size,
            trapsMastered = trapsMastered,
            trapsTotal = drillCards.size,
            handsOnDone = handsOnDone,
            handsOnTotal = handsOnTotal,
            questionsAnsweredToday = questionsToday,
            dailyGoal = dailyGoal.coerceAtLeast(5),
            streakDays = streak,
            pillars = pillars,
            domains = domMetrics,
            weakestTasks = weakTasks,
        )
    }

    fun searchAll(
        query: String,
        exam: ExamSpec,
        curriculum: CurriculumData,
        bank: List<PracticeQuestion>,
    ): List<SearchHit> {
        val q = query.trim().lowercase()
        if (q.isBlank()) return emptyList()
        val hits = ArrayList<SearchHit>(30)

        for (l in curriculum.lessons) {
            val hay = buildString {
                append(l.id).append(' ')
                append(l.title).append(' ')
                append(l.summary).append(' ')
                append(l.rule).append(' ')
                append(l.examTip).append(' ')
                append(l.study?.plain ?: "").append(' ')
                l.traps.forEach { append(it.wrong).append(' ').append(it.why).append(' ') }
            }.lowercase()
            if (hay.contains(q)) {
                val matchInTraps = l.rule.lowercase().contains(q) || l.traps.any { it.wrong.lowercase().contains(q) }
                hits.add(
                    SearchHit(
                        kind = SearchHitKind.LESSON,
                        title = "${l.id} ${taskDisplayName(exam, l)}",
                        subtitle = stripMarkdownInline(l.rule.ifBlank { l.summary }).take(120),
                        badge = "Lesson · D${l.domain}",
                        lessonId = l.id,
                        stepIndex = if (matchInTraps) 3 else 0,
                    )
                )
            }
            if (hits.size >= 30) break
        }

        for (g in curriculum.glossary) {
            if (hits.size >= 40) break
            if (g.term.lowercase().contains(q) || g.def.lowercase().contains(q) || g.plain.lowercase().contains(q)) {
                hits.add(
                    SearchHit(
                        kind = SearchHitKind.GLOSSARY,
                        title = stripMarkdownInline(g.term),
                        subtitle = stripMarkdownInline(g.plain.ifBlank { g.def }).take(120),
                        badge = if (g.task.isNotBlank()) "Glossary · ${g.task}" else "Glossary",
                        lessonId = g.task.takeIf { it.isNotBlank() },
                        stepIndex = 0,
                    )
                )
            }
        }

        for (h in curriculum.handsOn) {
            if (hits.size >= 45) break
            if (h.title.lowercase().contains(q) || h.objective.lowercase().contains(q)) {
                hits.add(
                    SearchHit(
                        kind = SearchHitKind.HANDS_ON,
                        title = stripMarkdownInline(h.title),
                        subtitle = stripMarkdownInline(h.objective).take(120),
                        badge = "Exercise",
                    )
                )
            }
        }

        for (item in bank) {
            if (hits.size >= 55) break
            val hay = "${item.question} ${item.concept} ${item.scenario} ${item.why}".lowercase()
            if (hay.contains(q)) {
                hits.add(
                    SearchHit(
                        kind = SearchHitKind.QUESTION,
                        title = stripMarkdownInline(item.concept.ifBlank { item.taskStatement }),
                        subtitle = stripMarkdownInline(item.question).take(120),
                        badge = "${item.taskStatement} · ${item.difficulty}",
                        questionId = item.id,
                    )
                )
            }
        }
        return hits
    }

    data class BankImportResult(
        val added: List<PracticeQuestion>,
        val skipped: Int,
    )

    fun hardStyleIssues(q: PracticeQuestion): List<String> {
        val issues = mutableListOf<String>()
        val needKeys = if (q.format == "select_two") 2 else 1
        if (q.correct.size != needKeys) issues.add("key-count")
        val stem = q.question.trim()
        if (q.format == "select_two" && !Regex("two|2", RegexOption.IGNORE_CASE).containsMatchIn(stem)) {
            issues.add("count-not-stated")
        }
        if (!stem.endsWith("?") && !stem.endsWith(".")) {
            issues.add("no-question")
        }
        return issues
    }

    fun validateAndNormalizeBankImport(
        rawJson: String,
        defaultExamId: String,
        exams: List<ExamSpec>,
        existing: List<PracticeQuestion>,
    ): BankImportResult {
        val parsed = json.parseToJsonElement(rawJson)
        val arr: JsonArray = when {
            parsed is JsonArray -> parsed
            parsed is JsonObject && parsed["questions"] is JsonArray -> parsed["questions"]!!.jsonArray
            else -> throw IllegalArgumentException("That file is not a valid question bank export.")
        }

        val validExamIds = exams.map { it.id }.toSet()
        val tasksByExam = exams.associate { e ->
            e.id to e.domains.flatMapIndexed { di, d ->
                d.tasks.indices.map { ti -> "${di + 1}.${ti + 1}" }
            }.toSet()
        }
        val seenIds = existing.map { "${it.exam}|${it.id}" }.toMutableSet()
        val seenStems = existing.map { "${it.exam}|${it.question.trim()}" }.toMutableSet()
        val fresh = mutableListOf<PracticeQuestion>()
        var skipped = 0

        for (el in arr) {
            val q = runCatching { json.decodeFromJsonElement<PracticeQuestion>(el) }.getOrNull()
            if (q == null || q.id.isBlank()) {
                skipped++
                continue
            }
            val exId = if (q.exam in validExamIds) q.exam else defaultExamId
            val validTasks = tasksByExam[exId].orEmpty()
            val task = q.taskStatement.trim()
            val cleanCorrect = q.correct.map { it.uppercase() }.filter { it in LETTERS }.distinct().sorted()
            val cleanOpts = LETTERS.mapNotNull { l -> q.options[l]?.trim()?.takeIf { it.isNotEmpty() }?.let { l to it } }.toMap()
            val validShape = TASK_REGEX.matches(task) &&
                task in validTasks &&
                q.difficulty in VALID_DIFFS &&
                q.format in VALID_FORMATS &&
                q.question.isNotBlank() &&
                cleanOpts.size == 4 &&
                cleanCorrect.size == (if (q.format == "select_two") 2 else 1)
            if (!validShape) {
                skipped++
                continue
            }
            val normalized = q.copy(
                exam = exId,
                taskStatement = task,
                question = q.question.trim(),
                options = cleanOpts,
                correct = cleanCorrect,
                fromCurriculum = false,
            )
            if (hardStyleIssues(normalized).isNotEmpty()) {
                skipped++
                continue
            }
            val idKey = "$exId|${normalized.id}"
            val stemKey = "$exId|${normalized.question}"
            if (!seenIds.add(idKey) || !seenStems.add(stemKey)) {
                skipped++
                continue
            }
            fresh.add(normalized)
        }
        return BankImportResult(fresh, skipped)
    }

    fun exportBankJson(examId: String, questions: List<PracticeQuestion>): String {
        val clean = questions.map { it.copy(exam = examId) }
        val payload = BankExportPayload(
            exportedAt = Instant.now().toString(),
            count = clean.size,
            questions = clean,
        )
        return json.encodeToString(payload)
    }

    fun parseLocalDate(raw: String): LocalDate? {
        if (raw.length < 10) return null
        return runCatching { LocalDate.parse(raw.substring(0, 10)) }.getOrNull()
    }

    fun localDateToUtcMillis(date: LocalDate): Long =
        date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()

    fun utcMillisToLocalDate(millis: Long): LocalDate =
        Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate()

    fun formatExamDateDisplay(raw: String): String {
        val date = parseLocalDate(raw) ?: return ""
        return date.format(DISPLAY_DATE_FMT)
    }

    fun daysUntilExam(examDate: String, today: LocalDate = LocalDate.now()): Long? {
        val target = parseLocalDate(examDate) ?: return null
        return ChronoUnit.DAYS.between(today, target)
    }

    fun formatCountdown(ms: Long): String {
        val totalSec = ((ms + 999) / 1000).coerceAtLeast(0)
        val h = totalSec / 3600
        val m = (totalSec % 3600) / 60
        val s = totalSec % 60
        return "%d:%02d:%02d".format(h, m, s)
    }

    fun buildCramShareText(
        exam: ExamSpec,
        curriculum: CurriculumData,
        flags: Set<String>,
        notes: Map<String, String>,
    ): String = buildString {
        appendLine("Cert Coach Pro (Unofficial) — ${exam.name} (${exam.id}) Cram Sheet")
        appendLine("${exam.items} questions · ${exam.minutes} min · Pass: 720/1000")
        appendLine()
        exam.domains.forEachIndexed { idx, dom ->
            val dId = idx + 1
            val ls = curriculum.lessons.filter { it.domain == dId }
            if (ls.isNotEmpty()) {
                appendLine("=== Domain $dId: ${dom.name} (${dom.weight}%) ===")
                for (l in ls) {
                    val fMark = if (l.id in flags) " [FLAGGED]" else ""
                    appendLine("${l.id} ${taskDisplayName(exam, l)}$fMark")
                    if (l.rule.isNotBlank()) appendLine("  Rule: ${l.rule}")
                    val trap = l.traps.firstOrNull()
                    if (trap != null) appendLine("  Trap: ${trap.wrong}")
                    val note = notes[l.id]
                    if (!note.isNullOrBlank()) appendLine("  My note: $note")
                }
                appendLine()
            }
        }
    }
}
