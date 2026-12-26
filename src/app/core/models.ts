export type EngineId = 'snake' | 'pong' | 'breakout' | 'meteor';
export type ProviderId = 'uploadarcade' | 'playkovo';
export type InputAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'pause';

export type LaunchConfig =
  | { type: 'canvas'; engine: EngineId }
  | { type: 'quiz' }
  | { type: 'iframe'; provider: ProviderId; url: string };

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
