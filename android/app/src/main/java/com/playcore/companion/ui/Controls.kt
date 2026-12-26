package com.playcore.companion.ui

import android.view.HapticFeedbackConstants
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun GelButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, selected: Boolean = false) {
    Box(
        modifier
            .alpha(if (enabled) 1f else 0.38f)
            .gel(if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.primaryContainer)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .defaultMinSize(minWidth = 48.dp, minHeight = 44.dp)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center,
    ) { Text(label.uppercase(), color = MaterialTheme.colorScheme.onPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
}

@Composable
private fun PadKey(label: String, action: String, enabled: Boolean, onInput: (String, Boolean) -> Unit, modifier: Modifier, shape: RoundedCornerShape) {
    val active by rememberUpdatedState(enabled)
    val send by rememberUpdatedState(onInput)
    val view = LocalView.current
    Box(
        modifier
            .alpha(if (enabled) 1f else 0.4f)
            .gel(shape = shape)
            .semantics(mergeDescendants = true) {
                contentDescription = action
                onClick { if (active) { send(action, true); send(action, false) }; true }
            }
            .pointerInput(action) {
                detectTapGestures(onPress = {
                    if (!active) return@detectTapGestures
                    view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
                    send(action, true)
                    try { tryAwaitRelease() } finally { send(action, false) }
                })
            },
        contentAlignment = Alignment.Center,
    ) { Text(label, color = MaterialTheme.colorScheme.secondary, fontSize = 18.sp, fontWeight = FontWeight.Bold) }
}

@Composable
fun DirectionPad(enabled: Boolean, onInput: (String, Boolean) -> Unit) {
    val key = Modifier.size(68.dp)
    val shape = RoundedCornerShape(14.dp)
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        PadKey("▲", "up", enabled, onInput, key, shape)
        Row {
            PadKey("◀", "left", enabled, onInput, key, shape)
            Spacer(key)
            PadKey("▶", "right", enabled, onInput, key, shape)
        }
        PadKey("▼", "down", enabled, onInput, key, shape)
    }
}

@Composable
fun FaceButtons(enabled: Boolean, onInput: (String, Boolean) -> Unit) {
    val key = Modifier.size(76.dp)
    val shape = CircleShape
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        PadKey("OK", "confirm", enabled, onInput, key, shape)
        Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
            PadKey("BACK", "back", enabled, onInput, key, shape)
            PadKey("II", "pause", enabled, onInput, key, shape)
        }
    }
}
