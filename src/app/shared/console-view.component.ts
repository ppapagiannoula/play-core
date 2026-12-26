import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ConsoleService } from '../core/services/console.service';
import { SettingsService } from '../core/services/settings.service';
import { SoundService } from '../core/services/sound.service';
import type { ConsolePart, ConsoleScene } from '../three/console.scene';

const HINTS: Record<ConsolePart, string> = { power: 'Power switch', eject: 'Eject disc', memory: 'Memory card slots', tray: 'Disc tray' };

/** Hosts the 3D unit and offers the same hardware actions as ordinary buttons. */
@Component({
  selector: 'pc-console-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="hardware">
      <figcaption><span>PC-01 console unit</span><span>{{ hint() }}</span></figcaption>
      <div #stage class="stage" [class.failed]="failed()">
        @if (failed()) { <p class="stage-note">{{ failed() }} Use the buttons below.</p> }
      </div>
      <div class="hardware-keys">
        <button type="button" class="key" (click)="activate('power')"><i class="led" [class.on]="console.power() === 'on'"></i>{{ console.power() === 'off' ? 'Power on' : 'Power off' }}</button>
        <button type="button" class="key" (click)="activate('eject')" [disabled]="!console.disc()">Eject</button>
        @if (console.power() === 'on') {
          <button type="button" class="key" (click)="activate('memory')">Card slot</button>
          <button type="button" class="key" (click)="activate('tray')">{{ console.disc() ? 'Disc info' : 'Choose disc' }}</button>
        }
      </div>
    </figure>
  `,
})
export class ConsoleViewComponent implements OnDestroy {
  readonly console = inject(ConsoleService);
  private readonly settings = inject(SettingsService);
  private readonly sound = inject(SoundService);
  private readonly router = inject(Router);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly scene = signal<ConsoleScene | null>(null);
  readonly failed = signal('');
  readonly hint = signal('Drag to turn');
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.mount());
    effect(() => {
      const state = {
        powered: this.console.power() !== 'off',
        disc: this.console.disc()?.accent ?? null,
        reducedMotion: this.settings.reducedMotion(),
      };
      const scene = this.scene();
      untracked(() => scene?.setState(state));
    });
  }

  activate(part: ConsolePart): void {
    this.sound.play('select');
    if (part === 'power') { if (this.console.power() === 'off') this.console.powerOn(); else this.console.powerOff(); return; }
    if (this.console.power() !== 'on') return;
    const disc = this.console.disc();
    if (part === 'eject') this.console.eject();
    if (part === 'memory') void this.router.navigate(['/memory']);
    if (part === 'tray') void this.router.navigate(disc ? ['/game', disc.id] : ['/library']);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.scene()?.dispose();
  }

  private async mount(): Promise<void> {
    try {
      const { ConsoleScene } = await import('../three/console.scene');
      if (this.destroyed) return;
      this.scene.set(new ConsoleScene(this.stage().nativeElement, {
        activate: (part) => this.activate(part),
        hover: (part) => this.hint.set(part ? HINTS[part] : 'Drag to turn'),
        contextChange: (lost) => this.failed.set(lost ? 'The 3D view was interrupted.' : ''),
      }));
    } catch {
      this.failed.set('3D view unavailable on this device.');
    }
  }
}
