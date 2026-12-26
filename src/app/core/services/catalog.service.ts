import { Injectable, computed, signal } from '@angular/core';
import { BUILTIN_GAMES } from '../catalog/builtin';
import { parsePlayKovoSnapshot } from '../catalog/playkovo';
import { UPLOAD_ARCADE_GAMES } from '../catalog/upload-arcade';
import { GameManifest } from '../models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly snapshot = signal<GameManifest[]>([]);
  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly syncedAt = signal('');
  readonly games = computed<readonly GameManifest[]>(() => [...BUILTIN_GAMES, ...UPLOAD_ARCADE_GAMES, ...this.snapshot()]);
  private readonly index = computed(() => new Map(this.games().map((g) => [g.id, g])));

  constructor() { void this.load(); }

  find(id: string): GameManifest | undefined { return this.index().get(id); }

  async load(): Promise<void> {
    this.status.set('loading');
    try {
      const response = await fetch('assets/catalog/playkovo.json', { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const snapshot = parsePlayKovoSnapshot(await response.json());
      this.snapshot.set(snapshot.games);
      this.syncedAt.set(snapshot.syncedAt);
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }
}
