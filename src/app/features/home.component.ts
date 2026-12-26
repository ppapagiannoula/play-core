import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameManifest } from '../core/models';
import { CatalogService } from '../core/services/catalog.service';
import { SaveService } from '../core/services/save.service';
import { ConsoleViewComponent } from '../shared/console-view.component';
import { CoverComponent } from '../shared/cover.component';

@Component({
  selector: 'pc-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConsoleViewComponent, CoverComponent],
  template: `
    <div class="home">
      <section>
        <p class="eyebrow">System browser</p>
        <h1>{{ last() ? 'Welcome back' : 'No saves yet' }}</h1>
        @if (last(); as game) {
          <a class="resume-card" [routerLink]="['/play', game.id]" [queryParams]="suspended() ? { resume: 1 } : {}">
            <pc-cover [game]="game" />
            <span><small>{{ suspended() ? 'Suspended session' : 'Last played' }}</small><b>{{ game.title }}</b><em>{{ suspended() ? 'Resume' : 'Play again' }}</em></span>
          </a>
        } @else {
          <p>Three games ship with the console. Pick one to create your first record on the memory card.</p>
        }
        <a class="key primary" routerLink="/library">Open game library</a>

        @for (shelf of shelves(); track shelf.title) {
          <h2>{{ shelf.title }}</h2>
          @if (shelf.games.length) {
            <ul class="shelf">
              @for (game of shelf.games; track game.id) {
                <li><a [routerLink]="['/game', game.id]"><pc-cover [game]="game" /><span>{{ game.title }}</span></a></li>
              }
            </ul>
          } @else { <p class="muted">{{ shelf.empty }}</p> }
        }
      </section>
      <pc-console-view />
    </div>
  `,
})
export class HomeComponent {
  private readonly catalog = inject(CatalogService);
  private readonly save = inject(SaveService);
  private resolve(ids: string[]): GameManifest[] {
    return ids.map((id) => this.catalog.find(id)).filter((g): g is GameManifest => !!g);
  }
  readonly recent = computed(() => this.resolve(this.save.data().recent));
  readonly last = computed(() => this.recent()[0]);
  readonly suspended = computed(() => !!this.save.data().records[this.last()?.id ?? '']?.suspend);
  readonly shelves = computed(() => [
    { title: 'Favourites', games: this.resolve(this.save.data().favourites).slice(0, 8), empty: 'Mark a game as favourite and it appears here.' },
    { title: 'Recently played', games: this.recent().slice(0, 6), empty: 'Nothing played yet.' },
  ]);
}
