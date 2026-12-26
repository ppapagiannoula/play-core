import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { DEFAULT_SETTINGS, SETTINGS_KEY, Settings, loadSettings } from '../storage/settings';
import { BROWSER_STORE } from './browser-storage';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly store = inject(BROWSER_STORE);
  private readonly motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly systemReduced = signal(this.motionQuery.matches);
  readonly value = signal<Settings>(loadSettings(this.store));
  readonly reducedMotion = computed(() => this.value().motion === 'reduced' || (this.value().motion === 'system' && this.systemReduced()));

  constructor() {
    this.motionQuery.addEventListener('change', (e) => this.systemReduced.set(e.matches));
    effect(() => {
      document.documentElement.classList.toggle('reduced-motion', this.reducedMotion());
      document.documentElement.classList.toggle('scanlines', this.value().scanlines);
      document.documentElement.dataset['theme'] = this.value().theme;
    });
  }

  update(patch: Partial<Settings>): void {
    this.value.update((current) => ({ ...current, ...patch }));
    try { this.store?.setItem(SETTINGS_KEY, JSON.stringify(this.value())); } catch { /* settings still apply for this session */ }
  }

  reset(): void { this.update({ ...DEFAULT_SETTINGS }); }
}
