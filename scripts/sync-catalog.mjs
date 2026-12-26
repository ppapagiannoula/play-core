// Downloads the PlayKovo publisher feed and stores a trimmed snapshot.
// The feed sends no CORS header, so the browser cannot read it directly.
import { writeFile } from 'node:fs/promises';

const FEED = 'https://playkovo.com/api/embed-games?format=json';
const OUT = new URL('../src/assets/catalog/playkovo.json', import.meta.url);

const response = await fetch(FEED, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
const feed = await response.json();
if (!Array.isArray(feed?.games)) throw new Error('Unexpected feed format');

const firstCategory = (value) => {
  const list = Array.isArray(value) ? value : String(value ?? '').match(/[\w -]+/g);
  return String(list?.[0] ?? '').trim();
};
const games = feed.games
  .filter((g) => g && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug) && g.title && g.embedUrl === `https://playkovo.com/embed/${g.slug}`)
  .map((g) => ({
    slug: g.slug,
    title: String(g.title).slice(0, 80),
    genre: firstCategory(g.categories),
    description: String(g.shortDescription ?? '').slice(0, 240),
    controls: String(g.controls ?? '').slice(0, 160),
  }));
if (!games.length) throw new Error('No usable games in the feed; snapshot left unchanged');

await writeFile(OUT, JSON.stringify({ source: FEED, syncedAt: new Date().toISOString(), games }));
console.log(`Saved ${games.length} of ${feed.games.length} games`);
