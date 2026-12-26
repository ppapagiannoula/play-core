import { Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';

export type Cue = 'move' | 'select' | 'boot' | 'disc';

/** Synthesised interface sounds; no sampled assets. */
@Injectable({ providedIn: 'root' })
export class SoundService {
  private readonly settings = inject(SettingsService);
  private context?: AudioContext;

  play(cue: Cue): void {
    const { sound, volume } = this.settings.value();
    if (!sound || !volume || typeof AudioContext === 'undefined') return;
    // Browsers only allow audio after the first user gesture.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
      const level = (volume / 100) * 0.05;
      if (cue === 'move') this.tone(880, 0, 0.03, level * 0.6, 'square');
      if (cue === 'select') { this.tone(520, 0, 0.05, level, 'square'); this.tone(780, 0.05, 0.07, level, 'square'); }
      if (cue === 'boot') [98, 147, 220, 330].forEach((f, i) => this.tone(f, i * 0.28, 1.4, level * 1.4, 'sine'));
      if (cue === 'disc') { this.tone(70, 0, 0.5, level * 1.5, 'sawtooth'); this.tone(140, 0.2, 0.6, level, 'triangle'); }
    } catch { /* audio is optional */ }
  }

  private tone(frequency: number, delay: number, length: number, level: number, type: OscillatorType): void {
    const context = this.context!;
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }
}
