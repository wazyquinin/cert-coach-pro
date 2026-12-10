package io.github.wazyquinin.claudecertcoach.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProgressScreen(
    state: CoachUiState,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    val r = state.readiness
    var confirmReset by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text("Progress & Readiness", style = MaterialTheme.typography.headlineSmall, color = a.ink)
                    Text(
                        text = "${state.activeExam.id} · ${state.answered.size} Qs answered · ${r.streakDays}d streak",
                        style = MaterialTheme.typography.bodySmall,
                        color = a.inkMuted,
                    )
                }
                OutlinedButton(onClick = { confirmReset = true }) { Text("Reset") }
            }
        }

        // 4-Pillar Checklist
        item {
            AtelierCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("4-Pillar Readiness", style = MaterialTheme.typography.titleMedium, color = a.ink)
                    AtelierBadge("${r.overallPct}% ready", if (r.overallPct >= 72) a.sageSoft else a.accentSoft, if (r.overallPct >= 72) a.sage else a.accent)
                }
                Spacer(Modifier.height(10.dp))
                r.pillars.forEach { p ->
                    Column(modifier = Modifier.padding(vertical = 5.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                if (p.done) {
                                    Icon(Icons.Default.Check, contentDescription = null, tint = a.sage, modifier = Modifier.height(16.dp))
                                }
                                Text(p.label, style = MaterialTheme.typography.labelLarge, color = if (p.done) a.sage else a.ink)
                            }
                            Text(p.detail, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        }
                        Spacer(Modifier.height(4.dp))
                        LinearProgressIndicator(
                            progress = { p.progress.coerceIn(0f, 1f) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(5.dp)
                                .clip(RoundedCornerShape(999.dp)),
                            color = if (p.done) a.sage else a.accent,
                            trackColor = a.surfaceMuted,
                        )
                    }
                }
            }
        }

        // Task Statement Heatmap
        item {
            val statsByTask = remember(state.answered) {
                state.answered.groupBy { it.taskStatement }.mapValues { (_, list) ->
                    val recent = list.takeLast(20)
                    if (recent.isEmpty()) null else ((recent.count { it.isCorrect } * 100.0) / recent.size).toInt()
                }
            }
            AtelierCard {
                Text("Task Statement Heatmap", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Spacer(Modifier.height(4.dp))
                Text("Tap any task to jump straight into its guided lesson.", style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                Spacer(Modifier.height(10.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    state.curriculum.lessons.forEach { l ->
                        val acc = statsByTask[l.id]
                        val isRead = l.id in state.progress.lessonsRead
                        val bg = when {
                            acc != null && acc >= 80 -> a.sageSoft
                            acc != null && acc < 65 -> a.dangerSoft
                            acc != null -> a.amberSoft
                            isRead -> a.accentSoft
                            else -> a.surfaceMuted
                        }
                        val border = when {
                            acc != null && acc >= 80 -> a.sage.copy(alpha = 0.6f)
                            acc != null && acc < 65 -> a.danger.copy(alpha = 0.6f)
                            isRead -> a.accent.copy(alpha = 0.5f)
                            else -> a.border
                        }
                        Surface(
                            onClick = { vm.openLesson(l.id, 0) },
                            color = bg,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, border),
                        ) {
                            Text(
                                text = "${l.id}${if (acc != null) " $acc%" else if (isRead) " ✓" else ""}",
                                style = MaterialTheme.typography.labelMedium,
                                color = a.ink,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                            )
                        }
                    }
                }
            }
        }

        // Domain Mastery
        item {
            AtelierCard {
                Text("Domain Mastery", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Spacer(Modifier.height(8.dp))
                r.domains.forEach { d ->
                    val dc = a.domainColor(d.domainId)
                    Column(modifier = Modifier.padding(vertical = 4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("D${d.domainId} · ${d.shortName} (${d.weight}%)", style = MaterialTheme.typography.labelLarge, color = a.ink)
                            Text("${d.readinessPct}%", style = MaterialTheme.typography.labelLarge, color = dc)
                        }
                        Spacer(Modifier.height(4.dp))
                        LinearProgressIndicator(
                            progress = { (d.readinessPct / 100f).coerceIn(0f, 1f) },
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

        if (state.history.isNotEmpty()) {
            item {
                Text("Session History (${state.history.size})", style = MaterialTheme.typography.titleMedium, color = a.ink)
            }
            items(state.history.take(25)) { h ->
                AtelierCard(padding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(h.title, style = MaterialTheme.typography.labelLarge, color = a.ink)
                            Text("${h.correct}/${h.total} · ${h.date.take(10)}", style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        }
                        AtelierBadge(
                            text = if (h.scaledScore != null) "${h.scaledScore}/1000" else "${h.pct}%",
                            containerColor = if (h.pct >= 72) a.sageSoft else a.amberSoft,
                            contentColor = if (h.pct >= 72) a.sage else a.amber,
                        )
                    }
                }
            }
        }
    }

    if (confirmReset) {
        AlertDialog(
            onDismissRequest = { confirmReset = false },
            title = { Text("Reset ${state.activeExam.id} Progress?") },
            text = { Text("Clears completed lessons, flashcards, drill boxes, notes, quiz history, and saved exam state for ${state.activeExam.id}. Other certifications are untouched.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmReset = false
                    vm.resetProgressForActiveExam()
                }) { Text("Reset", color = a.danger) }
            },
            dismissButton = {
                TextButton(onClick = { confirmReset = false }) { Text("Cancel") }
            },
        )
    }
}
