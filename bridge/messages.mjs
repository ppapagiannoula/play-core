export const VERSION = 1;
const ACTIONS = ['up', 'down', 'left', 'right', 'confirm', 'back', 'pause'];
const SCREENS = ['home', 'library', 'memory', 'settings', 'system'];
const SIMPLE_COMMANDS = ['pause', 'resume', 'restart', 'exit'];

export function decode(raw) {
  try {
    const message = JSON.parse(String(raw));
    return message && typeof message === 'object' && typeof message.type === 'string' ? message : null;
  } catch {
    return null;
  }
}

export const encode = (type, fields = {}) => JSON.stringify({ ...fields, v: VERSION, type });

/** Rebuilds an authenticated phone message from allowed fields only, or returns null. */
export function sanitizeControl(m) {
  if (m.type === 'input') {
    return ACTIONS.includes(m.action) && typeof m.pressed === 'boolean' ? { type: 'input', action: m.action, pressed: m.pressed } : null;
  }
  if (m.type !== 'command') return null;
  if (SIMPLE_COMMANDS.includes(m.name)) return { type: 'command', name: m.name };
  if (m.name === 'navigate' && SCREENS.includes(m.screen)) return { type: 'command', name: 'navigate', screen: m.screen };
  if (m.name === 'launch' && typeof m.gameId === 'string' && /^[a-z0-9-]{1,90}$/.test(m.gameId)) return { type: 'command', name: 'launch', gameId: m.gameId };
  if (m.name === 'power' && typeof m.on === 'boolean') return { type: 'command', name: 'power', on: m.on };
  return null;
}

export const cleanName = (value) => (typeof value === 'string' ? value.replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 40) : '') || 'Unnamed phone';
