import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/services/catalog.service';
import { ConsoleService } from '../../core/services/console.service';
import { SaveService } from '../../core/services/save.service';
import { SettingsService } from '../../core/services/settings.service';
import { SoundService } from '../../core/services/sound.service';
import { CanvasPlayerComponent } from './canvas-player.component';
import { FramePlayerComponent } from './frame-player.component';
import { QuizPlayerComponent } from './quiz-player.component';

const LOAD_MS = 1300;

@Component({
  selector: 'pc-play',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CanvasPlayerComponent, FramePlayerComponent, QuizPlayerComponent],
  template: `
    @if (game(); as g) {
      <header class="play-head"><span class="eyebrow">Now playing</span><h1>{{ g.title }}</h1></header>
      @if (loadedId() !== g.id) {
        <div class="disc-loader" role="status"><div class="disc" [style.--cover]="g.accent"></div><p>Reading disc</p></div>
      } @else {
        @switch (g.launch.type) {
          @case ('canvas') { <pc-canvas-player [game]="g" [engine]="$any(g.launch).engine" [resume]="!!resume()" /> }
          @case ('quiz') { <pc-quiz-player [game]="g" /> }
          @case ('iframe') { <pc-frame-player [game]="g" [provider]="$any(g.launch).provider" [url]="$any(g.launch).url" /> }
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
  private readonly save = inject(SaveService);
  private timer = 0;
  private seconds = 0;
  private readonly clock = window.setInterval(() => { if (this.loadedId() && !document.hidden) this.seconds++; }, 1000);

  constructor() {
    window.addEventListener('pagehide', this.flush);
    effect(() => {
      const game = this.game();
      untracked(() => {
        clearTimeout(this.timer);
        this.flush();
        this.loadedId.set('');
        if (!game) return;
        this.console.disc.set(game);
        this.sound.play('disc');
        this.timer = window.setTimeout(() => this.loadedId.set(game.id), this.settings.reducedMotion() ? 0 : LOAD_MS);
      });
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    clearInterval(this.clock);
    window.removeEventListener('pagehide', this.flush);
    this.flush();
  }

  private flush = (): void => {
    const id = this.loadedId();
    if (id && this.seconds) this.save.addTime(id, this.seconds);
    this.seconds = 0;
  };
}
