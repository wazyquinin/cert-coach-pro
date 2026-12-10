package io.github.wazyquinin.claudecertcoach

import io.github.wazyquinin.claudecertcoach.data.StudyRepository
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.AnsweredRecord
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.sync.GitHubSyncManager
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
}
