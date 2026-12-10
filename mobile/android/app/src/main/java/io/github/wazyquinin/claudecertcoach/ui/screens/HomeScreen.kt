package io.github.wazyquinin.claudecertcoach.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import java.time.LocalDate
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.LearnSubView

@Composable
fun HomeScreen(
    state: CoachUiState,
    onContinueLesson: (String) -> Unit,
    onOpenLearnSubView: (LearnSubView) -> Unit,
    onStartQuickDrill: () -> Unit,
    onStartRuleDrill: () -> Unit,
    onStartFullExam: () -> Unit,
    onResumeExam: () -> Unit,
    onDiscardExam: () -> Unit,
    onSetExamDate: (String) -> Unit,
    onPracticeTask: (String) -> Unit,
) {
    val a = LocalAtelier.current
    val r = state.readiness
    val exam = state.activeExam
    val nextLesson = state.curriculum.lessons.find { it.id == state.progress.lastLesson }
        ?: state.curriculum.lessons.firstOrNull { it.id !in state.progress.lessonsRead }
        ?: state.curriculum.lessons.firstOrNull()
    val daysLeft = ExamEngine.daysUntilExam(state.progress.examDate)
    var showExamDateDialog by remember { mutableStateOf(false) }
    val animPct by animateFloatAsState(
        targetValue = (r.overallPct / 100f).coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = 550),
        label = "homeGauge",
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (state.savedExamSim != null) {
            item {
                AtelierCard(
                    containerColor = a.amberSoft,
                    borderColor = a.amber.copy(alpha = 0.6f),
                ) {
                    Text("EXAM IN PROGRESS", style = MaterialTheme.typography.labelSmall, color = a.amber)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${state.savedExamSim.examId} Simulation (${state.savedExamSim.answers.size}/${state.savedExamSim.ids.size} answered)",
                        style = MaterialTheme.typography.titleMedium,
                        color = a.ink,
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = onResumeExam,
                            colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                        ) {
                            Text("Resume Exam")
                        }
                        OutlinedButton(onClick = onDiscardExam) {
                            Text("Discard")
                        }
                    }
                }
            }
        }

        item {
            AtelierCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    AtelierBadge(
                        text = exam.toughness.ifBlank { "Tier ${exam.tier}" },
                        containerColor = a.accentSoft,
                        contentColor = a.accent,
                    )
                    val badgeText = when {
                        daysLeft == null -> "Set exam date"
                        daysLeft > 0 -> "$daysLeft d to exam"
                        daysLeft == 0L -> "Exam day!"
                        else -> "Date passed · Update"
                    }
                    val badgeBg = when {
                        daysLeft == null -> a.surfaceMuted
                        daysLeft > 0 -> a.sageSoft
                        daysLeft == 0L -> a.accentSoft
                        else -> a.amberSoft
                    }
                    val badgeFg = when {
                        daysLeft == null -> a.inkMuted
                        daysLeft > 0 -> a.sage
                        daysLeft == 0L -> a.accent
                        else -> a.amber
                    }
                    Surface(
                        onClick = { showExamDateDialog = true },
                        color = badgeBg,
                        shape = RoundedCornerShape(999.dp),
                    ) {
                        Text(
                            text = badgeText,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = badgeFg,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    text = exam.name,
                    style = MaterialTheme.typography.headlineSmall,
                    color = a.ink,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "${exam.id} v${exam.version} · ${exam.items} Qs · ${exam.minutes} min · Pass 720/1000",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.inkMuted,
                )
                Spacer(Modifier.height(16.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Box(
                        modifier = Modifier.size(92.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val stroke = 9.dp.toPx()
                            drawArc(
                                color = a.surfaceMuted,
                                startAngle = 0f,
                                sweepAngle = 360f,
                                useCenter = false,
                                style = Stroke(width = stroke, cap = StrokeCap.Round),
                            )
                            drawArc(
                                color = if (r.overallPct >= 72) a.sage else a.accent,
                                startAngle = -90f,
                                sweepAngle = 360f * animPct,
                                useCenter = false,
                                style = Stroke(width = stroke, cap = StrokeCap.Round),
                            )
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "${r.overallPct}%",
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold,
                                color = a.ink,
                            )
                            Text(
                                text = "ready",
                                style = MaterialTheme.typography.labelSmall,
                                color = a.inkMuted,
                            )
                        }
                    }

                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        StatMiniRow("Lessons", "${r.lessonsDone}/${r.lessonsTotal}")
                        StatMiniRow("Labs simulated", "${r.labsDone}/${r.labsTotal}")
                        StatMiniRow("Today's goal", "${r.questionsAnsweredToday}/${r.dailyGoal} Qs")
                        StatMiniRow("Streak", "${r.streakDays} day(s)")
                    }
                }
            }
        }

        item {
            Text(
                text = "Study actions",
                style = MaterialTheme.typography.titleMedium,
                color = a.ink,
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    ActionTile(
                        title = if (nextLesson != null) "Lesson ${nextLesson.id}" else "Curriculum",
                        subtitle = nextLesson?.title ?: "Browse lessons",
                        badge = "5-step guide",
                        accent = true,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            if (nextLesson != null) onContinueLesson(nextLesson.id)
                            else onOpenLearnSubView(LearnSubView.OVERVIEW)
                        },
                    )
                    ActionTile(
                        title = "Quick Drill",
                        subtitle = PracticeMode.QUICK.subtitle,
                        badge = "${state.curriculumQuestions.size + state.customBank.size} offline Qs",
                        accent = false,
                        modifier = Modifier.weight(1f),
                        onClick = onStartQuickDrill,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    ActionTile(
                        title = "Rule Drill",
                        subtitle = "${r.trapsMastered}/${r.trapsTotal} traps mastered",
                        badge = "Spaced rep",
                        accent = false,
                        modifier = Modifier.weight(1f),
                        onClick = onStartRuleDrill,
                    )
                    ActionTile(
                        title = "Exam Sim",
                        subtitle = "${exam.items} Qs · ${exam.minutes} min",
                        badge = "Timed",
                        accent = false,
                        modifier = Modifier.weight(1f),
                        onClick = onStartFullExam,
                    )
                }
            }
        }

        item {
            AtelierCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Domain readiness", style = MaterialTheme.typography.titleMedium, color = a.ink)
                    TextButton(onClick = { onOpenLearnSubView(LearnSubView.CRAM) }) {
                        Text("Cram sheet ->", style = MaterialTheme.typography.labelLarge, color = a.accent)
                    }
                }
                Spacer(Modifier.height(6.dp))
                r.domains.forEach { d ->
                    val dc = a.domainColor(d.domainId)
                    Column(modifier = Modifier.padding(vertical = 6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = "D${d.domainId} · ${d.shortName} (${d.weight}%)",
                                style = MaterialTheme.typography.labelLarge,
                                color = a.ink,
                                modifier = Modifier.weight(1f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "${d.readinessPct}%",
                                style = MaterialTheme.typography.labelLarge,
                                color = dc,
                            )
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
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = "${d.lessonsDone}/${d.lessonsTotal} lessons · " +
                                (if (d.accuracyPct != null) "${d.accuracyPct}% acc (${d.answeredCount} Qs)" else "no Qs answered yet"),
                            style = MaterialTheme.typography.bodySmall,
                            color = a.inkMuted,
                        )
                    }
                }
            }
        }

        if (r.weakestTasks.isNotEmpty()) {
            item {
                AtelierCard {
                    Text("Priority focus tasks", style = MaterialTheme.typography.titleMedium, color = a.ink)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Tasks with lowest quiz accuracy or unread lessons.",
                        style = MaterialTheme.typography.bodySmall,
                        color = a.inkMuted,
                    )
                    Spacer(Modifier.height(8.dp))
                    r.weakestTasks.take(4).forEach { wk ->
                        Surface(
                            onClick = { onContinueLesson(wk.taskId) },
                            color = a.surfaceMuted.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${wk.taskId} ${wk.title}",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = if (wk.accuracyPct != null) "${wk.accuracyPct}% across ${wk.answeredCount} Qs" else "Not drilled yet",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = a.inkMuted,
                                    )
                                }
                                TextButton(onClick = { onPracticeTask(wk.taskId) }) {
                                    Text("Drill", color = a.accent)
                                }
                            }
                        }
                    }
                }
            }
        }

        if (state.history.isNotEmpty()) {
            item {
                Text("Recent sessions", style = MaterialTheme.typography.titleMedium, color = a.ink)
            }
            items(state.history.take(5)) { h ->
                AtelierCard(padding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(h.title, style = MaterialTheme.typography.labelLarge, color = a.ink)
                            Text(
                                text = "${h.correct}/${h.total} · ${h.date.take(10)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = a.inkMuted,
                            )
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

    if (showExamDateDialog) {
        var draftDate by remember(state.progress.examDate) {
            mutableStateOf(state.progress.examDate)
        }
        AlertDialog(
            onDismissRequest = { showExamDateDialog = false },
            title = { Text("Target Exam Date (${exam.id})") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Enter YYYY-MM-DD or pick a quick preset. Clear it to remove the countdown.",
                        style = MaterialTheme.typography.bodySmall,
                        color = a.inkMuted,
                    )
                    OutlinedTextField(
                        value = draftDate,
                        onValueChange = { draftDate = it },
                        placeholder = { Text("2027-01-15") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(14L to "+14d", 30L to "+30d", 60L to "+60d", 90L to "+90d").forEach { (days, label) ->
                            Surface(
                                onClick = { draftDate = LocalDate.now().plusDays(days).toString() },
                                color = a.surfaceMuted,
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, a.border),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier.padding(vertical = 6.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(label, style = MaterialTheme.typography.labelMedium, color = a.ink)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    onSetExamDate(draftDate.trim())
                    showExamDateDialog = false
                }) { Text("Save", color = a.accent) }
            },
            dismissButton = {
                Row {
                    if (state.progress.examDate.isNotBlank() || draftDate.isNotBlank()) {
                        TextButton(onClick = {
                            onSetExamDate("")
                            showExamDateDialog = false
                        }) { Text("Clear Date", color = a.danger) }
                    }
                    TextButton(onClick = { showExamDateDialog = false }) { Text("Cancel") }
                }
            },
        )
    }
}

@Composable
private fun StatMiniRow(label: String, value: String) {
    val a = LocalAtelier.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
        Text(value, style = MaterialTheme.typography.labelLarge, color = a.ink)
    }
}

@Composable
private fun ActionTile(
    title: String,
    subtitle: String,
    badge: String,
    accent: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val a = LocalAtelier.current
    AtelierCard(
        modifier = modifier,
        containerColor = if (accent) a.accentSoft.copy(alpha = 0.65f) else a.surface,
        borderColor = if (accent) a.accent.copy(alpha = 0.55f) else a.border,
        padding = PaddingValues(13.dp),
        onClick = onClick,
    ) {
        AtelierBadge(
            text = badge,
            containerColor = if (accent) a.accent else a.surfaceMuted,
            contentColor = if (accent) a.accentOn else a.inkMuted,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            color = a.ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Spacer(Modifier.height(2.dp))
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodySmall,
            color = a.inkMuted,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
