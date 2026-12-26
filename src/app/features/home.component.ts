import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { GameManifest, isInstalled } from '../core/models';
import { CatalogService } from '../core/services/catalog.service';
import { SaveService } from '../core/services/save.service';
import { duration, totalSeconds, trophies } from '../core/trophies';
import { pickRandom } from '../core/random';
import { CarouselComponent } from '../shared/carousel.component';
import { TiltDirective } from '../shared/tilt.directive';
import { ConsoleViewComponent } from '../shared/console-view.component';
import { CoverComponent } from '../shared/cover.component';

@Component({
  selector: 'pc-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConsoleViewComponent, CoverComponent, CarouselComponent, TiltDirective],
  template: `
    <div class="home">
      <section>
        <p class="eyebrow">System browser</p>
        <h1>{{ last() ? 'Welcome back' : 'No saves yet' }}</h1>
        @if (last(); as game) {
          <a class="resume-card panel" pcTilt [routerLink]="['/play', game.id]" [queryParams]="suspended() ? { resume: 1 } : {}">
            <pc-cover [game]="game" />
            <span><small>{{ suspended() ? 'Suspended session' : 'Last played' }}</small><b>{{ game.title }}</b><em>{{ suspended() ? 'Resume' : 'Play again' }}</em></span>
          </a>
        } @else {
          <p>Pick a disc to create your first record on the memory card.</p>
        }
        <div class="actions">
          <a class="key primary" routerLink="/library">Open game library</a>
          <button type="button" class="key" (click)="surprise()">Surprise me</button>
        </div>
        <div class="stats">
          <a class="panel" pcTilt routerLink="/trophies"><b>{{ unlocked() }}</b>Trophies</a>
          <a class="panel" pcTilt routerLink="/memory"><b>{{ saves() }}</b>Saves</a>
          <a class="panel" pcTilt routerLink="/trophies"><b>{{ playTime() }}</b>Play time</a>
        </div>

        <h2>Disc carousel</h2>
        <pc-carousel [games]="installed()" />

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
  private readonly router = inject(Router);
  readonly installed = computed(() => this.catalog.games().filter(isInstalled));
  readonly unlocked = computed(() => trophies(this.save.data()).filter((t) => t.unlocked).length);
  readonly saves = computed(() => Object.keys(this.save.data().records).length);
  readonly playTime = computed(() => duration(totalSeconds(this.save.data())));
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

  surprise(): void { void this.router.navigate(['/game', pickRandom(this.installed()).id]); }
}
