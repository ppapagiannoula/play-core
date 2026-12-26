import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SaveService } from '../core/services/save.service';
import { TiltDirective } from '../shared/tilt.directive';
import { duration, totalSeconds, trophies } from '../core/trophies';

@Component({
  selector: 'pc-trophies',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TiltDirective],
  template: `
    <p class="eyebrow">Trophy room</p>
    <h1>{{ unlocked() }} <small>of {{ list().length }} unlocked · {{ total() }} played</small></h1>
    <ul class="trophies">
      @for (t of list(); track t.id) {
        <li class="panel" pcTilt [class.unlocked]="t.unlocked">
          <span class="medal" aria-hidden="true">{{ t.unlocked ? '★' : '?' }}</span>
          <b>{{ t.title }}</b>
          <small>{{ t.detail }} · {{ t.value }}/{{ t.goal }}</small>
          <progress [value]="t.value" [max]="t.goal" [attr.aria-label]="t.title + ' progress'"></progress>
        </li>
      }
    </ul>
  `,
})
export class TrophiesComponent {
  private readonly save = inject(SaveService);
  readonly list = computed(() => trophies(this.save.data()));
  readonly unlocked = computed(() => this.list().filter((t) => t.unlocked).length);
  readonly total = computed(() => duration(totalSeconds(this.save.data())));
}
