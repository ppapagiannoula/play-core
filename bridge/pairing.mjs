import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const CODE_TTL_MS = 5 * 60_000;
export const MAX_CODE_FAILURES = 5;

export const proofFor = (token, nonce) => createHmac('sha256', Buffer.from(token, 'hex')).update(nonce).digest('hex');

/** Pairing codes and paired-device credentials. `persist` is called whenever devices change. */
export function createPairing({ devices = [], persist = () => {}, now = Date.now } = {}) {
  const paired = new Map(devices.map((d) => [d.deviceId, d]));
  let code = '';
  let expiresAt = 0;
  let failures = 0;

  const rotate = () => {
    code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    expiresAt = now() + CODE_TTL_MS;
    failures = 0;
  };
  const current = () => {
    if (now() >= expiresAt) rotate();
    return { code, expiresAt };
  };
  const save = () => persist([...paired.values()]);
  rotate();

  return {
    current,
    /** True once for the live code. Wrong guesses eventually rotate it. */
    redeem(candidate) {
      if (now() >= expiresAt) { rotate(); return false; }
      if (candidate !== code) {
        if (++failures >= MAX_CODE_FAILURES) rotate();
        return false;
      }
      rotate();
      return true;
    },
    add(deviceName) {
      const device = { deviceId: randomBytes(8).toString('hex'), token: randomBytes(32).toString('hex'), name: deviceName, pairedAt: now() };
      paired.set(device.deviceId, device);
      save();
      return device;
    },
    nonce: () => randomBytes(16).toString('hex'),
    has: (deviceId) => paired.has(deviceId),
    verify(deviceId, nonce, proof) {
      const device = paired.get(deviceId);
      if (!device || typeof proof !== 'string') return false;
      const expected = Buffer.from(proofFor(device.token, nonce));
      const given = Buffer.from(proof);
      return expected.length === given.length && timingSafeEqual(expected, given);
    },
    revoke(deviceId) {
      const removed = paired.delete(deviceId);
      if (removed) save();
      return removed;
    },
    list: () => [...paired.values()].map(({ deviceId, name, pairedAt }) => ({ deviceId, name, pairedAt })),
  };
}
