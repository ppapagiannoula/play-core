# PLAY//CORE Link, protocol version 1

A local bridge (`bridge/server.mjs`) relays between the console in a desktop browser and phones on the same network. There is no cloud service and no sync.

```
console (browser) --ws://127.0.0.1:8787/host--> bridge <--ws://<computer-ip>:8787/controller-- phone
```

Every message is one JSON object with `v: 1` and `type`. Unknown versions are rejected with `error` / `bad_version`.

## Security model

- `/host` accepts loopback connections with an allowed `Origin` only (`http://localhost:4200`, `http://127.0.0.1:4200`, plus `PLAYCORE_ORIGINS`).
- `/controller` rejects any request with an `Origin` header, so web pages cannot act as a phone.
- A new phone needs the 6-digit code shown on the console (5 minute life, rotated after use or 5 wrong tries; 10 wrong tries per address per minute locks that address out) **and** an explicit Allow on the console.
- Allowing a phone issues a 256-bit token. Later connections prove possession with HMAC-SHA256 over a one-time nonce; the token is not sent again.
- The console can revoke a phone at any time.
- **Limit:** transport is plain `ws://`. Someone able to sniff the local network during first pairing can read the token. Use it on trusted networks only.

## Pairing and authentication

| From | Message | Fields |
|---|---|---|
| phone | `pair.hello` | `code`, `deviceName` |
| bridge | `pair.pending` | |
| bridge to console | `pair.request` | `requestId`, `deviceName` |
| console | `pair.decision` | `requestId`, `approve` |
| bridge | `pair.ok` | `deviceId`, `token` (hex) |
| phone | `auth.hello` | `deviceId` |
| bridge | `auth.challenge` | `nonce` |
| phone | `auth.proof` | `proof` = hex HMAC-SHA256(key: token bytes, message: nonce string) |
| bridge | `auth.ok` | |
| bridge | `error` | `code`: `bad_version`, `bad_message`, `bad_code`, `denied`, `unknown_device`, `bad_proof`, `host_offline`, `rate_limited` |

`unknown_device` and `bad_proof` mean the phone must pair again. Phones reconnect with backoff of 1, 2, 4, 8, then 15 seconds.

## Console to bridge

`host.hello`; `pair.decision`; `device.revoke` (`deviceId`); `status`; `catalog`.

The bridge answers with `host.ready` (`code`, `codeExpiresAt`, `addresses`, `port`, `devices`) and sends it again whenever the code or device list changes.

## Authenticated phone to console

- `input`: `action` = `up|down|left|right|confirm|back|pause`, `pressed` (boolean). Held keys are released if the phone disconnects (`input.release`).
- `command`: `name` = `navigate` (`screen` = `home|library|trophies|memory|settings|system`), `launch` (`gameId`), `pause`, `resume`, `restart`, `exit`, `power` (`on` boolean).

## Console to phone

- `status`: `powered`, `screen`, `game` (`null` or `{ id, title, score, state }`).
- `catalog`: `games` = `[{ id, title, genre, description, source }]`.
- `host.offline` when the console disconnects.

Limits: phone messages 4 KiB and 120 per second; console messages 512 KiB.
