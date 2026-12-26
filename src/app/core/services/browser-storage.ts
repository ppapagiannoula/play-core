import { InjectionToken } from '@angular/core';
import { KeyValueStore } from '../storage/save-data';

export const BROWSER_STORE = new InjectionToken<KeyValueStore | null>('BROWSER_STORE', {
  providedIn: 'root',
  factory: () => {
    try {
      const probe = 'playcore.probe';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    } catch {
      return null;
    }
  },
});
