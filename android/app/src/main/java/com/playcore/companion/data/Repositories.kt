package com.playcore.companion.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.playcore.companion.link.CatalogEntry
import com.playcore.companion.link.CredentialStore
import com.playcore.companion.link.Credentials
import com.playcore.companion.link.Incoming
import com.playcore.companion.link.parseIncoming
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

class CatalogRepository(private val context: Context, private val dao: CompanionDao) {
    val games = dao.games()

    suspend fun seedIfEmpty() = withContext(Dispatchers.IO) {
        if (dao.gameCount() > 0) return@withContext
        val json = context.assets.open("catalog.json").bufferedReader().use { it.readText() }
        val parsed = parseIncoming("""{"v":1,"type":"catalog","games":$json}""")
        if (parsed is Incoming.Catalog) replace(parsed.games)
    }

    suspend fun replace(entries: List<CatalogEntry>) {
        if (entries.isEmpty()) return
        dao.replaceGames(entries.mapIndexed { i, e -> GameRow(e.id, e.title, e.genre, e.description, e.source, i) })
    }
}

class MarksRepository(private val dao: CompanionDao) {
    val marks = dao.marks().map { rows -> rows.associateBy { it.id } }

    suspend fun toggleFavourite(id: String) = update(id) { it.copy(favourite = !it.favourite) }

    suspend fun markPlayed(id: String) = update(id) { it.copy(playedAt = System.currentTimeMillis()) }

    private suspend fun update(id: String, change: (MarkRow) -> MarkRow) =
        dao.putMark(change(dao.mark(id) ?: MarkRow(id, favourite = false, playedAt = 0)))
}

private val Context.preferences by preferencesDataStore("link")

class DataStoreCredentialStore(private val context: Context) : CredentialStore {
    private val host = stringPreferencesKey("host")
    private val port = intPreferencesKey("port")
    private val deviceId = stringPreferencesKey("device_id")
    private val token = stringPreferencesKey("token")

    override suspend fun load(): Credentials? {
        val p = context.preferences.data.first()
        return Credentials(p[host] ?: return null, p[port] ?: return null, p[deviceId] ?: return null, p[token] ?: return null)
    }

    override suspend fun save(credentials: Credentials) {
        context.preferences.edit {
            it[host] = credentials.host
            it[port] = credentials.port
            it[deviceId] = credentials.deviceId
            it[token] = credentials.token
        }
    }

    override suspend fun clear() {
        context.preferences.edit { it.clear() }
    }
}
