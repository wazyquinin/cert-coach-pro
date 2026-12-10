package io.github.wazyquinin.claudecertcoach.audio

import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.ExamSpec
import io.github.wazyquinin.claudecertcoach.model.Lesson

data class TutorSegment(
    val id: String,
    val lessonId: String,
    val title: String,
    val text: String,
    val stepHint: Int = 0,
)

data class AudioTutorUiState(
    val ready: Boolean = false,
    val active: Boolean = false,
    val isPlaying: Boolean = false,
    val title: String = "",
    val lessonId: String? = null,
    val isPlaylist: Boolean = false,
    val segments: List<TutorSegment> = emptyList(),
    val currentIndex: Int = 0,
    val speed: Float = 1.0f,
    val autoNextLesson: Boolean = true,
    val voiceLabel: String = "Offline voice",
    val voiceCount: Int = 0,
    val error: String? = null,
) {
    val currentSegment: TutorSegment? get() = segments.getOrNull(currentIndex)
}

object AudioTutorEngine {

    private val FENCED_BLOCK_RE = Regex("```[\\s\\S]*?```")
    private val TABLE_BLOCK_RE = Regex("(^\\|[^\\n]+\\|[ \\t]*\\n\\|[ \\t]*:?-{2,}:?[^\\n]*\\|[ \\t]*(?:\\n\\|[^\\n]+\\|[ \\t]*)*)", RegexOption.MULTILINE)
    private val MD_LINK_RE = Regex("!?\\[([^\\]]+)]\\([^)]+\\)")
    private val CODE_SPAN_RE = Regex("`{1,4}([^`]+)`{1,4}")
    private val BOLD_RE = Regex("\\*\\*(.+?)\\*\\*")
    private val ITALIC_RE = Regex("(?<![\\w*])\\*([^\\s*][^*\\n]*?[^\\s*]|[^\\s*])\\*(?![\\w*])")
    private val BULLET_RE = Regex("^[ \\t]*(?:[-*•]|\\d+\\.)\\s+", RegexOption.MULTILINE)
    private val CLI_LONG_FLAG_RE = Regex("--([a-zA-Z0-9-]+)")
    private val CLI_SHORT_FLAG_RE = Regex("(?<=\\s)-([a-zA-Z])(?=[\\s.,;:])")
    private val SNAKE_CASE_RE = Regex("\\b([a-z]{2,})_([a-z0-9_]+)\\b")

    private fun expandTableToSpeech(block: String): String {
        val lines = block.trim().lines().map { it.trim() }.filter { it.startsWith("|") }
        if (lines.size < 3) return ""
        val parseCells: (String) -> List<String> = { row ->
            row.removePrefix("|").removeSuffix("|").split('|').map { it.trim() }
        }
        val headers = parseCells(lines[0])
        val rows = lines.drop(2).map(parseCells)
        return buildString {
            append("Comparison: ")
            for (r in rows) {
                val pairs = headers.mapIndexedNotNull { idx, h ->
                    val cell = r.getOrNull(idx)?.takeIf { it.isNotBlank() } ?: return@mapIndexedNotNull null
                    "$h is $cell"
                }
                if (pairs.isNotEmpty()) {
                    append(pairs.joinToString(", "))
                    append(". ")
                }
            }
        }
    }

