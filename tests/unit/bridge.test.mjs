import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createPairing, proofFor } from '../../bridge/pairing.mjs';
import { sanitizeControl } from '../../bridge/messages.mjs';
import { startBridge } from '../../bridge/server.mjs';

test('codes are single use, rotate after five misses and expire', () => {
  let now = 0;
  const pairing = createPairing({ now: () => now });
  const { code } = pairing.current();
  assert.equal(pairing.redeem(code), true);
  assert.equal(pairing.redeem(code), false);
  const next = pairing.current().code;
  for (let i = 0; i < 5; i++) pairing.redeem('nope');
  assert.equal(pairing.redeem(next), false);
  const later = pairing.current().code;
  now += 6 * 60_000;
  assert.equal(pairing.redeem(later), false);
});

test('proofs verify only for the right device and nonce, until revoked', () => {
  const pairing = createPairing();
  const d = pairing.add('Phone');
  assert.equal(pairing.verify(d.deviceId, 'n1', proofFor(d.token, 'n1')), true);
  assert.equal(pairing.verify(d.deviceId, 'n2', proofFor(d.token, 'n1')), false);
  pairing.revoke(d.deviceId);
  assert.equal(pairing.verify(d.deviceId, 'n1', proofFor(d.token, 'n1')), false);
});

test('phone commands are rebuilt from allowed fields', () => {
  assert.deepEqual(sanitizeControl({ type: 'input', action: 'up', pressed: true, extra: 1 }), { type: 'input', action: 'up', pressed: true });
  assert.equal(sanitizeControl({ type: 'command', name: 'format' }), null);
  assert.equal(sanitizeControl({ type: 'command', name: 'launch', gameId: '../x' }), null);
});

const ORIGIN = 'http://localhost:4200';
function client(url, options) {
  const socket = new WebSocket(url, options);
  const queue = [];
  const waiting = [];
  socket.on('message', (raw) => { queue.push(JSON.parse(String(raw))); waiting.splice(0).forEach((f) => f()); });
  return {
    socket,
    open: () => new Promise((ok, no) => { socket.once('open', ok); socket.once('error', no); }),
    send: (type, fields = {}) => socket.send(JSON.stringify({ v: 1, type, ...fields })),
    async next(type) {
      for (;;) {
        const i = queue.findIndex((m) => m.type === type);
        if (i >= 0) return queue.splice(0, i + 1).pop();
        await new Promise((r, fail) => { const t = setTimeout(() => fail(new Error(`timeout waiting for ${type}`)), 3000); waiting.push(() => { clearTimeout(t); r(); }); });
      }
    },
  };
}

test('end to end: pair with consent, control, reconnect by proof, revoke', async () => {
  const bridge = await startBridge({ port: 0, host: '127.0.0.1' });
  const base = `ws://127.0.0.1:${bridge.port}`;
  try {
    await assert.rejects(client(`${base}/host`, { origin: 'https://evil.test' }).open(), /403/);
    await assert.rejects(client(`${base}/controller`, { origin: ORIGIN }).open(), /403/);

    const host = client(`${base}/host`, { origin: ORIGIN });
    await host.open();
    const { code } = await host.next('host.ready');

    const wrong = client(`${base}/controller`);
    await wrong.open();
    wrong.send('pair.hello', { code: 'xxxxxx', deviceName: 'Nope' });
    assert.equal((await wrong.next('error')).code, 'bad_code');

    const phone = client(`${base}/controller`);
    await phone.open();
    phone.send('pair.hello', { code, deviceName: 'Test <Phone>' });
    const request = await host.next('pair.request');
    assert.equal(request.deviceName, 'Test Phone');
    host.send('pair.decision', { requestId: request.requestId, approve: true });
    const { deviceId, token } = await phone.next('pair.ok');

    host.send('status', { powered: true, screen: '/', game: null });
    assert.equal((await phone.next('status')).powered, true);
    phone.send('input', { action: 'left', pressed: true });
    assert.equal((await host.next('input')).action, 'left');
    phone.socket.close();
    assert.equal((await host.next('input.release')).deviceId, deviceId);

    const again = client(`${base}/controller`);
    await again.open();
    again.send('auth.hello', { deviceId });
    const { nonce } = await again.next('auth.challenge');
    again.send('auth.proof', { proof: proofFor(token, nonce) });
    await again.next('auth.ok');
    again.send('command', { name: 'launch', gameId: 'snake' });
    assert.equal((await host.next('command')).gameId, 'snake');

    host.send('device.revoke', { deviceId });
    assert.equal((await again.next('error')).code, 'unknown_device');
    const revoked = client(`${base}/controller`);
    await revoked.open();
    revoked.send('auth.hello', { deviceId });
    assert.equal((await revoked.next('error')).code, 'unknown_device');
  } finally {
    await bridge.close();
  }
});

test('repeated wrong codes lock the address out', async () => {
  const bridge = await startBridge({ port: 0, host: '127.0.0.1' });
  const base = `ws://127.0.0.1:${bridge.port}`;
  try {
    const host = client(`${base}/host`, { origin: ORIGIN });
    await host.open();
    let last;
    for (let i = 0; i < 11; i++) {
      const phone = client(`${base}/controller`);
      await phone.open();
      phone.send('pair.hello', { code: 'wrong', deviceName: 'x' });
      last = (await phone.next('error')).code;
    }
    assert.equal(last, 'rate_limited');
  } finally {
    await bridge.close();
  }
});
