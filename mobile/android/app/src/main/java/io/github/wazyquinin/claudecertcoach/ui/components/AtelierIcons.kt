package io.github.wazyquinin.claudecertcoach.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

object AtelierIcons {

    val Home: ImageVector by lazy {
        vector("AtelierHome") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(3f, 10.5f)
                lineTo(12f, 3f)
                lineTo(21f, 10.5f)
                moveTo(5f, 9.5f)
                verticalLineTo(20f)
                horizontalLineTo(9.5f)
                verticalLineTo(14.5f)
                horizontalLineTo(14.5f)
                verticalLineTo(20f)
                horizontalLineTo(19f)
                verticalLineTo(9.5f)
            }
        }
    }

    val Book: ImageVector by lazy {
        vector("AtelierBook") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(4f, 5f)
                quadTo(8f, 3.5f, 12f, 5.5f)
                quadTo(16f, 3.5f, 20f, 5f)
                verticalLineTo(19f)
                quadTo(16f, 17.5f, 12f, 19.5f)
                quadTo(8f, 17.5f, 4f, 19f)
                close()
                moveTo(12f, 5.5f)
                verticalLineTo(19.5f)
            }
        }
    }

    val Target: ImageVector by lazy {
        vector("AtelierTarget") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
            ) {
                moveTo(12f, 3f)
                arcTo(9f, 9f, 0f, true, true, 11.99f, 3f)
                moveTo(12f, 7f)
                arcTo(5f, 5f, 0f, true, true, 11.99f, 7f)
                moveTo(12f, 11f)
                arcTo(1f, 1f, 0f, true, true, 11.99f, 11f)
            }
        }
    }

    val Bank: ImageVector by lazy {
        vector("AtelierBank") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(12f, 3f)
                lineTo(4f, 7f)
                lineTo(12f, 11f)
                lineTo(20f, 7f)
                close()
                moveTo(4f, 12f)
                lineTo(12f, 16f)
                lineTo(20f, 12f)
                moveTo(4f, 17f)
                lineTo(12f, 21f)
                lineTo(20f, 17f)
            }
        }
    }

    val Chart: ImageVector by lazy {
        vector("AtelierChart") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(4f, 20f)
                horizontalLineTo(20f)
                moveTo(6.5f, 20f)
                verticalLineTo(13f)
                horizontalLineTo(9.5f)
                verticalLineTo(20f)
                moveTo(10.5f, 20f)
                verticalLineTo(8f)
                horizontalLineTo(13.5f)
                verticalLineTo(20f)
                moveTo(14.5f, 20f)
                verticalLineTo(4.5f)
                horizontalLineTo(17.5f)
                verticalLineTo(20f)
            }
        }
    }

    val Sliders: ImageVector by lazy {
        vector("AtelierSliders") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
            ) {
                moveTo(4f, 6f)
                horizontalLineTo(20f)
                moveTo(4f, 12f)
                horizontalLineTo(20f)
                moveTo(4f, 18f)
                horizontalLineTo(20f)
                moveTo(8f, 3.5f)
                verticalLineTo(8.5f)
                moveTo(15f, 9.5f)
                verticalLineTo(14.5f)
                moveTo(10f, 15.5f)
                verticalLineTo(20.5f)
            }
        }
    }

    val Bolt: ImageVector by lazy {
        vector("AtelierBolt") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(13f, 2f)
                lineTo(4.5f, 13.5f)
                horizontalLineTo(11.5f)
                lineTo(10.5f, 22f)
                lineTo(19.5f, 10.5f)
                horizontalLineTo(12.5f)
                close()
            }
        }
    }

    val Moon: ImageVector by lazy {
        vector("AtelierMoon") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(20.5f, 14.5f)
                arcTo(8.5f, 8.5f, 0f, true, true, 9.5f, 3.5f)
                arcTo(6.5f, 6.5f, 0f, false, false, 20.5f, 14.5f)
                close()
            }
        }
    }

    val Sun: ImageVector by lazy {
        vector("AtelierSun") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
            ) {
                moveTo(12f, 7.5f)
                arcTo(4.5f, 4.5f, 0f, true, true, 11.99f, 7.5f)
                moveTo(12f, 2.5f)
                verticalLineTo(4.5f)
                moveTo(12f, 19.5f)
                verticalLineTo(21.5f)
                moveTo(2.5f, 12f)
                horizontalLineTo(4.5f)
                moveTo(19.5f, 12f)
                horizontalLineTo(21.5f)
                moveTo(5.3f, 5.3f)
                lineTo(6.7f, 6.7f)
                moveTo(17.3f, 17.3f)
                lineTo(18.7f, 18.7f)
                moveTo(5.3f, 18.7f)
                lineTo(6.7f, 17.3f)
                moveTo(17.3f, 6.7f)
                lineTo(18.7f, 5.3f)
            }
        }
    }

    val Flag: ImageVector by lazy {
        vector("AtelierFlag") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(5f, 21f)
                verticalLineTo(4f)
                horizontalLineTo(18f)
                lineTo(15f, 9f)
                lineTo(18f, 14f)
                horizontalLineTo(5f)
            }
        }
    }

    val Pause: ImageVector by lazy {
        vector("AtelierPause") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.4f,
                strokeLineCap = StrokeCap.Round,
            ) {
                moveTo(8f, 5f)
                verticalLineTo(19f)
                moveTo(16f, 5f)
                verticalLineTo(19f)
            }
        }
    }

    val CloudSync: ImageVector by lazy {
        vector("AtelierCloudSync") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(7f, 18f)
                horizontalLineTo(17.5f)
                arcTo(3.5f, 3.5f, 0f, false, false, 18f, 11f)
                arcTo(5f, 5f, 0f, false, false, 8.2f, 9.5f)
                arcTo(4f, 4f, 0f, false, false, 7f, 18f)
            }
        }
    }

    val Calendar: ImageVector by lazy {
        vector("AtelierCalendar") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(4f, 6f)
                horizontalLineTo(20f)
                verticalLineTo(20f)
                horizontalLineTo(4f)
                close()
                moveTo(4f, 10f)
                horizontalLineTo(20f)
                moveTo(8f, 3f)
                verticalLineTo(6.5f)
                moveTo(16f, 3f)
                verticalLineTo(6.5f)
                moveTo(8.5f, 14.5f)
                horizontalLineTo(9.5f)
                moveTo(12f, 14.5f)
                horizontalLineTo(13f)
                moveTo(15.5f, 14.5f)
                horizontalLineTo(16.5f)
            }
        }
    }

    val Headphones: ImageVector by lazy {
        vector("AtelierHeadphones") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(4f, 14f)
                verticalLineTo(12f)
                arcTo(8f, 8f, 0f, false, true, 20f, 12f)
                verticalLineTo(14f)
                moveTo(4f, 14f)
                horizontalLineTo(7f)
                verticalLineTo(20f)
                horizontalLineTo(5f)
                arcTo(1f, 1f, 0f, false, true, 4f, 19f)
                close()
                moveTo(17f, 14f)
                horizontalLineTo(20f)
                verticalLineTo(19f)
                arcTo(1f, 1f, 0f, false, true, 19f, 20f)
                horizontalLineTo(17f)
                close()
            }
        }
    }

    val SkipPrev: ImageVector by lazy {
        vector("AtelierSkipPrev") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(6f, 5f)
                verticalLineTo(19f)
                moveTo(18f, 6f)
                lineTo(10f, 12f)
                lineTo(18f, 18f)
                close()
            }
        }
    }

    val SkipNext: ImageVector by lazy {
        vector("AtelierSkipNext") {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(18f, 5f)
                verticalLineTo(19f)
                moveTo(6f, 6f)
                lineTo(14f, 12f)
                lineTo(6f, 18f)
                close()
            }
        }
    }

    val StopSquare: ImageVector by lazy {
        vector("AtelierStopSquare") {
            path(fill = SolidColor(Color.Black)) {
                moveTo(6f, 6f)
                horizontalLineTo(18f)
                verticalLineTo(18f)
                horizontalLineTo(6f)
                close()
            }
        }
    }

    private inline fun vector(
        name: String,
        block: ImageVector.Builder.() -> Unit,
    ): ImageVector = ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    ).apply(block).build()
}
