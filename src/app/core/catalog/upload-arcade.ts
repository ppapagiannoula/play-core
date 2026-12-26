import { GameManifest } from '../models';
import { externalManifest } from './providers';

/** Checked against uploadarcade.com/embeddable-games on 2026-12-26. */
const ROWS: ReadonlyArray<readonly [slug: string, title: string, genre: string, description: string]> = [
  ["orbit-brake", "Orbit Brake", "Arcade", "One-button gravity game. Hold to thrust, release to fall."],
  ["parcel-panic", "Parcel Panic", "Puzzle", "Sort the belt before it overflows."],
  ["lantern-lines", "Lantern Lines", "Puzzle", "Connect every pair without crossing."],
  ["cloud-courier", "Cloud Courier", "Arcade", "One button. Keep the courier airborne."],
  ["pocket-reactor", "Pocket Reactor", "Strategy", "Balance the grid before it melts down."],
  ["signal-garden", "Signal Garden", "Memory", "Watch the colours, repeat the pattern."],
  ["codebreaker", "Codebreaker", "Puzzle", "Crack the hidden colour code."],
  ["slide-fifteen", "Slide Fifteen", "Puzzle", "Slide the tiles back into order."],
  ["color-relay", "Color Relay", "Arcade", "Match the gate, switch in time."],
  ["flip-pairs", "Flip Pairs", "Memory", "Flip two cards. Remember where the pairs hide."],
  ["higher-or-lower", "Higher or Lower", "Card", "Call the next card. Keep the streak alive."],
  ["lamp-grid", "Lamp Grid", "Puzzle", "Every press flips its neighbours. Switch them all off."],
  ["tiny-turrets", "Tiny Turrets", "Strategy", "Place turrets, hold the lane."],
];

export const UPLOAD_ARCADE_GAMES: readonly GameManifest[] = ROWS.map(([slug, title, genre, description]) =>
  externalManifest('uploadarcade', slug, title, genre, description, 'Mouse, keyboard or touch'),
);
