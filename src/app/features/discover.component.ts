import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SOURCES, SourceId } from '../core/discovery/parsers';
import { DiscoveryService } from '../core/services/discovery.service';

@Component({
  selector: 'pc-discover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="eyebrow">Network</p>
    <h1>Discover</h1>
    <p>Listings from public game databases. These games do not run on the console; each link opens the source site.</p>
    <div class="toolbar">
      <div class="segmented" role="group" aria-label="Listing">
        @for (s of ids; track s) { <button type="button" [attr.aria-pressed]="active() === s" (click)="open(s)">{{ sources[s].label }}</button> }
      </div>
      <input type="search" aria-label="Search listings" placeholder="Search this list" [value]="query()" (input)="query.set($any($event.target).value)" />
    </div>

    @switch (state().status) {
      @case ('loading') { <p class="notice" role="status">Contacting {{ sources[active()].name }}…</p> }
      @case ('error') { <p class="notice warn" role="alert">{{ state().error }} <button type="button" class="key" (click)="discovery.load(active(), true)">Retry</button></p> }
      @case ('ready') {
        <ul class="rows finds">
          @for (item of items(); track item.id) {
            <li>
              @if (item.image) { <img [src]="item.image" alt="" loading="lazy" referrerpolicy="no-referrer" /> } @else { <span class="no-art"></span> }
              <span class="row-title"><b>{{ item.title }}</b><small>{{ item.tag }} · {{ item.detail }}</small></span>
              <a class="key" [href]="item.url" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Open ' + item.title">Open ↗</a>
            </li>
          } @empty { <li>Nothing to show.</li> }
        </ul>
      }
    }
    <p class="fine">Data from <a [href]="sources[active()].home" target="_blank" rel="noopener">{{ sources[active()].name }}</a>. Prices and offers can change at any time.</p>
  `,
})
export class DiscoverComponent {
  readonly discovery = inject(DiscoveryService);
  readonly sources = SOURCES;
  readonly ids: SourceId[] = ['freetogame', 'gamerpower', 'cheapshark'];
  readonly active = signal<SourceId>('freetogame');
  readonly query = signal('');
  readonly state = computed(() => this.discovery.sources()[this.active()]);
  readonly items = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.state().items.filter((i) => !q || `${i.title} ${i.tag} ${i.detail}`.toLowerCase().includes(q)).slice(0, 60);
  });

  constructor() { void this.discovery.load(this.active()); }

  open(id: SourceId): void {
    this.active.set(id);
    this.query.set('');
    void this.discovery.load(id);
  }
}