    fun speechClean(raw: String): String {
        if (raw.isBlank()) return ""
        var s = raw.replace("\r\n", "\n")
        s = TABLE_BLOCK_RE.replace(s) { m -> expandTableToSpeech(m.value) }
        s = FENCED_BLOCK_RE.replace(s, " ")
        s = MD_LINK_RE.replace(s, "$1")
        s = CODE_SPAN_RE.replace(s) { m -> m.groupValues[1].trim() }
        s = BOLD_RE.replace(s, "$1")
        s = ITALIC_RE.replace(s, "$1")
        s = BULLET_RE.replace(s, "")

        // Expand file/flag/identifier names into natural spoken English
        s = s
            .replace("CLAUDE.md", "CLAUDE dot M D")
            .replace("SKILL.md", "SKILL dot M D")
            .replace(".mcp.json", "dot M C P dot JSON")
            .replace("settings.local.json", "settings dot local dot JSON")
            .replace("settings.json", "settings dot JSON")
            .replace("~/.claude/", "home dot claude slash ")
            .replace(".claude/", "dot claude slash ")
            .replace("MCP", "M C P")
            .replace("->", " to ")
            .replace("→", " to ")
            .replace("≥", "at least ")
            .replace(">=", "at least ")
            .replace("<=", "at most ")

        s = CLI_LONG_FLAG_RE.replace(s) { m -> "dash dash ${m.groupValues[1].replace('-', ' ')}" }
        s = CLI_SHORT_FLAG_RE.replace(s) { m -> "dash ${m.groupValues[1]}" }
        s = SNAKE_CASE_RE.replace(s) { m -> "${m.groupValues[1]} ${m.groupValues[2].replace('_', ' ')}" }

        return s
            .replace("**", "")
            .replace("`", "")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    fun buildLessonSegments(exam: ExamSpec, lesson: Lesson): List<TutorSegment> {
        val study = lesson.study
        val title = ExamEngine.taskDisplayName(exam, lesson)
        val out = ArrayList<TutorSegment>(10)

        val introLead = speechClean(study?.plain?.takeIf { it.isNotBlank() } ?: lesson.summary)
        out.add(
            TutorSegment(
                id = "${lesson.id}:overview",
                lessonId = lesson.id,
                title = "Overview",
                text = "Lesson ${lesson.id}: $title. $introLead".trim(),
                stepHint = 0,
            )
        )

        val analogy = study?.analogy?.takeIf { it.isNotBlank() }
        if (analogy != null) {
            out.add(
                TutorSegment(
                    id = "${lesson.id}:analogy",
                    lessonId = lesson.id,
                    title = "Mental Model",
                    text = "Mental model. Think of it like this: ${speechClean(analogy)}",
                    stepHint = 0,
                )
            )
        }

        if (lesson.keyPoints.isNotEmpty()) {
            val pts = lesson.keyPoints.mapIndexed { idx, kp ->
                "Point ${idx + 1}: ${speechClean(kp)}"
            }.joinToString(". ")
            out.add(
                TutorSegment(
                    id = "${lesson.id}:keypoints",
                    lessonId = lesson.id,
                    title = "Key Takeaways",
                    text = "Key takeaways to remember. $pts",
                    stepHint = 3,
                )
            )
        }

        study?.sections.orEmpty().forEachIndexed { idx, sec ->
            val cleanBody = speechClean(sec.body)
            if (cleanBody.isNotBlank()) {
                out.add(
                    TutorSegment(
                        id = "${lesson.id}:sec:$idx",
                        lessonId = lesson.id,
                        title = ExamEngine.stripMarkdownInline(sec.h).ifBlank { "Deep Dive ${idx + 1}" },
                        text = "${speechClean(sec.h)}. $cleanBody",
                        stepHint = 0,
                    )
                )
            }
        }

        val notes = study?.example?.notes.orEmpty()
        if (notes.isNotEmpty()) {
            val exTitle = speechClean(study?.example?.title.orEmpty()).ifBlank { "Worked example" }
            val text = "Worked example walkthrough — $exTitle. " +
                notes.mapIndexed { idx, note -> "Note ${idx + 1}: ${speechClean(note)}" }.joinToString(". ")
            out.add(
                TutorSegment(
                    id = "${lesson.id}:example",
                    lessonId = lesson.id,
                    title = "Example Walkthrough",
                    text = text,
                    stepHint = 1,
                )
            )
        }

        val myths = study?.misconceptions.orEmpty()
        if (myths.isNotEmpty()) {
            val mythText = myths.joinToString(". ") { m ->
                "Common myth: ${speechClean(m.myth)} Reality: ${speechClean(m.fact)}"
            }
            out.add(
                TutorSegment(
                    id = "${lesson.id}:myths",
                    lessonId = lesson.id,
                    title = "Myths vs Facts",
                    text = "Myths versus facts. $mythText",
                    stepHint = 0,
                )
            )
        }

        study?.scenario?.takeIf { it.story.isNotBlank() }?.let { sc ->
            val scName = speechClean(sc.title).ifBlank { "Scenario" }
            out.add(
                TutorSegment(
                    id = "${lesson.id}:story",
                    lessonId = lesson.id,
                    title = "Real-World Story",
                    text = "Real-world scenario: $scName. ${speechClean(sc.story)}",
                    stepHint = 0,
                )
            )
        }

        val ruleAndTraps = buildString {
            if (lesson.rule.isNotBlank()) {
                append("Exam decision rule: ").append(speechClean(lesson.rule)).append(". ")
            }
            if (lesson.traps.isNotEmpty()) {
                lesson.traps.take(2).forEach { tr ->
                    append("Watch out for this exam trap: ")
                    append(speechClean(tr.wrong))
                    if (tr.why.isNotBlank()) {
                        append(" — this fails because ").append(speechClean(tr.why))
                    }
                    append(". ")
                }
            }
            if (lesson.examTip.isNotBlank()) {
                append("Final exam tip: ").append(speechClean(lesson.examTip))
            }
        }.trim()
        if (ruleAndTraps.isNotBlank()) {
            out.add(
                TutorSegment(
                    id = "${lesson.id}:revise",
                    lessonId = lesson.id,
                    title = "Rule & Exam Traps",
                    text = ruleAndTraps,
                    stepHint = 3,
                )
            )
        }

        return out
    }

    fun buildCramPlaylist(
        exam: ExamSpec,
        lessons: List<Lesson>,
        domainFilter: Int? = null,
    ): List<TutorSegment> {
        val scoped = if (domainFilter == null) lessons else lessons.filter { it.domain == domainFilter }
        return scoped.map { l ->
            val name = ExamEngine.taskDisplayName(exam, l)
            val body = buildString {
                append("Task ").append(l.id).append(": ").append(name).append(". ")
                if (l.rule.isNotBlank()) {
                    append("Decision rule: ").append(speechClean(l.rule)).append(". ")
                }
                l.traps.firstOrNull()?.let { tr ->
                    append("Top trap: ").append(speechClean(tr.wrong)).append(". ")
                    if (tr.why.isNotBlank()) append(speechClean(tr.why)).append(". ")
                }
                if (l.examTip.isNotBlank()) {
                    append("Exam tip: ").append(speechClean(l.examTip))
                }
            }.trim()
            TutorSegment(
                id = "cram:${l.id}",
                lessonId = l.id,
                title = "${l.id} $name",
                text = body,
                stepHint = 3,
            )
        }
    }
}
