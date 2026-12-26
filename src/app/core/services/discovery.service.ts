import { Injectable, signal } from '@angular/core';
import { Find, PARSERS, Question, SOURCES, SourceId, TRIVIA_ENDPOINT, TriviaError, parseTrivia } from '../discovery/parsers';

export interface SourceState { status: 'idle' | 'loading' | 'ready' | 'error'; items: Find[]; error: string }

const IDLE: SourceState = { status: 'idle', items: [], error: '' };

@Injectable({ providedIn: 'root' })
export class DiscoveryService {
  /** Cached for the session, which keeps well inside each provider's rate limit. */
  readonly sources = signal<Record<SourceId, SourceState>>({ freetogame: IDLE, gamerpower: IDLE, cheapshark: IDLE });

  async load(id: SourceId, force = false): Promise<void> {
    const current = this.sources()[id].status;
    if (current === 'loading' || (current === 'ready' && !force)) return;
    this.set(id, { status: 'loading', items: [], error: '' });
    try {
      const items = PARSERS[id](await this.json(SOURCES[id].endpoint));
      this.set(id, { status: 'ready', items, error: '' });
    } catch {
      const error = navigator.onLine ? `${SOURCES[id].name} could not be reached or sent an unexpected reply.` : 'You are offline.';
      this.set(id, { status: 'error', items: [], error });
    }
  }

  async trivia(): Promise<Question[]> {
    let payload: unknown;
    try {
      payload = await this.json(TRIVIA_ENDPOINT);
    } catch (error) {
      if (error instanceof Error && error.message === 'HTTP 429') return parseTrivia({ response_code: 5 });
      throw new TriviaError(navigator.onLine ? 'Open Trivia DB could not be reached.' : 'You are offline. Trivia needs a connection.');
    }
    return parseTrivia(payload);
  }

  private async json(url: string): Promise<unknown> {
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  private set(id: SourceId, state: SourceState): void {
    this.sources.update((all) => ({ ...all, [id]: state }));
  }
}
