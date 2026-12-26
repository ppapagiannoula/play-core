import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROVIDERS } from '../core/catalog/providers';
import { CatalogService } from '../core/services/catalog.service';
import { SaveService } from '../core/services/save.service';
import { GameRecord } from '../core/storage/save-data';
import { CoverComponent } from '../shared/cover.component';

@Component({
  selector: 'pc-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CoverComponent],
  template: `
    <a class="back" routerLink="/library" data-back>‹ Library</a>
    @if (game(); as g) {
      <div class="detail">
        <pc-cover class="large" [game]="g" />
        <div>
          <p class="eyebrow">{{ g.genre }} · {{ g.launch.type === 'canvas' ? 'Installed' : 'Online' }}</p>
          <h1>{{ g.title }}</h1>
          <p>{{ g.description || g.tagline }}</p>
          <dl class="specs">
            <div><dt>Controls</dt><dd>{{ g.controls }}</dd></div>
            <div><dt>Players</dt><dd>{{ g.players }}</dd></div>
            @if (g.launch.type !== 'iframe') {
              <div><dt>Personal best</dt><dd>{{ save.best(g.id) || '—' }}</dd></div>
              <div><dt>Times played</dt><dd>{{ record()?.plays ?? 0 }}</dd></div>
            } @else {
              @if (provider(); as p) { <div><dt>Hosted by</dt><dd><a [href]="p.infoUrl" target="_blank" rel="noopener">{{ p.name }}</a></dd></div>
              <div><dt>Saves</dt><dd>Kept by the game host</dd></div> }
            }
          </dl>
          <div class="actions">
            @if (record()?.suspend; as s) { <a class="key primary" [routerLink]="['/play', g.id]" [queryParams]="{ resume: 1 }">Resume · score {{ s.score }}</a> }
            <a class="key" [class.primary]="!record()?.suspend" [routerLink]="['/play', g.id]">{{ record()?.suspend ? 'New game' : 'Start' }}</a>
            <button type="button" class="key" [attr.aria-pressed]="save.isFavourite(g.id)" (click)="save.toggleFavourite(g.id)">{{ save.isFavourite(g.id) ? '★ Favourite' : '☆ Add favourite' }}</button>
          </div>
        </div>
      </div>
    } @else if (catalog.status() === 'loading') {
      <p role="status">Reading disc…</p>
    } @else {
      <h1>Title not found</h1><p>This game is not in the catalogue.</p>
    }
  `,
})
export class DetailComponent {
  readonly catalog = inject(CatalogService);
  readonly save = inject(SaveService);
  readonly id = input.required<string>();
  readonly game = computed(() => this.catalog.find(this.id()));
  readonly record = computed<GameRecord | undefined>(() => this.save.data().records[this.id()]);
  readonly provider = computed(() => {
    const launch = this.game()?.launch;
    return launch?.type === 'iframe' ? PROVIDERS[launch.provider] : null;
  });
}
