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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.PracticeSource
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.InlineMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel

@Composable
fun BankScreen(
    state: CoachUiState,
    vm: CoachViewModel,
    onImportBank: () -> Unit,
    onExportBank: () -> Unit,
) {
    val a = LocalAtelier.current
    var source by rememberSaveable { mutableStateOf(PracticeSource.ALL_OFFLINE) }
    var search by rememberSaveable { mutableStateOf("") }
    var domFilter by rememberSaveable { mutableStateOf<Int?>(null) }
    var expandedId by rememberSaveable { mutableStateOf<String?>(null) }
    var confirmClear by remember { mutableStateOf(false) }

    val pool = remember(source, state.customBank, state.curriculumQuestions, search, domFilter) {
        val base = when (source) {
            PracticeSource.CUSTOM_BANK -> state.customBank
            PracticeSource.CURRICULUM -> state.curriculumQuestions
            PracticeSource.ALL_OFFLINE -> state.customBank + state.curriculumQuestions
        }
        val needle = search.trim().lowercase()
        base.filter { q ->
            (domFilter == null || q.taskStatement.startsWith("$domFilter.")) &&
                (needle.isBlank() ||
                    q.question.lowercase().contains(needle) ||
                    q.concept.lowercase().contains(needle) ||
                    q.taskStatement.lowercase().contains(needle) ||
                    q.scenario.lowercase().contains(needle))
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Text("Question Bank", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Text(
                text = "${state.curriculumQuestions.size} curriculum quiz/lab questions + ${state.customBank.size} custom imported questions.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onImportBank,
                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                    modifier = Modifier.weight(1f),
                ) { Text("Import JSON") }
                OutlinedButton(
                    onClick = onExportBank,
                    enabled = state.customBank.isNotEmpty(),
                    modifier = Modifier.weight(1f),
                ) { Text("Export Custom") }
                if (state.customBank.isNotEmpty()) {
                    OutlinedButton(onClick = { confirmClear = true }) { Text("Clear") }
                }
            }
        }

        item {
            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Search ${pool.size} questions...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                listOf(
                    PracticeSource.ALL_OFFLINE to "All",
                    PracticeSource.CURRICULUM to "Curriculum",
                    PracticeSource.CUSTOM_BANK to "Custom",
                ).forEach { (src, lbl) ->
                    val on = source == src
                    Surface(
                        onClick = { source = src },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text(lbl, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                    }
                }
                state.activeExam.domains.forEachIndexed { idx, _ ->
                    val dId = idx + 1
                    val on = domFilter == dId
                    Surface(
                        onClick = { domFilter = if (on) null else dId },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text("D$dId", modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                    }
                }
            }
            if (pool.isNotEmpty()) {
                val batchSize = minOf(10, pool.size)
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = {
                        vm.startPractice(
                            mode = PracticeMode.QUICK,
                            customIds = pool.shuffled().take(batchSize).map { it.id },
                        )
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Practise Filtered ($batchSize Qs) →", color = a.accent)
                }
            }
        }

        if (pool.isEmpty()) {
            item {
                AtelierCard {
                    Text(
                        text = if (source == PracticeSource.CUSTOM_BANK) "No custom bank questions imported for ${state.activeExam.id}. Tap Import JSON to load a shared bank file." else "No matching questions found.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = a.inkMuted,
                    )
                }
            }
        } else {
            items(pool.take(150), key = { it.id }) { q ->
                val expanded = expandedId == q.id
                AtelierCard(
                    onClick = { expandedId = if (expanded) null else q.id },
                    padding = PaddingValues(13.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            AtelierBadge("Task ${q.taskStatement}", a.accentSoft, a.accent)
                            AtelierBadge(q.difficulty, a.surfaceMuted, a.inkMuted)
                        }
                        if (q.fromCurriculum) {
                            AtelierBadge(q.curKind.uppercase().ifBlank { "CURRICULUM" }, a.sageSoft, a.sage)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    if (expanded) {
                        RichMarkdownText(
                            text = q.question,
                            style = MaterialTheme.typography.bodyMedium,
                            color = a.ink,
                        )
                    } else {
                        InlineMarkdownText(
                            text = q.question,
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Medium,
                            color = a.ink,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (expanded) {
                        Spacer(Modifier.height(10.dp))
                        ExamEngine.LETTERS.forEach { l ->
                            val opt = q.options[l] ?: return@forEach
                            val isKey = l in q.correct
                            Surface(
                                color = if (isKey) a.sageSoft else a.surfaceMuted.copy(alpha = 0.55f),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 2.dp),
                            ) {
                                RichMarkdownText(
                                    text = "**$l.** $opt",
                                    color = if (isKey) a.sage else a.ink,
                                    style = MaterialTheme.typography.bodySmall,
                                    modifier = Modifier.padding(8.dp),
                                )
                            }
                        }
                        val detail = q.explanation.ifBlank { q.why }
                        if (detail.isNotBlank()) {
                            Spacer(Modifier.height(8.dp))
                            RichMarkdownText(detail, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        }
                    }
                }
            }
            if (pool.size > 150) {
                item {
                    Text(
                        text = "Showing 150 of ${pool.size} matching questions — use search or domain pills above to narrow further.",
                        style = MaterialTheme.typography.bodySmall,
                        color = a.inkMuted,
                        modifier = Modifier.padding(vertical = 6.dp),
                    )
                }
            }
        }
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear Custom Bank?") },
            text = { Text("This deletes all ${state.customBank.size} custom imported questions for ${state.activeExam.id}. Built-in curriculum questions stay intact.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmClear = false
                    vm.clearActiveCustomBank()
                }) { Text("Clear", color = a.danger) }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) { Text("Cancel") }
            },
        )
    }
}
