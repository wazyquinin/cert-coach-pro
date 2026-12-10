package io.github.wazyquinin.claudecertcoach.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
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

sealed interface MarkdownBlock {
    data class Paragraph(val text: String) : MarkdownBlock
    data class FencedCode(val lang: String, val code: String) : MarkdownBlock
    data class TableBlock(val headers: List<String>, val rows: List<List<String>>) : MarkdownBlock
    data class ListBlock(val items: List<Pair<String, String>>) : MarkdownBlock
}

private val TABLE_SEP_REGEX = Regex("^\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)+\\|?$")
private val ORDERED_LIST_REGEX = Regex("^(\\d+\\.)\\s+(.*)$")
private val INLINE_LINK_REGEX = Regex("^(!)?\\[([^\\]]+)]\\((https?://[^)]+)\\)")

private fun isTableLine(raw: String): Boolean {
    val t = raw.trim()
    return t.startsWith("|") && t.endsWith("|") && t.length > 2
}

private fun parseTableRow(raw: String): List<String> {
    val t = raw.trim().removePrefix("|").removeSuffix("|")
    return t.split('|').map { it.trim() }
}

private fun parseListItemLine(raw: String): Pair<String, String>? {
    val trimmed = raw.trimStart()
    val indent = raw.length - trimmed.length
    return when {
        trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ") -> {
            val marker = if (indent >= 2) "◦" else "•"
            marker to trimmed.drop(2)
        }
        else -> {
            val match = ORDERED_LIST_REGEX.matchEntire(trimmed)
            if (match != null) match.groupValues[1] to match.groupValues[2] else null
        }
    }
}

private fun isFencedOpenerLine(raw: String): String? {
    val t = raw.trimStart()
    if (!t.startsWith("```")) return null
    val after = t.removePrefix("```")
    // Single-line fenced snippet or escaped fence inside prose stays in paragraph
    if (after.contains("`")) return null
    return after.trim()
}

fun parseMarkdownBlocks(text: String): List<MarkdownBlock> {
    val lines = text.replace("\r\n", "\n").lines()
    val blocks = mutableListOf<MarkdownBlock>()
    var i = 0
    val n = lines.size

    while (i < n) {
        val raw = lines[i]
        if (raw.isBlank()) {
            i++
            continue
        }

        val fenceLang = isFencedOpenerLine(raw)
        if (fenceLang != null) {
            val codeLines = mutableListOf<String>()
            i++
            while (i < n && !lines[i].trimStart().startsWith("```")) {
                codeLines.add(lines[i])
                i++
            }
            if (i < n && lines[i].trimStart().startsWith("```")) i++
            blocks.add(MarkdownBlock.FencedCode(fenceLang, codeLines.joinToString("\n")))
            continue
        }

        if (isTableLine(raw) && i + 1 < n && isTableLine(lines[i + 1]) && TABLE_SEP_REGEX.matches(lines[i + 1].trim())) {
            val headers = parseTableRow(raw)
            i += 2
            val rows = mutableListOf<List<String>>()
            while (i < n && isTableLine(lines[i])) {
                rows.add(parseTableRow(lines[i]))
                i++
            }
            blocks.add(MarkdownBlock.TableBlock(headers, rows))
            continue
        }

        val firstList = parseListItemLine(raw)
        if (firstList != null) {
            val items = mutableListOf(firstList)
            i++
            while (i < n) {
                val nextItem = parseListItemLine(lines[i]) ?: break
                items.add(nextItem)
                i++
            }
            blocks.add(MarkdownBlock.ListBlock(items))
            continue
        }

        val paraLines = mutableListOf(raw)
        i++
        while (i < n) {
            val next = lines[i]
            if (next.isBlank() ||
                isFencedOpenerLine(next) != null ||
                parseListItemLine(next) != null ||
                (isTableLine(next) && i + 1 < n && TABLE_SEP_REGEX.matches(lines[i + 1].trim()))
            ) {
                break
            }
            paraLines.add(next)
            i++
        }
        blocks.add(MarkdownBlock.Paragraph(paraLines.joinToString("\n")))
    }

    return if (blocks.isEmpty()) listOf(MarkdownBlock.Paragraph(text)) else blocks
}

