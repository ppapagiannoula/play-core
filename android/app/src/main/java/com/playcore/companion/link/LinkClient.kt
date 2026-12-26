package com.playcore.companion.link

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

data class Credentials(val host: String, val port: Int, val deviceId: String, val token: String)

interface CredentialStore {
    suspend fun load(): Credentials?
    suspend fun save(credentials: Credentials)
    suspend fun clear()
}

sealed interface LinkState {
    data object Unpaired : LinkState
    data object Offline : LinkState
    data object Connecting : LinkState
    data object AwaitingApproval : LinkState
    data class Connected(val consoleOnline: Boolean) : LinkState
    data class Retrying(val seconds: Int) : LinkState
    data class Failed(val reason: String) : LinkState
}

/**
 * Connection state machine. [scope] must be single threaded (the main dispatcher in the app);
 * socket callbacks are posted onto it, so no state is touched concurrently.
 */
class LinkClient(
    private val scope: CoroutineScope,
    private val store: CredentialStore,
    private val http: OkHttpClient,
) {
    private val _state = MutableStateFlow<LinkState>(LinkState.Unpaired)
    val state = _state.asStateFlow()
    private val _console = MutableStateFlow<ConsoleStatus?>(null)
    val console = _console.asStateFlow()
    private val _catalog = MutableSharedFlow<List<CatalogEntry>>(replay = 1)
    val catalog = _catalog.asSharedFlow()

    private var socket: WebSocket? = null
    private var generation = 0
    private var attempts = 0
    private var retry: Job? = null

    private class Pairing(val host: String, val port: Int, val code: String, val name: String)

    fun pair(host: String, port: Int, code: String, deviceName: String) {
        if (!isLanAddress(host) || port !in 1..65535) {
            _state.value = LinkState.Failed("bad_address")
            return
        }
        close()
        open(host, port, Pairing(host, port, code, deviceName), null)
    }

    /** Reconnects with the stored pairing, if there is one. */
    fun resume() {
        scope.launch {
            if (socket != null) return@launch
            val saved = store.load()
            if (saved == null) {
                if (_state.value !is LinkState.Failed) _state.value = LinkState.Unpaired
            } else {
                retry?.cancel()
                open(saved.host, saved.port, null, saved)
            }
        }
    }

    /** Drops the connection but keeps the pairing, for when the app is in the background. */
    fun suspendLink() {
        val paired = _state.value !is LinkState.Unpaired && _state.value !is LinkState.Failed
        close()
        if (paired) _state.value = LinkState.Offline
    }

    fun forget() {
        close()
        _state.value = LinkState.Unpaired
        scope.launch { store.clear() }
    }

    fun input(action: String, pressed: Boolean) = send(message("input", "action" to action, "pressed" to pressed))
    fun command(name: String) = send(message("command", "name" to name))
    fun navigate(screen: String) = send(message("command", "name" to "navigate", "screen" to screen))
    fun launchGame(gameId: String) = send(message("command", "name" to "launch", "gameId" to gameId))
    fun power(on: Boolean) = send(message("command", "name" to "power", "on" to on))

    private fun send(text: String) {
        val current = _state.value
        if (current is LinkState.Connected && current.consoleOnline) socket?.send(text)
    }

    private fun close() {
        generation++
        retry?.cancel()
        socket?.close(1000, null)
        socket = null
        _console.value = null
    }

    private fun open(host: String, port: Int, pairing: Pairing?, saved: Credentials?) {
        val id = ++generation
        _state.value = LinkState.Connecting
        val request = Request.Builder().url("ws://$host:$port/controller").build()
        socket = http.newWebSocket(request, object : WebSocketListener() {
            private fun post(block: suspend () -> Unit) {
                scope.launch { if (id == generation) block() }
            }

            override fun onOpen(webSocket: WebSocket, response: Response) = post {
                if (pairing != null) webSocket.send(message("pair.hello", "code" to pairing.code, "deviceName" to pairing.name))
                else if (saved != null) webSocket.send(message("auth.hello", "deviceId" to saved.deviceId))
            }

            override fun onMessage(webSocket: WebSocket, text: String) = post {
                parseIncoming(text)?.let { handle(it, webSocket, pairing, saved) }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                post { dropped() }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) = post { dropped() }
        })
    }

    private suspend fun handle(incoming: Incoming, webSocket: WebSocket, pairing: Pairing?, saved: Credentials?) {
        when (incoming) {
            Incoming.PairPending -> _state.value = LinkState.AwaitingApproval
            is Incoming.PairOk -> if (pairing != null) {
                store.save(Credentials(pairing.host, pairing.port, incoming.deviceId, incoming.token))
                attempts = 0
                _state.value = LinkState.Connected(consoleOnline = true)
            }
            is Incoming.Challenge -> if (saved != null) {
                webSocket.send(message("auth.proof", "proof" to proof(saved.token, incoming.nonce)))
            }
            Incoming.AuthOk -> {
                attempts = 0
                _state.value = LinkState.Connected(consoleOnline = true)
            }
            is Incoming.Status -> {
                _console.value = incoming.status
                _state.value = LinkState.Connected(consoleOnline = true)
            }
            is Incoming.Catalog -> _catalog.emit(incoming.games)
            Incoming.HostOffline -> {
                _console.value = null
                _state.value = LinkState.Connected(consoleOnline = false)
            }
            is Incoming.Error -> when (incoming.code) {
                // The stored pairing is dead; the user has to pair again.
                "unknown_device", "bad_proof" -> fail(incoming.code, clear = true)
                "bad_code", "denied", "bad_version" -> fail(incoming.code, clear = false)
                "host_offline", "rate_limited" -> if (saved == null) fail(incoming.code, clear = false)
            }
        }
    }

    private suspend fun fail(reason: String, clear: Boolean) {
        close()
        _state.value = LinkState.Failed(reason)
        if (clear) store.clear()
    }

    /** Network loss: paired phones retry with backoff, pairing attempts just report it. */
    private suspend fun dropped() {
        socket = null
        _console.value = null
        val id = ++generation
        val saved = store.load()
        if (id != generation) return
        if (saved == null) {
            _state.value = LinkState.Failed("unreachable")
            return
        }
        val seconds = backoffSeconds(attempts++)
        _state.value = LinkState.Retrying(seconds)
        retry = scope.launch {
            delay(seconds * 1000L)
            if (id == generation) open(saved.host, saved.port, null, saved)
        }
    }
}
