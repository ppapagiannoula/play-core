import { KeyValueStore } from './save-data';

export const SETTINGS_KEY = 'playcore.settings';

export const THEMES = ['cobalt', 'emerald', 'crimson', 'amber', 'violet', 'gold'] as const;
export const BACKGROUNDS = ['horizon', 'warp', 'cubes'] as const;
export type Background = (typeof BACKGROUNDS)[number];
export type Theme = (typeof THEMES)[number];

export interface Settings {
  theme: Theme;
  screensaver: boolean;
  background: Background;
  music: boolean;
  secret: boolean;
  libraryView: 'shelf' | 'list';
  sound: boolean;
  volume: number;
  scanlines: boolean;
  motion: 'system' | 'reduced' | 'full';
  quickBoot: boolean;
  touchControls: 'auto' | 'on' | 'off';
  remote: boolean;
}

export const DEFAULT_SETTINGS: Settings = { theme: 'cobalt', screensaver: true, background: 'horizon', music: false, secret: false, libraryView: 'shelf', sound: true, volume: 60, scanlines: true, motion: 'system', quickBoot: false, touchControls: 'auto', remote: false };

export function parseSettings(raw: unknown): Settings {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const bool = (key: 'sound' | 'scanlines' | 'quickBoot' | 'remote' | 'screensaver' | 'music' | 'secret') => (typeof v[key] === 'boolean' ? (v[key] as boolean) : DEFAULT_SETTINGS[key]);
  const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => (options.includes(value as T) ? (value as T) : fallback);
  const volume = v['volume'];
  return {
    theme: oneOf(v['theme'], THEMES, 'cobalt'),
    screensaver: bool('screensaver'),
    background: oneOf(v['background'], BACKGROUNDS, 'horizon'),
    music: bool('music'),
    secret: bool('secret'),
    libraryView: oneOf(v['libraryView'], ['shelf', 'list'], 'shelf'),
    sound: bool('sound'),
    scanlines: bool('scanlines'),
    quickBoot: bool('quickBoot'),
    remote: bool('remote'),
    volume: typeof volume === 'number' && Number.isFinite(volume) ? Math.min(100, Math.max(0, Math.round(volume))) : DEFAULT_SETTINGS.volume,
    motion: oneOf(v['motion'], ['system', 'reduced', 'full'], 'system'),
    touchControls: oneOf(v['touchControls'], ['auto', 'on', 'off'], 'auto'),
  };
}

export function loadSettings(store: KeyValueStore | null): Settings {
  try {
    return parseSettings(JSON.parse(store?.getItem(SETTINGS_KEY) ?? '{}'));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
