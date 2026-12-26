package com.playcore.companion.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

val Navy = Color(0xFF070B14)
val Graphite = Color(0xFF181F2E)
val Silver = Color(0xFFC3CBD8)
val Cobalt = Color(0xFF2F5FD0)
val CobaltHi = Color(0xFF7EA6FF)
val Amber = Color(0xFFE0A458)

@Composable
fun CompanionTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Cobalt, onPrimary = Color.White, secondary = CobaltHi,
            background = Navy, onBackground = Silver, surface = Navy, onSurface = Silver,
            surfaceVariant = Graphite, onSurfaceVariant = Silver, outline = Color(0xFF45557A),
            secondaryContainer = Graphite, onSecondaryContainer = Color.White,
        ),
        shapes = Shapes(extraSmall = RoundedCornerShape(3.dp), small = RoundedCornerShape(3.dp), medium = RoundedCornerShape(4.dp)),
        content = content,
    )
}
