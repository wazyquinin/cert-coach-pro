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
import androidx.compose.material3.AlertDialog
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.ExamSimState
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeQuestion
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierIcons
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel

private data class PvContrastColors(
    val bg: Color,
    val surface: Color,
    val surfaceAlt: Color,
    val ink: Color,
    val inkMuted: Color,
    val border: Color,
    val headerBg: Color,
    val headerInk: Color,
    val label: String,
)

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
    val scenarioByName = remember(state.curriculum.scenarios, state.activeExam.scenarios) {
        state.curriculum.scenarios.associateBy { it.name }
    }

    if (report != null) {
        ExamReportBody(state = state, sim = sim, report = report, poolById = poolById, vm = vm)
        return
    }

    val pv = remember(sim.colorScheme, a) {
        when (sim.colorScheme) {
            "dark" -> PvContrastColors(
                bg = Color(0xFF111317),
                surface = Color(0xFF1B1F27),
                surfaceAlt = Color(0xFF242934),
                ink = Color(0xFFF3F5F8),
                inkMuted = Color(0xFFADB6C4),
                border = Color(0xFF353C4A),
                headerBg = Color(0xFF0E131D),
                headerInk = Color.White,
                label = "White on Black",
            )
            "yellow" -> PvContrastColors(
                bg = Color(0xFF080808),
                surface = Color(0xFF121212),
                surfaceAlt = Color(0xFF1E1E16),
                ink = Color(0xFFFFE866),
                inkMuted = Color(0xFFE0C850),
                border = Color(0xFF665B1F),
                headerBg = Color(0xFF14120A),
                headerInk = Color(0xFFFFE866),
                label = "Yellow on Black",
            )
            else -> PvContrastColors(
                bg = a.bg,
                surface = a.surface,
                surfaceAlt = a.surfaceMuted,
                ink = a.ink,
                inkMuted = a.inkMuted,
                border = a.border,
                headerBg = Color(0xFF1D2636),
                headerInk = Color(0xFFF4F6FA),
                label = "Standard",
            )
        }
    }

    var showPalette by remember { mutableStateOf(false) }
    var showWhiteboard by remember { mutableStateOf(false) }
    var showSubmitConfirm by remember { mutableStateOf(false) }

    val isPaused = sim.pausedAt != null
    val qId = sim.ids.getOrNull(sim.current)
    val q = poolById[qId]

    val incompleteCount = remember(sim.ids, sim.answers, poolById) {
        sim.ids.indices.count { idx -> ExamEngine.isQuestionIncomplete(poolById[sim.ids[idx]], sim.answers[idx]) }
    }
    val unansweredCount = remember(sim.ids, sim.answers) {
        sim.ids.indices.count { idx -> sim.answers[idx].isNullOrEmpty() }
    }
    val forceTimer = state.examSimRemainingMs < 300_000L

    Scaffold(
        containerColor = pv.bg,
        topBar = {
            Surface(color = pv.headerBg) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            IconButton(onClick = { vm.exitExamSimulation() }) {
                                Icon(Icons.Default.Close, contentDescription = "Save & Exit", tint = pv.headerInk)
                            }
                            Column {
                                Text("${sim.examId} · OnVUE Mock Exam", style = MaterialTheme.typography.titleMedium, color = pv.headerInk)
                                Text(
                                    text = if (!sim.startedClock) {
                                        "Candidate Check-In · ${sim.ids.size} items"
                                    } else {
                                        "Question ${sim.current + 1} of ${sim.ids.size} · ${sim.ids.size - unansweredCount - incompleteCount} complete"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = pv.headerInk.copy(alpha = 0.78f),
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            Surface(
                                onClick = { if (sim.startedClock && !isPaused && !forceTimer) vm.examToggleHideTimer() },
                                color = if (isPaused || forceTimer) a.dangerSoft else Color.White.copy(alpha = 0.12f),
                                shape = RoundedCornerShape(8.dp),
                            ) {
                                Text(
                                    text = when {
                                        !sim.startedClock -> ExamEngine.formatCountdown(state.examSimRemainingMs)
                                        isPaused -> "PAUSED"
                                        sim.hideTimer && !forceTimer -> "⏱ Hidden"
                                        else -> "⏱ ${ExamEngine.formatCountdown(state.examSimRemainingMs)}"
                                    },
                                    style = MaterialTheme.typography.labelLarge,
                                    fontFamily = FontFamily.Monospace,
                                    color = if (isPaused || forceTimer) a.danger else pv.headerInk,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                )
                            }
                            if (sim.startedClock) {
                                IconButton(onClick = { vm.examTogglePause() }) {
                                    Icon(
                                        imageVector = if (isPaused) Icons.Default.PlayArrow else AtelierIcons.Pause,
                                        contentDescription = if (isPaused) "Resume" else "Pause",
                                        tint = pv.headerInk,
                                    )
                                }
                                IconButton(onClick = { showPalette = true }) {
                                    Icon(Icons.Default.Menu, contentDescription = "Navigator", tint = pv.headerInk)
                                }
                            }
                        }
                    }
                    if (sim.startedClock && !isPaused && !state.examSimInReview) {
                        HorizontalDivider(color = pv.border.copy(alpha = 0.45f))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            val isFlagged = sim.current in sim.flags
                            PvToolPill(
                                label = if (isFlagged) "⚑ Flagged" else "⚐ Flag",
                                active = isFlagged,
                                pv = pv,
                                accent = a.amber,
                                onClick = { vm.examToggleFlag() },
                            )
                            PvToolPill(
                                label = if (sim.whiteboard.isNotBlank()) "📝 Whiteboard •" else "📝 Whiteboard",
                                active = false,
                                pv = pv,
                                accent = a.accent,
                                onClick = { showWhiteboard = true },
                            )
                            PvToolPill(
                                label = "◐ ${pv.label}",
                                active = sim.colorScheme != "light",
                                pv = pv,
                                accent = a.accent,
                                onClick = { vm.examCycleColorScheme() },
                            )
                        }
                    }
                    HorizontalDivider(color = pv.border)
                }
            }
        },
        bottomBar = {
            if (sim.startedClock && !isPaused && !state.examSimInReview) {
                Surface(color = pv.surface) {
                    Column {
                        HorizontalDivider(color = pv.border)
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
                                border = BorderStroke(1.dp, pv.border),
                            ) {
                                Text("← Prev", color = pv.ink)
                            }
                            TextButton(onClick = { vm.examSetReview(true) }) {
                                Text("Review (${sim.ids.size - unansweredCount}/${sim.ids.size})", color = a.accent)
                            }
                            Button(
                                onClick = {
                                    if (sim.current < sim.ids.lastIndex) vm.examGoTo(sim.current + 1)
                                    else vm.examSetReview(true)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                            ) {
                                Text(if (sim.current < sim.ids.lastIndex) "Next →" else "Review →")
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
            if (!sim.startedClock) {
                val scoredCount = state.activeExam.scoredItems?.takeIf { it < sim.ids.size } ?: sim.ids.size
                val pilotCount = sim.ids.size - scoredCount
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    item {
                        AtelierCard(containerColor = pv.surface, borderColor = pv.border) {
                            AtelierBadge("PEARSON VUE / ONVUE CHECK-IN", a.accentSoft, a.accent)
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = "Claude Certified ${state.activeExam.name}",
                                style = MaterialTheme.typography.headlineSmall,
                                color = pv.ink,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "Review your exam rules below. The ${state.activeExam.minutes}-minute countdown starts only when you tap Begin Timed Exam.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = pv.inkMuted,
                            )
                            Spacer(Modifier.height(12.dp))
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                PvFactRow("Total Items", if (pilotCount > 0) "${sim.ids.size} ($scoredCount scored + $pilotCount pretest)" else "${sim.ids.size} (all scored)", pv)
                                PvFactRow("Time Allowed", "${state.activeExam.minutes} minutes", pv)
                                PvFactRow("Passing Score", "720 / 1,000 scaled", pv)
                                PvFactRow("Guessing Rule", "Closed-book · No penalty for guesses", pv)
                            }
                        }
                    }
                    if (sim.scenarios.isNotEmpty()) {
                        item {
                            AtelierCard(containerColor = pv.surface, borderColor = pv.border) {
                                Text("Active Case-Study Scenarios (${sim.scenarios.size})", style = MaterialTheme.typography.titleMedium, color = pv.ink)
                                Spacer(Modifier.height(6.dp))
                                Text("Questions sharing a scenario are grouped together with a collapsible Case-Study Brief panel.", style = MaterialTheme.typography.bodySmall, color = pv.inkMuted)
                                Spacer(Modifier.height(8.dp))
                                sim.scenarios.forEachIndexed { idx, sName ->
                                    Text("${idx + 1}. $sName", style = MaterialTheme.typography.bodyMedium, color = pv.ink, modifier = Modifier.padding(vertical = 2.dp))
                                }
                            }
                        }
                    }
                    item {
                        AtelierCard(containerColor = pv.surface, borderColor = pv.border) {
                            Text("Exam Shell Features", style = MaterialTheme.typography.titleMedium, color = pv.ink)
                            Spacer(Modifier.height(6.dp))
                            Text("• Single-choice uses ○ radio indicators; Select TWO uses ☐ checkboxes and warns when Incomplete (1/2).\n• Use the top toolbar for Flag, OnVUE Whiteboard scratchpad, Contrast schemes, and tap-to-hide Timer.", style = MaterialTheme.typography.bodySmall, color = pv.inkMuted)
                            Spacer(Modifier.height(14.dp))
                            Button(
                                onClick = { vm.beginExamClock() },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Begin Timed Exam (${state.activeExam.minutes}:00) →")
                            }
                        }
                    }
                }
            } else if (isPaused) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    AtelierCard(containerColor = pv.surface, borderColor = pv.border) {
                        Text("Exam Clock Paused", style = MaterialTheme.typography.headlineSmall, color = pv.ink)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Questions and scenario briefs are hidden while paused. Remaining time: ${ExamEngine.formatCountdown(state.examSimRemainingMs)}.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = pv.inkMuted,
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
                            Text("Save & Return Home", color = pv.ink)
                        }
                    }
                }
            } else if (state.examSimInReview) {
                var revFilter by remember { mutableStateOf("all") }
                val completedCount = sim.ids.size - unansweredCount - incompleteCount
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    item {
                        AtelierCard(containerColor = pv.surface, borderColor = pv.border) {
                            Text("Pearson VUE Item Review", style = MaterialTheme.typography.headlineSmall, color = pv.ink)
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "Complete: $completedCount · Incomplete (1/2): $incompleteCount · Unanswered: $unansweredCount · Flagged: ${sim.flags.size}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = pv.inkMuted,
                            )
                            Spacer(Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    if (unansweredCount > 0 || incompleteCount > 0) showSubmitConfirm = true
                                    else vm.submitExamSimulation()
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("End & Submit Official Exam")
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = { vm.examSetReview(false) },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Return to Question", color = pv.ink)
                            }
                        }
                    }
                    item {
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(
                                "all" to "All (${sim.ids.size})",
                                "incomplete" to "Incomplete ($incompleteCount)",
                                "unanswered" to "Unanswered ($unansweredCount)",
                                "flagged" to "Flagged (${sim.flags.size})",
                            ).forEach { (k, lbl) ->
                                val on = revFilter == k
                                Surface(
                                    onClick = { revFilter = k },
                                    color = if (on) a.accentSoft else pv.surfaceAlt,
                                    shape = RoundedCornerShape(999.dp),
                                    border = BorderStroke(1.dp, if (on) a.accent else pv.border),
                                ) {
                                    Text(lbl, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else pv.ink)
                                }
                            }
                        }
                    }
                    item {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            sim.ids.indices.filter { idx ->
                                val qAt = poolById[sim.ids[idx]]
                                val ans = sim.answers[idx]
                                val inc = ExamEngine.isQuestionIncomplete(qAt, ans)
                                when (revFilter) {
                                    "incomplete" -> inc
                                    "unanswered" -> ans.isNullOrEmpty()
                                    "flagged" -> idx in sim.flags
                                    else -> true
                                }
                            }.forEach { idx ->
                                val qAt = poolById[sim.ids[idx]]
                                val ans = sim.answers[idx]
                                val inc = ExamEngine.isQuestionIncomplete(qAt, ans)
                                val complete = !ans.isNullOrEmpty() && !inc
                                val flagged = idx in sim.flags
                                val bg = when {
                                    inc -> a.amberSoft
                                    flagged -> a.amberSoft.copy(alpha = 0.65f)
                                    complete -> a.sageSoft
                                    else -> pv.surface
                                }
                                val border = when {
                                    inc -> a.amber
                                    flagged -> a.amber
                                    complete -> a.sage
                                    else -> pv.border
                                }
                                Surface(
                                    onClick = { vm.examGoTo(idx) },
                                    color = bg,
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, border),
                                ) {
                                    Text(
                                        text = "${idx + 1}${if (inc) "½" else ""}${if (flagged) "⚑" else ""}",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = pv.ink,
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
                val two = q.format == "select_two"
                val briefObj = scenarioByName[q.scenario]
                var briefExpanded by remember(q.scenario) { mutableStateOf(true) }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (briefObj != null && briefObj.text.isNotBlank()) {
                        item(key = "brief_${sim.current}") {
                            AtelierCard(
                                containerColor = pv.surfaceAlt,
                                borderColor = pv.border,
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    AtelierBadge("CASE STUDY BRIEF", a.accentSoft, a.accent)
                                    TextButton(
                                        onClick = { briefExpanded = !briefExpanded },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                                    ) {
                                        Text(if (briefExpanded) "Collapse ▲" else "Expand ▼", color = a.accent, style = MaterialTheme.typography.labelMedium)
                                    }
                                }
                                Text(briefObj.name, style = MaterialTheme.typography.titleMedium, color = pv.ink)
                                if (briefExpanded) {
                                    Spacer(Modifier.height(6.dp))
                                    RichMarkdownText(briefObj.text, style = MaterialTheme.typography.bodySmall, color = pv.inkMuted)
                                }
                            }
                        }
                    }

                    item(key = "stem_${sim.current}") {
                        Column {
                            Surface(
                                color = if (two) a.amberSoft else pv.surfaceAlt,
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, if (two) a.amber else pv.border),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = if (two) {
                                        "Multiple-Response · Select TWO options (${chosen.size}/2 selected)"
                                    } else {
                                        "Single-Choice · Select ONE option"
                                    },
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (two) a.amber else pv.inkMuted,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            RichMarkdownText(q.question, style = MaterialTheme.typography.bodyLarge, color = pv.ink)
                        }
                    }

                    ExamEngine.LETTERS.forEach { letter ->
                        val optText = q.options[letter] ?: return@forEach
                        item(key = "ex_${sim.current}_$letter") {
                            val selected = letter in chosen
                            val isStruck = letter in struck
                            val glyph = if (two) (if (selected) "☑" else "☐") else (if (selected) "●" else "○")
                            Surface(
                                onClick = { vm.examToggleAnswer(letter, q.format) },
                                color = if (selected) a.accentSoft.copy(alpha = 0.42f) else pv.surface,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.5.dp, if (selected) a.accent else pv.border),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
                                    Text(
                                        text = "$glyph ",
                                        fontWeight = FontWeight.Bold,
                                        color = if (isStruck) pv.inkMuted else a.accent,
                                    )
                                    Text(
                                        text = "$letter. ",
                                        fontWeight = FontWeight.Bold,
                                        color = if (isStruck) pv.inkMuted else pv.ink,
                                    )
                                    RichMarkdownText(
                                        text = optText,
                                        strikethrough = isStruck,
                                        color = if (isStruck) pv.inkMuted else pv.ink,
                                        modifier = Modifier.weight(1f),
                                    )
                                    TextButton(
                                        onClick = { vm.examToggleStrike(letter) },
                                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                    ) {
                                        Text(
                                            text = if (isStruck) "Undo" else "Cross",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = pv.inkMuted,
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
            poolById = poolById,
            onJump = { idx ->
                showPalette = false
                vm.examGoTo(idx)
            },
            onDismiss = { showPalette = false },
        )
    }

    if (showWhiteboard) {
        ExamWhiteboardSheet(
            text = sim.whiteboard,
            pv = pv,
            onUpdate = { vm.examUpdateWhiteboard(it) },
            onDismiss = { showWhiteboard = false },
        )
    }

    if (showSubmitConfirm) {
        AlertDialog(
            onDismissRequest = { showSubmitConfirm = false },
            containerColor = pv.surface,
            title = { Text("Submit Official Exam?", color = pv.ink) },
            text = {
                Text(
                    text = "You still have $unansweredCount unanswered and $incompleteCount incomplete (1 of 2 selected) item(s). Unanswered and incomplete items receive zero credit.",
                    color = pv.inkMuted,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showSubmitConfirm = false
                        vm.submitExamSimulation()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                ) {
                    Text("Submit Anyway")
                }
            },
            dismissButton = {
                TextButton(onClick = { showSubmitConfirm = false }) {
                    Text("Keep Reviewing", color = pv.ink)
                }
            },
        )
    }
}

@Composable
private fun PvToolPill(
    label: String,
    active: Boolean,
    pv: PvContrastColors,
    accent: Color,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        color = if (active) accent.copy(alpha = 0.22f) else Color.White.copy(alpha = 0.08f),
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, if (active) accent else Color.White.copy(alpha = 0.2f)),
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = pv.headerInk,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
        )
    }
}

