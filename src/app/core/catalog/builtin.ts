import { GameManifest } from '../models';

export const BUILTIN_GAMES: readonly GameManifest[] = [
  { id: 'snake', title: 'Snake 2000', genre: 'Arcade', tagline: 'Grow. Turn. Survive.', players: '1 player', controls: 'Arrows / WASD', accent: '#8fb06a', launch: { type: 'canvas', engine: 'snake' },
    description: 'Eat the signal dots and grow. The pace rises as you do. Hit a wall or your own tail and the run is over.' },
  { id: 'pong', title: 'Pong Club', genre: 'Sports', tagline: 'First to eleven.', players: '1 player vs CPU', controls: 'Up / Down or W / S', accent: '#6f9fd0', launch: { type: 'canvas', engine: 'pong' },
    description: 'A table tennis duel against the system. Hit with the edge of the paddle to steepen the return.' },
  { id: 'breakout', title: 'Block Breaker', genre: 'Arcade', tagline: 'Clear the field.', players: '1 player', controls: 'Left / Right or A / D', accent: '#c98f5c', launch: { type: 'canvas', engine: 'breakout' },
    description: 'Three lives, fifty blocks. Each cleared wave serves a faster ball.' },
  { id: 'meteor', title: 'Meteor Run', genre: 'Action', tagline: 'Dodge the rocks. Grab the cores.', players: '1 player', controls: 'Arrows / WASD', accent: '#d9667e', launch: { type: 'canvas', engine: 'meteor' },
    description: 'Pilot a survey ship through a meteor storm. Collect energy cores for points; three hits and the run is over.' },
  { id: 'trivia', title: 'Trivia Disc', genre: 'Quiz', tagline: 'Ten questions about video games.', players: '1 player', controls: 'Arrows and Enter, or tap', accent: '#9a82c4', launch: { type: 'quiz' },
    description: 'Ten multiple-choice questions fetched from Open Trivia DB. Needs a network connection. Questions are licensed CC BY-SA 4.0.' },
];
