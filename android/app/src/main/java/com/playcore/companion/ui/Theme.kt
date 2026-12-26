package com.playcore.companion.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp

enum class Skin(val label: String, val accent: Color, val bright: Color, val deep: Color, val dark: Color) {
    COBALT("Cobalt", Color(0xFF2F6BFF), Color(0xFF7FD4FF), Color(0xFF0B1D6B), Color(0xFF04061A)),
    EMERALD("Emerald", Color(0xFF178F3F), Color(0xFF8DFF7A), Color(0xFF06391B), Color(0xFF020D08)),
    CRIMSON("Crimson", Color(0xFFC8213D), Color(0xFFFF8A7A), Color(0xFF4A0714), Color(0xFF0F0307)),
    AMBER("Amber", Color(0xFFC96A00), Color(0xFFFFC65C), Color(0xFF4A2300), Color(0xFF0C0701)),
    VIOLET("Violet", Color(0xFF7B3FF2), Color(0xFFD6A8FF), Color(0xFF250A5C), Color(0xFF09031A)),
}

val Silver = Color(0xFFC9D3F2)
val Gold = Color(0xFFFFC24A)

@Composable
fun CompanionTheme(skin: Skin, content: @Composable () -> Unit) {
    val base = Typography()
    val mono = FontFamily.Monospace
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = skin.accent, onPrimary = Color.White, secondary = skin.bright, tertiary = Gold,
            primaryContainer = skin.deep, background = skin.dark, onBackground = Silver,
            surface = skin.dark, onSurface = Silver, surfaceVariant = Color(0x66101840), onSurfaceVariant = Silver,
            outline = Color(0x66FFFFFF), secondaryContainer = skin.deep, onSecondaryContainer = Color.White,
            surfaceContainer = Color(0xE6000000),
        ),
        typography = Typography(
            bodyLarge = base.bodyLarge.copy(fontFamily = mono),
            bodyMedium = base.bodyMedium.copy(fontFamily = mono),
            labelLarge = base.labelLarge.copy(fontFamily = mono),
            labelMedium = base.labelMedium.copy(fontFamily = mono),
        ),
        shapes = Shapes(extraSmall = RoundedCornerShape(10.dp), small = RoundedCornerShape(14.dp)),
        content = content,
    )
}

fun Modifier.consoleVoid(skin: Skin) = background(skin.dark).drawBehind {
    drawRect(Brush.radialGradient(listOf(skin.deep, Color.Transparent), Offset(size.width / 2, size.height), size.height * 0.75f))
    repeat(9) { i ->
        val side = size.width * (0.1f + (i % 4) * 0.06f)
        val corner = Offset(size.width * ((i * 0.37f) % 1f), size.height * ((i * 0.23f) % 1f))
        rotate(i * 31f, Offset(corner.x + side / 2, corner.y + side / 2)) {
            drawRect(skin.bright.copy(alpha = 0.09f), corner, Size(side, side), style = Stroke(1.dp.toPx()))
        }
    }
}

@Composable
fun Modifier.gel(top: Color = MaterialTheme.colorScheme.primaryContainer, shape: RoundedCornerShape = RoundedCornerShape(50)) =
    background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.28f).over(top), top, Color.Black.copy(alpha = 0.55f).over(top))), shape)
        .border(1.dp, MaterialTheme.colorScheme.outline, shape)

private fun Color.over(base: Color) = Color(
    red = red * alpha + base.red * (1 - alpha),
    green = green * alpha + base.green * (1 - alpha),
    blue = blue * alpha + base.blue * (1 - alpha),
)
