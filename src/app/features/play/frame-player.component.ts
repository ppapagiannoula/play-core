import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { PROVIDERS, isAllowedEmbedUrl } from '../../core/catalog/providers';
import { GameManifest, ProviderId } from '../../core/models';
import { ConsoleService } from '../../core/services/console.service';
import { InputService } from '../../core/services/input.service';
import { SaveService } from '../../core/services/save.service';

const LOAD_TIMEOUT_MS = 12_000;

/** Runs a publisher-hosted game in a sandboxed frame. */
@Component({
  selector: 'pc-frame-player',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!safeUrl()) {
      <p class="notice warn" role="alert">This address is not on the provider allowlist, so it was not loaded.</p>
    } @else if (!online()) {
      <p class="notice warn" role="alert">You are offline. Online titles need a connection; installed games still work.</p>
    } @else {
      <div class="crt frame-wrap">
        @for (attempt of [attempt()]; track attempt) {
          <iframe #frame [src]="safeUrl()" [title]="game().title" (load)="loaded()" allow="fullscreen; autoplay; gamepad" allowfullscreen
            sandbox="allow-scripts allow-same-origin allow-pointer-lock" referrerpolicy="strict-origin-when-cross-origin"></iframe>
        }
        @if (phase() === 'loading') { <p class="frame-cover" role="status">Contacting {{ host().name }}…</p> }
      </div>
      @if (phase() === 'slow') { <p class="notice warn" role="alert">{{ host().name }} has not responded. Reload, or try again later.</p> }
    }
    <div class="actions">
      <button type="button" class="key" (click)="reload()" [disabled]="!safeUrl()">Reload</button>
      <button type="button" class="key" (click)="fullscreen()" [disabled]="!safeUrl() || !online()">Full screen</button>
      <button type="button" class="key primary" (click)="exit()" data-testid="exit">Quit</button>
    </div>
    <p class="fine">Hosted by <a [href]="host().infoUrl" target="_blank" rel="noopener">{{ host().name }}</a>. The host runs the game, its controls and its saves. A blank frame usually means the title was removed or blocked.</p>
  `,
})
export class FramePlayerComponent implements OnInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  private readonly console = inject(ConsoleService);
  private readonly inputs = inject(InputService);
  private readonly save = inject(SaveService);
  readonly game = input.required<GameManifest>();
  readonly provider = input.required<ProviderId>();
  readonly url = input.required<string>();
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  readonly host = computed(() => PROVIDERS[this.provider()]);
  readonly safeUrl = computed(() => (isAllowedEmbedUrl(this.url(), this.provider()) ? this.sanitizer.bypassSecurityTrustResourceUrl(this.url()) : null));
  readonly online = signal(navigator.onLine);
  readonly phase = signal<'loading' | 'ready' | 'slow'>('loading');
  readonly attempt = signal(0);
  private timer = 0;
  private release?: () => void;

  ngOnInit(): void {
    this.save.play(this.game().id);
    this.console.nowPlaying.set({ id: this.game().id, title: this.game().title, score: 0, state: 'running' });
    this.console.controls = { pause: () => {}, resume: () => {}, restart: () => this.reload(), exit: () => this.exit() };
    this.release = this.inputs.capture((action, pressed) => {
      if (action === 'back' && pressed) this.exit();
      return action === 'back';
    });
    window.addEventListener('online', this.network);
    window.addEventListener('offline', this.network);
    this.arm();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    window.removeEventListener('online', this.network);
    window.removeEventListener('offline', this.network);
    this.release?.();
    this.console.controls = null;
    this.console.nowPlaying.set(null);
  }

  loaded(): void { clearTimeout(this.timer); this.phase.set('ready'); }
  reload(): void { this.attempt.update((n) => n + 1); this.arm(); }
  fullscreen(): void { void this.frame()?.nativeElement.requestFullscreen?.().catch(() => {}); }
  exit(): void { void this.router.navigate(['/game', this.game().id]); }

  private network = (): void => { this.online.set(navigator.onLine); if (navigator.onLine) this.arm(); };

  private arm(): void {
    clearTimeout(this.timer);
    this.phase.set('loading');
    this.timer = window.setTimeout(() => this.phase.set('slow'), LOAD_TIMEOUT_MS);
  }
}
