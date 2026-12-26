import { Injectable, effect, inject } from '@angular/core';
import { SettingsService } from './settings.service';

export type Cue = 'move' | 'select' | 'boot' | 'disc' | 'trophy';

const MELODY = [57, 64, 69, 72, 76, 72, 69, 64, 53, 60, 65, 69, 72, 69, 65, 60, 55, 62, 67, 71, 74, 71, 67, 62, 52, 59, 64, 67, 71, 67, 64, 59];
const BEAT_MS = 210;
const pitch = (note: number): number => 440 * 2 ** ((note - 69) / 12);

@Injectable({ providedIn: 'root' })
export class SoundService {
  private readonly settings = inject(SettingsService);
  private context?: AudioContext;
  private beat = 0;

  constructor() {
    effect((onCleanup) => {
      const { sound, music } = this.settings.value();
      if (!sound || !music) return;
      const timer = window.setInterval(() => this.playBeat(), BEAT_MS);
      onCleanup(() => clearInterval(timer));
    });
  }

  play(cue: Cue): void {
    this.withAudio((level) => {
      if (cue === 'move') this.tone(880, 0, 0.03, level * 0.6, 'square');
      if (cue === 'select') { this.tone(520, 0, 0.05, level, 'square'); this.tone(780, 0.05, 0.07, level, 'square'); }
      if (cue === 'boot') [98, 147, 220, 330].forEach((f, i) => this.tone(f, i * 0.28, 1.4, level * 1.4, 'sine'));
      if (cue === 'trophy') [660, 880, 1320].forEach((f, i) => this.tone(f, i * 0.09, 0.35, level, 'triangle'));
      if (cue === 'disc') { this.tone(70, 0, 0.5, level * 1.5, 'sawtooth'); this.tone(140, 0.2, 0.6, level, 'triangle'); }
    });
  }

  private playBeat(): void {
    if (document.hidden) return;
    const step = this.beat++ % MELODY.length;
    this.withAudio((level) => {
      this.tone(pitch(MELODY[step]), 0, 0.18, level * 0.35, 'square');
      if (step % 8 === 0) this.tone(pitch(MELODY[step] - 12), 0, 1.5, level * 0.8, 'triangle');
    });
  }

  private withAudio(run: (level: number) => void): void {
    const { sound, volume } = this.settings.value();
    if (!sound || !volume || typeof AudioContext === 'undefined') return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
      run((volume / 100) * 0.05);
    } catch { this.context = undefined; }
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
