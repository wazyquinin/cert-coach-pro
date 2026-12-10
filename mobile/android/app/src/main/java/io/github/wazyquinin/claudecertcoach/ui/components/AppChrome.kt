package io.github.wazyquinin.claudecertcoach.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.wazyquinin.claudecertcoach.R
import io.github.wazyquinin.claudecertcoach.audio.AudioTutorUiState
import io.github.wazyquinin.claudecertcoach.model.AppSettings
import io.github.wazyquinin.claudecertcoach.model.ExamSpec
import io.github.wazyquinin.claudecertcoach.model.SearchHit
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import kotlin.math.roundToInt

enum class MainTab(val label: String, val icon: ImageVector) {
    HOME("Home", AtelierIcons.Home),
    LEARN("Learn", AtelierIcons.Book),
    TRAIN("Train", AtelierIcons.Target),
    BANK("Bank", AtelierIcons.Bank),
    PROGRESS("Progress", AtelierIcons.Chart),
    SETTINGS("Settings", AtelierIcons.Sliders),
}

@Composable
fun AtelierTopBar(
    activeExam: ExamSpec,
    settings: AppSettings,
    onOpenSearch: () -> Unit,
    onOpenExamSwitcher: () -> Unit,
    onOpenTypography: () -> Unit,
    onToggleTheme: () -> Unit,
) {
    val a = LocalAtelier.current
    Surface(
        color = a.surface,
        tonalElevation = 0.dp,
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Image(
                        painter = painterResource(R.drawable.ic_brand_mark),
                        contentDescription = "Cert Coach Pro",
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp)),
                    )
                    Surface(
                        onClick = onOpenSearch,
                        color = a.surfaceMuted,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, a.border),
                    ) {
                        Box(
                            modifier = Modifier.size(36.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Default.Search,
                                contentDescription = "Search",
                                tint = a.inkMuted,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Surface(
                        onClick = onOpenExamSwitcher,
                        color = a.accentSoft,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, a.accent.copy(alpha = 0.55f)),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "${activeExam.id} · T${activeExam.tier}",
                                style = MaterialTheme.typography.labelLarge,
                                color = a.accent,
                            )
                            Spacer(Modifier.width(2.dp))
                            Icon(
                                imageVector = Icons.Default.KeyboardArrowDown,
                                contentDescription = "Switch certification",
                                tint = a.accent,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }

                    Surface(
                        onClick = onOpenTypography,
                        color = a.surfaceMuted,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, a.border),
                    ) {
                        Box(
                            modifier = Modifier.size(36.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = "Aa",
                                style = MaterialTheme.typography.labelLarge,
                                color = a.ink,
                            )
                        }
                    }

                    Surface(
                        onClick = onToggleTheme,
                        color = a.surfaceMuted,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, a.border),
                    ) {
                        Box(
                            modifier = Modifier.size(36.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = if (settings.theme == "dark") AtelierIcons.Sun else AtelierIcons.Moon,
                                contentDescription = "Toggle theme",
                                tint = a.ink,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                }
            }
            HorizontalDivider(color = a.border, thickness = 1.dp)
        }
    }
}

@Composable
fun AtelierBottomBar(
    currentTab: MainTab,
    onSelectTab: (MainTab) -> Unit,
) {
    val a = LocalAtelier.current
    Column {
        HorizontalDivider(color = a.border, thickness = 1.dp)
        NavigationBar(
            containerColor = a.surface,
            tonalElevation = 0.dp,
        ) {
            MainTab.entries.forEach { tab ->
                val selected = tab == currentTab
                NavigationBarItem(
                    selected = selected,
                    onClick = { onSelectTab(tab) },
                    icon = {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.label,
                            modifier = Modifier.size(20.dp),
                        )
                    },
                    label = {
                        Text(
                            text = tab.label,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = a.accent,
                        selectedTextColor = a.accent,
                        indicatorColor = a.accentSoft,
                        unselectedIconColor = a.inkMuted,
                        unselectedTextColor = a.inkMuted,
                    ),
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExamSwitcherSheet(
    exams: List<ExamSpec>,
    activeExamId: String,
    lessonCounts: Map<String, Int>,
    onSelectExam: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val foundations = remember(exams) { exams.filter { it.tier <= 3 }.sortedBy { it.tier } }
    val professional = remember(exams) { exams.filter { it.tier >= 4 }.sortedBy { it.tier } }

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
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Switch certification",
                    style = MaterialTheme.typography.titleLarge,
                    color = a.ink,
                )
                AtelierBadge(
                    text = "Easiest → Toughest",
                    containerColor = a.surfaceMuted,
                    contentColor = a.inkMuted,
                )
            }
            Spacer(Modifier.height(12.dp))

            Text(
                text = "FOUNDATIONS · TIERS 1–3",
                style = MaterialTheme.typography.labelSmall,
                color = a.inkSoft,
            )
            Spacer(Modifier.height(6.dp))
            foundations.forEach { ex ->
                ExamOptionRow(
                    exam = ex,
                    selected = ex.id == activeExamId,
                    lessons = lessonCounts[ex.id] ?: 0,
                    onClick = {
                        onSelectExam(ex.id)
                        onDismiss()
                    },
                )
                Spacer(Modifier.height(8.dp))
            }

            if (professional.isNotEmpty()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "PROFESSIONAL · TIERS 4–5",
                    style = MaterialTheme.typography.labelSmall,
                    color = a.inkSoft,
                )
                Spacer(Modifier.height(6.dp))
                professional.forEach { ex ->
                    ExamOptionRow(
                        exam = ex,
                        selected = ex.id == activeExamId,
                        lessons = lessonCounts[ex.id] ?: 0,
                        onClick = {
                            onSelectExam(ex.id)
                            onDismiss()
                        },
                    )
                    Spacer(Modifier.height(8.dp))
                }
            }
        }
    }
}

