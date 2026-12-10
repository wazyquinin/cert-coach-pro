package io.github.wazyquinin.claudecertcoach

import androidx.compose.ui.graphics.Color
import io.github.wazyquinin.claudecertcoach.audio.AudioTutorEngine
import io.github.wazyquinin.claudecertcoach.data.StudyRepository
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.AnsweredRecord
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.sync.GitHubSyncManager
import io.github.wazyquinin.claudecertcoach.ui.components.MarkdownBlock
import io.github.wazyquinin.claudecertcoach.ui.components.parseInlineMarkdown
import io.github.wazyquinin.claudecertcoach.ui.components.parseMarkdownBlocks
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import kotlin.random.Random

class NativeAppVerificationTest {

    private fun openRepo(): Pair<StudyRepository, File> {
        val candidates = listOf(
            File("src/main/assets/ccc_bundle.json"),
            File("app/src/main/assets/ccc_bundle.json"),
        )
        val bundleFile = candidates.firstOrNull { it.exists() }
            ?: error("Could not locate ccc_bundle.json in ${File(".").absolutePath}")
        val tmpDir = Files.createTempDirectory("ccc-native-test-").toFile()
        val repo = StudyRepository(filesDir = tmpDir) { bundleFile.inputStream() }
        return repo to tmpDir
    }

