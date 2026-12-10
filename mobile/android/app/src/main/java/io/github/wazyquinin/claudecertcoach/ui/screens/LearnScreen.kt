package io.github.wazyquinin.claudecertcoach.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.Lesson
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierIcons
import io.github.wazyquinin.claudecertcoach.ui.components.CodeSnippetCard
import io.github.wazyquinin.claudecertcoach.ui.components.InlineMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.components.LessonDiagramCard
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel
import io.github.wazyquinin.claudecertcoach.viewmodel.LearnSubView

private val LESSON_STEPS = listOf("Learn", "Example", "Playground", "Revise", "Quiz")

@Composable
fun LearnScreen(
    state: CoachUiState,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    var showDrawer by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxSize()) {
        // Horizontal study sub-navigation bar + Lessons drawer button
        Surface(color = a.surface) {
            Column {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        onClick = { showDrawer = true },
                        color = a.accentSoft,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, a.accent.copy(alpha = 0.5f)),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                Icons.Default.Menu,
                                contentDescription = "Lessons",
                                tint = a.accent,
                                modifier = Modifier.height(16.dp),
                            )
                            Spacer(Modifier.width(5.dp))
                            Text(
                                text = "${state.activeExam.id} (${state.readiness.lessonsDone}/${state.readiness.lessonsTotal})",
                                style = MaterialTheme.typography.labelLarge,
                                color = a.accent,
                            )
                        }
                    }

                    LearnToolPill("Curriculum", state.learnView == LearnSubView.OVERVIEW) {
                        vm.openLearnView(LearnSubView.OVERVIEW)
                    }
                    LearnToolPill("Rule drill", state.learnView == LearnSubView.DRILL) {
                        if (state.ruleDrill == null) vm.startRuleDrill()
                        else vm.openLearnView(LearnSubView.DRILL)
                    }
                    LearnToolPill(
                        "Flashcards (${state.readiness.flashcardsMastered}/${state.readiness.flashcardsTotal})",
                        state.learnView == LearnSubView.FLASHCARDS,
                    ) {
                        vm.openLearnView(LearnSubView.FLASHCARDS)
                    }
                    LearnToolPill("Cram sheet", state.learnView == LearnSubView.CRAM) {
                        vm.openLearnView(LearnSubView.CRAM)
                    }
                    if (state.curriculum.handsOn.isNotEmpty()) {
                        LearnToolPill(
                            "Hands-on (${state.readiness.handsOnDone}/${state.readiness.handsOnTotal})",
                            state.learnView == LearnSubView.HANDS_ON,
                        ) {
                            vm.openLearnView(LearnSubView.HANDS_ON)
                        }
                    }
                    LearnToolPill("Glossary", state.learnView == LearnSubView.GLOSSARY) {
                        vm.openLearnView(LearnSubView.GLOSSARY)
                    }
                }
                HorizontalDivider(color = a.border)
            }
        }

        when (state.learnView) {
            LearnSubView.OVERVIEW -> LearnOverviewBody(state, vm) { showDrawer = true }
            LearnSubView.LESSON -> {
                val lesson = state.curriculum.lessons.find { it.id == state.activeLessonId }
                if (lesson != null) {
                    LessonReaderBody(lesson = lesson, state = state, vm = vm)
                } else {
                    LearnOverviewBody(state, vm) { showDrawer = true }
                }
            }
            LearnSubView.DRILL -> RuleDrillBody(state, vm)
            LearnSubView.FLASHCARDS -> FlashcardsBody(state, vm)
            LearnSubView.CRAM -> CramSheetBody(state, vm)
            LearnSubView.HANDS_ON -> HandsOnBody(state, vm)
            LearnSubView.GLOSSARY -> GlossaryBody(state, vm)
        }
    }

    if (showDrawer) {
        LessonListSheet(
            state = state,
            onSelectLesson = { id ->
                showDrawer = false
                vm.openLesson(id)
            },
            onDismiss = { showDrawer = false },
        )
    }
}

@Composable
private fun LearnToolPill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val a = LocalAtelier.current
    Surface(
        onClick = onClick,
        color = if (selected) a.accent else a.surfaceMuted,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, if (selected) a.accent else a.border),
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            color = if (selected) a.accentOn else a.ink,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            maxLines = 1,
        )
    }
}

