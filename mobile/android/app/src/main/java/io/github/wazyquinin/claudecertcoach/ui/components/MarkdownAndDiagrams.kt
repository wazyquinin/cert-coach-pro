package io.github.wazyquinin.claudecertcoach.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.wazyquinin.claudecertcoach.model.DiagramData
import io.github.wazyquinin.claudecertcoach.model.DiagramSide
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier

@Composable
fun AtelierCard(
    modifier: Modifier = Modifier,
    containerColor: Color? = null,
    borderColor: Color? = null,
    padding: PaddingValues = PaddingValues(16.dp),
    onClick: (() -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val a = LocalAtelier.current
    val shape = RoundedCornerShape(16.dp)
    val colors = CardDefaults.cardColors(containerColor = containerColor ?: a.surface)
    val border = BorderStroke(1.dp, borderColor ?: a.border)
    if (onClick != null) {
        Card(
            onClick = onClick,
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            colors = colors,
            border = border,
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        ) {
            Column(modifier = Modifier.padding(padding)) { content() }
        }
    } else {
        Card(
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            colors = colors,
            border = border,
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        ) {
            Column(modifier = Modifier.padding(padding)) { content() }
        }
    }
}

@Composable
fun AtelierBadge(
    text: String,
    containerColor: Color,
    contentColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        color = containerColor,
        contentColor = contentColor,
        shape = RoundedCornerShape(999.dp),
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
        )
    }
}

fun parseInlineMarkdown(
    text: String,
    codeBg: Color,
    codeFg: Color,
): AnnotatedString = buildAnnotatedString {
    var i = 0
    val n = text.length
    while (i < n) {
        when {
            text[i] == '`' -> {
                val end = text.indexOf('`', i + 1)
                if (end > i + 1) {
                    val idx = pushStyle(
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.5.sp,
                            background = codeBg,
                            color = codeFg,
                        )
                    )
                    append(" ${text.substring(i + 1, end)} ")
                    pop(idx)
                    i = end + 1
                } else {
                    append(text[i++])
                }
            }

            i + 1 < n && text[i] == '*' && text[i + 1] == '*' -> {
                val end = text.indexOf("**", i + 2)
                if (end > i + 2) {
                    val idx = pushStyle(SpanStyle(fontWeight = FontWeight.Bold))
                    append(text.substring(i + 2, end))
                    pop(idx)
                    i = end + 2
                } else {
                    append(text[i++])
                }
            }

            text[i] == '*' -> {
                val end = text.indexOf('*', i + 1)
                if (end > i + 1 && !text.substring(i + 1, end).contains('\n')) {
                    val idx = pushStyle(SpanStyle(fontStyle = FontStyle.Italic))
                    append(text.substring(i + 1, end))
                    pop(idx)
                    i = end + 1
                } else {
                    append(text[i++])
                }
            }

            else -> append(text[i++])
        }
    }
}

@Composable
fun RichMarkdownText(
    text: String,
    modifier: Modifier = Modifier,
    style: TextStyle = MaterialTheme.typography.bodyMedium,
    color: Color? = null,
    strikethrough: Boolean = false,
) {
    val a = LocalAtelier.current
    val resolvedColor = color ?: a.ink
    val annotated = remember(text, a.surfaceMuted, a.accent) {
        val cleaned = text.replace("\r\n", "\n").lines().joinToString("\n") { line ->
            val t = line.trimStart()
            if (t.startsWith("- ") || t.startsWith("* ")) "• ${t.drop(2)}" else line
        }
        parseInlineMarkdown(cleaned, a.surfaceMuted, a.accent)
    }
    Text(
        text = annotated,
        modifier = modifier,
        style = style.copy(
            textDecoration = if (strikethrough) TextDecoration.LineThrough else TextDecoration.None,
        ),
        color = resolvedColor,
    )
}

@Composable
fun CodeSnippetCard(
    code: String,
    lang: String,
    modifier: Modifier = Modifier,
) {
    val a = LocalAtelier.current
    val clipboard = LocalClipboardManager.current
    var copied by remember(code) { mutableStateOf(false) }

    Surface(
        modifier = modifier.fillMaxWidth(),
        color = a.codeBg,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, a.borderStrong.copy(alpha = 0.4f)),
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White.copy(alpha = 0.05f))
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = lang.ifBlank { "code" }.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = a.codeInk.copy(alpha = 0.72f),
                    fontFamily = FontFamily.Monospace,
                )
                TextButton(
                    onClick = {
                        clipboard.setText(AnnotatedString(code))
                        copied = true
                    },
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                    colors = ButtonDefaults.textButtonColors(contentColor = a.accent),
                ) {
                    Text(
                        text = if (copied) "Copied" else "Copy",
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(14.dp),
            ) {
                Text(
                    text = code.trimEnd(),
                    color = a.codeInk,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                )
            }
        }
    }
}