private fun findClosingBold(text: String, start: Int): Int {
    var j = start
    val n = text.length
    while (j + 1 < n) {
        if (text[j] == '\n' && text[j + 1] == '\n') return -1
        if (text[j] == '`') {
            var run = 0
            while (j + run < n && text[j + run] == '`') run++
            val closer = "`".repeat(run)
            val endCode = text.indexOf(closer, j + run)
            if (endCode > j + run) {
                j = endCode + run
                continue
            }
        }
        if (text[j] == '*' && text[j + 1] == '*') return j
        j++
    }
    return -1
}

private fun findClosingItalic(text: String, start: Int): Int {
    var j = start
    val n = text.length
    while (j < n && text[j] != '\n') {
        if (text[j] == '`') {
            var run = 0
            while (j + run < n && text[j + run] == '`') run++
            val endCode = text.indexOf("`".repeat(run), j + run)
            if (endCode > j + run) {
                j = endCode + run
                continue
            }
        }
        if (text[j] == '*' && (j + 1 >= n || text[j + 1] != '*') && !text[j - 1].isWhitespace()) {
            return j
        }
        j++
    }
    return -1
}

private fun AnnotatedString.Builder.appendInlineSegment(
    text: String,
    codeBg: Color,
    codeFg: Color,
) {
    var i = 0
    val n = text.length
    while (i < n) {
        when {
            text[i] == '`' -> {
                var openLen = 0
                while (i + openLen < n && text[i + openLen] == '`') openLen++
                val delimiter = "`".repeat(openLen)
                val end = text.indexOf(delimiter, i + openLen)
                if (end > i + openLen) {
                    val rawInner = text.substring(i + openLen, end)
                    val inner = if (openLen >= 2) rawInner.trim() else rawInner
                    val idx = pushStyle(
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.5.sp,
                            background = codeBg,
                            color = codeFg,
                        )
                    )
                    append("\u2009$inner\u2009")
                    pop(idx)
                    i = end + openLen
                } else if (openLen >= 3) {
                    val lineEnd = text.indexOf('\n', i + openLen).let { if (it == -1) n else it }
                    val singleEnd = text.indexOf('`', i + openLen)
                        .takeIf { it in (i + openLen + 1)..minOf(lineEnd, i + openLen + 24) }
                    if (singleEnd != null) {
                        val inner = text.substring(i + openLen, singleEnd).trim()
                        val idx = pushStyle(
                            SpanStyle(
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.5.sp,
                                background = codeBg,
                                color = codeFg,
                            )
                        )
                        append("\u2009$inner\u2009")
                        pop(idx)
                        i = singleEnd + 1
                    } else {
                        var j = i + openLen
                        while (j < n && (text[j].isLetterOrDigit() || text[j] == '_' || text[j] == '-')) j++
                        if (j > i + openLen) {
                            val token = text.substring(i + openLen, j)
                            val idx = pushStyle(
                                SpanStyle(
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 12.5.sp,
                                    background = codeBg,
                                    color = codeFg,
                                )
                            )
                            append("\u2009$token\u2009")
                            pop(idx)
                            i = j
                        } else {
                            i += openLen
                        }
                    }
                } else {
                    append(text[i++])
                }
            }

            i + 1 < n && text[i] == '*' && text[i + 1] == '*' -> {
                val end = findClosingBold(text, i + 2)
                if (end > i + 2) {
                    val idx = pushStyle(SpanStyle(fontWeight = FontWeight.Bold))
                    appendInlineSegment(text.substring(i + 2, end), codeBg, codeFg)
                    pop(idx)
                    i = end + 2
                } else {
                    append(text[i++])
                }
            }

            text[i] == '*' && i + 1 < n && !text[i + 1].isWhitespace() -> {
                val end = findClosingItalic(text, i + 1)
                if (end > i + 1) {
                    val idx = pushStyle(SpanStyle(fontStyle = FontStyle.Italic))
                    appendInlineSegment(text.substring(i + 1, end), codeBg, codeFg)
                    pop(idx)
                    i = end + 1
                } else {
                    append(text[i++])
                }
            }

            (text[i] == '[' || (text[i] == '!' && i + 1 < n && text[i + 1] == '[')) -> {
                val linkMatch = INLINE_LINK_REGEX.find(text.substring(i))
                if (linkMatch != null) {
                    val label = linkMatch.groupValues[2]
                    val idx = pushStyle(
                        SpanStyle(
                            color = codeFg,
                            fontWeight = FontWeight.Medium,
                            textDecoration = TextDecoration.Underline,
                        )
                    )
                    append(label)
                    pop(idx)
                    i += linkMatch.value.length
                } else {
                    append(text[i++])
                }
            }

            else -> append(text[i++])
        }
    }
}

