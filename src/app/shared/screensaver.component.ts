import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, signal, untracked } from '@angular/core';
import { ConsoleService } from '../core/services/console.service';
import { InputService } from '../core/services/input.service';
import { SettingsService } from '../core/services/settings.service';

const IDLE_MS = 90_000;
const WAKE_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

@Component({
  selector: 'pc-screensaver',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (active()) { <div class="screensaver" aria-hidden="true"><span><b>PLAY//CORE</b></span></div> }`,
})
export class ScreensaverComponent implements OnDestroy {
  private readonly console = inject(ConsoleService);
  private readonly settings = inject(SettingsService);
  private readonly inputs = inject(InputService);
  readonly active = signal(false);
  private timer = 0;

  constructor() {
    for (const type of WAKE_EVENTS) window.addEventListener(type, this.wake, { capture: true, passive: false });
    effect(() => {
      this.inputs.activity();
      this.settings.value();
      this.console.nowPlaying();
      untracked(() => this.arm());
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    for (const type of WAKE_EVENTS) window.removeEventListener(type, this.wake, { capture: true });
  }

  private wake = (event: Event): void => {
    if (this.active() && event.type === 'keydown') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    this.arm();
  };

  private arm(): void {
    clearTimeout(this.timer);
    this.active.set(false);
    if (!this.settings.value().screensaver || this.settings.reducedMotion() || this.console.nowPlaying()) return;
    this.timer = window.setTimeout(() => this.active.set(true), IDLE_MS);
  }
}
