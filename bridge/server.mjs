import { createServer } from 'node:http';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { createPairing } from './pairing.mjs';
import { VERSION, cleanName, decode, encode, sanitizeControl } from './messages.mjs';

const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const DEFAULT_ORIGINS = ['http://localhost:4200', 'http://127.0.0.1:4200'];

function fileStore(path) {
  let devices = [];
  try { devices = JSON.parse(readFileSync(path, 'utf8')); } catch { /* first run */ }
  return {
    devices: Array.isArray(devices) ? devices : [],
    persist(next) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify(next), { mode: 0o600 });
      chmodSync(path, 0o600);
    },
  };
}

const lanAddresses = () => Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);

export function startBridge({ port = 8787, host = '0.0.0.0', origins = DEFAULT_ORIGINS, store = { devices: [] } } = {}) {
  const pairing = createPairing(store);
  const server = createServer((_req, res) => res.writeHead(404).end());
  const hostSockets = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  const phoneSockets = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
  const phones = new Map(); // socket -> { deviceId?, pending?, nonce?, claim?, count, windowStart }
  const last = { status: null, catalog: null };
  let consoleSocket = null;
  const misses = new Map(); // remote address -> { count, since }
  const lockedOut = (address) => {
    const entry = misses.get(address);
    if (entry && Date.now() - entry.since >= 60_000) misses.delete(address);
    return (misses.get(address)?.count ?? 0) >= 10;
  };
  const miss = (address) => {
    const entry = misses.get(address) ?? { count: 0, since: Date.now() };
    misses.set(address, { ...entry, count: entry.count + 1 });
  };

  const send = (socket, type, fields) => socket?.readyState === 1 && socket.send(encode(type, fields));
  const boundPort = () => server.address()?.port ?? port;

  const announce = () => {
    const { code, expiresAt } = pairing.current();
    const online = new Set([...phones.values()].map((p) => p.deviceId).filter(Boolean));
    send(consoleSocket, 'host.ready', { code, codeExpiresAt: expiresAt, addresses: lanAddresses(), port: boundPort(), devices: pairing.list().map((d) => ({ ...d, online: online.has(d.deviceId) })) });
  };
  let shownExpiry = 0;
  const timer = setInterval(() => {
    const { expiresAt } = pairing.current();
    if (expiresAt !== shownExpiry) { shownExpiry = expiresAt; announce(); }
    for (const socket of [...hostSockets.clients, ...phoneSockets.clients]) {
      if (socket.isAlive === false) { socket.terminate(); continue; }
      socket.isAlive = false;
      socket.ping();
    }
  }, 10_000);

  const watch = (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('error', () => socket.terminate());
  };

  const welcome = (socket, state, deviceId) => {
    state.deviceId = deviceId;
    if (last.catalog) send(socket, 'catalog', last.catalog);
    if (consoleSocket && last.status) send(socket, 'status', last.status);
    if (!consoleSocket) send(socket, 'host.offline');
    announce();
  };

  hostSockets.on('connection', (socket) => {
    watch(socket);
    consoleSocket?.close(4000, 'replaced');
    consoleSocket = socket;
    socket.on('message', (raw) => {
      const m = decode(raw);
      if (socket !== consoleSocket) return;
      if (!m || m.v !== VERSION) return send(socket, 'error', { code: m ? 'bad_version' : 'bad_message' });
      if (m.type === 'host.hello') return announce();
      if (m.type === 'status' || m.type === 'catalog') {
        const { v: _v, type, ...fields } = m;
        last[type] = fields;
        for (const [phone, state] of phones) if (state.deviceId) send(phone, type, fields);
        return;
      }
      if (m.type === 'pair.decision') {
        for (const [phone, state] of phones) {
          if (!state.pending || state.pending.requestId !== m.requestId) continue;
          const { deviceName } = state.pending;
          state.pending = undefined;
          if (m.approve !== true) { send(phone, 'error', { code: 'denied' }); phone.close(); return; }
          const device = pairing.add(deviceName);
          send(phone, 'pair.ok', { deviceId: device.deviceId, token: device.token });
          welcome(phone, state, device.deviceId);
        }
        return;
      }
      if (m.type === 'device.revoke' && pairing.revoke(m.deviceId)) {
        for (const [phone, state] of phones) if (state.deviceId === m.deviceId) { send(phone, 'error', { code: 'unknown_device' }); phone.close(); }
        announce();
      }
    });
    socket.on('close', () => {
      if (socket !== consoleSocket) return;
      consoleSocket = null;
      last.status = null;
      for (const [phone, state] of phones) {
        if (state.pending) { send(phone, 'error', { code: 'host_offline' }); phone.close(); }
        else if (state.deviceId) send(phone, 'host.offline');
      }
    });
    announce();
  });

  phoneSockets.on('connection', (socket, request) => {
    const address = request.socket.remoteAddress;
    watch(socket);
    const state = { count: 0, windowStart: Date.now() };
    phones.set(socket, state);
    const fail = (code) => { send(socket, 'error', { code }); socket.close(); };

    socket.on('message', (raw) => {
      const now = Date.now();
      if (now - state.windowStart >= 1000) { state.windowStart = now; state.count = 0; }
      if (++state.count > 120) return fail('rate_limited');
      const m = decode(raw);
      if (!m) return fail('bad_message');
      if (m.v !== VERSION) return fail('bad_version');

      if (state.deviceId) {
        const control = sanitizeControl(m);
        if (!control) return send(socket, 'error', { code: 'bad_message' });
        if (!consoleSocket) return send(socket, 'host.offline');
        const { type, ...fields } = control;
        return send(consoleSocket, type, { ...fields, deviceId: state.deviceId });
      }
      if (m.type === 'pair.hello' && !state.pending) {
        if (!consoleSocket) return fail('host_offline');
        if (lockedOut(address)) return fail('rate_limited');
        const ok = pairing.redeem(m.code);
        announce();
        if (!ok) { miss(address); return fail('bad_code'); }
        state.pending = { requestId: pairing.nonce(), deviceName: cleanName(m.deviceName) };
        send(socket, 'pair.pending');
        return send(consoleSocket, 'pair.request', state.pending);
      }
      if (m.type === 'auth.hello') {
        if (!pairing.has(m.deviceId)) return fail('unknown_device');
        state.claim = m.deviceId;
        state.nonce = pairing.nonce();
        return send(socket, 'auth.challenge', { nonce: state.nonce });
      }
      if (m.type === 'auth.proof' && state.nonce) {
        const ok = pairing.verify(state.claim, state.nonce, m.proof);
        state.nonce = undefined;
        if (!ok) return fail('bad_proof');
        send(socket, 'auth.ok');
        return welcome(socket, state, state.claim);
      }
      return fail('bad_message');
    });

    socket.on('close', () => {
      phones.delete(socket);
      if (state.pending) send(consoleSocket, 'pair.cancel', { requestId: state.pending.requestId });
      if (state.deviceId) { send(consoleSocket, 'input.release', { deviceId: state.deviceId }); announce(); }
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const path = new URL(request.url ?? '/', 'http://bridge').pathname;
    const origin = request.headers.origin;
    const target = path === '/host' && LOOPBACK.includes(request.socket.remoteAddress) && origins.includes(origin) ? hostSockets
      : path === '/controller' && !origin ? phoneSockets : null;
    if (!target) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    target.handleUpgrade(request, socket, head, (ws) => target.emit('connection', ws, request));
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({
      port: boundPort(),
      close: () => new Promise((done) => {
        clearInterval(timer);
        for (const ws of [...hostSockets.clients, ...phoneSockets.clients]) ws.terminate();
        server.close(done);
      }),
    }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const extra = (process.env.PLAYCORE_ORIGINS ?? '').split(',').filter(Boolean);
  const bridge = await startBridge({
    port: Number(process.env.PLAYCORE_PORT) || 8787,
    origins: [...DEFAULT_ORIGINS, ...extra],
    store: fileStore(join(homedir(), '.playcore', 'devices.json')),
  });
  console.log(`PLAY//CORE Link listening on port ${bridge.port}. Phone address: ${lanAddresses().join(', ') || 'no network found'}`);
}
