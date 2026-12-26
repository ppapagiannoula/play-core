package com.playcore.companion.link

import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put

/** PLAY//CORE Link protocol, version 1. See docs/PROTOCOL.md. */
const val PROTOCOL_VERSION = 1

data class NowPlaying(val id: String, val title: String, val score: Int, val state: String)
data class ConsoleStatus(val powered: Boolean, val screen: String, val game: NowPlaying?)
data class CatalogEntry(val id: String, val title: String, val genre: String, val description: String, val source: String)

sealed interface Incoming {
    data object PairPending : Incoming
    data class PairOk(val deviceId: String, val token: String) : Incoming
    data class Challenge(val nonce: String) : Incoming
    data object AuthOk : Incoming
    data class Status(val status: ConsoleStatus) : Incoming
    data class Catalog(val games: List<CatalogEntry>) : Incoming
    data object HostOffline : Incoming
    data class Error(val code: String) : Incoming
}

private fun JsonObject.primitive(key: String) = this[key] as? JsonPrimitive
private fun JsonObject.text(key: String) = primitive(key)?.takeIf { it.isString }?.contentOrNull
private fun JsonObject.flag(key: String) = primitive(key)?.booleanOrNull

private val GAME_ID = Regex("[a-z0-9-]{1,90}")

/** Returns null for anything malformed or from another protocol version. */
fun parseIncoming(raw: String): Incoming? {
    val message = runCatching { Json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
    if (message.primitive("v")?.intOrNull != PROTOCOL_VERSION) return null
    return when (message.text("type")) {
        "pair.pending" -> Incoming.PairPending
        "pair.ok" -> {
            val id = message.text("deviceId")
            val token = message.text("token")?.takeIf { it.matches(Regex("[0-9a-f]{64}")) }
            if (id != null && token != null) Incoming.PairOk(id, token) else null
        }
        "auth.challenge" -> message.text("nonce")?.let(Incoming::Challenge)
        "auth.ok" -> Incoming.AuthOk
        "status" -> parseStatus(message)?.let(Incoming::Status)
        "catalog" -> (message["games"] as? JsonArray)?.let { rows ->
            Incoming.Catalog(rows.mapNotNull(::parseEntry).distinctBy { it.id })
        }
        "host.offline" -> Incoming.HostOffline
        "error" -> message.text("code")?.let(Incoming::Error)
        else -> null
    }
}

private fun parseStatus(message: JsonObject): ConsoleStatus? {
    val powered = message.flag("powered") ?: return null
    val game = (message["game"] as? JsonObject)?.let {
        NowPlaying(
            it.text("id") ?: return null,
            it.text("title") ?: return null,
            it.primitive("score")?.intOrNull ?: 0,
            it.text("state") ?: "",
        )
    }
    return ConsoleStatus(powered, message.text("screen") ?: "/", game)
}

private fun parseEntry(element: Any?): CatalogEntry? {
    val row = element as? JsonObject ?: return null
    val id = row.text("id")?.takeIf { it.matches(GAME_ID) } ?: return null
    val title = row.text("title")?.take(120)?.takeIf { it.isNotBlank() } ?: return null
    return CatalogEntry(id, title, row.text("genre").orEmpty().take(30), row.text("description").orEmpty().take(400), row.text("source").orEmpty().take(30))
}

fun message(type: String, vararg fields: Pair<String, Any>): String = buildJsonObject {
    for ((key, value) in fields) when (value) {
        is Boolean -> put(key, value)
        is Int -> put(key, value)
        else -> put(key, value.toString())
    }
    put("v", PROTOCOL_VERSION)
    put("type", type)
}.toString()

/** HMAC-SHA256 over the nonce text, keyed with the raw token bytes. */
fun proof(tokenHex: String, nonce: String): String {
    val key = ByteArray(tokenHex.length / 2) { tokenHex.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
    val mac = Mac.getInstance("HmacSHA256").apply { init(SecretKeySpec(key, "HmacSHA256")) }
    return mac.doFinal(nonce.toByteArray()).joinToString("") { "%02x".format(it.toInt() and 0xff) }
}

fun backoffSeconds(attempt: Int): Int = if (attempt >= 4) 15 else 1 shl attempt.coerceAtLeast(0)

/** The link is unencrypted, so only private, link-local or loopback IPv4 addresses are dialled. */
fun isLanAddress(host: String): Boolean {
    val parts = host.split(".").map { it.toIntOrNull() ?: return false }
    if (parts.size != 4 || parts.any { it !in 0..255 }) return false
    val (a, b) = parts
    return a == 10 || a == 127 || (a == 192 && b == 168) || (a == 172 && b in 16..31) || (a == 169 && b == 254)
}
