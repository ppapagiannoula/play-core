import { Injectable, inject, signal } from '@angular/core';
import * as save from '../storage/save-data';
import { BROWSER_STORE } from './browser-storage';

@Injectable({ providedIn: 'root' })
export class SaveService {
  private readonly store = inject(BROWSER_STORE);
  private readonly initial = save.loadSave(this.store);
  private writable = this.initial.writable;
  readonly data = signal(this.initial.data);
  readonly warning = signal(this.initial.warning);

  constructor() {
    window.addEventListener('storage', (event) => {
      if (event.key !== save.SAVE_KEY) return;
      const next = save.loadSave(this.store);
      this.data.set(next.data);
      this.writable = next.writable;
    });
  }

  best(id: string): number { return this.data().records[id]?.best ?? 0; }
  isFavourite(id: string): boolean { return this.data().favourites.includes(id); }

  play(id: string): void { this.commit(save.recordPlay(this.data(), id, Date.now())); }
  addTime(id: string, seconds: number): void { this.commit(save.recordTime(this.data(), id, seconds)); }
  score(id: string, score: number): void { this.commit(save.recordScore(this.data(), id, score)); }
  suspend(id: string, snapshot: { score: number; state: object } | undefined): void {
    this.commit(save.setSuspend(this.data(), id, snapshot && { ...snapshot, savedAt: Date.now() }));
  }
  toggleFavourite(id: string): void { this.commit(save.toggleFavourite(this.data(), id)); }
  delete(id: string): void { this.commit(save.deleteRecord(this.data(), id)); }
  format(): void { this.commit(save.emptySave()); }

  export(): string { return JSON.stringify(this.data(), null, 2); }
  import(text: string): boolean {
    let parsed: save.SaveData | null = null;
    try { parsed = save.parseSave(JSON.parse(text)); } catch { return false; }
    if (parsed) this.commit(parsed);
    return !!parsed;
  }

  bytesUsed(): number { return new Blob([JSON.stringify(this.data())]).size; }

  private commit(next: save.SaveData): void {
    if (next === this.data()) return;
    this.data.set(next);
    if (!this.writable || !this.store) return;
    try {
      this.store.setItem(save.SAVE_KEY, JSON.stringify(next));
      this.warning.set('');
    } catch {
      this.warning.set('The memory card could not be written. Browser storage may be full.');
    }
  }
}
