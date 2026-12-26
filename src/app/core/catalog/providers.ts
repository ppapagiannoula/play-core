import { GameManifest, ProviderId } from '../models';

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  origin: string;
  infoUrl: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  uploadarcade: { id: 'uploadarcade', name: 'Upload Arcade', origin: 'https://www.uploadarcade.com', infoUrl: 'https://www.uploadarcade.com/embeddable-games' },
  playkovo: { id: 'playkovo', name: 'PlayKovo', origin: 'https://playkovo.com', infoUrl: 'https://catalog.playkovo.com/' },
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isSlug = (value: unknown): value is string => typeof value === 'string' && value.length <= 80 && SLUG.test(value);

/** Only `<provider origin>/embed/<slug>` may ever reach an iframe. */
export function isAllowedEmbedUrl(url: string, provider: ProviderId): boolean {
  const prefix = `${PROVIDERS[provider].origin}/embed/`;
  return url.startsWith(prefix) && isSlug(url.slice(prefix.length));
}

export const embedUrl = (provider: ProviderId, slug: string): string => `${PROVIDERS[provider].origin}/embed/${slug}`;

export function externalManifest(provider: ProviderId, slug: string, title: string, genre: string, description: string, controls: string): GameManifest {
  return {
    id: `${provider === 'playkovo' ? 'pk' : 'ua'}-${slug}`,
    title,
    genre,
    tagline: `Hosted by ${PROVIDERS[provider].name}`,
    description,
    controls,
    players: 'Set by host',
    accent: provider === 'playkovo' ? '#5f7fb8' : '#7d93a8',
    launch: { type: 'iframe', provider, url: embedUrl(provider, slug) },
  };
}
