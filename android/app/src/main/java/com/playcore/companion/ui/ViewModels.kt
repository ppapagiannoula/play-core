package com.playcore.companion.ui

import android.app.Application
import android.content.Context
import android.os.Build
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.playcore.companion.CompanionApp
import com.playcore.companion.data.GameRow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class LibraryFilter(val label: String) { ALL("All"), FAVOURITES("Favourites"), RECENT("Recent") }

data class LibraryItem(val game: GameRow, val favourite: Boolean)
data class LibraryUi(val query: String = "", val filter: LibraryFilter = LibraryFilter.ALL, val items: List<LibraryItem> = emptyList())

class LibraryViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as CompanionApp
    private val query = MutableStateFlow("")
    private val filter = MutableStateFlow(LibraryFilter.ALL)

    val ui = combine(app.catalog.games, app.marks.marks, query, filter) { games, marks, q, f ->
        val matching = games.filter { q.isBlank() || "${it.title} ${it.genre}".contains(q.trim(), ignoreCase = true) }
        val shown = when (f) {
            LibraryFilter.ALL -> matching
            LibraryFilter.FAVOURITES -> matching.filter { marks[it.id]?.favourite == true }
            LibraryFilter.RECENT -> matching.filter { (marks[it.id]?.playedAt ?: 0) > 0 }.sortedByDescending { marks[it.id]?.playedAt }
        }
        LibraryUi(q, f, shown.map { LibraryItem(it, marks[it.id]?.favourite == true) })
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), LibraryUi())

    fun search(text: String) { query.value = text }
    fun show(value: LibraryFilter) { filter.value = value }
    fun toggleFavourite(id: String) { viewModelScope.launch { app.marks.toggleFavourite(id) } }
}

class LinkViewModel(application: Application) : AndroidViewModel(application) {
    private val link = (application as CompanionApp).link
    val state = link.state
    val console = link.console

    fun pair(host: String, port: String, code: String) =
        link.pair(host.trim(), port.toIntOrNull() ?: 0, code.trim(), "${Build.MANUFACTURER} ${Build.MODEL}")
    fun forget() = link.forget()
    fun retry() = link.resume()
    fun input(action: String, pressed: Boolean) = link.input(action, pressed)
    fun command(name: String) = link.command(name)
    fun navigate(screen: String) = link.navigate(screen)
    fun play(gameId: String) = link.launchGame(gameId)
    fun power(on: Boolean) = link.power(on)
}

class SkinViewModel(application: Application) : AndroidViewModel(application) {
    private val preferences = application.getSharedPreferences("skin", Context.MODE_PRIVATE)
    private val selected = MutableStateFlow(Skin.entries.firstOrNull { it.name == preferences.getString("name", null) } ?: Skin.COBALT)
    val skin = selected.asStateFlow()

    fun choose(value: Skin) {
        selected.value = value
        preferences.edit().putString("name", value.name).apply()
    }
}
