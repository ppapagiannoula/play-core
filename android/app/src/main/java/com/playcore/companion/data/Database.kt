package com.playcore.companion.data

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

/** Offline copy of the catalogue. */
@Entity(tableName = "games")
data class GameRow(@PrimaryKey val id: String, val title: String, val genre: String, val description: String, val source: String, val position: Int)

/** Phone-local choices. Kept apart so a catalogue refresh cannot erase them. */
@Entity(tableName = "marks")
data class MarkRow(@PrimaryKey val id: String, val favourite: Boolean, val playedAt: Long)

@Dao
abstract class CompanionDao {
    @Query("SELECT * FROM games ORDER BY position")
    abstract fun games(): Flow<List<GameRow>>

    @Query("SELECT COUNT(*) FROM games")
    abstract suspend fun gameCount(): Int

    @Query("DELETE FROM games")
    protected abstract suspend fun clearGames()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    protected abstract suspend fun insertGames(rows: List<GameRow>)

    @Transaction
    open suspend fun replaceGames(rows: List<GameRow>) {
        clearGames()
        insertGames(rows)
    }

    @Query("SELECT * FROM marks")
    abstract fun marks(): Flow<List<MarkRow>>

    @Query("SELECT * FROM marks WHERE id = :id")
    abstract suspend fun mark(id: String): MarkRow?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun putMark(row: MarkRow)
}

@Database(entities = [GameRow::class, MarkRow::class], version = 1, exportSchema = false)
abstract class CompanionDatabase : RoomDatabase() {
    abstract fun dao(): CompanionDao
}
