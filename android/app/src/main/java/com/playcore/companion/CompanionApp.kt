package com.playcore.companion

import android.app.Application
import androidx.room.Room
import com.playcore.companion.data.CatalogRepository
import com.playcore.companion.data.CompanionDatabase
import com.playcore.companion.data.DataStoreCredentialStore
import com.playcore.companion.data.MarksRepository
import com.playcore.companion.data.RoomCatalogRepository
import com.playcore.companion.data.RoomMarksRepository
import com.playcore.companion.link.LinkClient
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient

/** Manual dependency container; the app is too small to need a DI framework. */
class CompanionApp : Application() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    lateinit var catalog: CatalogRepository
        private set
    lateinit var marks: MarksRepository
        private set
    lateinit var link: LinkClient
        private set

    override fun onCreate() {
        super.onCreate()
        val dao = Room.databaseBuilder(this, CompanionDatabase::class.java, "companion.db").build().dao()
        catalog = RoomCatalogRepository(this, dao)
        marks = RoomMarksRepository(dao)
        val http = OkHttpClient.Builder().connectTimeout(5, TimeUnit.SECONDS).pingInterval(15, TimeUnit.SECONDS).build()
        link = LinkClient(scope, DataStoreCredentialStore(this), http)
        scope.launch {
            catalog.seedIfEmpty()
            link.catalog.collect { catalog.replace(it) }
        }
        scope.launch {
            link.console.map { it?.game?.id }.distinctUntilChanged().filterNotNull().collect { marks.markPlayed(it) }
        }
    }
}