    @Test
    fun bundleLoadsAllFiveExams139LessonsAnd864Questions() {
        val (repo, tmpDir) = openRepo()
        try {
            val bundle = repo.loadBundle()
            assertEquals(listOf("CCAO-F", "CCDV-F", "CCAR-F", "CCDV-P", "CCAR-P"), bundle.exams.map { it.id })
            assertEquals(listOf(1, 2, 3, 4, 5), bundle.exams.map { it.tier })

            val counts = bundle.exams.map { repo.getCurriculum(it.id).lessons.size }
            assertEquals(listOf(21, 24, 30, 25, 39), counts)
            assertEquals(139, counts.sum())

            var totalQuiz = 0
            var totalLabs = 0
            for (exam in bundle.exams) {
                val cur = repo.getCurriculum(exam.id)
                val synthesized = ExamEngine.synthesizeCurriculumQuestions(exam, cur)
                val qCount = synthesized.count { it.curKind == "quiz" }
                val lCount = synthesized.count { it.curKind == "lab" }
                totalQuiz += qCount
                totalLabs += lCount
                for (q in synthesized) {
                    assertTrue("Blank stem in ${q.id}", q.question.isNotBlank())
                    assertEquals("Expected 4 options in ${q.id}", 4, q.options.size)
                    assertEquals("Expected 1 answer in ${q.id}", 1, q.correct.size)
                }
            }
            assertEquals(556, totalQuiz)
            assertEquals(308, totalLabs)
            assertEquals(864, totalQuiz + totalLabs)
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun examSimulationApportionsItemsAndScoresCorrectly() {
        val (repo, tmpDir) = openRepo()
        try {
            for (exam in repo.getExams()) {
                val cur = repo.getCurriculum(exam.id)
                val pool = ExamEngine.synthesizeCurriculumQuestions(exam, cur)
                val ids = ExamEngine.buildExamSimulation(exam, pool, emptyList(), Random(42))
                assertEquals("Unexpected exam size for ${exam.id}", exam.items, ids.size)
                assertEquals("Duplicate IDs in ${exam.id}", ids.size, ids.toSet().size)
            }

            val ccarf = repo.getExam("CCAR-F")
            val pool = ExamEngine.synthesizeCurriculumQuestions(ccarf, repo.getCurriculum("CCAR-F"))
            val poolMap = pool.associateBy { it.id }
            val ids = ExamEngine.buildExamSimulation(ccarf, pool, emptyList(), Random(7))

            // Answer first 45 right -> 75% -> scaled 775 >= 720 passing
            val answers = ids.mapIndexed { idx, id ->
                val q = poolMap.getValue(id)
                idx to if (idx < 45) q.correct else listOf(ExamEngine.LETTERS.first { it !in q.correct })
            }.toMap()
            val sim = ExamSimState(
                id = "test-sim",
                examId = ccarf.id,
                startedAt = 1000L,
                deadline = 1000L + 7_200_000L,
                ids = ids,
                answers = answers,
                spentMs = ids.indices.associateWith { 30_000L },
                submitted = true,
            )
            val report = ExamEngine.scoreExam(ccarf, sim, poolMap)
            assertEquals(45, report.correct)
            assertEquals(60, report.total)
            assertEquals(75, report.pct)
            assertEquals(775, report.scaledScore)
            assertTrue(report.passed)
            assertEquals(15, report.missedIds.size)
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun practiceBatchDrillFlashcardsAndReadinessWork() {
        val (repo, tmpDir) = openRepo()
        try {
            val exam = repo.getExam("CCDV-F")
            val cur = repo.getCurriculum("CCDV-F")
            val pool = ExamEngine.synthesizeCurriculumQuestions(exam, cur)
            val batch = ExamEngine.selectPracticeBatch(
                mode = PracticeMode.QUIZ,
                source = PracticeSource.CURRICULUM,
                level = 2,
                domainFilter = 1,
                customBank = emptyList(),
                curriculumPool = pool,
                answered = emptyList(),
                savedIds = emptySet(),
                random = Random(9),
            )
            assertEquals(10, batch.size)
            assertTrue(batch.all { it.taskStatement.startsWith("1.") })

            val drillCards = ExamEngine.buildRuleDrillCards(cur)
            assertTrue(drillCards.isNotEmpty())
            val fc = ExamEngine.buildFlashcards(exam, cur)
            assertTrue(fc.isNotEmpty())

            repo.setLessonRead("CCDV-F", "1.1", true)
            repo.updateFlashBox("CCDV-F", fc.first().id, mastered = true)
            repo.updateDrillBox("CCDV-F", drillCards.first().id, gotIt = true)
            repo.upsertAnswered(
                AnsweredRecord(
                    id = batch.first().id,
                    exam = "CCDV-F",
                    taskStatement = batch.first().taskStatement,
                    isCorrect = true,
                    chosen = batch.first().correct,
                    date = java.time.Instant.now().toString(),
                )
            )
            val snap = repo.getProgress("CCDV-F")
            val summary = ExamEngine.computeReadiness(
                exam = exam,
                curriculum = cur,
                progress = snap,
                answered = repo.getAnswered("CCDV-F"),
                history = emptyList(),
                dailyGoal = 20,
            )
            assertEquals(1, summary.lessonsDone)
            assertEquals(1, summary.flashcardsMastered)
            assertTrue(summary.overallPct > 0)
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun bankExportImportBackupAndThreeWaySyncMergeAreCompatible() {
        val (repo, tmpDir) = openRepo()
        try {
            val exam = repo.getExam("CCAO-F")
            val pool = ExamEngine.synthesizeCurriculumQuestions(exam, repo.getCurriculum("CCAO-F"))
            val sample = pool.take(2).map { it.copy(id = "custom-${it.id}", fromCurriculum = false) }
            val exported = ExamEngine.exportBankJson("CCAO-F", sample)
            val imported = ExamEngine.validateAndNormalizeBankImport(
                rawJson = exported,
                defaultExamId = "CCAO-F",
                exams = repo.getExams(),
                existing = emptyList(),
            )
            assertEquals(2, imported.added.size)
            assertEquals(0, imported.skipped)

            repo.addCustomBankQuestions(imported.added)
            repo.setLessonNote("CCAO-F", "1.1", "Always check requirements first.")
            val backupJson = repo.exportBackupJson()

            val restoredDir = Files.createTempDirectory("ccc-restore-test-").toFile()
            try {
                val repo2 = StudyRepository(restoredDir) {
                    File("src/main/assets/ccc_bundle.json").takeIf { it.exists() }?.inputStream()
                        ?: File("app/src/main/assets/ccc_bundle.json").inputStream()
                }
                repo2.importBackupJson(backupJson)
                assertEquals(2, repo2.getCustomBank("CCAO-F").size)
                assertEquals("Always check requirements first.", repo2.getProgress("CCAO-F").lessonNotes["1.1"])
            } finally {
                restoredDir.deleteRecursively()
            }

            // 3-way merge check: remote deletion vs local addition against base
            val base = mapOf("lessonsRead" to JsonArray(listOf(JsonPrimitive("1.1"), JsonPrimitive("1.2"))))
            val local = mapOf("lessonsRead" to JsonArray(listOf(JsonPrimitive("1.1"), JsonPrimitive("1.2"), JsonPrimitive("1.3"))))
            val remote = mapOf("lessonsRead" to JsonArray(listOf(JsonPrimitive("1.1")))) // deleted 1.2 remotely
            val merged = GitHubSyncManager.mergeStore(base, local, remote)
            val mergedIds = merged.getValue("lessonsRead").jsonArray.map { (it as JsonPrimitive).content }
            assertEquals(listOf("1.1", "1.3"), mergedIds)
            assertFalse("1.2" in mergedIds)

            val histBase = JsonObject(mapOf("exam" to JsonPrimitive("CCAR-F"), "date" to JsonPrimitive("2026-12-01T10:00:00Z"), "kind" to JsonPrimitive("quiz"), "title" to JsonPrimitive("Q1"), "pct" to JsonPrimitive(60)))
            val histRemote = JsonObject(mapOf("exam" to JsonPrimitive("CCAR-F"), "date" to JsonPrimitive("2026-12-02T10:00:00Z"), "kind" to JsonPrimitive("quiz"), "title" to JsonPrimitive("Q1"), "pct" to JsonPrimitive(90)))
            assertNotNull(histBase)
            assertNotNull(histRemote)
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun syncResetExamDateDeletionAndDesktopLastLessonObjectWork() {
        val (repo, tmpDir) = openRepo()
        try {
            // Desktop lastLesson object {"id":"3.1","step":2} decodes cleanly
            val seeded = repo.readStoreMap()
            seeded["lastLesson"] = JsonObject(mapOf("id" to JsonPrimitive("3.1"), "step" to JsonPrimitive(2)))
            seeded["examDate"] = JsonPrimitive("2026-11-30")
            repo.writeStoreMap(seeded)
            assertEquals("3.1", repo.getProgress("CCAR-F").lastLesson)
            assertEquals("2026-11-30", repo.getProgress("CCAR-F").examDate)

            // Clearing examDate removes key so 3-way merge propagates deletion to remote
            val baseStore = repo.readStoreMap().toMap()
            repo.setExamDate("CCAR-F", "")
            assertFalse("examDate" in repo.readStoreMap())
            val merged = GitHubSyncManager.mergeStore(baseStore, repo.readStoreMap(), baseStore)
            assertFalse("examDate" in merged)

            // resetProgressForExam clears examDate too
            repo.setExamDate("CCDV-F", "2027-01-14")
            repo.setLessonRead("CCDV-F", "1.1", true)
            repo.resetProgressForExam("CCDV-F")
            assertEquals("", repo.getProgress("CCDV-F").examDate)
            assertTrue(repo.getProgress("CCDV-F").lessonsRead.isEmpty())

            // wipeAllSyncedData clears all exams & files while preserving dailyGoal / codeLang
            repo.saveSettings { it.copy(codeLang = "typescript", dailyGoal = 30) }
            repo.setExamDate("CCAO-F", "2027-02-01")
            repo.setLessonNote("CCAR-F", "1.1", "note")
            repo.wipeAllSyncedData()
            assertEquals("", repo.getProgress("CCAO-F").examDate)
            assertTrue(repo.getProgress("CCAR-F").lessonNotes.isEmpty())
            assertTrue(repo.readAllHistory().isEmpty())
            assertTrue(repo.readAllAnswered().isEmpty())
            assertTrue(repo.readAllCustomBank().isEmpty())
            assertEquals("typescript", repo.getSettings().codeLang)
            assertEquals(30, repo.getSettings().dailyGoal)
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun markdownBlocksTablesFencedCodeAndDateHelpersRenderCleanly() {
        val (repo, tmpDir) = openRepo()
        try {
            // 1. Date UTC conversion & formatted display helpers
            val sampleDate = java.time.LocalDate.of(2027, 1, 14)
            val utcMillis = ExamEngine.localDateToUtcMillis(sampleDate)
            assertEquals(sampleDate, ExamEngine.utcMillisToLocalDate(utcMillis))
            assertEquals("Thu, Jan 14, 2027", ExamEngine.formatExamDateDisplay("2027-01-14"))
            assertEquals("", ExamEngine.formatExamDateDisplay(""))

            // 2. Markdown tables & fenced code blocks in CCAR-F curriculum
            val ccarf = repo.getCurriculum("CCAR-F")
            val lesson32 = ccarf.lessons.first { it.id == "3.2" }.study!!
            val tableBlocks32 = lesson32.sections.flatMap { parseMarkdownBlocks(it.body) }
                .filterIsInstance<MarkdownBlock.TableBlock>()
            assertTrue("Expected native TableBlock in CCAR-F 3.2", tableBlocks32.isNotEmpty())
            assertEquals(listOf("Where", "Who gets it"), tableBlocks32.first().headers)

            val codeBlocks32 = lesson32.sections.flatMap { parseMarkdownBlocks(it.body) }
                .filterIsInstance<MarkdownBlock.FencedCode>()
            assertTrue("Expected FencedCode block in CCAR-F 3.2", codeBlocks32.isNotEmpty())
            assertEquals("yaml", codeBlocks32.first().lang)

            val lesson36 = ccarf.lessons.first { it.id == "3.6" }.study!!
            val tableBlocks36 = lesson36.sections.flatMap { parseMarkdownBlocks(it.body) }
                .filterIsInstance<MarkdownBlock.TableBlock>()
            assertTrue("Expected native TableBlock in CCAR-F 3.6", tableBlocks36.isNotEmpty())
            assertEquals(6, tableBlocks36.first().rows.size)

            // 3. Nested bold+code, multiplication asterisk, and link rendering
            val boldCode = parseInlineMarkdown(
                "**Never put a real token in `.mcp.json`** ([docs](https://example.com))",
                Color.LightGray,
                Color.Red,
            ).text
            assertFalse("Double asterisks leaked: $boldCode", boldCode.contains("**"))
            assertFalse("Backtick leaked: $boldCode", boldCode.contains('`'))
            assertTrue("Link label missing: $boldCode", boldCode.contains("docs"))
            assertFalse("Raw link URL leaked: $boldCode", boldCode.contains("https://"))

            val mult = parseInlineMarkdown(
                "Compare input, cache_write, cache_read & output * rates",
                Color.LightGray,
                Color.Red,
            )
            assertTrue("Multiplication '*' should remain intact", mult.text.contains("output * rates"))
            assertTrue("Multiplication '*' should not create italics span", mult.spanStyles.isEmpty())

            // 4. Exhaustive check across all 139 lessons & 864 questions
            for (exam in repo.getExams()) {
                val cur = repo.getCurriculum(exam.id)
                for (l in cur.lessons) {
                    val plainTitle = ExamEngine.taskDisplayName(exam, l)
                    assertFalse("Backtick in task title ${exam.id}:${l.id}", plainTitle.contains('`'))

                    for (field in listOf(l.summary, l.rule, l.examTip) + l.keyPoints) {
                        val stripped = ExamEngine.stripMarkdownInline(field)
                        if (!field.contains("**/") && !field.contains("/**")) {
                            assertFalse("Raw ** left in stripMarkdownInline for ${exam.id}:${l.id}: $stripped", stripped.contains("**"))
                        }
                        val blocks = parseMarkdownBlocks(field)
                        for (b in blocks) {
                            if (b is MarkdownBlock.Paragraph) {
                                val rendered = parseInlineMarkdown(b.text, Color.LightGray, Color.Red)
                                val nonMono = buildString {
                                    for (idx in rendered.text.indices) {
                                        val insideMono = rendered.spanStyles.any {
                                            it.item.fontFamily == androidx.compose.ui.text.font.FontFamily.Monospace &&
                                                idx in it.start until it.end
                                        }
                                        if (!insideMono) append(rendered.text[idx])
                                    }
                                }
                                assertFalse("Raw ** left outside code in ${exam.id}:${l.id}: $nonMono", nonMono.contains("**"))
                                assertFalse("Stray backtick left outside code in ${exam.id}:${l.id}: $nonMono", nonMono.contains('`'))
                            }
                        }
                    }

                    l.study?.sections?.forEach { sec ->
                        val blocks = parseMarkdownBlocks(sec.body)
                        assertFalse(
                            "Raw markdown table separator leaked as Paragraph in ${exam.id}:${l.id}",
                            blocks.any { it is MarkdownBlock.Paragraph && it.text.contains("|---|") },
                        )
                    }
                }
                for (q in ExamEngine.synthesizeCurriculumQuestions(exam, cur)) {
                    val clean = ExamEngine.stripMarkdownInline(q.question)
                    if (!q.question.contains("**/") && !q.question.contains("/**")) {
                        assertFalse("Raw ** in stripped question ${q.id}: $clean", clean.contains("**"))
                    }
                    if (!q.question.contains("````")) {
                        assertFalse("Stray backtick in stripped question ${q.id}: $clean", clean.contains('`'))
                    }
                }
            }
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun audioTutorComposesCleanSpokenSegmentsAcrossAll139Lessons() {
        val (repo, tmpDir) = openRepo()
        try {
            val cleanedSample = AudioTutorEngine.speechClean(
                "Store rules in `CLAUDE.md` and `.mcp.json`; inspect `stop_reason` via `--output-format json`.\n\n| Where | Who |\n|---|---|\n| `.claude/` | Team |"
            )
            assertTrue("CLAUDE.md expansion missing: $cleanedSample", cleanedSample.contains("CLAUDE dot M D"))
            assertTrue("stop_reason expansion missing: $cleanedSample", cleanedSample.contains("stop reason"))
            assertTrue("flag expansion missing: $cleanedSample", cleanedSample.contains("dash dash output format"))
            assertTrue("table expansion missing: $cleanedSample", cleanedSample.contains("Comparison:"))
            assertFalse("Raw pipe separator leaked: $cleanedSample", cleanedSample.contains("|---|"))

            for (exam in repo.getExams()) {
                val cur = repo.getCurriculum(exam.id)
                val cram = AudioTutorEngine.buildCramPlaylist(exam, cur.lessons)
                assertEquals(cur.lessons.size, cram.size)
                for (l in cur.lessons) {
                    val segs = AudioTutorEngine.buildLessonSegments(exam, l)
                    assertTrue("Expected spoken segments for ${exam.id}:${l.id}", segs.isNotEmpty())
                    for (seg in segs) {
                        assertTrue("Blank spoken text in ${seg.id}", seg.text.isNotBlank())
                        assertFalse("Fenced code leaked in ${seg.id}", seg.text.contains("```"))
                        assertFalse("Raw table leaked in ${seg.id}", seg.text.contains("|---|"))
                    }
                }
            }
        } finally {
            tmpDir.deleteRecursively()
        }
    }

    @Test
    fun pearsonVueScenarioGroupingPilotScoringAndIncompleteStatusWork() {
        val (repo, tmpDir) = openRepo()
        try {
            // 1. CCAR-F: 60 items grouped contiguously by scenario block, 0 unscored pilots
            val ccarf = repo.getExam("CCAR-F")
            val ccarfCur = repo.getCurriculum("CCAR-F")
            val ccarfPool = ExamEngine.synthesizeCurriculumQuestions(ccarf, ccarfCur)
            val ccarfMap = ccarfPool.associateBy { it.id }
            val ccarfIds = ExamEngine.buildExamSimulation(
                exam = ccarf,
                pool = ccarfPool,
                answered = emptyList(),
                random = Random(11),
                curriculumScenarios = ccarfCur.scenarios,
            )
            assertEquals(60, ccarfIds.size)
            assertTrue(ExamEngine.pickUnscoredPilotIndices(ccarf, ccarfIds, ccarfMap).isEmpty())

            var transitions = 0
            var prevScen: String? = null
            for (id in ccarfIds) {
                val sc = ccarfMap.getValue(id).scenario
                if (prevScen != null && sc != prevScen) transitions++
                prevScen = sc
            }
            assertTrue("Expected contiguous scenario blocks (<= 5 transitions), got $transitions", transitions <= 5)

            // 2. CCDV-F: 70 items -> 60 scored + 10 unscored pilots; scoreExam scores out of 60
            val ccdvf = repo.getExam("CCDV-F")
            val ccdvfCur = repo.getCurriculum("CCDV-F")
            val ccdvfPool = ExamEngine.synthesizeCurriculumQuestions(ccdvf, ccdvfCur)
            val ccdvfMap = ccdvfPool.associateBy { it.id }
            val ccdvfIds = ExamEngine.buildExamSimulation(
                exam = ccdvf,
                pool = ccdvfPool,
                answered = emptyList(),
                random = Random(22),
                curriculumScenarios = ccdvfCur.scenarios,
            )
            assertEquals(70, ccdvfIds.size)
            val pilots = ExamEngine.pickUnscoredPilotIndices(ccdvf, ccdvfIds, ccdvfMap, Random(22))
            assertEquals(10, pilots.size)

            // Answer ALL 60 scored items right and ALL 10 pilot items wrong -> should score 1000 / 1000 PASS
            val answers = ccdvfIds.mapIndexed { idx, id ->
                val q = ccdvfMap.getValue(id)
                idx to if (idx !in pilots) q.correct else listOf(ExamEngine.LETTERS.first { it !in q.correct })
            }.toMap()
            val report = ExamEngine.scoreExam(
                exam = ccdvf,
                state = ExamSimState(
                    id = "pv-test",
                    examId = ccdvf.id,
                    startedAt = 1000L,
                    deadline = 7_201_000L,
                    ids = ccdvfIds,
                    answers = answers,
                    unscoredIndices = pilots,
                    submitted = true,
                ),
                poolById = ccdvfMap,
            )
            assertEquals(60, report.scoredCorrect)
            assertEquals(60, report.scoredTotal)
            assertEquals(0, report.pilotCorrect)
            assertEquals(10, report.pilotTotal)
            assertEquals(1000, report.scaledScore)
            assertTrue(report.passed)

            // 3. Incomplete status check on select_two items
            val twoItem = ccarfPool.first().copy(format = "select_two", correct = listOf("A", "B"))
            assertFalse(ExamEngine.isQuestionIncomplete(twoItem, emptyList()))
            assertTrue(ExamEngine.isQuestionIncomplete(twoItem, listOf("A")))
            assertFalse(ExamEngine.isQuestionIncomplete(twoItem, listOf("A", "B")))
        } finally {
            tmpDir.deleteRecursively()
        }
    }
}