@Composable
fun LessonDiagramCard(
    diagram: DiagramData,
    modifier: Modifier = Modifier,
) {
    val a = LocalAtelier.current
    AtelierCard(
        modifier = modifier,
        containerColor = a.surfaceMuted.copy(alpha = 0.65f),
    ) {
        Text(
            text = "ARCHITECTURE DIAGRAM",
            style = MaterialTheme.typography.labelSmall,
            color = a.accent,
        )
        if (diagram.title.isNotBlank()) {
            Spacer(Modifier.height(4.dp))
            Text(
                text = diagram.title,
                style = MaterialTheme.typography.titleMedium,
                color = a.ink,
            )
        }
        Spacer(Modifier.height(12.dp))

        when (diagram.type) {
            "hub" -> {
                diagram.center?.let { center ->
                    Surface(
                        color = a.accentSoft,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.5.dp, a.accent),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = center.label,
                                style = MaterialTheme.typography.titleMedium,
                                color = a.accent,
                            )
                            if (center.note.isNotBlank()) {
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = center.note,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = a.ink,
                                )
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    diagram.spokes.forEachIndexed { idx, spoke ->
                        val isWarn = spoke.kind == "warn"
                        Surface(
                            color = a.surface,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, if (isWarn) a.amber else a.border),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.Top,
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(22.dp)
                                        .clip(CircleShape)
                                        .background(if (isWarn) a.amberSoft else a.surfaceMuted),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = "${idx + 1}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isWarn) a.amber else a.accent,
                                    )
                                }
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = spoke.label,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                    )
                                    if (spoke.note.isNotBlank()) {
                                        Text(
                                            text = spoke.note,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = a.inkMuted,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            "flow" -> {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    diagram.steps.forEachIndexed { idx, step ->
                        val isGate = step.kind == "gate" || step.kind == "check"
                        val isBranch = step.kind == "branch"
                        Surface(
                            color = when {
                                isGate -> a.sageSoft
                                isBranch -> a.amberSoft
                                else -> a.surface
                            },
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(
                                1.dp,
                                when {
                                    isGate -> a.sage.copy(alpha = 0.6f)
                                    isBranch -> a.amber.copy(alpha = 0.6f)
                                    else -> a.border
                                }
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(11.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(24.dp)
                                        .clip(CircleShape)
                                        .background(if (isGate) a.sage else a.accent),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = "${idx + 1}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White,
                                    )
                                }
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = step.label,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                    )
                                    if (step.note.isNotBlank()) {
                                        Text(
                                            text = step.note,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = a.inkMuted,
                                        )
                                    }
                                }
                            }
                        }
                        if (idx < diagram.steps.lastIndex) {
                            Text(
                                text = "↓",
                                style = MaterialTheme.typography.labelLarge,
                                color = a.inkSoft,
                                modifier = Modifier.padding(start = 18.dp),
                            )
                        }
                    }
                    diagram.loop?.let { lp ->
                        if (lp.label.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            Surface(
                                color = a.accentSoft,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = "↻ Loop: ${lp.label}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = a.accent,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                )
                            }
                        }
                    }
                }
            }

            "compare" -> {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    diagram.left?.let { DiagramCompareBlock(it) }
                    diagram.right?.let { DiagramCompareBlock(it) }
                }
            }
        }
    }
}

@Composable
private fun DiagramCompareBlock(side: DiagramSide) {
    val a = LocalAtelier.current
    val isGood = side.tone == "good" || side.tone == "ok"
    val bg = if (isGood) a.sageSoft else a.amberSoft
    val fg = if (isGood) a.sage else a.amber
    Surface(
        color = bg,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, fg.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(
                text = side.title,
                style = MaterialTheme.typography.titleMedium,
                color = fg,
            )
            Spacer(Modifier.height(6.dp))
            side.items.forEach { item ->
                Text(
                    text = "• $item",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.ink,
                    modifier = Modifier.padding(vertical = 2.dp),
                )
            }
        }
    }
}
