package io.github.wazyquinin.claudecertcoach.data

import android.content.Context
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.AnsweredRecord
import io.github.wazyquinin.claudecertcoach.model.AppSettings
import io.github.wazyquinin.claudecertcoach.model.BackupPayload
import io.github.wazyquinin.claudecertcoach.model.CurriculumData
import io.github.wazyquinin.claudecertcoach.model.DrillBox
import io.github.wazyquinin.claudecertcoach.model.ExamProgressSnapshot
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.ExamSpec
import io.github.wazyquinin.claudecertcoach.model.HistoryEntry
import io.github.wazyquinin.claudecertcoach.model.PracticeQuestion
import io.github.wazyquinin.claudecertcoach.model.QuizScore
import io.github.wazyquinin.claudecertcoach.model.StudyBundle
import io.github.wazyquinin.claudecertcoach.model.SyncMeta
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import java.io.File
import java.io.InputStream
import java.time.Instant

class StudyRepository(
    private val filesDir: File,
    private val bundleLoader: () -> InputStream,
) {
    constructor(context: Context) : this(
        filesDir = context.filesDir,
        bundleLoader = { context.assets.open("ccc_bundle.json") },
    )

    companion object {
        const val DEFAULT_EXAM = "CCAR-F"
        val SYNC_FILES = listOf("history.json", "questions.json", "question-bank.json")
        private val LEARN_PROGRESS_BASES = listOf(
            "lessonsRead",
            "lessonStep",
            "quizScores",
            "labScores",
            "drillBoxes",
            "flashBoxes",
            "handsOn",
            "lessonFlags",
            "lastLesson",
            "lessonNotes",
            "examDate",
        )
        private val SYNC_STORE_KEY_REGEX = Regex(
            "^((lessonsRead|lessonStep|quizScores|labScores|drillBoxes|flashBoxes|handsOn|lessonFlags|lastLesson|lessonNotes|examDate|savedQs)(:.+)?|learnFocus|quickRead|dailyGoal|codeLang)$"
        )
    }

    private val json = ExamEngine.json
    private val lock = Any()
    private var cachedBundle: StudyBundle? = null

    fun loadBundle(): StudyBundle {
        synchronized(lock) {
            cachedBundle?.let { return it }
            val text = bundleLoader().bufferedReader(Charsets.UTF_8).use { it.readText() }
            val parsed = json.decodeFromString<StudyBundle>(text)
            val sortedExams = parsed.exams.sortedBy { it.tier }
            val normalized = parsed.copy(exams = sortedExams)
            cachedBundle = normalized
            return normalized
        }
    }

    fun getExams(): List<ExamSpec> = loadBundle().exams

    fun getExam(id: String): ExamSpec {
        val list = getExams()
        return list.find { it.id == id } ?: list.find { it.id == DEFAULT_EXAM } ?: list.first()
    }

    fun getCurriculum(examId: String): CurriculumData {
        return loadBundle().curricula[examId] ?: CurriculumData()
    }

    private fun file(name: String): File = File(filesDir, name)

    private inline fun <reified T> readFile(name: String, default: () -> T): T {
        synchronized(lock) {
            val f = file(name)
            if (!f.exists()) return default()
            return runCatching {
                json.decodeFromString<T>(f.readText(Charsets.UTF_8))
            }.getOrElse { default() }
        }
    }

    private inline fun <reified T> writeFile(name: String, value: T) {
        synchronized(lock) {
            if (!filesDir.exists()) filesDir.mkdirs()
            val target = file(name)
            val tmp = file("$name.tmp")
            tmp.writeText(json.encodeToString(value), Charsets.UTF_8)
            if (!tmp.renameTo(target)) {
                tmp.copyTo(target, overwrite = true)
                tmp.delete()
            }
        }
    }

    // ---------- Settings ----------
    fun getSettings(): AppSettings {
        val raw = readFile("settings_native.json") { AppSettings() }
        val validIds = getExams().map { it.id }.toSet()
        val fixedExam = if (raw.exam in validIds) raw.exam else DEFAULT_EXAM
        val store = readStoreMap()
        val codeLang = (store["codeLang"] as? JsonPrimitive)?.content ?: raw.codeLang
        val dailyGoal = (store["dailyGoal"] as? JsonPrimitive)?.content?.toIntOrNull() ?: raw.dailyGoal
        return raw.copy(
            exam = fixedExam,
            uiScale = raw.uiScale.coerceIn(0.90f, 1.20f),
            codeLang = codeLang,
            dailyGoal = dailyGoal.coerceIn(5, 100),
        )
    }

    fun saveSettings(update: (AppSettings) -> AppSettings): AppSettings {
        val next = update(getSettings())
        val clamped = next.copy(
            uiScale = next.uiScale.coerceIn(0.90f, 1.20f),
            dailyGoal = next.dailyGoal.coerceIn(5, 100),
        )
        writeFile("settings_native.json", clamped)
        writeStoreValue("codeLang", JsonPrimitive(clamped.codeLang))
        writeStoreValue("dailyGoal", JsonPrimitive(clamped.dailyGoal))
        return clamped
    }

    // ---------- Sync Store (exact desktop SYNC_STORE key compatibility) ----------
    private fun storeKey(base: String, examId: String): String {
        return if (examId == DEFAULT_EXAM) base else "$base:$examId"
    }

    fun readStoreMap(): MutableMap<String, JsonElement> {
        return readFile<Map<String, JsonElement>>("sync_store.json") { emptyMap() }.toMutableMap()
    }

    fun writeStoreMap(map: Map<String, JsonElement>) {
        writeFile("sync_store.json", map.filterKeys { SYNC_STORE_KEY_REGEX.matches(it) })
    }

    private inline fun <reified T> readStoreTyped(key: String, default: () -> T): T {
        val el = readStoreMap()[key] ?: return default()
        return runCatching { json.decodeFromJsonElement<T>(el) }.getOrElse { default() }
    }

    private inline fun <reified T> writeStoreTyped(key: String, value: T) {
        val map = readStoreMap()
        map[key] = json.encodeToJsonElement(value)
        writeStoreMap(map)
    }

    private fun writeStoreValue(key: String, value: JsonElement) {
        val map = readStoreMap()
        map[key] = value
        writeStoreMap(map)
    }

    fun getProgress(examId: String): ExamProgressSnapshot {
        val m = readStoreMap()
        fun <T> decode(el: JsonElement?, fallback: T, block: (JsonElement) -> T): T =
            if (el == null) fallback else runCatching { block(el) }.getOrElse { fallback }

        return ExamProgressSnapshot(
            lessonsRead = decode(m[storeKey("lessonsRead", examId)], emptySet()) {
                json.decodeFromJsonElement<List<String>>(it).toSet()
            },
            lessonStep = decode(m[storeKey("lessonStep", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            quizScores = decode(m[storeKey("quizScores", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            labScores = decode(m[storeKey("labScores", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            drillBoxes = decode(m[storeKey("drillBoxes", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            flashBoxes = decode(m[storeKey("flashBoxes", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            handsOnDone = decode(m[storeKey("handsOn", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            lessonFlags = decode(m[storeKey("lessonFlags", examId)], emptySet()) {
                json.decodeFromJsonElement<List<String>>(it).toSet()
            },
            lastLesson = decode(m[storeKey("lastLesson", examId)], "") { el ->
                when (el) {
                    is JsonObject -> (el["id"] as? JsonPrimitive)?.content ?: ""
                    is JsonPrimitive -> el.content
                    else -> ""
                }
            },
            lessonNotes = decode(m[storeKey("lessonNotes", examId)], emptyMap()) {
                json.decodeFromJsonElement(it)
            },
            examDate = decode(m[storeKey("examDate", examId)], "") {
                json.decodeFromJsonElement<String>(it)
            },
            savedQs = decode(m["savedQs:$examId"], emptySet()) {
                json.decodeFromJsonElement<List<String>>(it).toSet()
            },
        )
    }

    fun setLessonRead(examId: String, lessonId: String, read: Boolean) {
        val k = storeKey("lessonsRead", examId)
        val cur = readStoreTyped<List<String>>(k) { emptyList() }.toMutableSet()
        if (read) cur.add(lessonId) else cur.remove(lessonId)
        writeStoreTyped(k, cur.toList())
    }

    fun setLessonStep(examId: String, lessonId: String, step: Int) {
        val k = storeKey("lessonStep", examId)
        val cur = readStoreTyped<Map<String, Int>>(k) { emptyMap() }.toMutableMap()
        cur[lessonId] = step
        writeStoreTyped(k, cur)
        writeStoreValue(
            storeKey("lastLesson", examId),
            buildJsonObject {
                put("id", lessonId)
                put("step", step)
            },
        )
    }

    fun setLastLesson(examId: String, lessonId: String) {
        val step = readStoreTyped<Map<String, Int>>(storeKey("lessonStep", examId)) { emptyMap() }[lessonId] ?: 0
        writeStoreValue(
            storeKey("lastLesson", examId),
            buildJsonObject {
                put("id", lessonId)
                put("step", step)
            },
        )
    }

    fun toggleLessonFlag(examId: String, lessonId: String) {
        val k = storeKey("lessonFlags", examId)
        val cur = readStoreTyped<List<String>>(k) { emptyList() }.toMutableSet()
        if (lessonId in cur) cur.remove(lessonId) else cur.add(lessonId)
        writeStoreTyped(k, cur.toList())
    }

    fun setLessonNote(examId: String, lessonId: String, note: String) {
        val k = storeKey("lessonNotes", examId)
        val cur = readStoreTyped<Map<String, String>>(k) { emptyMap() }.toMutableMap()
        if (note.isBlank()) cur.remove(lessonId) else cur[lessonId] = note
        writeStoreTyped(k, cur)
    }

    fun recordQuizScore(examId: String, lessonId: String, score: Int, total: Int) {
        val k = storeKey("quizScores", examId)
        val cur = readStoreTyped<Map<String, QuizScore>>(k) { emptyMap() }.toMutableMap()
        cur[lessonId] = QuizScore(score = score, total = total, at = System.currentTimeMillis())
        writeStoreTyped(k, cur)
        if (total > 0 && score >= kotlin.math.ceil(total * 0.75).toInt()) {
            setLessonRead(examId, lessonId, true)
        }
    }

    fun recordLabAttempt(examId: String, lessonId: String, labIndex: Int, passed: Boolean) {
        val k = storeKey("labScores", examId)
        val cur = readStoreTyped<Map<String, Map<String, Boolean>>>(k) { emptyMap() }.toMutableMap()
        val perLesson = cur[lessonId].orEmpty().toMutableMap()
        if (!perLesson.containsKey(labIndex.toString())) {
            perLesson[labIndex.toString()] = passed
            cur[lessonId] = perLesson
            writeStoreTyped(k, cur)
        }
    }

    fun updateDrillBox(examId: String, cardId: String, gotIt: Boolean) {
        val k = storeKey("drillBoxes", examId)
        val cur = readStoreTyped<Map<String, DrillBox>>(k) { emptyMap() }.toMutableMap()
        val prev = cur[cardId]?.box ?: 0
        val nextBox = if (gotIt) (prev + 1).coerceAtMost(ExamEngine.DRILL_DAYS.lastIndex) else 0
        val dueMs = System.currentTimeMillis() + ExamEngine.DRILL_DAYS[nextBox] * 86_400_000L
        cur[cardId] = DrillBox(box = nextBox, due = dueMs)
        writeStoreTyped(k, cur)
    }

    fun updateFlashBox(examId: String, cardId: String, mastered: Boolean) {
        val k = storeKey("flashBoxes", examId)
        val cur = readStoreTyped<Map<String, Int>>(k) { emptyMap() }.toMutableMap()
        cur[cardId] = if (mastered) (cur[cardId] ?: 0) + 1 else 0
        writeStoreTyped(k, cur)
    }

    fun toggleHandsOnStep(examId: String, exerciseId: String, stepIdx: Int) {
        val k = storeKey("handsOn", examId)
        val cur = readStoreTyped<Map<String, Boolean>>(k) { emptyMap() }.toMutableMap()
        val key = "$exerciseId:$stepIdx"
        if (cur[key] == true) cur.remove(key) else cur[key] = true
        writeStoreTyped(k, cur)
    }

    fun setExamDate(examId: String, date: String) {
        val clean = date.trim()
        val k = storeKey("examDate", examId)
        if (clean.isEmpty()) {
            val map = readStoreMap()
            map.remove(k)
            writeStoreMap(map)
        } else {
            writeStoreTyped(k, clean)
        }
    }

    fun toggleSavedQuestion(examId: String, questionId: String) {
        val k = "savedQs:$examId"
        val cur = readStoreTyped<List<String>>(k) { emptyList() }.toMutableSet()
        if (questionId in cur) cur.remove(questionId) else cur.add(questionId)
        writeStoreTyped(k, cur.toList())
    }

    fun resetProgressForExam(examId: String) {
        val map = readStoreMap()
        for (base in LEARN_PROGRESS_BASES) {
            map.remove(storeKey(base, examId))
        }
        map.remove("savedQs:$examId")
        writeStoreMap(map)
        val hist = readAllHistory().filter { it.exam != examId }
        writeFile("history.json", hist)
        val qs = readAllAnswered().filter { it.exam != examId }
        writeFile("questions.json", qs)
        clearExamSim(examId)
    }

    fun wipeAllSyncedData() {
        val map = readStoreMap()
        val keep = linkedMapOf<String, JsonElement>()
        map["codeLang"]?.let { keep["codeLang"] = it }
        map["dailyGoal"]?.let { keep["dailyGoal"] = it }
        writeStoreMap(keep)
        writeFile("history.json", emptyList<HistoryEntry>())
        writeFile("questions.json", emptyList<AnsweredRecord>())
        writeFile("question-bank.json", emptyList<PracticeQuestion>())
        synchronized(lock) {
            filesDir.listFiles { _, name -> name.startsWith("exam_sim_") && name.endsWith(".json") }
                ?.forEach { it.delete() }
        }
    }

    // ---------- History, Answered Questions, Custom Bank ----------
    fun readAllHistory(): List<HistoryEntry> = readFile("history.json") { emptyList() }
    fun getHistory(examId: String): List<HistoryEntry> = readAllHistory().filter { it.exam == examId }

    fun addHistory(entry: HistoryEntry) {
        val all = readAllHistory().toMutableList()
        all.add(0, entry)
        writeFile("history.json", all.take(500))
    }

    fun readAllAnswered(): List<AnsweredRecord> = readFile("questions.json") { emptyList() }
    fun getAnswered(examId: String): List<AnsweredRecord> = readAllAnswered().filter { it.exam == examId }

    fun upsertAnswered(record: AnsweredRecord) {
        val all = readAllAnswered().toMutableList()
        val idx = all.indexOfFirst { it.id == record.id && it.exam == record.exam }
        if (idx >= 0) all[idx] = record else all.add(record)
        writeFile("questions.json", all.takeLast(3000))
    }

    fun readAllCustomBank(): List<PracticeQuestion> = readFile("question-bank.json") { emptyList() }
    fun getCustomBank(examId: String): List<PracticeQuestion> = readAllCustomBank().filter { it.exam == examId }

    fun addCustomBankQuestions(fresh: List<PracticeQuestion>) {
        if (fresh.isEmpty()) return
        val cur = readAllCustomBank() + fresh
        writeFile("question-bank.json", cur)
    }

    fun clearCustomBank(examId: String) {
        writeFile("question-bank.json", readAllCustomBank().filter { it.exam != examId })
    }

    // ---------- Exam Simulator Persistence ----------
    private fun examSimFile(examId: String) = "exam_sim_$examId.json"

    fun loadExamSim(examId: String): ExamSimState? = readFile(examSimFile(examId)) { null }

    fun saveExamSim(state: ExamSimState) {
        writeFile(examSimFile(state.examId), state)
    }

    fun clearExamSim(examId: String) {
        synchronized(lock) {
            val f = file(examSimFile(examId))
            if (f.exists()) f.delete()
        }
    }

    // ---------- Sync Files & Backup I/O ----------
    fun readSyncFilesJson(): Map<String, JsonElement> {
        val out = mutableMapOf<String, JsonElement>()
        val h = readAllHistory()
        if (h.isNotEmpty() || file("history.json").exists()) out["history.json"] = json.encodeToJsonElement(h)
        val q = readAllAnswered()
        if (q.isNotEmpty() || file("questions.json").exists()) out["questions.json"] = json.encodeToJsonElement(q)
        val b = readAllCustomBank()
        if (b.isNotEmpty() || file("question-bank.json").exists()) out["question-bank.json"] = json.encodeToJsonElement(b)
        return out
    }

    fun applySyncFilesJson(files: Map<String, JsonElement>) {
        files["history.json"]?.let { el ->
            runCatching { json.decodeFromJsonElement<List<HistoryEntry>>(el) }.getOrNull()?.let {
                writeFile("history.json", it.take(500))
            }
        }
        files["questions.json"]?.let { el ->
            runCatching { json.decodeFromJsonElement<List<AnsweredRecord>>(el) }.getOrNull()?.let {
                writeFile("questions.json", it.takeLast(3000))
            }
        }
        files["question-bank.json"]?.let { el ->
            runCatching { json.decodeFromJsonElement<List<PracticeQuestion>>(el) }.getOrNull()?.let {
                writeFile("question-bank.json", it)
            }
        }
    }

    fun getSyncMeta(): SyncMeta = readFile("sync_meta.json") { SyncMeta() }

    fun saveSyncMeta(meta: SyncMeta) {
        writeFile("sync_meta.json", meta)
    }

    fun clearSyncMeta() {
        writeFile("sync_meta.json", SyncMeta())
    }

    fun exportBackupJson(): String {
        val payload = BackupPayload(
            exportedAt = Instant.now().toString(),
            files = readSyncFilesJson(),
            store = readStoreMap(),
        )
        return json.encodeToString(payload)
    }

    fun importBackupJson(rawJson: String): BackupPayload {
        val parsed = json.decodeFromString<BackupPayload>(rawJson)
        require(parsed.format == "claude-cert-coach-backup" || parsed.format == "cert-coach-pro-backup") {
            "That file is not a valid Cert Coach Pro study backup."
        }
        applySyncFilesJson(parsed.files)
        val mergedStore = readStoreMap()
        for ((k, v) in parsed.store) {
            if (SYNC_STORE_KEY_REGEX.matches(k)) mergedStore[k] = v
        }
        writeStoreMap(mergedStore)
        return parsed
    }
}
