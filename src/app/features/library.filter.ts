import { GameManifest, isInstalled } from '../core/models';

export type LibrarySource = 'all' | 'installed' | 'online' | 'favourites';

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
