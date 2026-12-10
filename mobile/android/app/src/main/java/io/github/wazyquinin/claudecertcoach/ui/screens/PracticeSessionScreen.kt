package io.github.wazyquinin.claudecertcoach.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel

@Composable
fun PracticeSessionScreen(
    state: CoachUiState,
    vm: CoachViewModel,
) {
    val a = LocalAtelier.current
    val session = state.practiceSession ?: return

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
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { vm.closePractice() }) {
                                Icon(Icons.Default.Close, contentDescription = "Close", tint = a.ink)
                            }
                            Column {
                                Text(session.title, style = MaterialTheme.typography.titleMedium, color = a.ink)
                                Text(
                                    text = if (session.finished) "Completed" else "Question ${session.index + 1} of ${session.items.size}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = a.inkMuted,
                                )
                            }
                        }
                        if (!session.finished) {
                            val curQ = session.items[session.index]
                            val saved = curQ.id in state.progress.savedQs
                            IconButton(onClick = { vm.toggleSavedQuestion(curQ.id) }) {
                                Icon(
                                    Icons.Default.Star,
                                    contentDescription = "Save question",
                                    tint = if (saved) a.amber else a.inkSoft,
                                )
                            }
                        }
                    }
                    LinearProgressIndicator(
                        progress = {
                            if (session.finished) 1f
                            else (session.index + if (session.locked) 1 else 0).toFloat() / session.items.size.coerceAtLeast(1)
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(4.dp),
                        color = a.accent,
                        trackColor = a.surfaceMuted,
                    )
                }
            }
        },
        bottomBar = {
            if (!session.finished) {
                val q = session.items[session.index]
                val need = if (q.format == "select_two") 2 else 1
                Surface(color = a.surface) {
                    Column {
                        HorizontalDivider(color = a.border)
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .navigationBarsPadding()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                        ) {
                            if (!session.locked) {
                                Button(
                                    onClick = { vm.submitPracticeAnswer() },
                                    enabled = session.chosen.size >= need,
                                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(if (need == 2) "Check 2 Answers (${session.chosen.size}/2)" else "Check Answer")
                                }
                            } else {
                                Button(
                                    onClick = { vm.nextPracticeQuestion() },
                                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(if (session.index == session.items.lastIndex) "Finish Session ->" else "Next Question ->")
                                }
                            }
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        if (session.finished) {
            val pct = ((session.correctCount * 100.0) / session.items.size.coerceAtLeast(1)).toInt()
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    AtelierCard(
                        containerColor = if (pct >= 72) a.sageSoft.copy(alpha = 0.55f) else a.amberSoft.copy(alpha = 0.55f),
                    ) {
                        Text("Session Complete", style = MaterialTheme.typography.headlineSmall, color = a.ink)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "${session.correctCount} / ${session.items.size} correct ($pct%)",
                            style = MaterialTheme.typography.titleLarge,
                            color = if (pct >= 72) a.sage else a.amber,
                        )
                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (session.missedIds.isNotEmpty()) {
                                Button(
                                    onClick = {
                                        val missed = session.missedIds
                                        vm.closePractice()
                                        vm.startPractice(
                                            mode = io.github.wazyquinin.claudecertcoach.model.PracticeMode.QUICK,
                                            customIds = missed,
                                        )
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                ) {
                                    Text("Retry ${session.missedIds.size} Missed")
                                }
                            }
                            OutlinedButton(onClick = { vm.closePractice() }) {
                                Text("Back to Train")
                            }
                        }
                    }
                }
            }
        } else {
            val q = session.items[session.index]
            val struck = session.strikes[session.index].orEmpty()
            val isRight = session.chosen.sorted() == q.correct.sorted()

            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        AtelierBadge("Task ${q.taskStatement}", a.accentSoft, a.accent)
                        AtelierBadge(q.difficulty, a.surfaceMuted, a.inkMuted)
                        if (q.format == "select_two") {
                            AtelierBadge("Select TWO", a.amberSoft, a.amber)
                        }
                    }
                    if (q.scenario.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(q.scenario, style = MaterialTheme.typography.labelLarge, color = a.sage)
                    }
                    Spacer(Modifier.height(8.dp))
                    RichMarkdownText(q.question, style = MaterialTheme.typography.bodyLarge)
                }

                ExamEngine.LETTERS.forEach { letter ->
                    val optText = q.options[letter] ?: return@forEach
                    item(key = "p_${session.index}_$letter") {
                        val selected = letter in session.chosen
                        val isKey = letter in q.correct
                        val isStruck = letter in struck
                        val border = when {
                            session.locked && isKey -> a.sage
                            session.locked && selected && !isKey -> a.danger
                            selected -> a.accent
                            else -> a.border
                        }
                        val bg = when {
                            session.locked && isKey -> a.sageSoft.copy(alpha = 0.55f)
                            session.locked && selected && !isKey -> a.dangerSoft.copy(alpha = 0.55f)
                            selected -> a.accentSoft.copy(alpha = 0.4f)
                            else -> a.surface
                        }

                        Surface(
                            onClick = { vm.togglePracticeOption(letter) },
                            color = bg,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.5.dp, border),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.Top,
                            ) {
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
                                if (!session.locked) {
                                    TextButton(
                                        onClick = { vm.togglePracticeStrike(letter) },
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

                if (session.locked) {
                    item {
                        AtelierCard(
                            containerColor = if (isRight) a.sageSoft else a.dangerSoft,
                            borderColor = if (isRight) a.sage else a.danger,
                        ) {
                            Text(
                                text = if (isRight) "✓ Correct (${q.correct.joinToString(", ")})" else "✗ Incorrect · Answer: ${q.correct.joinToString(", ")}",
                                style = MaterialTheme.typography.titleMedium,
                                color = if (isRight) a.sage else a.danger,
                            )
                            val detail = q.explanation.ifBlank { q.why }
                            if (detail.isNotBlank()) {
                                Spacer(Modifier.height(8.dp))
                                RichMarkdownText(detail, style = MaterialTheme.typography.bodySmall)
                            }
                            if (q.taskStatement.isNotBlank()) {
                                Spacer(Modifier.height(6.dp))
                                TextButton(
                                    onClick = {
                                        vm.closePractice()
                                        vm.openLesson(q.taskStatement, 3)
                                    },
                                    contentPadding = PaddingValues(0.dp),
                                ) {
                                    Text("Open Lesson ${q.taskStatement} ->", color = a.accent)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
