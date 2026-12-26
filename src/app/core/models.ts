export type EngineId = 'snake' | 'pong' | 'breakout';
export type ProviderId = 'uploadarcade' | 'playkovo';
export type InputAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'pause';

export type LaunchConfig =
  | { type: 'canvas'; engine: EngineId }
  /** Built in, but questions are fetched from Open Trivia DB at play time. */
  | { type: 'quiz' }
  | { type: 'iframe'; provider: ProviderId; url: string }
  /** Reserved for user-supplied homebrew. No loader ships with the console. */
  | { type: 'emulator'; core: string };

export interface GameManifest {
  id: string;
  title: string;
  genre: string;
  tagline: string;
  description: string;
  controls: string;
  players: string;
  accent: string;
  launch: LaunchConfig;
}

export const isInstalled = (game: GameManifest): boolean => game.launch.type === 'canvas';
