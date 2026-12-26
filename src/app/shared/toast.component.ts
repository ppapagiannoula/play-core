import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, signal, untracked } from '@angular/core';
import { InputService } from '../core/services/input.service';
import { SaveService } from '../core/services/save.service';
import { SettingsService } from '../core/services/settings.service';
import { SoundService } from '../core/services/sound.service';
import { trophies } from '../core/trophies';

@Component({
  selector: 'pc-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="status">@if (shown(); as t) { <div class="toast"><span aria-hidden="true">★</span><span><small>{{ t.kind }}</small><b>{{ t.title }}</b></span></div> }</div>`,
})
export class ToastComponent implements OnDestroy {
  private readonly save = inject(SaveService);
  private readonly settings = inject(SettingsService);
  private readonly inputs = inject(InputService);
  private readonly sound = inject(SoundService);
  readonly shown = signal<{ kind: string; title: string } | null>(null);
  private known?: Set<string>;
  private codes = this.inputs.secret();
  private timer = 0;

  constructor() {
    effect(() => {
      const unlocked = trophies(this.save.data()).filter((t) => t.unlocked);
      untracked(() => {
        const fresh = this.known && unlocked.find((t) => !this.known!.has(t.id));
        this.known = new Set(unlocked.map((t) => t.id));
        if (fresh) this.show('Trophy unlocked', fresh.title);
      });
    });
    effect(() => {
      const codes = this.inputs.secret();
      untracked(() => {
        if (codes === this.codes) return;
        this.codes = codes;
        this.settings.update({ secret: true, theme: 'gold' });
        this.show('Secret code accepted', 'Gold system colour');
      });
    });
  }

  ngOnDestroy(): void { clearTimeout(this.timer); }

  private show(kind: string, title: string): void {
    this.shown.set({ kind, title });
    this.sound.play('trophy');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.shown.set(null), 4000);
  }
}