fun parseInlineMarkdown(
    text: String,
    codeBg: Color,
    codeFg: Color,
): AnnotatedString = buildAnnotatedString {
    appendInlineSegment(text, codeBg, codeFg)
}

@Composable
fun InlineMarkdownText(
    text: String,
    modifier: Modifier = Modifier,
    style: TextStyle = MaterialTheme.typography.bodyMedium,
    color: Color? = null,
    fontWeight: FontWeight? = null,
    maxLines: Int = Int.MAX_VALUE,
    overflow: TextOverflow = TextOverflow.Clip,
    strikethrough: Boolean = false,
) {
    val a = LocalAtelier.current
    val resolvedColor = color ?: a.ink
    val annotated = remember(text, a.surfaceMuted, a.accent) {
        val cleaned = text.replace("\r\n", "\n").lines().joinToString(" ") { line ->
            val t = line.trimStart()
            if (t.startsWith("- ") || t.startsWith("* ")) "• ${t.drop(2)}" else t
        }
        parseInlineMarkdown(cleaned, a.surfaceMuted, a.accent)
    }
    Text(
        text = annotated,
        modifier = modifier,
        style = style.copy(
            fontWeight = fontWeight ?: style.fontWeight,
            textDecoration = if (strikethrough) TextDecoration.LineThrough else TextDecoration.None,
        ),
        color = resolvedColor,
        maxLines = maxLines,
        overflow = overflow,
    )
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
    val blocks = remember(text) { parseMarkdownBlocks(text) }

    if (blocks.size == 1 && blocks.first() is MarkdownBlock.Paragraph) {
        val para = (blocks.first() as MarkdownBlock.Paragraph).text
        val annotated = remember(para, a.surfaceMuted, a.accent) {
            parseInlineMarkdown(para, a.surfaceMuted, a.accent)
        }
        Text(
            text = annotated,
            modifier = modifier,
            style = style.copy(
                textDecoration = if (strikethrough) TextDecoration.LineThrough else TextDecoration.None,
            ),
            color = resolvedColor,
        )
        return
    }

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        blocks.forEach { block ->
            when (block) {
                is MarkdownBlock.Paragraph -> {
                    val annotated = remember(block.text, a.surfaceMuted, a.accent) {
                        parseInlineMarkdown(block.text, a.surfaceMuted, a.accent)
                    }
                    Text(
                        text = annotated,
                        style = style.copy(
                            textDecoration = if (strikethrough) TextDecoration.LineThrough else TextDecoration.None,
                        ),
                        color = resolvedColor,
                    )
                }

                is MarkdownBlock.ListBlock -> {
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        block.items.forEach { (marker, body) ->
                            val annotated = remember(body, a.surfaceMuted, a.accent) {
                                parseInlineMarkdown(body, a.surfaceMuted, a.accent)
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Top,
                            ) {
                                Text(
                                    text = marker,
                                    style = style,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (strikethrough) resolvedColor else a.accent,
                                    modifier = Modifier.widthIn(min = 20.dp).padding(end = 6.dp),
                                )
                                Text(
                                    text = annotated,
                                    style = style.copy(
                                        textDecoration = if (strikethrough) TextDecoration.LineThrough else TextDecoration.None,
                                    ),
                                    color = resolvedColor,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                    }
                }

                is MarkdownBlock.FencedCode -> {
                    CodeSnippetCard(code = block.code, lang = block.lang)
                }

                is MarkdownBlock.TableBlock -> {
                    MarkdownTableCard(headers = block.headers, rows = block.rows)
                }
            }
        }
    }
}

@Composable
fun MarkdownTableCard(
    headers: List<String>,
    rows: List<List<String>>,
    modifier: Modifier = Modifier,
) {
    val a = LocalAtelier.current
    val colCount = maxOf(headers.size, rows.maxOfOrNull { it.size } ?: 0).coerceAtLeast(1)

    Surface(
        modifier = modifier.fillMaxWidth(),
        color = a.surface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, a.border),
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min)
                    .background(a.surfaceMuted),
            ) {
                for (c in 0 until colCount) {
                    val cellText = headers.getOrElse(c) { "" }
                    val annotated = remember(cellText, a.surfaceMuted, a.accent) {
                        parseInlineMarkdown(cellText, a.surface, a.accent)
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = annotated,
                            style = MaterialTheme.typography.labelLarge,
                            color = a.ink,
                        )
                    }
                    if (c < colCount - 1) {
                        VerticalDivider(modifier = Modifier.fillMaxHeight(), color = a.border)
                    }
                }
            }
            rows.forEachIndexed { rIdx, row ->
                HorizontalDivider(color = a.border)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(IntrinsicSize.Min)
                        .background(if (rIdx % 2 == 1) a.surfaceMuted.copy(alpha = 0.28f) else a.surface),
                ) {
                    for (c in 0 until colCount) {
                        val cellText = row.getOrElse(c) { "" }
                        val annotated = remember(cellText, a.surfaceMuted, a.accent) {
                            parseInlineMarkdown(cellText, a.surfaceMuted, a.accent)
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                        ) {
                            Text(
                                text = annotated,
                                style = MaterialTheme.typography.bodySmall,
                                color = a.ink,
                            )
                        }
                        if (c < colCount - 1) {
                            VerticalDivider(modifier = Modifier.fillMaxHeight(), color = a.border)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun CodeSnippetCard(
    code: String,
    lang: String,
    modifier: Modifier = Modifier,
) {
    val a = LocalAtelier.current
    val context = LocalContext.current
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
                        val cm = context.getSystemService(ClipboardManager::class.java)
                        cm?.setPrimaryClip(ClipData.newPlainText("code", code))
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
            InlineMarkdownText(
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
                            InlineMarkdownText(
                                text = center.label,
                                style = MaterialTheme.typography.titleMedium,
                                color = a.accent,
                            )
                            if (center.note.isNotBlank()) {
                                Spacer(Modifier.height(2.dp))
                                InlineMarkdownText(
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
                                    InlineMarkdownText(
                                        text = spoke.label,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                    )
                                    if (spoke.note.isNotBlank()) {
                                        InlineMarkdownText(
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
                                    InlineMarkdownText(
                                        text = step.label,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = a.ink,
                                    )
                                    if (step.note.isNotBlank()) {
                                        InlineMarkdownText(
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
                                InlineMarkdownText(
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
            InlineMarkdownText(
                text = side.title,
                style = MaterialTheme.typography.titleMedium,
                color = fg,
            )
            Spacer(Modifier.height(6.dp))
            side.items.forEach { item ->
                RichMarkdownText(
                    text = "• $item",
                    style = MaterialTheme.typography.bodySmall,
                    color = a.ink,
                    modifier = Modifier.padding(vertical = 2.dp),
                )
            }
        }
    }
}
