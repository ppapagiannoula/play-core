package com.playcore.companion.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.playcore.companion.link.LinkState

private val TABS = listOf("library" to "Library", "controller" to "Controller", "console" to "Console")

@Composable
fun CompanionRoot() {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val link: LinkViewModel = viewModel()
    Scaffold(
        bottomBar = {
            NavigationBar {
                TABS.forEach { (route, label) ->
                    NavigationBarItem(
                        selected = entry?.destination?.route == route,
                        onClick = { nav.navigate(route) { popUpTo(nav.graph.startDestinationId) { saveState = true }; launchSingleTop = true; restoreState = true } },
                        icon = { Box(Modifier.size(width = 18.dp, height = 3.dp).background(if (entry?.destination?.route == route) CobaltHi else Silver.copy(alpha = .3f))) },
                        label = { Text(label) },
                    )
                }
            }
        },
    ) { padding ->
        NavHost(nav, startDestination = "library", modifier = Modifier.padding(padding)) {
            composable("library") { LibraryScreen(link) }
            composable("controller") { ControllerScreen(link) }
            composable("console") { ConsoleScreen(link) }
        }
    }
}

@Composable
private fun Heading(eyebrow: String, title: String) {
    Column {
        Text(eyebrow.uppercase(), color = CobaltHi, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
        Text(title.uppercase(), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun LibraryScreen(link: LinkViewModel, model: LibraryViewModel = viewModel()) {
    val ui by model.ui.collectAsStateWithLifecycle()
    val state by link.state.collectAsStateWithLifecycle()
    val connected = (state as? LinkState.Connected)?.consoleOnline == true
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Heading("Stored on this phone", "Library")
        OutlinedTextField(ui.query, model::search, Modifier.fillMaxWidth(), label = { Text("Search title or genre") }, singleLine = true)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            LibraryFilter.entries.forEach { f -> FilterChip(selected = ui.filter == f, onClick = { model.show(f) }, label = { Text(f.label) }) }
        }
        LazyColumn(Modifier.weight(1f)) {
            if (ui.items.isEmpty()) item { Text("No titles to show.", Modifier.padding(vertical = 24.dp)) }
            items(ui.items, key = { it.game.id }) { item ->
                Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(item.game.title, fontWeight = FontWeight.SemiBold)
                        Text("${item.game.genre} · ${item.game.source}", fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                    }
                    TextButton(
                        onClick = { model.toggleFavourite(item.game.id) },
                        modifier = Modifier.semantics { contentDescription = if (item.favourite) "Remove ${item.game.title} from favourites" else "Add ${item.game.title} to favourites" },
                    ) { Text(if (item.favourite) "★" else "☆", color = if (item.favourite) Amber else Silver, fontSize = 20.sp) }
                    OutlinedButton(onClick = { link.play(item.game.id) }, enabled = connected) { Text("Play") }
                }
                HorizontalDivider()
            }
        }
        if (!connected) Text("Pair with a console to start games on it.", fontSize = 12.sp)
    }
}

/** A key that reports press and release, so the console sees held directions. */
@Composable
private fun PadKey(label: String, action: String, enabled: Boolean, link: LinkViewModel, modifier: Modifier = Modifier) {
    val active by rememberUpdatedState(enabled)
    Box(
        modifier
            .size(width = 88.dp, height = 68.dp)
            .background(Graphite.copy(alpha = if (enabled) 1f else .4f))
            .border(1.dp, MaterialTheme.colorScheme.outline)
            .semantics(mergeDescendants = true) {
                contentDescription = action
                // Screen readers get a single tap.
                onClick { if (active) { link.input(action, true); link.input(action, false) }; true }
            }
            .pointerInput(action) {
                detectTapGestures(onPress = {
                    if (!active) return@detectTapGestures
                    link.input(action, true)
                    try { tryAwaitRelease() } finally { link.input(action, false) }
                })
            },
        contentAlignment = Alignment.Center,
    ) { Text(label, fontSize = 18.sp) }
}

@Composable
private fun ControllerScreen(link: LinkViewModel) {
    val state by link.state.collectAsStateWithLifecycle()
    val status by link.console.collectAsStateWithLifecycle()
    val connected = (state as? LinkState.Connected)?.consoleOnline == true
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Heading("Remote", "Controller")
        val game = status?.game
        Text(
            when {
                !connected -> "Not connected to a console."
                status?.powered == false -> "Console in standby."
                game != null -> "Now playing: ${game.title} · score ${game.score} · ${game.state}"
                else -> "Console ready."
            },
        )
        PadKey("▲", "up", connected, link)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PadKey("◀", "left", connected, link)
            PadKey("▼", "down", connected, link)
            PadKey("▶", "right", connected, link)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PadKey("BACK", "back", connected, link)
            PadKey("PAUSE", "pause", connected, link)
            PadKey("OK", "confirm", connected, link)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton({ link.navigate("home") }, enabled = connected) { Text("Home") }
            OutlinedButton({ link.navigate("library") }, enabled = connected) { Text("Library") }
            OutlinedButton({ link.navigate("memory") }, enabled = connected) { Text("Card") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton({ link.command("restart") }, enabled = connected && game != null) { Text("Restart") }
            OutlinedButton({ link.command("exit") }, enabled = connected && game != null) { Text("Quit game") }
            OutlinedButton({ link.power(status?.powered != true) }, enabled = connected) { Text(if (status?.powered == true) "Power off" else "Power on") }
        }
    }
}

