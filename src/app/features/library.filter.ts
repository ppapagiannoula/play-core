import { GameManifest, isInstalled } from '../core/models';

export type LibrarySource = 'all' | 'installed' | 'online' | 'favourites';

export type LibrarySort = 'catalogue' | 'title' | 'recent' | 'played';

export function sortGames(games: readonly GameManifest[], sort: LibrarySort, records: Readonly<Record<string, { plays: number; lastPlayedAt: number }>>): GameManifest[] {
  const list = [...games];
  if (sort === 'title') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'recent') return list.sort((a, b) => (records[b.id]?.lastPlayedAt ?? 0) - (records[a.id]?.lastPlayedAt ?? 0));
  if (sort === 'played') return list.sort((a, b) => (records[b.id]?.plays ?? 0) - (records[a.id]?.plays ?? 0));
  return list;
}

export function filterGames(games: readonly GameManifest[], query: string, source: LibrarySource, genre: string, favourites: readonly string[]): GameManifest[] {
  const q = query.trim().toLowerCase();
  return games.filter((game) =>
    (source === 'all'
      || (source === 'installed' && isInstalled(game))
      || (source === 'online' && !isInstalled(game))
      || (source === 'favourites' && favourites.includes(game.id)))
    && (!genre || game.genre === genre)
    && (!q || `${game.title} ${game.genre}`.toLowerCase().includes(q)),
  );
}
