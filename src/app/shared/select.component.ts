import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { InputService } from '../core/services/input.service';

export interface Option { value: string; label: string }

@Component({
  selector: 'pc-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="select-trigger" aria-haspopup="listbox" [attr.aria-expanded]="open()" [attr.aria-label]="label() + ': ' + current()" (click)="open() ? close() : show()">
      <span>{{ current() }}</span><i aria-hidden="true">▼</i>
    </button>
    @if (open()) {
      <ul class="select-list" role="listbox" [attr.aria-label]="label()">
        @for (option of options(); track option.value) {
          <li><button type="button" role="option" [attr.aria-selected]="option.value === value()" (click)="choose(option.value)">{{ option.label }}</button></li>
        }
      </ul>
    }
  `,
})
export class SelectComponent implements OnDestroy {
  private readonly inputs = inject(InputService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly label = input.required<string>();
  readonly options = input.required<readonly Option[]>();
  readonly value = input.required<string>();
  readonly changed = output<string>();
  readonly open = signal(false);
  readonly current = computed(() => this.options().find((o) => o.value === this.value())?.label ?? '');
  private release?: () => void;

  show(): void {
    this.open.set(true);
    this.release = this.inputs.capture((action, pressed) => {
      if (!pressed) return true;
      if (action === 'back') this.close(true);
      else if (action === 'confirm') (document.activeElement as HTMLElement | null)?.click();
      else if (action !== 'pause') this.step(action === 'up' || action === 'left' ? -1 : 1);
      return true;
    });
    setTimeout(() => this.element.nativeElement.querySelector<HTMLElement>('[aria-selected=true]')?.focus());
  }

  choose(value: string): void {
    this.changed.emit(value);
    this.close(true);
  }

  close(refocus = false): void {
    if (!this.open()) return;
    this.open.set(false);
    this.release?.();
    if (refocus) this.element.nativeElement.querySelector<HTMLElement>('.select-trigger')?.focus();
  }

  @HostListener('document:pointerdown', ['$event']) outside(event: Event): void {
    if (!this.element.nativeElement.contains(event.target as Node)) this.close();
  }

  @HostListener('focusout', ['$event']) blurred(event: FocusEvent): void {
    if (event.relatedTarget && !this.element.nativeElement.contains(event.relatedTarget as Node)) this.close();
  }

  ngOnDestroy(): void { this.release?.(); }

  private step(by: number): void {
    const items = Array.from(this.element.nativeElement.querySelectorAll<HTMLElement>('[role=option]'));
    const index = items.indexOf(document.activeElement as HTMLElement);
    items[(index + by + items.length) % items.length]?.focus();
  }
}
