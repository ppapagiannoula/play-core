import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../core/services/catalog.service';
import { SaveService } from '../core/services/save.service';
import { duration } from '../core/trophies';
import { ConfirmButtonComponent } from '../shared/confirm-button.component';

@Component({
  selector: 'pc-memory',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConfirmButtonComponent],
  template: `
    <p class="eyebrow">Memory card · slot 1</p>
    <h1>{{ entries().length }} <small>saved titles · {{ bytes() }} bytes</small></h1>
    <p>Saved in this browser only. Export a copy to move it or keep a backup.</p>
    <div class="card-meter panel" aria-hidden="true">
      @for (block of blocks(); track $index) {
        @if (block) { <span class="block used" [style.--cover]="block.accent" [title]="block.title">{{ block.title.charAt(0) }}</span> } @else { <span class="block"></span> }
      }
    </div>

    <ul class="saves">
      @for (e of entries(); track e.id) {
        <li>
          <div class="save-name"><b>{{ e.title }}</b><small>{{ e.record.lastPlayedAt ? 'Last played ' + date(e.record.lastPlayedAt) : 'Imported record' }}</small></div>
          <dl><div><dt>Best</dt><dd>{{ e.record.best || '—' }}</dd></div><div><dt>Plays</dt><dd>{{ e.record.plays }}</dd></div><div><dt>Time</dt><dd>{{ time(e.record.seconds) }}</dd></div><div><dt>Suspended</dt><dd>{{ e.record.suspend ? 'Score ' + e.record.suspend.score : 'No' }}</dd></div></dl>
          <div class="actions">
            @if (e.record.suspend) { <a class="key primary" [routerLink]="['/play', e.id]" [queryParams]="{ resume: 1 }">Resume</a> }
            <pc-confirm label="Delete" (confirmed)="save.delete(e.id)" />
          </div>
        </li>
      } @empty {
        <li class="empty">The card is empty. Play a game to create a record.</li>
      }
    </ul>

    <div class="actions">
      <button type="button" class="key" (click)="download()">Export card</button>
      <button type="button" class="key" (click)="file.click()">Import card</button>
      <input #file type="file" accept="application/json,.json" hidden (change)="restore($event)" />
      <pc-confirm label="Format card" (confirmed)="save.format(); message.set('Card formatted.')" />
    </div>
    <p role="status" class="muted">{{ message() }}</p>
  `,
})
export class MemoryComponent {
  readonly save = inject(SaveService);
  private readonly catalog = inject(CatalogService);
  readonly message = signal('');
  readonly time = duration;
  readonly bytes = computed(() => { this.save.data(); return this.save.bytesUsed(); });
  readonly entries = computed(() =>
    Object.entries(this.save.data().records)
      .map(([id, record]) => ({ id, record, title: this.catalog.find(id)?.title ?? id, accent: this.catalog.find(id)?.accent ?? '#7d89a8' }))
      .sort((a, b) => b.record.lastPlayedAt - a.record.lastPlayedAt),
  );

  readonly blocks = computed(() => {
    const used = this.entries();
    return Array.from({ length: Math.max(24, used.length) }, (_, i) => used[i] ?? null);
  });

  date(at: number): string { return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }

  download(): void {
    const url = URL.createObjectURL(new Blob([this.save.export()], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'playcore-memory-card.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.message.set('Card exported.');
  }

  async restore(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const ok = file.size < 1_000_000 && this.save.import(await file.text());
    this.message.set(ok ? 'Card imported. It replaced the previous contents.' : 'That file is not a PLAY//CORE memory card. Nothing changed.');
  }
}