@Composable
private fun ExamOptionRow(
    exam: ExamSpec,
    selected: Boolean,
    lessons: Int,
    onClick: () -> Unit,
) {
    val a = LocalAtelier.current
    Surface(
        onClick = onClick,
        color = if (selected) a.accentSoft.copy(alpha = 0.6f) else a.surfaceMuted.copy(alpha = 0.5f),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, if (selected) a.accent else a.border),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AtelierBadge(
                        text = exam.id,
                        containerColor = if (selected) a.accent else a.surface,
                        contentColor = if (selected) a.accentOn else a.ink,
                    )
                    Text(
                        text = exam.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = a.ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "${exam.toughness} · $lessons lessons · ${exam.items} Qs · $${exam.fee}",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.inkMuted,
                )
            }
            if (selected) {
                Icon(
                    imageVector = Icons.Default.Check,
                    contentDescription = "Selected",
                    tint = a.accent,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TypographySheet(
    settings: AppSettings,
    onUpdateScale: (Float) -> Unit,
    onSetSerif: (Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = a.surface,
        contentColor = a.ink,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
        ) {
            Text(
                text = "Display & Reading",
                style = MaterialTheme.typography.titleLarge,
                color = a.ink,
            )
            Spacer(Modifier.height(14.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("UI Scale", style = MaterialTheme.typography.titleMedium, color = a.ink)
                Text(
                    "${(settings.uiScale * 100).roundToInt()}%",
                    style = MaterialTheme.typography.labelLarge,
                    color = a.accent,
                )
            }
            Slider(
                value = settings.uiScale,
                onValueChange = onUpdateScale,
                valueRange = 0.90f..1.20f,
                steps = 5,
                colors = SliderDefaults.colors(
                    thumbColor = a.accent,
                    activeTrackColor = a.accent,
                ),
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf(0.95f to "95%", 1.0f to "100%", 1.10f to "110%", 1.20f to "120%").forEach { (sc, lbl) ->
                    val on = kotlin.math.abs(settings.uiScale - sc) < 0.02f
                    Surface(
                        onClick = { onUpdateScale(sc) },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                        modifier = Modifier.weight(1f),
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(lbl, style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                        }
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            Text("Reading Font", style = MaterialTheme.typography.titleMedium, color = a.ink)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                listOf(false to "Clean Sans", true to "Editorial Serif").forEach { (isSerif, title) ->
                    val on = settings.fontSerif == isSerif
                    Surface(
                        onClick = { onSetSerif(isSerif) },
                        color = if (on) a.accentSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, if (on) a.accent else a.border),
                        modifier = Modifier.weight(1f),
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 12.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(title, style = MaterialTheme.typography.labelLarge, color = if (on) a.accent else a.ink)
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlobalSearchSheet(
    examId: String,
    query: String,
    hits: List<SearchHit>,
    onQueryChange: (String) -> Unit,
    onSelectHit: (SearchHit) -> Unit,
    onDismiss: () -> Unit,
) {
    val a = LocalAtelier.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = a.surface,
        contentColor = a.ink,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 340.dp, max = 560.dp)
                .padding(horizontal = 16.dp)
                .padding(bottom = 20.dp),
        ) {
            Text(
                text = "Search $examId",
                style = MaterialTheme.typography.titleLarge,
                color = a.ink,
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = query,
                onValueChange = onQueryChange,
                placeholder = { Text("Search lessons, decision rules, traps, glossary, bank...") },
                singleLine = true,
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (query.isNotEmpty()) {
                        IconButton(onClick = { onQueryChange("") }) {
                            Icon(Icons.Default.Close, contentDescription = "Clear")
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
            )
            Spacer(Modifier.height(12.dp))
            if (query.isBlank()) {
                Text(
                    text = "Type a keyword (e.g. stop_reason, CLAUDE.md, hooks, truncation, batch) to jump straight to any lesson, glossary entry, or question.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = a.inkMuted,
                )
            } else if (hits.isEmpty()) {
                Text(
                    text = "No matches in $examId for \"$query\".",
                    style = MaterialTheme.typography.bodyMedium,
                    color = a.inkMuted,
                )
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 12.dp),
                ) {
                    items(hits) { hit ->
                        Surface(
                            onClick = {
                                onSelectHit(hit)
                                onDismiss()
                            },
                            color = a.surfaceMuted.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, a.border),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = hit.title,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = a.ink,
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    AtelierBadge(
                                        text = hit.badge,
                                        containerColor = a.accentSoft,
                                        contentColor = a.accent,
                                    )
                                }
                                if (hit.subtitle.isNotBlank()) {
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        text = hit.subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = a.inkMuted,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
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

@Composable
fun AudioTutorMiniBar(
    audio: AudioTutorUiState,
    onTogglePlay: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onCycleSpeed: () -> Unit,
    onToggleAutoNext: () -> Unit,
    onCycleVoice: () -> Unit,
    onStop: () -> Unit,
) {
    if (!audio.active) return
    val a = LocalAtelier.current
    val seg = audio.currentSegment
    val progress = if (audio.segments.isNotEmpty()) {
        (audio.currentIndex + 1).toFloat() / audio.segments.size
    } else 0f

    Surface(
        color = a.surface,
        tonalElevation = 2.dp,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column {
            HorizontalDivider(color = a.border)
            LinearProgressIndicator(
                progress = { progress.coerceIn(0f, 1f) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp),
                color = a.accent,
                trackColor = a.surfaceMuted,
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Surface(
                    onClick = onCycleVoice,
                    color = a.accentSoft,
                    shape = RoundedCornerShape(8.dp),
                ) {
                    Box(
                        modifier = Modifier.size(32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = AtelierIcons.Headphones,
                            contentDescription = "Switch offline voice",
                            tint = a.accent,
                            modifier = Modifier.size(17.dp),
                        )
                    }
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = audio.title.ifBlank { "Audio Tutor" },
                        style = MaterialTheme.typography.labelLarge,
                        color = a.ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = audio.error
                            ?: "${audio.currentIndex + 1}/${audio.segments.size} · ${seg?.title ?: ""} · ${audio.voiceLabel}",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (audio.error != null) a.danger else a.inkMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                IconButton(onClick = onPrev, enabled = audio.currentIndex > 0, modifier = Modifier.size(32.dp)) {
                    Icon(AtelierIcons.SkipPrev, contentDescription = "Previous", tint = a.ink, modifier = Modifier.size(18.dp))
                }
                Surface(
                    onClick = onTogglePlay,
                    color = a.accent,
                    shape = RoundedCornerShape(999.dp),
                ) {
                    Box(
                        modifier = Modifier.size(34.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = if (audio.isPlaying) AtelierIcons.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (audio.isPlaying) "Pause" else "Play",
                            tint = a.accentOn,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
                IconButton(onClick = onNext, enabled = audio.currentIndex < audio.segments.lastIndex, modifier = Modifier.size(32.dp)) {
                    Icon(AtelierIcons.SkipNext, contentDescription = "Next", tint = a.ink, modifier = Modifier.size(18.dp))
                }
                Surface(
                    onClick = onCycleSpeed,
                    color = a.surfaceMuted,
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, a.border),
                ) {
                    Text(
                        text = "${"%.2f".format(audio.speed).trimEnd('0').trimEnd('.')}×",
                        style = MaterialTheme.typography.labelSmall,
                        color = a.ink,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
                    )
                }
                if (!audio.isPlaylist) {
                    Surface(
                        onClick = onToggleAutoNext,
                        color = if (audio.autoNextLesson) a.sageSoft else a.surfaceMuted,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, if (audio.autoNextLesson) a.sage else a.border),
                    ) {
                        Text(
                            text = "Auto",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (audio.autoNextLesson) a.sage else a.inkMuted,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
                        )
                    }
                }
                IconButton(onClick = onStop, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Close audio tutor", tint = a.inkMuted, modifier = Modifier.size(16.dp))
                }
            }
        }
    }
}
