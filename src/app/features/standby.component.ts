import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { ConsoleService } from '../core/services/console.service';
import { ConsoleViewComponent } from '../shared/console-view.component';

@Component({
  selector: 'pc-standby',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConsoleViewComponent],
  template: `
    @if (console.power() === 'off') {
      <main class="standby">
        <section class="standby-copy">
          <p class="eyebrow">Home entertainment system · Model PC-01</p>
          <h1 class="wordmark">PLAY//CORE</h1>
          <p>Standby. Press the power switch on the unit, or the button here.</p>
          <button type="button" class="key primary" (click)="console.powerOn()" autofocus>Power on</button>
        </section>
        <pc-console-view />
      </main>
    } @else {
      <main class="boot" role="status" aria-label="System starting">
        <div class="boot-towers" aria-hidden="true">@for (h of towers; track $index) { <i [style.--h.%]="h" [style.animation-delay.ms]="$index * 70"></i> }</div>
        <h1 class="wordmark">PLAY//CORE</h1>
        <p class="boot-log"><span>Memory check</span><span>Memory card slot 1</span><span>Disc drive ready</span></p>
        <button type="button" class="key" (click)="console.finishBoot()">Skip</button>
      </main>
    }
  `,
})
export class StandbyComponent {
  readonly console = inject(ConsoleService);
  readonly towers = [34, 62, 46, 88, 58, 72, 40, 96, 66, 50, 80, 38, 70, 52];

  @HostListener('window:keydown.escape') skip(): void {
    if (this.console.power() === 'booting') this.console.finishBoot();
  }
}
