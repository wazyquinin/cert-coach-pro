package io.github.wazyquinin.claudecertcoach.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat

@Immutable
data class AtelierPalette(
    val bg: Color,
    val surface: Color,
    val surfaceMuted: Color,
    val surfaceElevated: Color,
    val border: Color,
    val borderStrong: Color,
    val ink: Color,
    val inkMuted: Color,
    val inkSoft: Color,
    val accent: Color,
    val accentSoft: Color,
    val accentOn: Color,
    val sage: Color,
    val sageSoft: Color,
    val amber: Color,
    val amberSoft: Color,
    val danger: Color,
    val dangerSoft: Color,
    val codeBg: Color,
    val codeInk: Color,
    val isDark: Boolean,
) {
    fun domainColor(domainId: Int): Color {
        val lightColors = listOf(
            Color(0xFFC15F3C),
            Color(0xFF3E7063),
            Color(0xFF5A6FA8),
            Color(0xFFA86F24),
            Color(0xFF7D588A),
            Color(0xFF2B7A78),
            Color(0xFFB3534A),
            Color(0xFF4F7A4F),
        )
        val darkColors = listOf(
            Color(0xFFD97757),
            Color(0xFF66A593),
            Color(0xFF839BE0),
            Color(0xFFD6A04E),
            Color(0xFFB48EC4),
            Color(0xFF5FB0AD),
            Color(0xFFE07D73),
            Color(0xFF7CB07C),
        )
        val list = if (isDark) darkColors else lightColors
        return list[(domainId - 1).coerceAtLeast(0) % list.size]
    }
}

val LightAtelier = AtelierPalette(
    bg = Color(0xFFFAF9F5),
    surface = Color(0xFFFFFFFF),
    surfaceMuted = Color(0xFFF3F1EA),
    surfaceElevated = Color(0xFFFFFFFF),
    border = Color(0xFFE6E2D6),
    borderStrong = Color(0xFFCFC8B8),
    ink = Color(0xFF181816),
    inkMuted = Color(0xFF66645E),
    inkSoft = Color(0xFF8B8880),
    accent = Color(0xFFC15F3C),
    accentSoft = Color(0xFFF6E6DF),
    accentOn = Color(0xFFFFFFFF),
    sage = Color(0xFF3C6E58),
    sageSoft = Color(0xFFE5F0EB),
    amber = Color(0xFFA66B18),
    amberSoft = Color(0xFFF9EFE0),
    danger = Color(0xFFB33E38),
    dangerSoft = Color(0xFFFAE5E4),
    codeBg = Color(0xFF1F1E1B),
    codeInk = Color(0xFFF4F1EA),
    isDark = false,
)

val DarkAtelier = AtelierPalette(
    bg = Color(0xFF141413),
    surface = Color(0xFF1C1B19),
    surfaceMuted = Color(0xFF252420),
    surfaceElevated = Color(0xFF23221E),
    border = Color(0xFF32302B),
    borderStrong = Color(0xFF47443D),
    ink = Color(0xFFF4F2EC),
    inkMuted = Color(0xFFA3A097),
    inkSoft = Color(0xFF7C7971),
    accent = Color(0xFFD97757),
    accentSoft = Color(0xFF38231B),
    accentOn = Color(0xFF141413),
    sage = Color(0xFF6BB291),
    sageSoft = Color(0xFF1E3228),
    amber = Color(0xFFE0A74C),
    amberSoft = Color(0xFF342815),
    danger = Color(0xFFE2746E),
    dangerSoft = Color(0xFF3A1E1D),
    codeBg = Color(0xFF10100F),
    codeInk = Color(0xFFEFECE4),
    isDark = true,
)

val LocalAtelier = staticCompositionLocalOf { LightAtelier }

private fun buildTypography(fontSerif: Boolean): Typography {
    val family = if (fontSerif) FontFamily.Serif else FontFamily.SansSerif
    return Typography(
        headlineMedium = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Bold,
            fontSize = 24.sp,
            lineHeight = 30.sp,
            letterSpacing = (-0.3).sp,
        ),
        headlineSmall = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Bold,
            fontSize = 20.sp,
            lineHeight = 26.sp,
        ),
        titleLarge = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.SemiBold,
            fontSize = 18.sp,
            lineHeight = 24.sp,
        ),
        titleMedium = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.SemiBold,
            fontSize = 15.sp,
            lineHeight = 20.sp,
        ),
        bodyLarge = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 15.sp,
            lineHeight = 22.sp,
        ),
        bodyMedium = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 13.5.sp,
            lineHeight = 19.5.sp,
        ),
        bodySmall = TextStyle(
            fontFamily = family,
            fontWeight = FontWeight.Normal,
            fontSize = 12.sp,
            lineHeight = 16.sp,
        ),
        labelLarge = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = 13.sp,
            lineHeight = 18.sp,
        ),
        labelMedium = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Medium,
            fontSize = 11.5.sp,
            lineHeight = 15.sp,
        ),
        labelSmall = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = 10.5.sp,
            lineHeight = 14.sp,
            letterSpacing = 0.4.sp,
        ),
    )
}

@Composable
fun AtelierTheme(
    themeMode: String = "light",
    uiScale: Float = 1.0f,
    fontSerif: Boolean = false,
    content: @Composable () -> Unit,
) {
    val systemDark = isSystemInDarkTheme()
    val useDark = when (themeMode) {
        "dark" -> true
        "system" -> systemDark
        else -> false
    }
    val palette = if (useDark) DarkAtelier else LightAtelier
    val colorScheme = if (useDark) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentOn,
            primaryContainer = palette.accentSoft,
            onPrimaryContainer = palette.accent,
            secondary = palette.sage,
            onSecondary = palette.bg,
            background = palette.bg,
            onBackground = palette.ink,
            surface = palette.surface,
            onSurface = palette.ink,
            surfaceVariant = palette.surfaceMuted,
            onSurfaceVariant = palette.inkMuted,
            outline = palette.border,
            outlineVariant = palette.borderStrong,
            error = palette.danger,
            errorContainer = palette.dangerSoft,
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentOn,
            primaryContainer = palette.accentSoft,
            onPrimaryContainer = palette.accent,
            secondary = palette.sage,
            onSecondary = Color.White,
            background = palette.bg,
            onBackground = palette.ink,
            surface = palette.surface,
            onSurface = palette.ink,
            surfaceVariant = palette.surfaceMuted,
            onSurfaceVariant = palette.inkMuted,
            outline = palette.border,
            outlineVariant = palette.borderStrong,
            error = palette.danger,
            errorContainer = palette.dangerSoft,
        )
    }

    val curDensity = LocalDensity.current
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window ?: return@SideEffect
            val controller = WindowCompat.getInsetsController(window, view)
            controller.isAppearanceLightStatusBars = !useDark
            controller.isAppearanceLightNavigationBars = !useDark
        }
    }
    val scaledDensity = Density(
        density = curDensity.density,
        fontScale = curDensity.fontScale * uiScale.coerceIn(0.90f, 1.20f),
    )

    CompositionLocalProvider(
        LocalAtelier provides palette,
        LocalDensity provides scaledDensity,
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = buildTypography(fontSerif),
            content = content,
        )
    }
}
