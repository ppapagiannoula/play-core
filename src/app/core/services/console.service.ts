import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { GameManifest } from '../models';
import { SettingsService } from './settings.service';
import { SoundService } from './sound.service';

export type PowerState = 'off' | 'booting' | 'on';
export interface NowPlaying { id: string; title: string; score: number; state: string }
export interface SessionControls { pause(): void; resume(): void; restart(): void; exit(): void }

const POWER_KEY = 'playcore.powered';
export const BOOT_MS = 3200;

@Injectable({ providedIn: 'root' })
export class ConsoleService {
  private readonly settings = inject(SettingsService);
  private readonly sound = inject(SoundService);
  private readonly router = inject(Router);
  private bootTimer = 0;
  readonly power = signal<PowerState>(this.wasOn() ? 'on' : 'off');
  readonly disc = signal<GameManifest | null>(null);
  readonly nowPlaying = signal<NowPlaying | null>(null);
  controls: SessionControls | null = null;

  powerOn(skipBoot = false): void {
    if (this.power() === 'on') return;
    if (skipBoot || this.settings.value().quickBoot || this.settings.reducedMotion()) { this.finishBoot(); return; }
    this.power.set('booting');
    this.sound.play('boot');
    this.bootTimer = window.setTimeout(() => this.finishBoot(), BOOT_MS);
  }

  finishBoot(): void {
    clearTimeout(this.bootTimer);
    this.power.set('on');
    this.remember(true);
  }

  powerOff(): void {
    clearTimeout(this.bootTimer);
    this.power.set('off');
    this.disc.set(null);
    this.nowPlaying.set(null);
    this.remember(false);
    void this.router.navigateByUrl('/');
  }

  eject(): void { this.disc.set(null); }

  attach(controls: SessionControls): () => void {
    this.controls = controls;
    return () => {
      this.controls = null;
      this.nowPlaying.set(null);
    };
  }

  private wasOn(): boolean {
    try { return sessionStorage.getItem(POWER_KEY) === '1'; } catch { return false; }
  }

  private remember(on: boolean): void {
    try { sessionStorage.setItem(POWER_KEY, on ? '1' : '0'); } catch { return; }
  }
}
