package io.github.wazyquinin.claudecertcoach.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState

@Composable
fun TrainScreen(
    state: CoachUiState,
    onStartPractice: (PracticeMode, PracticeSource, Int, Int?) -> Unit,
    onStartFullExam: () -> Unit,
    onResumeExam: () -> Unit,
) {
    val a = LocalAtelier.current
    var source by rememberSaveable { mutableStateOf(PracticeSource.ALL_OFFLINE) }
    var level by rememberSaveable { mutableIntStateOf(0) } // 0 = Balanced
    val exam = state.activeExam
    val totalPool = state.curriculumQuestions.size + state.customBank.size

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Train & Exam Simulator", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Spacer(Modifier.height(4.dp))
            Text(
                text = "100% offline using ${state.curriculumQuestions.size} curriculum quiz/lab questions + ${state.customBank.size} custom bank questions.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
        }

        // Source & Difficulty Selector
        item {
            AtelierCard {
                Text("Question Source", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf(
                        PracticeSource.ALL_OFFLINE to "All Offline ($totalPool)",
                        PracticeSource.CURRICULUM to "Curriculum (${state.curriculumQuestions.size})",
                        PracticeSource.CUSTOM_BANK to "Custom Bank (${state.customBank.size})",
                    ).forEach { (src, label) ->
                        val on = source == src
                        Surface(
                            onClick = { source = src },
                            color = if (on) a.accentSoft else a.surfaceMuted,
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, if (on) a.accent else a.border),
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (on) a.accent else a.ink,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                            )
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
                Text("Difficulty Profile", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    listOf(
                        0 to "Balanced",
                        1 to "L1 Foundational",
                        2 to "L2 Exam-level",
                        3 to "L3 Expert",
                        4 to "L4 Hard",
                        5 to "L5 Diabolical",
                    ).forEach { (lvl, lbl) ->
                        val on = level == lvl
                        Surface(
                            onClick = { level = lvl },
                            color = if (on) a.accentSoft else a.surfaceMuted,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, if (on) a.accent else a.border),
                        ) {
                            Text(
                                text = lbl,
                                style = MaterialTheme.typography.labelMedium,
                                color = if (on) a.accent else a.ink,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                            )
                        }
                    }
                }
            }
        }

        // Timed Full Exam Card
        item {
            AtelierCard(
                containerColor = a.accentSoft.copy(alpha = 0.45f),
                borderColor = a.accent.copy(alpha = 0.55f),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AtelierBadge("FULL MOCK EXAM", a.accent, a.accentOn)
                    Text("${exam.items} Qs · ${exam.minutes} min", style = MaterialTheme.typography.labelMedium, color = a.accent)
                }
                Spacer(Modifier.height(8.dp))
                Text("${exam.name} Timed Simulation", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Official domain weights, live pacing indicator, pause mode, question flagging, palette grid & scaled score (720 pass).",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.inkMuted,
                )
                Spacer(Modifier.height(12.dp))
                if (state.savedExamSim != null) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = onResumeExam,
                            colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                        ) { Text("Resume Exam") }
                        OutlinedButton(onClick = onStartFullExam) { Text("Start Fresh") }
                    }
                } else {
                    Button(
                        onClick = onStartFullExam,
                        colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Start ${exam.items}-Question Exam")
                    }
                }
            }
        }

        // Quick Practice Modes
        item {
            Text("Focused Practice Sessions", style = MaterialTheme.typography.titleMedium, color = a.ink)
        }

        val modes = listOf(PracticeMode.QUICK, PracticeMode.QUIZ, PracticeMode.WEAKEST, PracticeMode.MINI_MOCK, PracticeMode.SAVED)
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                modes.forEach { mode ->
                    val enabled = if (mode == PracticeMode.SAVED) state.progress.savedQs.isNotEmpty() else totalPool > 0
                    AtelierCard(
                        onClick = if (enabled) ({ onStartPractice(mode, source, level, null) }) else null,
                        padding = PaddingValues(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(mode.label, style = MaterialTheme.typography.titleMedium, color = a.ink)
                                Text(
                                    text = if (mode == PracticeMode.SAVED) "${state.progress.savedQs.size} saved ${if (state.progress.savedQs.size == 1) "question" else "questions"}" else mode.subtitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = a.inkMuted,
                                )
                            }
                            AtelierBadge(
                                text = "${mode.defaultCount} Qs",
                                containerColor = a.surfaceMuted,
                                contentColor = a.accent,
                            )
                        }
                    }
                }
            }
        }

        item {
            Text("Drill by Domain", style = MaterialTheme.typography.titleMedium, color = a.ink)
        }
        itemsIndexed(exam.domains) { idx, d ->
            val dId = idx + 1
            val dc = a.domainColor(dId)
            val domQs = (state.customBank + state.curriculumQuestions).count { it.taskStatement.startsWith("$dId.") }
            AtelierCard(
                onClick = if (domQs > 0) ({ onStartPractice(PracticeMode.DOMAIN, source, level, dId) }) else null,
                padding = PaddingValues(13.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            AtelierBadge("D$dId · ${d.weight}%", dc.copy(alpha = 0.15f), dc)
                            Text(d.short.ifBlank { d.name }, style = MaterialTheme.typography.titleMedium, color = a.ink)
                        }
                        Spacer(Modifier.height(2.dp))
                        Text("$domQs offline questions available", style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                    }
                    Text("Drill →", style = MaterialTheme.typography.labelLarge, color = a.accent)
                }
            }
        }
    }
}
