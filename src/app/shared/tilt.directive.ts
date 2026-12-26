import { Directive, ElementRef, inject } from '@angular/core';
import { SettingsService } from '../core/services/settings.service';

const MAX = 9;

@Directive({
  selector: '[pcTilt]',
  host: { class: 'tilt', '(pointermove)': 'move($event)', '(pointerleave)': 'reset()' },
})
export class TiltDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly settings = inject(SettingsService);

  move(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || this.settings.reducedMotion()) return;
    const box = this.element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    this.element.style.setProperty('--ry', `${x * MAX}deg`);
    this.element.style.setProperty('--rx', `${-y * MAX}deg`);
    this.element.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
    this.element.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
  }

  reset(): void {
    for (const name of ['--rx', '--ry', '--gx', '--gy']) this.element.style.removeProperty(name);
  }
}
