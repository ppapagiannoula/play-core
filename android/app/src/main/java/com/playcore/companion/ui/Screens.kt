package com.playcore.companion.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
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

private data class Tab(val route: String, val label: String, val glyph: String)

private val TABS = listOf(Tab("library", "Library", "◉"), Tab("controller", "Controller", "✚"), Tab("console", "Console", "▣"))

@Composable
fun CompanionRoot() {
    val skins: SkinViewModel = viewModel()
    val skin by skins.skin.collectAsStateWithLifecycle()
    val link: LinkViewModel = viewModel()
    CompanionTheme(skin) {
        val nav = rememberNavController()
        val entry by nav.currentBackStackEntryAsState()
        Scaffold(
            modifier = Modifier.consoleVoid(skin),
            containerColor = Color.Transparent,
            contentColor = Silver,
            bottomBar = {
                NavigationBar {
                    TABS.forEach { tab ->
                        NavigationBarItem(
                            selected = entry?.destination?.route == tab.route,
                            onClick = { nav.navigate(tab.route) { popUpTo(nav.graph.startDestinationId) { saveState = true }; launchSingleTop = true; restoreState = true } },
                            icon = { Text(tab.glyph, fontSize = 20.sp) },
                            label = { Text(tab.label.uppercase()) },
                        )
                    }
                }
            },
        ) { padding ->
            NavHost(nav, startDestination = "library", modifier = Modifier.padding(padding)) {
                composable("library") { LibraryScreen(link) }
                composable("controller") { ControllerScreen(link) }
                composable("console") { ConsoleScreen(link, skin, skins::choose) }
            }
        }
    }
}

@Composable
private fun Heading(eyebrow: String, title: String) {
    Column {
        Text(eyebrow.uppercase(), color = MaterialTheme.colorScheme.secondary, fontSize = 11.sp, letterSpacing = 3.sp)
        Text(title.uppercase(), color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Black, letterSpacing = 4.sp)
    }
}

@Composable
private fun DiscTile(title: String) {
    val scheme = MaterialTheme.colorScheme
    Box(
        Modifier
            .size(width = 44.dp, height = 58.dp)
            .background(Brush.linearGradient(listOf(scheme.primary, scheme.background)), RoundedCornerShape(6.dp))
            .border(1.dp, scheme.outline, RoundedCornerShape(6.dp)),
        contentAlignment = Alignment.BottomStart,
    ) {
        val mark = title.split(" ").take(2).mapNotNull { it.firstOrNull() }.joinToString("").uppercase()
        Text(mark, Modifier.padding(6.dp), color = Color.White, fontWeight = FontWeight.Black)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun LibraryScreen(link: LinkViewModel, model: LibraryViewModel = viewModel()) {
    val ui by model.ui.collectAsStateWithLifecycle()
    val state by link.state.collectAsStateWithLifecycle()
    val connected = (state as? LinkState.Connected)?.consoleOnline == true
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Heading("Stored on this phone", "Library")
        OutlinedTextField(ui.query, model::search, Modifier.fillMaxWidth(), label = { Text("Search title or genre") }, singleLine = true)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            LibraryFilter.entries.forEach { f -> GelButton(f.label, { model.show(f) }, selected = ui.filter == f) }
            GelButton("Surprise me", { link.play(ui.items.random().game.id) }, enabled = connected && ui.items.isNotEmpty())
        }
        LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (ui.items.isEmpty()) item { Text("No titles to show.", Modifier.padding(vertical = 24.dp)) }
            items(ui.items, key = { it.game.id }) { item ->
                Row(
                    Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(14.dp)).padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    DiscTile(item.game.title)
                    Column(Modifier.weight(1f)) {
                        Text(item.game.title, color = Color.White, fontWeight = FontWeight.Bold)
                        Text("${item.game.genre} · ${item.game.source}", fontSize = 12.sp)
                    }
                    TextButton(
                        onClick = { model.toggleFavourite(item.game.id) },
                        modifier = Modifier.semantics { contentDescription = if (item.favourite) "Remove ${item.game.title} from favourites" else "Add ${item.game.title} to favourites" },
                    ) { Text(if (item.favourite) "★" else "☆", color = if (item.favourite) Gold else Silver, fontSize = 20.sp) }
                    GelButton("Play", { link.play(item.game.id) }, enabled = connected)
                }
            }
        }
        if (!connected) Text("Pair with a console to start games on it.", fontSize = 12.sp)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ControllerScreen(link: LinkViewModel) {
    val state by link.state.collectAsStateWithLifecycle()
    val status by link.console.collectAsStateWithLifecycle()
    val connected = (state as? LinkState.Connected)?.consoleOnline == true
    val game = status?.game
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth > maxHeight
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (!wide) Heading("Remote", "Controller")
            Text(
                when {
                    !connected -> "Not connected to a console."
                    status?.powered == false -> "Console in standby."
                    game != null -> "Now playing: ${game.title} · score ${game.score} · ${game.state}"
                    else -> "Console ready."
                },
                Modifier.fillMaxWidth().background(Color.Black, RoundedCornerShape(50)).padding(horizontal = 18.dp, vertical = 10.dp),
                color = MaterialTheme.colorScheme.secondary,
            )
            if (wide) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    DirectionPad(connected, link::input)
                    FaceButtons(connected, link::input)
                }
            } else {
                DirectionPad(connected, link::input)
                FaceButtons(connected, link::input)
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("home" to "Home", "library" to "Library", "trophies" to "Trophies", "memory" to "Card").forEach { (screen, label) ->
                    GelButton(label, { link.navigate(screen) }, enabled = connected)
                }
                GelButton("Restart", { link.command("restart") }, enabled = connected && game != null)
                GelButton("Quit game", { link.command("exit") }, enabled = connected && game != null)
                GelButton(if (status?.powered == true) "Power off" else "Power on", { link.power(status?.powered != true) }, enabled = connected)
            }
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ConsoleScreen(link: LinkViewModel, skin: Skin, onSkin: (Skin) -> Unit) {
    val state by link.state.collectAsStateWithLifecycle()
    var host by rememberSaveable { mutableStateOf("") }
    var port by rememberSaveable { mutableStateOf("8787") }
    var code by rememberSaveable { mutableStateOf("") }
    val paired = state is LinkState.Connected || state is LinkState.Retrying || state is LinkState.Offline
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Heading("PLAY//CORE Link", "Console")
        Text(describe(state))
        if (paired) {
            GelButton("Reconnect", link::retry)
            GelButton("Forget this console", link::forget)
        } else {
            Text("On the console open Phone link and enter what it shows. Use a network you trust.")
            OutlinedTextField(host, { host = it }, Modifier.fillMaxWidth(), label = { Text("Console address") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri))
            OutlinedTextField(port, { port = it }, Modifier.fillMaxWidth(), label = { Text("Port") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
            OutlinedTextField(code, { code = it.take(6) }, Modifier.fillMaxWidth(), label = { Text("6-digit code") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword))
            GelButton(
                "Pair this phone",
                { link.pair(host, port, code) },
                enabled = host.isNotBlank() && code.length == 6 && state != LinkState.Connecting && state != LinkState.AwaitingApproval,
                selected = true,
            )
        }
        Heading("This phone", "System colour")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Skin.entries.forEach { s -> GelButton(s.label, { onSkin(s) }, selected = s == skin) }
        }
    }
}
