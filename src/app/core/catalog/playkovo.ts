import { GameManifest } from '../models';
import { externalManifest, isSlug } from './providers';

export interface PlayKovoSnapshot {
  syncedAt: string;
  games: GameManifest[];
}

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Validates the trimmed snapshot written by scripts/sync-catalog.mjs.
 * Rows that fail validation are dropped; a malformed envelope throws.
 */
export function parsePlayKovoSnapshot(payload: unknown): PlayKovoSnapshot {
  if (!isRecord(payload) || !Array.isArray(payload['games'])) throw new Error('Unexpected catalogue format');
  const seen = new Set<string>();
  const games: GameManifest[] = [];
  for (const row of payload['games'] as unknown[]) {
    if (!isRecord(row)) continue;
    const slug = row['slug'];
    const title = text(row['title'], 80);
    if (!isSlug(slug) || !title || seen.has(slug)) continue;
    seen.add(slug);
    const genre = text(row['genre'], 24) || 'Web';
    games.push(externalManifest('playkovo', slug, title, genre.charAt(0).toUpperCase() + genre.slice(1), text(row['description'], 400), text(row['controls'], 200) || 'See in-game instructions'));
  }
  return { syncedAt: text(payload['syncedAt'], 40), games };
}
