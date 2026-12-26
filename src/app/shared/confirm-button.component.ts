import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/** Destructive actions need a second press. */
@Component({
  selector: 'pc-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="key" [class.danger]="armed()" (click)="press()" (blur)="armed.set(false)">{{ armed() ? 'Press again to confirm' : label() }}</button>`,
})
export class ConfirmButtonComponent {
  readonly label = input.required<string>();
  readonly confirmed = output<void>();
  readonly armed = signal(false);

  press(): void {
    if (!this.armed()) { this.armed.set(true); return; }
    this.armed.set(false);
    this.confirmed.emit();
  }
}
