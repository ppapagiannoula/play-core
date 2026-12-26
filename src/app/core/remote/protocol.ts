import { InputAction } from '../models';

export const PROTOCOL_VERSION = 1;

export interface PairedDevice { deviceId: string; name: string; pairedAt: number; online: boolean }
export type RemoteScreen = 'home' | 'library' | 'trophies' | 'memory' | 'settings' | 'system';

export type RemoteCommand =
  | { name: 'pause' | 'resume' | 'restart' | 'exit' }
  | { name: 'navigate'; screen: RemoteScreen }
  | { name: 'launch'; gameId: string }
  | { name: 'power'; on: boolean };

export type BridgeMessage =
  | { type: 'host.ready'; code: string; codeExpiresAt: number; addresses: string[]; port: number; devices: PairedDevice[] }
  | { type: 'pair.request'; requestId: string; deviceName: string }
  | { type: 'pair.cancel'; requestId: string }
  | { type: 'input'; action: InputAction; pressed: boolean; deviceId: string }
  | { type: 'input.release'; deviceId: string }
  | ({ type: 'command' } & RemoteCommand);

const ACTIONS: readonly string[] = ['up', 'down', 'left', 'right', 'confirm', 'back', 'pause'];
const SCREENS: readonly string[] = ['home', 'library', 'trophies', 'memory', 'settings', 'system'];
const str = (v: unknown): v is string => typeof v === 'string';

export const encodeMessage = (type: string, fields: object = {}): string => JSON.stringify({ ...fields, v: PROTOCOL_VERSION, type });

export function parseBridgeMessage(raw: string): BridgeMessage | null {
  let m: Record<string, unknown>;
  try { m = JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  if (!m || typeof m !== 'object' || m['v'] !== PROTOCOL_VERSION) return null;
  const msg = m as unknown as BridgeMessage;
  switch (msg.type) {
    case 'host.ready':
      return str(msg.code) && Array.isArray(msg.addresses) && Array.isArray(msg.devices) ? msg : null;
    case 'pair.request': return str(msg.requestId) && str(msg.deviceName) ? msg : null;
    case 'pair.cancel': return str(msg.requestId) ? msg : null;
    case 'input': return ACTIONS.includes(msg.action) && typeof msg.pressed === 'boolean' && str(msg.deviceId) ? msg : null;
    case 'input.release': return str(msg.deviceId) ? msg : null;
    case 'command':
      if (msg.name === 'pause' || msg.name === 'resume' || msg.name === 'restart' || msg.name === 'exit') return msg;
      if (msg.name === 'navigate') return SCREENS.includes(msg.screen) ? msg : null;
      if (msg.name === 'launch') return str(msg.gameId) ? msg : null;
      if (msg.name === 'power') return typeof msg.on === 'boolean' ? msg : null;
      return null;
    default: return null;
  }
}