private fun describe(state: LinkState): String = when (state) {
    LinkState.Unpaired -> "Not paired."
    LinkState.Offline -> "Paired, currently disconnected."
    LinkState.Connecting -> "Connecting…"
    LinkState.AwaitingApproval -> "Waiting: choose Allow on the console."
    is LinkState.Connected -> if (state.consoleOnline) "Connected." else "Bridge reached, but the console is not open."
    is LinkState.Retrying -> "Connection lost. Retrying in ${state.seconds}s."
    is LinkState.Failed -> when (state.reason) {
        "bad_code" -> "Wrong or expired code. Use the code now on the console."
        "denied" -> "The console declined this phone."
        "unknown_device", "bad_proof" -> "This pairing is no longer valid. Pair again."
        "bad_address" -> "Enter a local network address, for example 192.168.1.20."
        "host_offline" -> "Open Phone link on the console, then try again."
        "rate_limited" -> "Too many attempts. Wait a minute."
        else -> "Could not reach the console."
    }
}

@Composable
private fun ConsoleScreen(link: LinkViewModel) {
    val state by link.state.collectAsStateWithLifecycle()
    var host by rememberSaveable { mutableStateOf("") }
    var port by rememberSaveable { mutableStateOf("8787") }
    var code by rememberSaveable { mutableStateOf("") }
    val paired = state is LinkState.Connected || state is LinkState.Retrying || state is LinkState.Offline
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Heading("PLAY//CORE Link", "Console")
        Text(describe(state))
        if (paired) {
            OutlinedButton(link::retry) { Text("Reconnect") }
            OutlinedButton(link::forget) { Text("Forget this console") }
        } else {
            Text("On the console open Phone link and enter what it shows. Use a network you trust.")
            OutlinedTextField(host, { host = it }, Modifier.fillMaxWidth(), label = { Text("Console address") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri))
            OutlinedTextField(port, { port = it }, Modifier.fillMaxWidth(), label = { Text("Port") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
            OutlinedTextField(code, { code = it.take(6) }, Modifier.fillMaxWidth(), label = { Text("6-digit code") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword))
            Button(
                onClick = { link.pair(host, port, code) },
                enabled = host.isNotBlank() && code.length == 6 && state != LinkState.Connecting && state != LinkState.AwaitingApproval,
            ) { Text("Pair this phone") }
        }
    }
}
