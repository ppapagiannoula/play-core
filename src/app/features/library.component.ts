import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PROVIDERS } from '../core/catalog/providers';
import { GameManifest, isInstalled } from '../core/models';
import { CatalogService } from '../core/services/catalog.service';
import { SaveService } from '../core/services/save.service';
import { CoverComponent } from '../shared/cover.component';
import { pickRandom } from '../core/random';
import { Option, SelectComponent } from '../shared/select.component';
import { TiltDirective } from '../shared/tilt.directive';
import { SettingsService } from '../core/services/settings.service';
import { filterGames, LibrarySort, LibrarySource, sortGames } from './library.filter';

const PAGE = 40;

@Component({
  selector: 'pc-library',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CoverComponent, SelectComponent, TiltDirective],
  template: `
    <p class="eyebrow">Game library</p>
    <h1>{{ results().length }} <small>of {{ catalog.games().length }} titles</small></h1>

    <div class="toolbar">
      <input type="search" aria-label="Search games" placeholder="Search title or genre" [value]="query()" (input)="query.set($any($event.target).value); limit.set(page)" />
      <div class="segmented" role="group" aria-label="Source">
        @for (option of sources; track option.id) {
          <button type="button" [attr.aria-pressed]="source() === option.id" (click)="source.set(option.id); limit.set(page)">{{ option.label }}</button>
        }
      </div>
      <div class="field">Genre
        <pc-select label="Genre" [options]="genres()" [value]="genre()" (changed)="genre.set($event); limit.set(page)" />
      </div>
      <div class="field">Sort
        <pc-select label="Sort" [options]="sorts" [value]="sort()" (changed)="order($event)" />
      </div>
      <div class="segmented" role="group" aria-label="View">
        <button type="button" [attr.aria-pressed]="view() === 'shelf'" (click)="settings.update({ libraryView: 'shelf' })">Shelf</button>
        <button type="button" [attr.aria-pressed]="view() === 'list'" (click)="settings.update({ libraryView: 'list' })">List</button>
      </div>
      <button type="button" class="key" (click)="surprise()" [disabled]="!results().length">Surprise me</button>
    </div>

    @if (catalog.status() === 'loading') { <p class="notice" role="status">Reading the network catalogue…</p> }
    @if (catalog.status() === 'error') {
      <p class="notice warn" role="alert">The PlayKovo snapshot could not be loaded. Installed and Upload Arcade titles are still listed. <button type="button" class="key" (click)="catalog.load()">Retry</button></p>
    }

    <ul class="rows" [class.grid]="view() === 'shelf'">
      @for (game of visible(); track game.id) {
        <li pcTilt>
          <a [routerLink]="['/game', game.id]">
            <pc-cover [game]="game" />
            <span class="row-title"><b>{{ game.title }}</b><small>{{ game.tagline }}</small></span>
            <span class="row-meta">{{ game.genre }}</span>
            <span class="row-meta">{{ installed(game) ? 'Best ' + (save.best(game.id) || '—') : 'Online' }}</span>
          </a>
          <button type="button" class="star" [attr.aria-pressed]="save.isFavourite(game.id)" [attr.aria-label]="'Favourite ' + game.title" (click)="save.toggleFavourite(game.id)">★</button>
        </li>
      } @empty {
        <li class="empty">No titles match. <button type="button" class="key" (click)="clear()">Clear filters</button></li>
      }
    </ul>
    @if (results().length > limit()) { <button type="button" class="key" (click)="limit.set(limit() + page)">Show more ({{ results().length - limit() }} remaining)</button> }

    <p class="fine">
      Online titles are hosted by their publishers:
      <a [href]="providers.uploadarcade.infoUrl" target="_blank" rel="noopener">{{ providers.uploadarcade.name }}</a> and
      <a [href]="providers.playkovo.infoUrl" target="_blank" rel="noopener">{{ providers.playkovo.name }}</a>@if (catalog.syncedAt()) { (list saved {{ catalog.syncedAt().slice(0, 10) }}, not live) }.
    </p>
  `,
})
export class LibraryComponent {
  readonly catalog = inject(CatalogService);
  readonly save = inject(SaveService);
  readonly providers = PROVIDERS;
  readonly installed = isInstalled;
  readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  readonly view = computed(() => this.settings.value().libraryView);
  readonly sort = signal<LibrarySort>('catalogue');
  readonly sorts: Option[] = [{ value: 'catalogue', label: 'Catalogue' }, { value: 'title', label: 'A to Z' }, { value: 'recent', label: 'Last played' }, { value: 'played', label: 'Most played' }];
  readonly page = PAGE;
  readonly sources: { id: LibrarySource; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'installed', label: 'Installed' }, { id: 'online', label: 'Online' }, { id: 'favourites', label: 'Favourites' }];
  readonly query = signal('');
  readonly source = signal<LibrarySource>('all');
  readonly genre = signal('');
  readonly limit = signal(PAGE);
  readonly genres = computed<Option[]>(() => [{ value: '', label: 'All genres' }, ...[...new Set(this.catalog.games().map((g) => g.genre))].sort().map((g) => ({ value: g, label: g }))]);
  readonly results = computed<GameManifest[]>(() => sortGames(filterGames(this.catalog.games(), this.query(), this.source(), this.genre(), this.save.data().favourites), this.sort(), this.save.data().records));
  readonly visible = computed(() => this.results().slice(0, this.limit()));

  order(value: string): void { this.sort.set(value as LibrarySort); }

  surprise(): void { void this.router.navigate(['/game', pickRandom(this.results()).id]); }

  clear(): void { this.query.set(''); this.source.set('all'); this.genre.set(''); }
}