@Composable
private fun PvFactRow(label: String, value: String, pv: PvContrastColors) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = pv.inkMuted)
        Text(value, style = MaterialTheme.typography.labelLarge, color = pv.ink)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ExamWhiteboardSheet(
    text: String,
    pv: PvContrastColors,
    onUpdate: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = pv.surface,
        contentColor = pv.ink,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("📝 OnVUE Digital Whiteboard", style = MaterialTheme.typography.titleLarge, color = pv.ink)
                TextButton(onClick = { onUpdate("") }) {
                    Text("Clear", color = a.accent)
                }
            }
            OutlinedTextField(
                value = text,
                onValueChange = onUpdate,
                placeholder = { Text("Scratchpad: notes, token budgets, eliminated distractors…", color = pv.inkMuted) },
                minLines = 7,
                maxLines = 12,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = pv.ink,
                    unfocusedTextColor = pv.ink,
                    focusedBorderColor = a.accent,
                    unfocusedBorderColor = pv.border,
                ),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun ExamPaletteSheet(
    sim: ExamSimState,
    poolById: Map<String, PracticeQuestion>,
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
            Text("Pearson VUE Navigator", style = MaterialTheme.typography.titleLarge, color = a.ink)
            Spacer(Modifier.height(8.dp))
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("all" to "All", "incomplete" to "Incomplete", "unanswered" to "Unanswered", "flagged" to "Flagged").forEach { (k, lbl) ->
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
                    val ans = sim.answers[idx]
                    val inc = ExamEngine.isQuestionIncomplete(poolById[sim.ids[idx]], ans)
                    when (filter) {
                        "incomplete" -> inc
                        "unanswered" -> ans.isNullOrEmpty()
                        "flagged" -> idx in sim.flags
                        else -> true
                    }
                }.forEach { idx ->
                    val ans = sim.answers[idx]
                    val inc = ExamEngine.isQuestionIncomplete(poolById[sim.ids[idx]], ans)
                    val answered = !ans.isNullOrEmpty() && !inc
                    val flagged = idx in sim.flags
                    val current = idx == sim.current
                    Surface(
                        onClick = { onJump(idx) },
                        color = when {
                            current -> a.accent
                            inc -> a.amberSoft
                            flagged -> a.amberSoft.copy(alpha = 0.65f)
                            answered -> a.sageSoft
                            else -> a.surfaceMuted
                        },
                        shape = RoundedCornerShape(8.dp),
                        border = if (inc) BorderStroke(1.dp, a.amber) else null,
                    ) {
                        Text(
                            text = "${idx + 1}${if (inc) "½" else ""}${if (flagged) "⚑" else ""}",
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
    sim: ExamSimState,
    report: io.github.wazyquinin.claudecertcoach.model.ExamScoreReport,
    poolById: Map<String, PracticeQuestion>,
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
                        Text("${sim.examId} Candidate Score Report", style = MaterialTheme.typography.titleLarge, color = a.ink)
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
                        text = if (report.passed) "PASS · ≥ 720 SCALED" else "DID NOT PASS · < 720 SCALED",
                        containerColor = if (report.passed) a.sage else a.danger,
                        contentColor = a.accentOn,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "${report.scaledScore} / 1,000",
                        style = MaterialTheme.typography.headlineMedium,
                        color = a.ink,
                    )
                    Spacer(Modifier.height(6.dp))
                    LinearProgressIndicator(
                        progress = { ((report.scaledScore - 100) / 900f).coerceIn(0f, 1f) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(8.dp)
                            .clip(RoundedCornerShape(999.dp)),
                        color = if (report.passed) a.sage else a.danger,
                        trackColor = a.surface,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = buildString {
                            append("Scored items: ${report.scoredCorrect}/${report.scoredTotal} (${report.pct}%)")
                            if (report.pilotTotal > 0) {
                                append(" · Unscored pretest: ${report.pilotCorrect}/${report.pilotTotal}")
                            }
                            append(" · Avg ${(report.avgTimePerQMs / 1000)}s / Q")
                        },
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
                    Text("Domain Performance Breakdown", style = MaterialTheme.typography.titleMedium, color = a.ink)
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
                    val baseFilters = mutableListOf(
                        "missed" to "Missed (${report.missedIds.size})",
                        "flagged" to "Flagged (${sim.flags.size})",
                        "all" to "All (${sim.ids.size})",
                    )
                    if (report.pilotTotal > 0) baseFilters.add("pilot" to "Pretest (${report.pilotTotal})")
                    baseFilters.forEach { (k, lbl) ->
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
                val isPilot = idx in sim.unscoredIndices
                val visible = when (reviewFilter) {
                    "missed" -> !ok
                    "flagged" -> flagged
                    "pilot" -> isPilot
                    else -> true
                }
                if (visible) {
                    AtelierCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                AtelierBadge("Q${idx + 1} · Task ${q.taskStatement}", if (ok) a.sageSoft else a.dangerSoft, if (ok) a.sage else a.danger)
                                if (isPilot) AtelierBadge("Unscored Pretest", a.surfaceMuted, a.inkMuted)
                            }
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
