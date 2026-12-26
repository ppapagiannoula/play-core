import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/services/catalog.service';
import { ConsoleService } from '../../core/services/console.service';
import { SettingsService } from '../../core/services/settings.service';
import { SoundService } from '../../core/services/sound.service';
import { CanvasPlayerComponent } from './canvas-player.component';
import { FramePlayerComponent } from './frame-player.component';
import { QuizPlayerComponent } from './quiz-player.component';

const LOAD_MS = 1300;

/** Now-playing screen: loads the disc, then hands over to the matching player. */
@Component({
  selector: 'pc-play',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CanvasPlayerComponent, FramePlayerComponent, QuizPlayerComponent],
  template: `
    @if (game(); as g) {
      <header class="play-head"><span class="eyebrow">Now playing</span><h1>{{ g.title }}</h1></header>
      @if (loadedId() !== g.id) {
        <div class="disc-loader" role="status"><div class="disc" [style.--accent]="g.accent"></div><p>Reading disc</p></div>
      } @else {
        @switch (g.launch.type) {
          @case ('canvas') { <pc-canvas-player [game]="g" [engine]="$any(g.launch).engine" [resume]="!!resume()" /> }
          @case ('quiz') { <pc-quiz-player [game]="g" /> }
          @case ('iframe') { <pc-frame-player [game]="g" [provider]="$any(g.launch).provider" [url]="$any(g.launch).url" /> }
          @default { <p class="notice warn">No loader is installed for this format.</p> }
        }
      }
    } @else if (catalog.status() === 'loading') {
      <p role="status">Reading disc…</p>
    } @else {
      <h1>Title not found</h1><a class="key" routerLink="/library" data-back>Back to library</a>
    }
  `,
})
export class PlayComponent implements OnDestroy {
  readonly catalog = inject(CatalogService);
  private readonly console = inject(ConsoleService);
  private readonly settings = inject(SettingsService);
  private readonly sound = inject(SoundService);
  readonly id = input.required<string>();
  readonly resume = input<string>();
  readonly game = computed(() => this.catalog.find(this.id()));
  readonly loadedId = signal('');
  private timer = 0;

  constructor() {
    effect(() => {
      const game = this.game();
      untracked(() => {
        clearTimeout(this.timer);
        // Destroys the previous player before the next disc loads.
        this.loadedId.set('');
        if (!game) return;
        this.console.disc.set(game);
        this.sound.play('disc');
        this.timer = window.setTimeout(() => this.loadedId.set(game.id), this.settings.reducedMotion() ? 0 : LOAD_MS);
      });
    });
  }

  ngOnDestroy(): void { clearTimeout(this.timer); }
}
