package io.github.wazyquinin.claudecertcoach.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierIcons
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExamSimScreen(
    state: CoachUiState,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    val sim = state.activeExamSim ?: return
    val report = state.activeExamReport
    val poolById = remember(state.customBank, state.curriculumQuestions) {
        (state.customBank + state.curriculumQuestions).associateBy { it.id }
    }
    var showPalette by remember { mutableStateOf(false) }

    if (report != null) {
        ExamReportBody(state = state, sim = sim, report = report, poolById = poolById, vm = vm)
        return
    }

    val isPaused = sim.pausedAt != null
    val qId = sim.ids.getOrNull(sim.current)
    val q = poolById[qId]

    Scaffold(
        containerColor = a.bg,
        topBar = {
            Surface(color = a.surface) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { vm.exitExamSimulation() }) {
                                Icon(Icons.Default.Close, contentDescription = "Save & Exit", tint = a.ink)
                            }
                            Column {
                                Text("${sim.examId} Exam", style = MaterialTheme.typography.titleMedium, color = a.ink)
                                Text(
                                    text = "Q ${sim.current + 1}/${sim.ids.size} · ${sim.answers.size} answered",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = a.inkMuted,
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            AtelierBadge(
                                text = if (isPaused) "PAUSED" else ExamEngine.formatCountdown(state.examSimRemainingMs),
                                containerColor = if (state.examSimRemainingMs < 300_000L) a.dangerSoft else a.surfaceMuted,
                                contentColor = if (state.examSimRemainingMs < 300_000L) a.danger else a.ink,
                            )
                            IconButton(onClick = { vm.examTogglePause() }) {
                                Icon(
                                    imageVector = if (isPaused) Icons.Default.PlayArrow else AtelierIcons.Pause,
                                    contentDescription = if (isPaused) "Resume" else "Pause",
                                    tint = a.accent,
                                )
                            }
                            IconButton(onClick = { showPalette = true }) {
                                Icon(Icons.Default.Menu, contentDescription = "Question palette", tint = a.ink)
                            }
                        }
                    }
                    HorizontalDivider(color = a.border)
                }
            }
        },
        bottomBar = {
            if (!isPaused && !state.examSimInReview) {
                Surface(color = a.surface) {
                    Column {
                        HorizontalDivider(color = a.border)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .navigationBarsPadding()
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            OutlinedButton(
                                onClick = { vm.examGoTo(sim.current - 1) },
                                enabled = sim.current > 0,
                            ) {
                                Text("<- Prev")
                            }
                            TextButton(onClick = { vm.examSetReview(true) }) {
                                Text("Review & Submit", color = a.accent)
                            }
                            Button(
                                onClick = {
                                    if (sim.current < sim.ids.lastIndex) vm.examGoTo(sim.current + 1)
                                    else vm.examSetReview(true)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            ) {
                                Text(if (sim.current < sim.ids.lastIndex) "Next ->" else "Review ->")
                            }
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            if (isPaused) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    AtelierCard {
                        Text("Exam Clock Paused", style = MaterialTheme.typography.headlineSmall, color = a.ink)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Questions are hidden while paused. Remaining time: ${ExamEngine.formatCountdown(state.examSimRemainingMs)}.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = a.inkMuted,
                        )
                        Spacer(Modifier.height(14.dp))
                        Button(
                            onClick = { vm.examTogglePause() },
                            colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Resume Exam")
                        }
                        Spacer(Modifier.height(8.dp))
                        OutlinedButton(
                            onClick = { vm.exitExamSimulation() },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Save & Return Home")
                        }
                    }
                }
            } else if (state.examSimInReview) {
                val unansweredCount = sim.ids.indices.count { sim.answers[it].isNullOrEmpty() }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    item {
                        AtelierCard {
                            Text("Review & Submit", style = MaterialTheme.typography.headlineSmall, color = a.ink)
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "Answered: ${sim.answers.size}/${sim.ids.size} · Unanswered: $unansweredCount · Flagged: ${sim.flags.size}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = a.inkMuted,
                            )
                            Spacer(Modifier.height(12.dp))
                            Button(
                                onClick = { vm.submitExamSimulation() },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Submit Official Exam")
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = { vm.examSetReview(false) },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Return to Questions")
                            }
                        }
                    }
                    item {
                        Text("Tap any item to jump directly:", style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(8.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            sim.ids.indices.forEach { idx ->
                                val answered = !sim.answers[idx].isNullOrEmpty()
                                val flagged = idx in sim.flags
                                val bg = when {
                                    flagged -> a.amberSoft
                                    answered -> a.sageSoft
                                    else -> a.surface
                                }
                                val border = when {
                                    flagged -> a.amber
                                    answered -> a.sage
                                    else -> a.border
                                }
                                Surface(
                                    onClick = { vm.examGoTo(idx) },
                                    color = bg,
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, border),
                                ) {
                                    Text(
                                        text = "${idx + 1}${if (flagged) "⚑" else ""}",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            } else if (q != null) {
                val chosen = sim.answers[sim.current].orEmpty().toSet()
                val struck = sim.strikes[sim.current].orEmpty()
                val isFlagged = sim.current in sim.flags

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
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                AtelierBadge("Task ${q.taskStatement}", a.accentSoft, a.accent)
                                if (q.format == "select_two") {
                                    AtelierBadge("Select TWO", a.amberSoft, a.amber)
                                }
                            }
                            TextButton(
                                onClick = { vm.examToggleFlag() },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                            ) {
                                Icon(
                                    AtelierIcons.Flag,
                                    contentDescription = "Flag",
                                    tint = if (isFlagged) a.amber else a.inkSoft,
                                    modifier = Modifier.size(16.dp),
                                )
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    text = if (isFlagged) "Flagged" else "Flag",
                                    color = if (isFlagged) a.amber else a.inkMuted,
                                )
                            }
                        }
                        if (q.scenario.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            Text(q.scenario, style = MaterialTheme.typography.labelLarge, color = a.sage)
                        }
                        Spacer(Modifier.height(8.dp))
                        RichMarkdownText(q.question, style = MaterialTheme.typography.bodyLarge)
                    }

                    ExamEngine.LETTERS.forEach { letter ->
                        val optText = q.options[letter] ?: return@forEach
                        item(key = "ex_${sim.current}_$letter") {
                            val selected = letter in chosen
                            val isStruck = letter in struck
                            Surface(
                                onClick = { vm.examToggleAnswer(letter, q.format) },
                                color = if (selected) a.accentSoft.copy(alpha = 0.45f) else a.surface,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.5.dp, if (selected) a.accent else a.border),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
                                    Text(
                                        text = "$letter. ",
                                        fontWeight = FontWeight.Bold,
                                        color = if (isStruck) a.inkSoft else a.accent,
                                    )
                                    RichMarkdownText(
                                        text = optText,
                                        strikethrough = isStruck,
                                        color = if (isStruck) a.inkSoft else a.ink,
                                        modifier = Modifier.weight(1f),
                                    )
                                    TextButton(
                                        onClick = { vm.examToggleStrike(letter) },
                                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                    ) {
                                        Text(
                                            text = if (isStruck) "Undo" else "Cross",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = a.inkMuted,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showPalette) {
        ExamPaletteSheet(
            sim = sim,
            onJump = { idx ->
                showPalette = false
                vm.examGoTo(idx)
            },
            onDismiss = { showPalette = false },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun ExamPaletteSheet(
    sim: io.github.wazyquinin.claudecertcoach.model.ExamSimState,
    onJump: (Int) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var filter by remember { mutableStateOf("all") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = a.surface,
        contentColor = a.ink,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
        ) {
            Text("Question Palette", style = MaterialTheme.typography.titleLarge, color = a.ink)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All", "unanswered" to "Unanswered", "flagged" to "Flagged").forEach { (k, lbl) ->
                    val on = filter == k
                    Surface(
                        onClick = { filter = k },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text(lbl, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                sim.ids.indices.filter { idx ->
                    when (filter) {
                        "unanswered" -> sim.answers[idx].isNullOrEmpty()
                        "flagged" -> idx in sim.flags
                        else -> true
                    }
                }.forEach { idx ->
                    val answered = !sim.answers[idx].isNullOrEmpty()
                    val flagged = idx in sim.flags
                    val current = idx == sim.current
                    Surface(
                        onClick = { onJump(idx) },
                        color = when {
                            current -> a.accent
                            flagged -> a.amberSoft
                            answered -> a.sageSoft
                            else -> a.surfaceMuted
                        },
                        shape = RoundedCornerShape(8.dp),
                    ) {
                        Text(
                            text = "${idx + 1}${if (flagged) "⚑" else ""}",
                            color = if (current) a.accentOn else a.ink,
                            style = MaterialTheme.typography.labelLarge,
                            fontFamily = FontFamily.Monospace,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ExamReportBody(
    state: CoachUiState,
    sim: io.github.wazyquinin.claudecertcoach.model.ExamSimState,
    report: io.github.wazyquinin.claudecertcoach.model.ExamScoreReport,
    poolById: Map<String, io.github.wazyquinin.claudecertcoach.model.PracticeQuestion>,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    var reviewFilter by remember { mutableStateOf("missed") }

    Scaffold(
        containerColor = a.bg,
        topBar = {
            Surface(color = a.surface) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("${sim.examId} Official Score Report", style = MaterialTheme.typography.titleLarge, color = a.ink)
                        TextButton(onClick = { vm.exitExamSimulation() }) { Text("Done", color = a.accent) }
                    }
                    HorizontalDivider(color = a.border)
                }
            }
        },
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                AtelierCard(
                    containerColor = if (report.passed) a.sageSoft.copy(alpha = 0.55f) else a.dangerSoft.copy(alpha = 0.55f),
                    borderColor = if (report.passed) a.sage else a.danger,
                ) {
                    AtelierBadge(
                        text = if (report.passed) "PASSED (>= 720)" else "NEEDS MORE PREP (< 720)",
                        containerColor = if (report.passed) a.sage else a.danger,
                        contentColor = a.accentOn,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "${report.scaledScore} / 1000",
                        style = MaterialTheme.typography.headlineMedium,
                        color = a.ink,
                    )
                    Text(
                        text = "${report.correct}/${report.total} raw correct (${report.pct}%) · Avg ${(report.avgTimePerQMs / 1000)}s / Q",
                        style = MaterialTheme.typography.bodyMedium,
                        color = a.inkMuted,
                    )
                    if (report.missedIds.isNotEmpty()) {
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = {
                                val missed = report.missedIds
                                vm.exitExamSimulation()
                                vm.startPractice(PracticeMode.QUICK, customIds = missed)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                        ) {
                            Text("Remediate ${report.missedIds.size} Missed Questions")
                        }
                    }
                }
            }

            item {
                AtelierCard {
                    Text("Domain Breakdown", style = MaterialTheme.typography.titleMedium, color = a.ink)
                    Spacer(Modifier.height(8.dp))
                    report.domains.forEach { d ->
                        val dc = a.domainColor(d.domainId)
                        Column(modifier = Modifier.padding(vertical = 4.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("D${d.domainId} · ${d.name} (${d.weight}%)", style = MaterialTheme.typography.labelLarge, color = a.ink)
                                Text("${d.correct}/${d.total} (${d.pct}%)", style = MaterialTheme.typography.labelLarge, color = dc)
                            }
                            Spacer(Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { (d.pct / 100f).coerceIn(0f, 1f) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(999.dp)),
                                color = dc,
                                trackColor = a.surfaceMuted,
                            )
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf("missed" to "Missed (${report.missedIds.size})", "flagged" to "Flagged (${sim.flags.size})", "all" to "All (${sim.ids.size})").forEach { (k, lbl) ->
                        val on = reviewFilter == k
                        Surface(
                            onClick = { reviewFilter = k },
                            color = if (on) a.accentSoft else a.surfaceMuted,
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, if (on) a.accent else a.border),
                        ) {
                            Text(lbl, modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                        }
                    }
                }
            }

            itemsIndexed(sim.ids) { idx, qId ->
                val q = poolById[qId] ?: return@itemsIndexed
                val picked = sim.answers[idx].orEmpty().sorted()
                val ok = picked.isNotEmpty() && picked == q.correct.sorted()
                val flagged = idx in sim.flags
                val visible = when (reviewFilter) {
                    "missed" -> !ok
                    "flagged" -> flagged
                    else -> true
                }
                if (visible) {
                    AtelierCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            AtelierBadge("Q${idx + 1} · Task ${q.taskStatement}", if (ok) a.sageSoft else a.dangerSoft, if (ok) a.sage else a.danger)
                            Text(
                                text = "You: ${picked.joinToString(",").ifBlank { "—" }} · Key: ${q.correct.joinToString(",")}",
                                style = MaterialTheme.typography.labelMedium,
                                color = a.inkMuted,
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        RichMarkdownText(q.question, style = MaterialTheme.typography.bodyMedium)
                        val detail = q.explanation.ifBlank { q.why }
                        if (detail.isNotBlank()) {
                            Spacer(Modifier.height(8.dp))
                            RichMarkdownText(detail, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        }
                    }
                }
            }
        }
    }
}
