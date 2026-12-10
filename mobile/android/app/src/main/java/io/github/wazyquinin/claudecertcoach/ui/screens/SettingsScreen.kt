package io.github.wazyquinin.claudecertcoach.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import io.github.wazyquinin.claudecertcoach.BuildConfig
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBadge
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierCard
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierDatePickerDialog
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierIcons
import io.github.wazyquinin.claudecertcoach.ui.components.RichMarkdownText
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachUiState
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel
import kotlin.math.roundToInt

private enum class SettingsSection(val label: String) {
    EXAM("Exam"),
    GUIDE("Which exam?"),
    APPEARANCE("Appearance"),
    SYNC("Sync & Backup"),
}

@Composable
fun SettingsScreen(
    state: CoachUiState,
    vm: CoachViewModel,
    onExportBackup: () -> Unit,
    onImportBackup: () -> Unit,
) {
    val a = LocalAtelier.current
    val context = LocalContext.current
    var section by rememberSaveable { mutableStateOf(SettingsSection.EXAM) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Settings", style = MaterialTheme.typography.headlineSmall, color = a.ink)
            Text(
                text = "Cert Coach Pro v${BuildConfig.VERSION_NAME} · Independent & unofficial · 100% offline · 5 exams, 139 lessons & Audio Tutor.",
                style = MaterialTheme.typography.bodySmall,
                color = a.inkMuted,
            )
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SettingsSection.entries.forEach { sec ->
                    val on = section == sec
                    Surface(
                        onClick = { section = sec },
                        color = if (on) a.accentSoft else a.surface,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                    ) {
                        Text(
                            text = sec.label,
                            style = MaterialTheme.typography.labelLarge,
                            color = if (on) a.accent else a.ink,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                        )
                    }
                }
            }
        }

        when (section) {
            SettingsSection.EXAM -> {
                item {
                    Text(
                        text = "Ordered easiest (Tier 1) → toughest (Tier 5). Each keeps its own domains, lessons & progress.",
                        style = MaterialTheme.typography.bodySmall,
                        color = a.inkMuted,
                    )
                }
                items(state.exams) { ex ->
                    val active = ex.id == state.activeExam.id
                    val count = state.lessonCounts[ex.id] ?: 0
                    AtelierCard(
                        containerColor = if (active) a.accentSoft.copy(alpha = 0.4f) else a.surface,
                        borderColor = if (active) a.accent else a.border,
                        onClick = { vm.switchExam(ex.id) },
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            AtelierBadge(ex.toughness.ifBlank { "Tier ${ex.tier}" }, a.surfaceMuted, a.inkMuted)
                            AtelierBadge(ex.id, if (active) a.accent else a.surfaceMuted, if (active) a.accentOn else a.ink)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(ex.name, style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = "${ex.items} questions${ex.scoredItems?.let { " ($it scored)" } ?: ""} · ${ex.minutes} min · $count lessons · $${ex.fee}",
                            style = MaterialTheme.typography.bodySmall,
                            color = a.inkMuted,
                        )
                        if (ex.guideUrl.startsWith("https://")) {
                            Spacer(Modifier.height(6.dp))
                            OutlinedButton(
                                onClick = {
                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(ex.guideUrl)))
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                            ) {
                                Text("Exam Guide ↗")
                            }
                        }
                    }
                }
            }

            SettingsSection.GUIDE -> {
                items(state.exams) { ex ->
                    AtelierCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${ex.id} · ${ex.name}", style = MaterialTheme.typography.titleMedium, color = a.ink)
                            AtelierBadge("Tier ${ex.tier}", a.accentSoft, a.accent)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(ex.audience.ifBlank { ex.format }, style = MaterialTheme.typography.bodySmall, color = a.inkMuted)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Format: ${ex.domains.size} domains · ${state.lessonCounts[ex.id] ?: 0} task statements · Pass 720/1000",
                            style = MaterialTheme.typography.labelMedium,
                            color = a.sage,
                        )
                    }
                }
            }

            SettingsSection.APPEARANCE -> {
                item {
                    AtelierCard {
                        Text("Theme", style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            listOf("light" to "Light", "dark" to "Dark", "system" to "System").forEach { (k, lbl) ->
                                val on = state.settings.theme == k
                                Surface(
                                    onClick = { vm.updateTheme(k) },
                                    color = if (on) a.accentSoft else a.surfaceMuted,
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, if (on) a.accent else a.border),
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Box(
                                        modifier = Modifier.padding(vertical = 10.dp, horizontal = 8.dp),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            lbl,
                                            style = MaterialTheme.typography.labelLarge,
                                            color = if (on) a.accent else a.ink,
                                        )
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(14.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("UI Scale", style = MaterialTheme.typography.titleMedium, color = a.ink)
                            Text("${(state.settings.uiScale * 100).roundToInt()}%", color = a.accent, style = MaterialTheme.typography.labelLarge)
                        }
                        Slider(
                            value = state.settings.uiScale,
                            onValueChange = { vm.updateUiScale(it) },
                            valueRange = 0.90f..1.20f,
                            steps = 5,
                            colors = SliderDefaults.colors(thumbColor = a.accent, activeTrackColor = a.accent),
                        )
                        Spacer(Modifier.height(8.dp))
                        Text("Font Style", style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            listOf(false to "Clean Sans", true to "Editorial Serif").forEach { (serif, lbl) ->
                                val on = state.settings.fontSerif == serif
                                Surface(
                                    onClick = { vm.setFontSerif(serif) },
                                    color = if (on) a.accentSoft else a.surfaceMuted,
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, if (on) a.accent else a.border),
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Box(
                                        modifier = Modifier.padding(10.dp),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(lbl, style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    var showDatePicker by remember { mutableStateOf(false) }
                    val formattedDate = ExamEngine.formatExamDateDisplay(state.progress.examDate)
                    val daysLeft = ExamEngine.daysUntilExam(state.progress.examDate)
                    AtelierCard {
                        Text("Code Examples & Study Goal", style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("python" to "Python", "csharp" to "C#", "typescript" to "TypeScript").forEach { (k, lbl) ->
                                val on = state.settings.codeLang == k
                                Surface(
                                    onClick = { vm.setCodeLang(k) },
                                    color = if (on) a.accentSoft else a.surfaceMuted,
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, if (on) a.accent else a.border),
                                ) {
                                    Text(lbl, style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                                }
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("Daily Question Goal (${state.settings.dailyGoal} Qs)", style = MaterialTheme.typography.labelLarge, color = a.ink)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                            listOf(10, 20, 30, 50).forEach { g ->
                                val on = state.settings.dailyGoal == g
                                Surface(
                                    onClick = { vm.setDailyGoal(g) },
                                    color = if (on) a.accentSoft else a.surfaceMuted,
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, if (on) a.accent else a.border),
                                ) {
                                    Text("$g", style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink, modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp))
                                }
                            }
                        }
                        Spacer(Modifier.height(14.dp))
                        Text("Target Exam Date (${state.activeExam.id})", style = MaterialTheme.typography.labelLarge, color = a.ink)
                        Spacer(Modifier.height(6.dp))
                        Surface(
                            onClick = { showDatePicker = true },
                            color = a.surfaceMuted.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, a.border),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Icon(
                                    imageVector = AtelierIcons.Calendar,
                                    contentDescription = "Choose target exam date",
                                    tint = a.accent,
                                    modifier = Modifier.size(20.dp),
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = formattedDate.ifBlank { "No target date set" },
                                        style = MaterialTheme.typography.titleMedium,
                                        color = a.ink,
                                    )
                                    Text(
                                        text = when {
                                            daysLeft == null -> "Tap to pick your exam date from calendar"
                                            daysLeft > 0 -> "$daysLeft ${if (daysLeft == 1L) "day" else "days"} away"
                                            daysLeft == 0L -> "Exam day is today!"
                                            else -> "Date passed · Tap to pick a new date"
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (daysLeft != null && daysLeft < 0) a.amber else a.inkMuted,
                                    )
                                }
                                TextButton(
                                    onClick = { showDatePicker = true },
                                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                ) {
                                    Text(if (formattedDate.isBlank()) "Pick" else "Change", color = a.accent)
                                }
                                if (state.progress.examDate.isNotBlank()) {
                                    TextButton(
                                        onClick = { vm.setExamDate("") },
                                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp),
                                    ) {
                                        Text("Clear", color = a.danger)
                                    }
                                }
                            }
                        }
                    }

                    if (showDatePicker) {
                        AtelierDatePickerDialog(
                            examId = state.activeExam.id,
                            currentExamDate = state.progress.examDate,
                            onConfirmDate = { iso ->
                                vm.setExamDate(iso)
                                showDatePicker = false
                            },
                            onClearDate = {
                                vm.setExamDate("")
                                showDatePicker = false
                            },
                            onDismiss = { showDatePicker = false },
                        )
                    }
                }
            }

            SettingsSection.SYNC -> {
                item {
                    val connected = state.syncMeta.token.isNotBlank()
                    val flow = state.deviceFlow
                    var confirmCloudReset by remember { mutableStateOf(false) }
                    var confirmLocalWipe by remember { mutableStateOf(false) }

                    AtelierCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("GitHub Gist Sync", style = MaterialTheme.typography.titleMedium, color = a.ink)
                            AtelierBadge(
                                text = if (connected) "@${state.syncMeta.login.ifBlank { "connected" }}" else "Not connected",
                                containerColor = if (connected) a.sageSoft else a.surfaceMuted,
                                contentColor = if (connected) a.sage else a.inkMuted,
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        RichMarkdownText(
                            text = "Three-way merge through one secret gist (`claude-cert-coach-sync.json`) on your GitHub account. Compatible with desktop.",
                            style = MaterialTheme.typography.bodySmall,
                            color = a.inkMuted,
                        )
                        if (state.syncMeta.lastSync.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            Text("Last sync: ${state.syncMeta.lastSync.take(19).replace('T', ' ')}", style = MaterialTheme.typography.labelMedium, color = a.sage)
                        }
                        if (state.syncMessage.isNotBlank()) {
                            Spacer(Modifier.height(6.dp))
                            Text(state.syncMessage, style = MaterialTheme.typography.bodySmall, color = a.accent)
                        }
                        Spacer(Modifier.height(10.dp))

                        if (flow != null) {
                            Surface(
                                color = a.surfaceMuted,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("Enter this code on GitHub:", style = MaterialTheme.typography.labelMedium, color = a.inkMuted)
                                    Spacer(Modifier.height(4.dp))
                                    Text(flow.userCode, style = MaterialTheme.typography.headlineSmall, fontFamily = FontFamily.Monospace, color = a.accent)
                                    Spacer(Modifier.height(8.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Button(onClick = {
                                            val cm = context.getSystemService(ClipboardManager::class.java)
                                            cm?.setPrimaryClip(ClipData.newPlainText("github_code", flow.userCode))
                                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(flow.verificationUri)))
                                        }) { Text("Copy & Open GitHub") }
                                        TextButton(onClick = { vm.cancelGitHubDeviceFlow() }) { Text("Cancel") }
                                    }
                                }
                            }
                        } else if (!connected) {
                            Button(
                                onClick = { vm.startGitHubDeviceFlow() },
                                enabled = !state.syncBusy,
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.fillMaxWidth(),
                            ) { Text("Connect GitHub Account") }
                        } else {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { vm.syncNow() },
                                    enabled = !state.syncBusy,
                                    colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                    modifier = Modifier.weight(1f),
                                ) { Text(if (state.syncBusy) "Syncing..." else "Sync Now") }
                                OutlinedButton(onClick = { vm.disconnectGitHub() }) { Text("Disconnect") }
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = { confirmCloudReset = true },
                                enabled = !state.syncBusy,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Reset Cloud Gist & Local Data", color = a.danger)
                            }
                        }
                    }

                    if (confirmCloudReset) {
                        AlertDialog(
                            onDismissRequest = { confirmCloudReset = false },
                            title = { Text("Reset Cloud Gist & Local Data?") },
                            text = { Text("This clears all study progress, notes, exam dates, history, and custom banks across all 5 exams locally and overwrites your remote GitHub sync gist cleanly so old v1/v2.0 data won't sync back.") },
                            confirmButton = {
                                TextButton(onClick = {
                                    confirmCloudReset = false
                                    vm.resetCloudAndLocalData()
                                }) { Text("Reset Cloud & Local", color = a.danger) }
                            },
                            dismissButton = {
                                TextButton(onClick = { confirmCloudReset = false }) { Text("Cancel") }
                            },
                        )
                    }

                    if (confirmLocalWipe) {
                        AlertDialog(
                            onDismissRequest = { confirmLocalWipe = false },
                            title = { Text("Reset All Local Study Data?") },
                            text = { Text("Clears all lessons, quizzes, notes, exam dates, history, and custom banks across all 5 exams on this device (and syncs deletions if connected to GitHub).") },
                            confirmButton = {
                                TextButton(onClick = {
                                    confirmLocalWipe = false
                                    vm.wipeAllLocalData()
                                }) { Text("Reset All", color = a.danger) }
                            },
                            dismissButton = {
                                TextButton(onClick = { confirmLocalWipe = false }) { Text("Cancel") }
                            },
                        )
                    }

                    Spacer(Modifier.height(12.dp))
                    AtelierCard {
                        Text("Offline File Backup", style = MaterialTheme.typography.titleMedium, color = a.ink)
                        Spacer(Modifier.height(4.dp))
                        RichMarkdownText(
                            text = "Export or restore all progress, lesson notes, history, and custom banks as one portable `.json` backup.",
                            style = MaterialTheme.typography.bodySmall,
                            color = a.inkMuted,
                        )
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = onExportBackup,
                                colors = ButtonDefaults.buttonColors(containerColor = a.accent, contentColor = a.accentOn),
                                modifier = Modifier.weight(1f),
                            ) { Text("Download Backup") }
                            OutlinedButton(
                                onClick = onImportBackup,
                                modifier = Modifier.weight(1f),
                            ) { Text("Restore Backup") }
                        }
                        Spacer(Modifier.height(8.dp))
                        OutlinedButton(
                            onClick = { confirmLocalWipe = true },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Reset All Local Data (All 5 Exams)", color = a.danger)
                        }
                    }
                }
            }
        }

        item {
            AtelierCard(containerColor = a.surfaceMuted.copy(alpha = 0.5f)) {
                Text(
                    text = "INDEPENDENT & UNOFFICIAL NOTICE",
                    style = MaterialTheme.typography.labelSmall,
                    color = a.accent,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Cert Coach Pro is an independent open-source educational project and is not affiliated with, endorsed by, sponsored by, or certified by Anthropic, PBC. \"Claude\" and \"Anthropic\" are trademarks of Anthropic, PBC. All lessons, practice questions, scenario labs, and explanations are original study material.",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.inkMuted,
                )
            }
        }
    }
}
