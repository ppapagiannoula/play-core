import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ConsoleService } from '../core/services/console.service';
import { SettingsService } from '../core/services/settings.service';
import type { AmbienceScene } from '../three/ambience.scene';

@Component({
  selector: 'pc-ambience',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #stage class="ambience" aria-hidden="true"></div>`,
})
export class AmbienceComponent implements OnDestroy {
  private readonly console = inject(ConsoleService);
  private readonly settings = inject(SettingsService);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly scene = signal<AmbienceScene | null>(null);
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.mount());
    effect(() => {
      const { background } = this.settings.value();
      const running = !this.settings.reducedMotion() && !this.console.nowPlaying();
      const scene = this.scene();
      untracked(() => queueMicrotask(() => scene?.setState({ colour: getComputedStyle(document.documentElement).getPropertyValue('--accent-hi').trim(), background, running })));
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.scene()?.dispose();
  }

  private async mount(): Promise<void> {
    try {
      const { AmbienceScene } = await import('../three/ambience.scene');
      if (!this.destroyed) this.scene.set(new AmbienceScene(this.stage().nativeElement));
    } catch {
      this.scene.set(null);
    }
  }
}
