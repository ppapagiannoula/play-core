package com.playcore.companion.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.playcore.companion.link.CatalogEntry
import com.playcore.companion.link.CredentialStore
import com.playcore.companion.link.Credentials
import com.playcore.companion.link.parseIncoming
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

interface CatalogRepository {
    val games: Flow<List<GameRow>>
    suspend fun seedIfEmpty()
    suspend fun replace(entries: List<CatalogEntry>)
}

interface MarksRepository {
    val marks: Flow<Map<String, MarkRow>>
    suspend fun toggleFavourite(id: String)
    suspend fun markPlayed(id: String)
}

class RoomCatalogRepository(private val context: Context, private val dao: CompanionDao) : CatalogRepository {
    override val games = dao.games()

    override suspend fun seedIfEmpty() = withContext(Dispatchers.IO) {
        if (dao.gameCount() > 0) return@withContext
        // The bundled seed goes through the same validation as a console catalogue.
        val json = context.assets.open("catalog.json").bufferedReader().use { it.readText() }
        val parsed = parseIncoming("""{"v":1,"type":"catalog","games":$json}""")
        if (parsed is com.playcore.companion.link.Incoming.Catalog) replace(parsed.games)
    }

    override suspend fun replace(entries: List<CatalogEntry>) {
        if (entries.isEmpty()) return
        dao.replaceGames(entries.mapIndexed { i, e -> GameRow(e.id, e.title, e.genre, e.description, e.source, i) })
    }
}

class RoomMarksRepository(private val dao: CompanionDao) : MarksRepository {
    override val marks = dao.marks().map { rows -> rows.associateBy { it.id } }

    override suspend fun toggleFavourite(id: String) {
        val row = dao.mark(id) ?: MarkRow(id, favourite = false, playedAt = 0)
        dao.putMark(row.copy(favourite = !row.favourite))
    }

    override suspend fun markPlayed(id: String) {
        val row = dao.mark(id) ?: MarkRow(id, favourite = false, playedAt = 0)
        dao.putMark(row.copy(playedAt = System.currentTimeMillis()))
    }
}

private val Context.preferences by preferencesDataStore("link")

/** Pairing credentials in app-private storage; backups are disabled in the manifest. */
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