@Composable
private fun LearnOverviewBody(
    state: CoachUiState,
    vm: CoachViewModel,
    onOpenDrawer: () -> Unit,
) {
    val a = LocalAtelier.current
    var primerOpen by remember { mutableStateOf(false) }
    var factsOpen by remember { mutableStateOf(false) }
    val exam = state.activeExam

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(
                text = "${exam.name} Curriculum",
                style = MaterialTheme.typography.headlineSmall,
                color = a.ink,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = "${state.curriculum.lessons.size} guided 5-step lessons mapped to official task statements.",
                style = MaterialTheme.typography.bodyMedium,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(10.dp))
            OutlinedButton(
                onClick = { vm.startCramAudio(null) },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(AtelierIcons.Headphones, contentDescription = null, tint = a.accent, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(8.dp))
                Text("Listen to All Rules (Audio Tutor)", color = a.accent)
            }
        }

        if (state.curriculum.primer.isNotEmpty()) {
            item {
                AtelierCard(
                    containerColor = a.surfaceMuted.copy(alpha = 0.6f),
                    onClick = { primerOpen = !primerOpen },
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = if (exam.id == "CCAO-F") "New to Claude for work? Start here" else "Core concepts primer",
                            style = MaterialTheme.typography.titleMedium,
                            color = a.ink,
                        )
                        AtelierBadge(
                            text = if (primerOpen) "Hide" else "${state.curriculum.primer.size} basics",
                            containerColor = a.accentSoft,
                            contentColor = a.accent,
                        )
                    }
                    if (primerOpen) {
                        Spacer(Modifier.height(10.dp))
                        state.curriculum.primer.forEach { p ->
                            RichMarkdownText(
                                text = "**${p.term}:** ${p.plain}",
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(vertical = 3.dp),
                            )
                        }
                    }
                }
            }
        }

        state.curriculum.facts?.let { facts ->
            val rows = listOfNotNull(
                facts.format.takeIf { it.isNotBlank() }?.let { "Format" to it },
                facts.delivery.takeIf { it.isNotBlank() }?.let { "Delivery" to it },
                facts.passing.takeIf { it.isNotBlank() }?.let { "Passing score" to it },
                facts.retake.takeIf { it.isNotBlank() }?.let { "Retake policy" to it },
                facts.validity.takeIf { it.isNotBlank() }?.let { "Validity" to it },
                facts.prerequisites.takeIf { it.isNotBlank() }?.let { "Prerequisites" to it },
            )
            if (rows.isNotEmpty()) {
                item {
                    AtelierCard(
                        containerColor = a.surfaceMuted.copy(alpha = 0.45f),
                        onClick = { factsOpen = !factsOpen },
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "Official exam facts & policies",
                                style = MaterialTheme.typography.titleMedium,
                                color = a.ink,
                            )
                            AtelierBadge(
                                text = if (factsOpen) "Hide" else "${rows.size} policies",
                                containerColor = a.surfaceMuted,
                                contentColor = a.inkMuted,
                            )
                        }
                        if (factsOpen) {
                            Spacer(Modifier.height(10.dp))
                            rows.forEach { (label, value) ->
                                RichMarkdownText(
                                    text = "**$label:** $value",
                                    style = MaterialTheme.typography.bodySmall,
                                    modifier = Modifier.padding(vertical = 3.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        itemsIndexed(exam.domains) { dIdx, dom ->
            val dId = dIdx + 1
            val domLessons = state.curriculum.lessons.filter { it.domain == dId }
            val done = domLessons.count { it.id in state.progress.lessonsRead }
            val dc = a.domainColor(dId)
            val pathInfo = state.curriculum.path.find { it.id == dId }

            AtelierCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AtelierBadge(
                        text = "Domain $dId · ${dom.weight}%",
                        containerColor = dc.copy(alpha = 0.14f),
                        contentColor = dc,
                    )
                    Text(
                        text = "$done/${domLessons.size} completed",
                        style = MaterialTheme.typography.labelMedium,
                        color = a.inkMuted,
                    )
                }
                Spacer(Modifier.height(8.dp))
                Text(dom.name, style = MaterialTheme.typography.titleMedium, color = a.ink)
                val blurb = pathInfo?.blurb?.ifBlank { pathInfo.intro } ?: ""
                if (blurb.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(blurb, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                }
                Spacer(Modifier.height(10.dp))
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    domLessons.forEach { l ->
                        val isRead = l.id in state.progress.lessonsRead
                        val isFlagged = l.id in state.progress.lessonFlags
                        val qScore = state.progress.quizScores[l.id]
                        Surface(
                            onClick = { vm.openLesson(l.id) },
                            color = a.surfaceMuted.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, if (isRead) dc.copy(alpha = 0.5f) else a.border),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${l.id} ${ExamEngine.taskDisplayName(exam, l)}",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                    )
                                    if (l.summary.isNotBlank()) {
                                        InlineMarkdownText(
                                            text = l.summary,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = a.inkMuted,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    if (isFlagged) {
                                        AtelierBadge("⚑", a.amberSoft, a.amber)
                                    }
                                    if (qScore != null) {
                                        AtelierBadge("${qScore.score}/${qScore.total}", a.surface, a.inkMuted)
                                    }
                                    if (isRead) {
                                        Icon(
                                            Icons.Default.Check,
                                            contentDescription = "Complete",
                                            tint = a.sage,
                                            modifier = Modifier.height(18.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if (state.curriculum.inScope.isNotEmpty() || state.curriculum.outScope.isNotEmpty()) {
            item {
                AtelierCard {
                    Text("Exam scope", style = MaterialTheme.typography.titleMedium, color = a.ink)
                    if (state.curriculum.inScope.isNotEmpty()) {
                        Spacer(Modifier.height(8.dp))
                        Text("IN SCOPE", style = MaterialTheme.typography.labelSmall, color = a.sage)
                        state.curriculum.inScope.forEach { s ->
                            RichMarkdownText("• $s", style = MaterialTheme.typography.bodySmall, color = a.ink)
                        }
                    }
                    if (state.curriculum.outScope.isNotEmpty()) {
                        Spacer(Modifier.height(10.dp))
                        Text("OUT OF SCOPE", style = MaterialTheme.typography.labelSmall, color = a.inkMuted)
                        state.curriculum.outScope.forEach { s ->
                            RichMarkdownText("• $s", style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        }
                    }
                }
            }
        }

        item {
            OutlinedButton(
                onClick = onOpenDrawer,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Browse all ${state.curriculum.lessons.size} lessons")
            }
        }
    }
}

@Composable
private fun LessonReaderBody(
    lesson: Lesson,
    state: CoachUiState,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    val exam = state.activeExam
    val study = lesson.study
    val step = state.activeLessonStep.coerceIn(0, 4)
    val lessons = state.curriculum.lessons
    val lessonIdx = lessons.indexOfFirst { it.id == lesson.id }
    val prevLesson = lessons.getOrNull(lessonIdx - 1)
    val nextLesson = lessons.getOrNull(lessonIdx + 1)
    val isRead = lesson.id in state.progress.lessonsRead
    val isFlagged = lesson.id in state.progress.lessonFlags

    Column(modifier = Modifier.fillMaxSize()) {
        // 5-Step Tabs
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            LESSON_STEPS.forEachIndexed { idx, name ->
                val active = idx == step
                Surface(
                    onClick = { vm.setLessonStep(idx) },
                    color = if (active) a.accentSoft else a.surface,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, if (active) a.accent else a.border),
                ) {
                    Text(
                        text = "${idx + 1}. $name",
                        style = MaterialTheme.typography.labelLarge,
                        color = if (active) a.accent else a.inkMuted,
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                    )
                }
            }
        }
        HorizontalDivider(color = a.border)

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                val dc = a.domainColor(lesson.domain)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AtelierBadge(
                        text = "${lesson.id} · Domain ${lesson.domain}",
                        containerColor = dc.copy(alpha = 0.15f),
                        contentColor = dc,
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        val listeningHere = state.audioState.active && state.audioState.lessonId == lesson.id && !state.audioState.isPlaylist
                        Surface(
                            onClick = { vm.startLessonAudio(lesson.id) },
                            color = if (listeningHere) a.accent else a.accentSoft,
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, a.accent.copy(alpha = 0.55f)),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = AtelierIcons.Headphones,
                                    contentDescription = "Listen offline",
                                    tint = if (listeningHere) a.accentOn else a.accent,
                                    modifier = Modifier.size(14.dp),
                                )
                                Spacer(Modifier.width(5.dp))
                                Text(
                                    text = if (listeningHere && state.audioState.isPlaying) "Pause Audio" else if (listeningHere) "Resume Audio" else "Listen",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (listeningHere) a.accentOn else a.accent,
                                )
                            }
                        }
                        TextButton(
                            onClick = { vm.toggleLessonRead(lesson.id) },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                        ) {
                            Text(
                                text = if (isRead) "✓ Completed" else "Mark complete",
                                color = if (isRead) a.sage else a.accent,
                                style = MaterialTheme.typography.labelLarge,
                            )
                        }
                    }
                }
                if (state.audioState.active && state.audioState.lessonId == lesson.id && !state.audioState.isPlaylist) {
                    val curSeg = state.audioState.currentSegment
                    Spacer(Modifier.height(6.dp))
                    AtelierBadge(
                        text = "🎧 ${if (state.audioState.isPlaying) "Speaking" else "Paused"}: ${curSeg?.title ?: ""} (${state.audioState.currentIndex + 1}/${state.audioState.segments.size})",
                        containerColor = a.accentSoft,
                        contentColor = a.accent,
                    )
                }
                Text(
                    text = ExamEngine.taskDisplayName(exam, lesson),
                    style = MaterialTheme.typography.headlineSmall,
                    color = a.ink,
                )
                if (lesson.summary.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    RichMarkdownText(
                        text = lesson.summary,
                        style = MaterialTheme.typography.bodyMedium,
                        color = a.inkMuted,
                    )
                }
            }

            when (step) {
                0 -> { // LEARN
                    if (!study?.plain.isNullOrBlank()) {
                        item {
                            AtelierCard(containerColor = a.accentSoft.copy(alpha = 0.45f)) {
                                Text("IN PLAIN WORDS", style = MaterialTheme.typography.labelSmall, color = a.accent)
                                Spacer(Modifier.height(4.dp))
                                RichMarkdownText(study.plain)
                            }
                        }
                    }
                    if (!study?.analogy.isNullOrBlank()) {
                        item {
                            AtelierCard {
                                Text("MENTAL MODEL", style = MaterialTheme.typography.labelSmall, color = a.inkSoft)
                                Spacer(Modifier.height(4.dp))
                                RichMarkdownText(study.analogy)
                            }
                        }
                    }
                    study?.diagram?.let { diag ->
                        item { LessonDiagramCard(diagram = diag) }
                    }
                    items(study?.sections.orEmpty()) { sec ->
                        AtelierCard {
                            InlineMarkdownText(sec.h, style = MaterialTheme.typography.titleMedium, color = a.ink)
                            Spacer(Modifier.height(6.dp))
                            RichMarkdownText(sec.body)
                        }
                    }
                    if (!study?.misconceptions.isNullOrEmpty()) {
                        item {
                            AtelierCard {
                                Text("MYTHS VS FACTS", style = MaterialTheme.typography.labelSmall, color = a.amber)
                                Spacer(Modifier.height(8.dp))
                                study.misconceptions.forEach { m ->
                                    Surface(
                                        color = a.surfaceMuted.copy(alpha = 0.65f),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 4.dp),
                                    ) {
                                        Column(modifier = Modifier.padding(10.dp)) {
                                            RichMarkdownText(
                                                text = "**Myth:** ${m.myth}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = a.danger,
                                            )
                                            Spacer(Modifier.height(4.dp))
                                            RichMarkdownText(
                                                text = "**Fact:** ${m.fact}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = a.sage,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                    study?.scenario?.takeIf { it.story.isNotBlank() }?.let { sc ->
                        item {
                            AtelierCard {
                                Text("REAL-WORLD SCENARIO", style = MaterialTheme.typography.labelSmall, color = a.sage)
                                if (sc.title.isNotBlank()) {
                                    Spacer(Modifier.height(4.dp))
                                    InlineMarkdownText(sc.title, style = MaterialTheme.typography.titleMedium, color = a.ink)
                                }
                                Spacer(Modifier.height(6.dp))
                                RichMarkdownText(sc.story)
                            }
                        }
                    }
                }

                1 -> { // EXAMPLE
                    val ex = study?.example
                    if (ex == null) {
                        item {
                            AtelierCard {
                                Text("No code example for this topic. Check the Playground or Revise tab next.", color = a.inkMuted)
                            }
                        }
                    } else {
                        item {
                            val langs = buildList {
                                add(ex.lang.ifBlank { "python" })
                                addAll(ex.variants.keys)
                            }.distinct()
                            val chosenLang = if (state.settings.codeLang in langs) state.settings.codeLang else langs.first()
                            val shownCode = if (chosenLang == ex.lang || chosenLang !in ex.variants) {
                                ex.code
                            } else {
                                ex.variants[chosenLang] ?: ex.code
                            }

                            AtelierCard {
                                if (ex.title.isNotBlank()) {
                                    InlineMarkdownText(ex.title, style = MaterialTheme.typography.titleMedium, color = a.ink)
                                    Spacer(Modifier.height(8.dp))
                                }
                                if (langs.size > 1) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        langs.forEach { lg ->
                                            val on = lg == chosenLang
                                            Surface(
                                                onClick = { vm.setCodeLang(lg) },
                                                color = if (on) a.accentSoft else a.surfaceMuted,
                                                shape = RoundedCornerShape(8.dp),
                                                border = BorderStroke(1.dp, if (on) a.accent else a.border),
                                            ) {
                                                Text(
                                                    text = lg.replaceFirstChar { it.uppercase() },
                                                    style = MaterialTheme.typography.labelMedium,
                                                    color = if (on) a.accent else a.ink,
                                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                                )
                                            }
                                        }
                                    }
                                    Spacer(Modifier.height(10.dp))
                                }
                                CodeSnippetCard(code = shownCode, lang = chosenLang)
                                if (ex.notes.isNotEmpty()) {
                                    Spacer(Modifier.height(12.dp))
                                    Text("Walkthrough", style = MaterialTheme.typography.titleMedium, color = a.ink)
                                    Spacer(Modifier.height(4.dp))
                                    ex.notes.forEach { n ->
                                        RichMarkdownText(
                                            text = "• $n",
                                            style = MaterialTheme.typography.bodySmall,
                                            modifier = Modifier.padding(vertical = 3.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                2 -> { // PLAYGROUND (Scenario Lab)
                    val labs = study?.labs.orEmpty()
                    if (labs.isEmpty()) {
                        item {
                            AtelierCard {
                                Text("No interactive scenario lab for this lesson. Try the Revise and Quiz steps!", color = a.inkMuted)
                            }
                        }
                    } else {
                        item {
                            LessonLabCard(
                                lesson = lesson,
                                preferredLang = state.settings.codeLang,
                                savedScores = state.progress.labScores[lesson.id].orEmpty(),
                                onRecordLab = { li, passed -> vm.recordLabResult(lesson.id, li, passed) },
                            )
                        }
                    }
                }

                3 -> { // REVISE
                    if (lesson.rule.isNotBlank()) {
                        item {
                            AtelierCard(
                                containerColor = a.accentSoft.copy(alpha = 0.55f),
                                borderColor = a.accent.copy(alpha = 0.5f),
                            ) {
                                Text("DECISION RULE", style = MaterialTheme.typography.labelSmall, color = a.accent)
                                Spacer(Modifier.height(4.dp))
                                RichMarkdownText(lesson.rule, style = MaterialTheme.typography.bodyLarge)
                            }
                        }
                    }
                    if (lesson.keyPoints.isNotEmpty()) {
                        item {
                            AtelierCard {
                                Text("Key Points", style = MaterialTheme.typography.titleMedium, color = a.ink)
                                Spacer(Modifier.height(6.dp))
                                lesson.keyPoints.forEach { kp ->
                                    RichMarkdownText("• $kp", modifier = Modifier.padding(vertical = 3.dp))
                                }
                            }
                        }
                    }
                    if (lesson.traps.isNotEmpty()) {
                        item {
                            AtelierCard {
                                Text("Exam Traps to Avoid", style = MaterialTheme.typography.titleMedium, color = a.danger)
                                Spacer(Modifier.height(6.dp))
                                lesson.traps.forEach { tr ->
                                    Surface(
                                        color = a.dangerSoft.copy(alpha = 0.45f),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 4.dp),
                                    ) {
                                        Column(modifier = Modifier.padding(10.dp)) {
                                            RichMarkdownText("✗ ${tr.wrong}", color = a.danger)
                                            Spacer(Modifier.height(3.dp))
                                            RichMarkdownText("✓ **Why it fails:** ${tr.why}", style = MaterialTheme.typography.bodySmall)
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (lesson.examTip.isNotBlank()) {
                        item {
                            AtelierCard(containerColor = a.sageSoft.copy(alpha = 0.5f)) {
                                Text("EXAM TIP", style = MaterialTheme.typography.labelSmall, color = a.sage)
                                Spacer(Modifier.height(4.dp))
                                RichMarkdownText(lesson.examTip)
                            }
                        }
                    }
                    if (!study?.checks.isNullOrEmpty()) {
                        item {
                            AtelierCard {
                                Text("Quick-Recall Checks", style = MaterialTheme.typography.titleMedium, color = a.ink)
                                Spacer(Modifier.height(6.dp))
                                study.checks.forEachIndexed { ci, chk ->
                                    var revealed by remember(lesson.id, ci) { mutableStateOf(false) }
                                    Surface(
                                        onClick = { revealed = !revealed },
                                        color = a.surfaceMuted.copy(alpha = 0.6f),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 4.dp),
                                    ) {
                                        Column(modifier = Modifier.padding(10.dp)) {
                                            RichMarkdownText("**Q:** ${chk.q}")
                                            Spacer(Modifier.height(4.dp))
                                            if (revealed) {
                                                RichMarkdownText("**A:** ${chk.a}", color = a.sage, style = MaterialTheme.typography.bodySmall)
                                            } else {
                                                Text("Tap to reveal answer", style = MaterialTheme.typography.labelMedium, color = a.accent)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    item {
                        var noteText by remember(lesson.id) {
                            mutableStateOf(state.progress.lessonNotes[lesson.id] ?: "")
                        }
                        AtelierCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("Personal Notes", style = MaterialTheme.typography.titleMedium, color = a.ink)
                                OutlinedButton(onClick = { vm.toggleLessonFlag(lesson.id) }) {
                                    Text(if (isFlagged) "Flagged" else "Flag as confusing")
                                }
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = noteText,
                                onValueChange = {
                                    noteText = it
                                    vm.saveLessonNote(lesson.id, it)
                                },
                                placeholder = { Text("Write reminders for your Cram Sheet...") },
                                minLines = 3,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                            )
                        }
                    }
                }

                4 -> { // QUIZ
                    val qz = study?.quiz.orEmpty()
                    item {
                        LessonQuizCard(
                            lesson = lesson,
                            quiz = qz,
                            onQuizDone = { s, t -> vm.recordLessonQuizResult(lesson.id, s, t) },
                            onPracticeMore = { vm.startPractice(io.github.wazyquinin.claudecertcoach.model.PracticeMode.DOMAIN, taskOnly = lesson.id) },
                        )
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    if (prevLesson != null) {
                        OutlinedButton(onClick = { vm.openLesson(prevLesson.id, 0) }) {
                            Text("← ${prevLesson.id}")
                        }
                    } else {
                        Spacer(Modifier.width(1.dp))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (step < 4) {
                            Button(
                                onClick = { vm.setLessonStep(step + 1) },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            ) {
                                Text("Next: ${LESSON_STEPS[step + 1]} →")
                            }
                        } else if (nextLesson != null) {
                            Button(
                                onClick = { vm.openLesson(nextLesson.id, 0) },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            ) {
                                Text("Lesson ${nextLesson.id} →")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LessonLabCard(
    lesson: Lesson,
    preferredLang: String,
    savedScores: Map<String, Boolean>,
    onRecordLab: (Int, Boolean) -> Unit,
) {
    val a = LocalAtelier.current
    val labs = lesson.study?.labs.orEmpty()
    var activeLabIdx by remember(lesson.id) { mutableIntStateOf(0) }
    var selectedOpt by remember(lesson.id, activeLabIdx) { mutableStateOf<Int?>(null) }
    var locked by remember(lesson.id, activeLabIdx) { mutableStateOf(false) }

    val lab = labs.getOrElse(activeLabIdx) { labs.first() }

    AtelierCard {
        if (labs.size > 1) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                labs.forEachIndexed { idx, _ ->
                    val on = idx == activeLabIdx
                    val prev = savedScores[idx.toString()]
                    val tag = when (prev) {
                        true -> " ✓"
                        false -> " ✗"
                        else -> ""
                    }
                    Surface(
                        onClick = { activeLabIdx = idx },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text(
                            text = "Lab ${idx + 1}$tag",
                            style = MaterialTheme.typography.labelLarge,
                            color = if (on) a.accent else a.ink,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
        }

        if (lab.scenario.isNotBlank()) {
            AtelierBadge(lab.scenario, a.sageSoft, a.sage)
            Spacer(Modifier.height(6.dp))
        }
        if (lab.title.isNotBlank()) {
            InlineMarkdownText(lab.title, style = MaterialTheme.typography.titleMedium, color = a.ink)
            Spacer(Modifier.height(6.dp))
        }
        if (lab.context.isNotBlank()) {
            RichMarkdownText(lab.context, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
            Spacer(Modifier.height(8.dp))
        }
        RichMarkdownText(lab.question, style = MaterialTheme.typography.bodyLarge)
        Spacer(Modifier.height(10.dp))

        lab.options.forEachIndexed { idx, opt ->
            val isSel = selectedOpt == idx
            val isCorrect = idx == lab.answer
            val borderCol = when {
                locked && isCorrect -> a.sage
                locked && isSel && !isCorrect -> a.danger
                isSel -> a.accent
                else -> a.border
            }
            val bgCol = when {
                locked && isCorrect -> a.sageSoft.copy(alpha = 0.55f)
                locked && isSel && !isCorrect -> a.dangerSoft.copy(alpha = 0.55f)
                isSel -> a.accentSoft.copy(alpha = 0.45f)
                else -> a.surfaceMuted.copy(alpha = 0.5f)
            }
            Surface(
                onClick = { if (!locked) selectedOpt = idx },
                color = bgCol,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.5.dp, borderCol),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(verticalAlignment = Alignment.Top) {
                        Text(
                            text = "${ExamEngine.LETTERS.getOrElse(idx) { "?" }}. ",
                            style = MaterialTheme.typography.titleMedium,
                            color = a.accent,
                        )
                        RichMarkdownText(opt.text, modifier = Modifier.weight(1f))
                    }
                    val codeText = opt.variants[preferredLang] ?: opt.code
                    if (codeText.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        CodeSnippetCard(codeText, if (preferredLang in opt.variants) preferredLang else opt.lang)
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        if (!locked) {
            Button(
                onClick = {
                    val sel = selectedOpt ?: return@Button
                    locked = true
                    onRecordLab(activeLabIdx, sel == lab.answer)
                },
                enabled = selectedOpt != null,
                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Run Simulation")
            }
        } else {
            val chosen = lab.options.getOrNull(selectedOpt ?: -1)
            val passed = selectedOpt == lab.answer
            Surface(
                color = if (passed) a.sageSoft else a.dangerSoft,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    InlineMarkdownText(
                        text = if (passed) "✓ ${chosen?.verdict?.ifBlank { "Optimal architecture" }}" else "✗ ${chosen?.verdict?.ifBlank { "Suboptimal path" }}",
                        style = MaterialTheme.typography.titleMedium,
                        color = if (passed) a.sage else a.danger,
                    )
                    if (!chosen?.result.isNullOrBlank()) {
                        Spacer(Modifier.height(4.dp))
                        RichMarkdownText(chosen.result, style = MaterialTheme.typography.bodySmall)
                    }
                    if (!chosen?.trace.isNullOrEmpty()) {
                        Spacer(Modifier.height(8.dp))
                        Text("EXECUTION TRACE", style = MaterialTheme.typography.labelSmall, color = a.inkSoft)
                        chosen.trace.forEach { step ->
                            RichMarkdownText(
                                text = "**${step.who}:** ${step.text}",
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(vertical = 2.dp),
                            )
                        }
                    }
                    if (!chosen?.why.isNullOrBlank()) {
                        Spacer(Modifier.height(6.dp))
                        RichMarkdownText(chosen.why, style = MaterialTheme.typography.bodySmall)
                    }
                    if (lab.takeaway.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        RichMarkdownText("**Takeaway:** ${lab.takeaway}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            OutlinedButton(
                onClick = {
                    selectedOpt = null
                    locked = false
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Try another option")
            }
        }
    }
}

@Composable
private fun LessonQuizCard(
    lesson: Lesson,
    quiz: List<io.github.wazyquinin.claudecertcoach.model.QuizItem>,
    onQuizDone: (Int, Int) -> Unit,
    onPracticeMore: () -> Unit,
) {
    val a = LocalAtelier.current
    if (quiz.isEmpty()) {
        AtelierCard {
            Text("No lesson quiz items yet. Jump straight into Train mode to practise this task!", color = a.inkMuted)
            Spacer(Modifier.height(10.dp))
            Button(onClick = onPracticeMore) { Text("Practice Task ${lesson.id}") }
        }
        return
    }

    var qIdx by remember(lesson.id) { mutableIntStateOf(0) }
    var selected by remember(lesson.id, qIdx) { mutableStateOf<Int?>(null) }
    var checked by remember(lesson.id, qIdx) { mutableStateOf(false) }
    val picks = remember(lesson.id) { mutableStateMapOf<Int, Int>() }

    if (qIdx >= quiz.size) {
        val score = quiz.indices.count { i -> picks[i] == quiz[i].answer }
        val pct = ((score * 100.0) / quiz.size).toInt()
        AtelierCard(containerColor = if (pct >= 75) a.sageSoft.copy(alpha = 0.5f) else a.amberSoft.copy(alpha = 0.5f)) {
            Text("Quiz Complete: $score/${quiz.size} ($pct%)", style = MaterialTheme.typography.titleLarge, color = a.ink)
            Spacer(Modifier.height(6.dp))
            Text(
                text = if (pct >= 75) "Lesson marked complete automatically!" else "Review traps & decision rules, then retry.",
                style = MaterialTheme.typography.bodyMedium,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        picks.clear()
                        qIdx = 0
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                ) {
                    Text("Retake Quiz")
                }
                OutlinedButton(onClick = onPracticeMore) {
                    Text("Train Task ${lesson.id}")
                }
            }
        }
        return
    }

    val cur = quiz[qIdx]
    AtelierCard {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Question ${qIdx + 1} of ${quiz.size}", style = MaterialTheme.typography.labelLarge, color = a.accent)
            AtelierBadge("Lesson Check", a.surfaceMuted, a.inkMuted)
        }
        Spacer(Modifier.height(8.dp))
        RichMarkdownText(cur.q, style = MaterialTheme.typography.bodyLarge)
        Spacer(Modifier.height(10.dp))
        cur.options.forEachIndexed { idx, optText ->
            val isSel = selected == idx
            val isCorrect = idx == cur.answer
            val border = when {
                checked && isCorrect -> a.sage
                checked && isSel && !isCorrect -> a.danger
                isSel -> a.accent
                else -> a.border
            }
            val bg = when {
                checked && isCorrect -> a.sageSoft.copy(alpha = 0.55f)
                checked && isSel && !isCorrect -> a.dangerSoft.copy(alpha = 0.55f)
                isSel -> a.accentSoft.copy(alpha = 0.4f)
                else -> a.surfaceMuted.copy(alpha = 0.5f)
            }
            Surface(
                onClick = { if (!checked) selected = idx },
                color = bg,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.5.dp, border),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
            ) {
                Row(modifier = Modifier.padding(11.dp)) {
                    Text("${ExamEngine.LETTERS.getOrElse(idx) { "?" }}. ", fontWeight = FontWeight.Bold, color = a.accent)
                    RichMarkdownText(optText, modifier = Modifier.weight(1f))
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        if (!checked) {
            Button(
                onClick = {
                    val s = selected ?: return@Button
                    picks[qIdx] = s
                    checked = true
                },
                enabled = selected != null,
                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Check Answer")
            }
        } else {
            val isRight = selected == cur.answer
            Surface(
                color = if (isRight) a.sageSoft else a.dangerSoft,
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Text(
                        if (isRight) "✓ Correct" else "✗ Incorrect (Answer: ${ExamEngine.LETTERS.getOrElse(cur.answer) { "?" }})",
                        style = MaterialTheme.typography.labelLarge,
                        color = if (isRight) a.sage else a.danger,
                    )
                    if (cur.why.isNotBlank()) {
                        Spacer(Modifier.height(4.dp))
                        RichMarkdownText(cur.why, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Button(
                onClick = {
                    if (qIdx == quiz.lastIndex) {
                        val score = quiz.indices.count { i -> picks[i] == quiz[i].answer }
                        onQuizDone(score, quiz.size)
                    }
                    qIdx++
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(if (qIdx == quiz.lastIndex) "Finish Quiz" else "Next Question →")
            }
        }
    }
}

@Composable
private fun RuleDrillBody(state: CoachUiState, vm: CoachViewModel) {
    val a = LocalAtelier.current
    val d = state.ruleDrill
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Rule Drill", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Text(
                text = "${state.readiness.trapsMastered}/${state.readiness.trapsTotal} exam traps mastered · spaced-repetition rounds.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
        }
        if (d == null) {
            item {
                AtelierCard {
                    Text("A candidate picks a tempting wrong answer. Recall which decision rule beats it before flipping.")
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = { vm.startRuleDrill() },
                        colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                    ) {
                        Text("Start 8-Card Round")
                    }
                }
            }
        } else if (d.index >= d.queue.size) {
            val total = d.queue.size - d.requeued.size
            val firstTry = (total - d.missed.distinct().size).coerceAtLeast(0)
            item {
                AtelierCard(containerColor = if (d.missed.isEmpty()) a.sageSoft else a.amberSoft) {
                    Text("Round Complete: $firstTry/$total first try", style = MaterialTheme.typography.titleLarge, color = a.ink)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { vm.startRuleDrill() }) { Text("Another round") }
                        OutlinedButton(onClick = { vm.openLearnView(LearnSubView.OVERVIEW) }) { Text("Curriculum") }
                    }
                }
            }
        } else {
            val card = state.allRuleCards.find { it.id == d.queue[d.index] }
            if (card != null) {
                item {
                    LinearProgressIndicator(
                        progress = { d.index.toFloat() / d.queue.size.coerceAtLeast(1) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(999.dp)),
                        color = a.accent,
                    )
                }
                item {
                    AtelierCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            AtelierBadge("Task ${card.lessonId}", a.accentSoft, a.accent)
                            Text("Card ${d.index + 1}/${d.queue.size}", style = MaterialTheme.typography.labelMedium, color = a.inkMuted)
                        }
                        Spacer(Modifier.height(10.dp))
                        Text("CANDIDATE TRAP", style = MaterialTheme.typography.labelSmall, color = a.danger)
                        Spacer(Modifier.height(4.dp))
                        RichMarkdownText("✗ ${card.wrong}", style = MaterialTheme.typography.titleMedium, color = a.danger)
                        Spacer(Modifier.height(12.dp))
                        if (!d.shown) {
                            Button(
                                onClick = { vm.revealRuleDrill() },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Show Decision Rule")
                            }
                        } else {
                            Surface(
                                color = a.sageSoft,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("DECISION RULE", style = MaterialTheme.typography.labelSmall, color = a.sage)
                                    Spacer(Modifier.height(4.dp))
                                    RichMarkdownText(card.rule)
                                    if (card.why.isNotBlank()) {
                                        Spacer(Modifier.height(6.dp))
                                        RichMarkdownText("**Why it fails:** ${card.why}", style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                            }
                            Spacer(Modifier.height(12.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                                OutlinedButton(
                                    onClick = { vm.gradeRuleDrill(false) },
                                    modifier = Modifier.weight(1f),
                                ) { Text("✗ Missed") }
                                Button(
                                    onClick = { vm.gradeRuleDrill(true) },
                                    colors = ButtonDefaults.buttonColors(containerColor = a.sage, contentColor = a.accentOn),
                                    modifier = Modifier.weight(1f),
                                ) { Text("✓ Got it") }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun FlashcardsBody(state: CoachUiState, vm: CoachViewModel) {
    val a = LocalAtelier.current
    val fc = state.flashcards
    val card = fc.queue.getOrNull(fc.index)?.let { id -> state.allFlashcards.find { it.id == id } }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Active-Recall Flashcards", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Text(
                text = "${state.readiness.flashcardsMastered}/${state.readiness.flashcardsTotal} mastered across decision rules, recall checks & glossary.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                listOf("all" to "All", "rule" to "Rules", "check" to "Checks", "glossary" to "Glossary").forEach { (k, lbl) ->
                    val on = fc.deckFilter == k
                    Surface(
                        onClick = { vm.updateFlashcardFilter(deckFilter = k) },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text(lbl, modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                    }
                }
                Surface(
                    onClick = { vm.updateFlashcardFilter(unmasteredOnly = !fc.unmasteredOnly) },
                    color = if (fc.unmasteredOnly) a.accentSoft else a.surfaceMuted,
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(1.dp, if (fc.unmasteredOnly) a.accent else a.border),
                ) {
                    Text("Unmastered", modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (fc.unmasteredOnly) a.accent else a.ink)
                }
                OutlinedButton(
                    onClick = { vm.updateFlashcardFilter(shuffle = true) },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Text("Shuffle")
                }
            }
        }

        if (fc.queue.isEmpty() || card == null) {
            item {
                AtelierCard {
                    Text("No flashcards left in this filter. Toggle \"All\" or shuffle to start another pass!")
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = { vm.updateFlashcardFilter(deckFilter = "all", unmasteredOnly = false, shuffle = true) }) {
                        Text("Reset Filter & Shuffle")
                    }
                }
            }
        } else {
            item {
                AtelierCard {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        AtelierBadge("${card.kindLabel} · ${card.task}", a.accentSoft, a.accent)
                        Text("${fc.index + 1}/${fc.queue.size}", style = MaterialTheme.typography.labelMedium, color = a.inkMuted)
                    }
                    Spacer(Modifier.height(14.dp))
                    RichMarkdownText(card.front, style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(14.dp))
                    if (!fc.shown) {
                        Button(
                            onClick = { vm.flipFlashcard() },
                            colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            modifier = Modifier.fillMaxWidth(),
                        ) { Text("Flip Card") }
                    } else {
                        Surface(
                            color = a.surfaceMuted,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                RichMarkdownText(card.back)
                                if (card.extra.isNotBlank()) {
                                    Spacer(Modifier.height(6.dp))
                                    RichMarkdownText(card.extra, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                                }
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                            OutlinedButton(
                                onClick = { vm.gradeFlashcard(false) },
                                modifier = Modifier.weight(1f),
                            ) { Text("Still learning") }
                            Button(
                                onClick = { vm.gradeFlashcard(true) },
                                colors = ButtonDefaults.buttonColors(containerColor = a.sage, contentColor = a.accentOn),
                                modifier = Modifier.weight(1f),
                            ) { Text("✓ Mastered") }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        TextButton(onClick = { vm.moveFlashcard(-1) }, enabled = fc.index > 0) { Text("← Prev") }
                        TextButton(onClick = { vm.openLesson(card.task, 3) }) { Text("Open ${card.task}") }
                        TextButton(onClick = { vm.moveFlashcard(1) }, enabled = fc.index < fc.queue.lastIndex) { Text("Next →") }
                    }
                }
            }
        }
    }
}

@Composable
private fun CramSheetBody(state: CoachUiState, vm: CoachViewModel) {
    val a = LocalAtelier.current
    val context = LocalContext.current
    var domFilter by rememberSaveable { mutableStateOf<Int?>(null) }
    val exam = state.activeExam
    val notes = state.progress.lessonNotes
    val flags = state.progress.lessonFlags

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Exam Cram Sheet", style = MaterialTheme.typography.headlineSmall, color = a.ink, modifier = Modifier.weight(1f))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(
                        onClick = { vm.startCramAudio(domFilter) },
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    ) {
                        Icon(AtelierIcons.Headphones, contentDescription = null, tint = a.accent, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Listen", color = a.accent)
                    }
                    OutlinedButton(
                        onClick = {
                            val txt = ExamEngine.buildCramShareText(exam, state.curriculum, flags, notes)
                            val intent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_SUBJECT, "${exam.id} Exam Cram Sheet")
                                putExtra(Intent.EXTRA_TEXT, txt)
                            }
                            context.startActivity(Intent.createChooser(intent, "Share Cram Sheet"))
                        },
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    ) {
                        Text("Share")
                    }
                }
            }
            Text(
                text = "Final-hour decision rules, top traps & personal notes for ${exam.name}.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Surface(
                    onClick = { domFilter = null },
                    color = if (domFilter == null) a.accentSoft else a.surfaceMuted,
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(1.dp, if (domFilter == null) a.accent else a.border),
                ) {
                    Text("All (${state.curriculum.lessons.size})", modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (domFilter == null) a.accent else a.ink)
                }
                exam.domains.forEachIndexed { idx, d ->
                    val dId = idx + 1
                    val on = domFilter == dId
                    Surface(
                        onClick = { domFilter = dId },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text("D$dId ${d.short.ifBlank { d.name }}", modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                    }
                }
            }
        }

        val filteredLessons = state.curriculum.lessons.filter { domFilter == null || it.domain == domFilter }
        items(filteredLessons) { lesson ->
            AtelierCard(padding = PaddingValues(13.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "${lesson.id} ${ExamEngine.taskDisplayName(exam, lesson)}",
                        style = MaterialTheme.typography.titleMedium,
                        color = a.ink,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(
                        onClick = { vm.openLesson(lesson.id, 3) },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                    ) {
                        Text("Revise →", color = a.accent)
                    }
                }
                if (lesson.rule.isNotBlank()) {
                    RichMarkdownText("**Rule:** ${lesson.rule}")
                }
                lesson.traps.firstOrNull()?.let { trap ->
                    Spacer(Modifier.height(4.dp))
                    RichMarkdownText("✗ **Trap:** ${trap.wrong}", style = MaterialTheme.typography.bodySmall, color = a.danger)
                }
                notes[lesson.id]?.takeIf { it.isNotBlank() }?.let { note ->
                    Spacer(Modifier.height(4.dp))
                    Text("Note: $note", style = MaterialTheme.typography.bodySmall, color = a.sage)
                }
            }
        }
    }
}

@Composable
private fun HandsOnBody(state: CoachUiState, vm: CoachViewModel) {
    val a = LocalAtelier.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Hands-on Exercises", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Text(
                text = "${state.readiness.handsOnDone}/${state.readiness.handsOnTotal} steps completed.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
        }
        items(state.curriculum.handsOn) { ex ->
            AtelierCard {
                InlineMarkdownText(ex.title, style = MaterialTheme.typography.titleMedium, color = a.ink)
                if (ex.objective.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    InlineMarkdownText(ex.objective, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                }
                Spacer(Modifier.height(8.dp))
                ex.steps.forEachIndexed { idx, stepText ->
                    val done = state.progress.handsOnDone["${ex.id}:$idx"] == true
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 3.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Checkbox(
                            checked = done,
                            onCheckedChange = { vm.toggleHandsOnStep(ex.id, idx) },
                        )
                        RichMarkdownText(
                            text = stepText,
                            strikethrough = done,
                            color = if (done) a.inkMuted else a.ink,
                            modifier = Modifier.padding(top = 10.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun GlossaryBody(state: CoachUiState, vm: CoachViewModel) {
    val a = LocalAtelier.current
    var q by rememberSaveable { mutableStateOf("") }
    val filtered = remember(state.curriculum.glossary, q) {
        val needle = q.trim().lowercase()
        if (needle.isBlank()) state.curriculum.glossary
        else state.curriculum.glossary.filter {
            it.term.lowercase().contains(needle) ||
                it.def.lowercase().contains(needle) ||
                it.plain.lowercase().contains(needle)
        }
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Text("Quick Reference & Glossary", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = q,
                onValueChange = { q = it },
                placeholder = { Text("Filter ${state.curriculum.glossary.size} terms...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
            )
        }
        items(filtered) { g ->
            AtelierCard(padding = PaddingValues(13.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    InlineMarkdownText(g.term, style = MaterialTheme.typography.titleMedium, color = a.accent, modifier = Modifier.weight(1f))
                    if (g.task.isNotBlank()) {
                        TextButton(
                            onClick = { vm.openLesson(g.task, 0) },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                        ) {
                            Text("Task ${g.task} →", style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
                RichMarkdownText(g.def)
                if (g.plain.isNotBlank() && g.plain != g.def) {
                    Spacer(Modifier.height(4.dp))
                    RichMarkdownText("**Plain English:** ${g.plain}", style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LessonListSheet(
    state: CoachUiState,
    onSelectLesson: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var q by remember { mutableStateOf("") }
    val lessons = remember(state.curriculum.lessons, state.activeExam, q) {
        val needle = q.trim().lowercase()
        if (needle.isBlank()) state.curriculum.lessons
        else state.curriculum.lessons.filter {
            it.id.lowercase().contains(needle) ||
                it.title.lowercase().contains(needle) ||
                ExamEngine.taskDisplayName(state.activeExam, it).lowercase().contains(needle)
        }
    }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = a.surface,
        contentColor = a.ink,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 560.dp)
                .padding(horizontal = 16.dp)
                .padding(bottom = 20.dp),
        ) {
            Text("${state.activeExam.id} Lessons", style = MaterialTheme.typography.titleLarge, color = a.ink)
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = q,
                onValueChange = { q = it },
                placeholder = { Text("Jump to lesson...") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(10.dp),
            )
            Spacer(Modifier.height(10.dp))
            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(lessons) { l ->
                    val active = l.id == state.activeLessonId && state.learnView == LearnSubView.LESSON
                    val done = l.id in state.progress.lessonsRead
                    Surface(
                        onClick = { onSelectLesson(l.id) },
                        color = if (active) a.accentSoft else a.surfaceMuted.copy(alpha = 0.5f),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (active) a.accent else a.border),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier.padding(11.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "${l.id} ${ExamEngine.taskDisplayName(state.activeExam, l)}",
                                style = MaterialTheme.typography.labelLarge,
                                color = if (active) a.accent else a.ink,
                                modifier = Modifier.weight(1f),
                            )
                            if (done) {
                                Icon(Icons.Default.Check, contentDescription = "Done", tint = a.sage, modifier = Modifier.height(16.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
