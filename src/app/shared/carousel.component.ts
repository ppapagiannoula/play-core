import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameManifest } from '../core/models';
import { CoverComponent } from './cover.component';

@Component({
  selector: 'pc-carousel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CoverComponent],
  template: `
    <div class="carousel">
      <button type="button" class="key" aria-label="Previous disc" (click)="turn(-1)">◀</button>
      <div class="ring-view">
        <ul class="ring">
          @for (game of games(); track game.id; let i = $index) {
            <li [class.front]="i === front()" [style.transform]="place(i)">
              <a [routerLink]="['/game', game.id]" (focus)="show(i)"><pc-cover [game]="game" /><span>{{ game.title }}</span></a>
            </li>
          }
        </ul>
      </div>
      <button type="button" class="key" aria-label="Next disc" (click)="turn(1)">▶</button>
    </div>
  `,
})
export class CarouselComponent {
  readonly games = input.required<readonly GameManifest[]>();
  readonly position = signal(0);
  readonly front = computed(() => this.wrap(this.position()));

  turn(by: number): void { this.position.update((p) => p + by); }

  show(index: number): void { this.turn(this.offset(index)); }

  place(index: number): string {
    const offset = this.offset(index);
    return `translateX(${offset * 92}px) translateZ(${-Math.abs(offset) * 110}px) rotateY(${-Math.sign(offset) * 42}deg)`;
  }

  private offset(index: number): number {
    const count = this.games().length;
    const delta = this.wrap(index - this.front());
    return delta > count / 2 ? delta - count : delta;
  }

  private wrap(value: number): number {
    const count = this.games().length;
    return ((value % count) + count) % count;
  }
}
