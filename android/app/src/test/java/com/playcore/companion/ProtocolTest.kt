package com.playcore.companion

import com.playcore.companion.link.Incoming
import com.playcore.companion.link.backoffSeconds
import com.playcore.companion.link.isLanAddress
import com.playcore.companion.link.message
import com.playcore.companion.link.parseIncoming
import com.playcore.companion.link.proof
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProtocolTest {
    @Test fun proofMatchesTheBridge() {
        // Expected value produced by bridge/pairing.mjs proofFor().
        assertEquals("f2340fc3cab60d307960c93b052b34943aea41dba632a3fe2ae17ee8dcee617e", proof("ab".repeat(32), "nonce-1"))
    }

    @Test fun rejectsOtherVersionsAndJunk() {
        listOf("x", "[]", """{"v":2,"type":"auth.ok"}""", """{"v":1,"type":"pair.ok","deviceId":"a","token":"short"}""")
            .forEach { assertNull(it, parseIncoming(it)) }
    }

    @Test fun dropsInvalidCatalogueRows() {
        val parsed = parseIncoming("""{"v":1,"type":"catalog","games":[{"id":"snake","title":"Snake"},{"id":"../x","title":"Bad"},{"id":"pong"},3]}""")
        assertEquals(listOf("snake"), (parsed as Incoming.Catalog).games.map { it.id })
    }

    @Test fun encodesTypedFields() {
        assertEquals("""{"action":"up","pressed":true,"v":1,"type":"input"}""", message("input", "action" to "up", "pressed" to true))
    }

    @Test fun backsOffToFifteenSeconds() {
        assertEquals(listOf(1, 2, 4, 8, 15, 15), (0..5).map(::backoffSeconds))
    }

    @Test fun onlyDialsLocalAddresses() {
        assertTrue(isLanAddress("192.168.1.20"))
        assertTrue(isLanAddress("10.0.2.2"))
        assertFalse(isLanAddress("8.8.8.8"))
        assertFalse(isLanAddress("example.com"))
        assertFalse(isLanAddress("172.32.0.1"))
    }
}
