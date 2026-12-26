import { SaveData } from './storage/save-data';

export interface Trophy { id: string; title: string; detail: string; value: number; goal: number; unlocked: boolean }

type Rule = [id: string, title: string, detail: string, goal: number, value: (data: SaveData) => number];

const records = (data: SaveData) => Object.values(data.records);
const sum = (data: SaveData, key: 'plays' | 'seconds'): number => records(data).reduce((total, r) => total + r[key], 0);
const best = (id: string) => (data: SaveData) => data.records[id]?.best ?? 0;

const RULES: Rule[] = [
  ['first-boot', 'First Spin', 'Play any disc', 1, (d) => sum(d, 'plays')],
  ['explorer', 'Explorer', 'Play five different titles', 5, (d) => records(d).filter((r) => r.plays).length],
  ['collector', 'Collector', 'Mark three favourites', 3, (d) => d.favourites.length],
  ['regular', 'Regular', 'Start 25 games', 25, (d) => sum(d, 'plays')],
  ['marathon', 'Marathon', 'Play for 30 minutes', 30, (d) => Math.floor(totalSeconds(d) / 60)],
  ['snake', 'Long Tail', 'Score 100 in Snake 2000', 100, best('snake')],
  ['pong', 'Club Champion', 'Take 11 points in Pong Club', 11, best('pong')],
  ['breakout', 'Demolition', 'Score 250 in Block Breaker', 250, best('breakout')],
  ['meteor', 'Storm Pilot', 'Score 300 in Meteor Run', 300, best('meteor')],
  ['trivia', 'Disc Brain', 'Score 80 in Trivia Disc', 80, best('trivia')],
];

export const totalSeconds = (data: SaveData): number => sum(data, 'seconds');

export const trophies = (data: SaveData): Trophy[] =>
  RULES.map(([id, title, detail, goal, value]) => {
    const current = value(data);
    return { id, title, detail, goal, value: Math.min(goal, current), unlocked: current >= goal };
  });

export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
