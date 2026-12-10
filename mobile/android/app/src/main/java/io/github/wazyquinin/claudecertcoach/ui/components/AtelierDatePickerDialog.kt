package io.github.wazyquinin.claudecertcoach.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import java.time.LocalDate

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AtelierDatePickerDialog(
    examId: String,
    currentExamDate: String,
    onConfirmDate: (String) -> Unit,
    onClearDate: () -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val initialMillis = remember(currentExamDate) {
        ExamEngine.parseLocalDate(currentExamDate)?.let { ExamEngine.localDateToUtcMillis(it) }
    }
    var pickerSeed by remember { mutableIntStateOf(0) }
    var seededMillis by remember(currentExamDate) { mutableStateOf(initialMillis) }

    val defaultMonthMillis = remember {
        ExamEngine.localDateToUtcMillis(LocalDate.now().plusDays(30))
    }

    val datePickerState = key(pickerSeed) {
        rememberDatePickerState(
            initialSelectedDateMillis = seededMillis,
            initialDisplayedMonthMillis = seededMillis ?: defaultMonthMillis,
        )
    }

    val pickerColors = DatePickerDefaults.colors(
        containerColor = a.surface,
        titleContentColor = a.inkMuted,
        headlineContentColor = a.ink,
        weekdayContentColor = a.inkMuted,
        subheadContentColor = a.ink,
        navigationContentColor = a.ink,
        yearContentColor = a.ink,
        currentYearContentColor = a.accent,
        selectedYearContentColor = a.accentOn,
        selectedYearContainerColor = a.accent,
        dayContentColor = a.ink,
        todayContentColor = a.accent,
        todayDateBorderColor = a.accent,
        selectedDayContentColor = a.accentOn,
        selectedDayContainerColor = a.accent,
    )

    DatePickerDialog(
        onDismissRequest = onDismiss,
        colors = pickerColors,
        confirmButton = {
            TextButton(
                enabled = datePickerState.selectedDateMillis != null,
                onClick = {
                    val millis = datePickerState.selectedDateMillis ?: return@TextButton
                    val iso = ExamEngine.utcMillisToLocalDate(millis).toString()
                    onConfirmDate(iso)
                },
            ) {
                Text("Save", color = if (datePickerState.selectedDateMillis != null) a.accent else a.inkSoft)
            }
        },
        dismissButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (currentExamDate.isNotBlank() || datePickerState.selectedDateMillis != null) {
                    TextButton(onClick = onClearDate) {
                        Text("Clear", color = a.danger)
                    }
                }
                TextButton(onClick = onDismiss) {
                    Text("Cancel", color = a.inkMuted)
                }
            }
        },
    ) {
        Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
            Column(modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp)) {
                Text(
                    text = "Target Exam Date · $examId",
                    style = MaterialTheme.typography.labelLarge,
                    color = a.accent,
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    listOf(14L to "+14d", 30L to "+30d", 60L to "+60d", 90L to "+90d").forEach { (days, label) ->
                        val target = LocalDate.now().plusDays(days)
                        val targetMillis = ExamEngine.localDateToUtcMillis(target)
                        val active = datePickerState.selectedDateMillis == targetMillis
                        Surface(
                            onClick = {
                                seededMillis = targetMillis
                                pickerSeed++
                            },
                            color = if (active) a.accentSoft else a.surfaceMuted,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, if (active) a.accent else a.border),
                            modifier = Modifier.weight(1f),
                        ) {
                            Box(
                                modifier = Modifier.padding(vertical = 7.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (active) a.accent else a.ink,
                                )
                            }
                        }
                    }
                }
            }

            DatePicker(
                state = datePickerState,
                title = null,
                showModeToggle = true,
                colors = pickerColors,
            )
        }
    }
}
