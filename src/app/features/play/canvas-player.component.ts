import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { EngineId, GameManifest, InputAction } from '../../core/models';
import { ConsoleService } from '../../core/services/console.service';
import { InputService } from '../../core/services/input.service';
import { SaveService } from '../../core/services/save.service';
import { SettingsService } from '../../core/services/settings.service';
import { createGame } from '../../games/registry';
import { GameSession, SessionState } from '../../games/session';

@Component({
  selector: 'pc-canvas-player',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.force-touch]': "settings.value().touchControls === 'on'", '[class.no-touch]': "settings.value().touchControls === 'off'" },
  template: `
    <div class="readout"><span>Score <b data-testid="score">{{ score() }}</b></span><span>{{ status() }}</span><span>Best <b>{{ best() }}</b></span></div>
    <div class="crt"><canvas #canvas tabindex="0" [attr.aria-label]="game().title + ' play field'"></canvas></div>
    @if (error()) { <p class="notice warn" role="alert">{{ error() }}</p> }
    <p class="sr-only" role="status">{{ state() === 'over' ? 'Game over. Score ' + score() : state() }}</p>
    <div class="actions">
      <button type="button" class="key primary" (click)="togglePause()" [disabled]="state() === 'over'">{{ state() === 'paused' ? 'Resume' : 'Pause' }}</button>
      <button type="button" class="key" (click)="restart()">Restart</button>
      <button type="button" class="key" (click)="suspend()" [disabled]="state() === 'over'">Save and quit</button>
      <button type="button" class="key" (click)="exit()" data-testid="exit">Quit</button>
    </div>
    <div class="touchpad" aria-label="Touch controls">
      @for (pad of pads; track pad.action) {
        <button type="button" tabindex="-1" [class]="'pad-' + pad.action" [attr.aria-label]="pad.action"
          (pointerdown)="touch($event, pad.action, true)" (pointerup)="touch($event, pad.action, false)"
          (pointercancel)="touch($event, pad.action, false)" (lostpointercapture)="touch($event, pad.action, false)">{{ pad.glyph }}</button>
      }
    </div>
  `,
})
export class CanvasPlayerComponent implements OnDestroy {
  readonly save = inject(SaveService);
  readonly settings = inject(SettingsService);
  private readonly console = inject(ConsoleService);
  private readonly inputs = inject(InputService);
  private readonly router = inject(Router);
  readonly game = input.required<GameManifest>();
  readonly engine = input.required<EngineId>();
  readonly resume = input(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private session?: GameSession;
  private release?: () => void;
  readonly score = signal(0);
  readonly status = signal('');
  readonly state = signal<SessionState>('ready');
  readonly error = signal('');
  readonly best = computed(() => Math.max(this.save.best(this.game().id), this.score()));
  readonly pads: { action: InputAction; glyph: string }[] = [{ action: 'up', glyph: '▲' }, { action: 'left', glyph: '◀' }, { action: 'down', glyph: '▼' }, { action: 'right', glyph: '▶' }];

  constructor() {
    afterNextRender(() => this.launch());
  }

  togglePause(): void { if (this.state() === 'paused') this.session?.resume(); else this.session?.pause(); this.focus(); }

  restart(): void {
    this.recordScore();
    this.save.play(this.game().id);
    this.session?.restart();
    this.focus();
  }

  suspend(): void {
    const snapshot = this.session?.snapshot();
    if (snapshot) this.save.suspend(this.game().id, snapshot);
    this.exit();
  }

  exit(): void { void this.router.navigate(['/game', this.game().id]); }

  touch(event: PointerEvent, action: InputAction, pressed: boolean): void {
    event.preventDefault();
    if (pressed) (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    this.inputs.emit(action, pressed);
  }

  ngOnDestroy(): void {
    this.recordScore();
    this.session?.dispose();
    this.release?.();
    document.removeEventListener('visibilitychange', this.autoPause);
    window.removeEventListener('blur', this.autoPause);
    this.console.controls = null;
    this.console.nowPlaying.set(null);
  }

  private launch(): void {
    const id = this.game().id;
    try {
      this.session = new GameSession(this.canvas().nativeElement, createGame(this.engine()), {
        score: (score, status) => { this.score.set(score); this.status.set(status); this.publish(); },
        state: (state) => {
          this.state.set(state);
          if (state === 'over') { this.recordScore(); this.save.suspend(id, undefined); }
          this.publish();
        },
      });
      const saved = this.resume() ? this.save.data().records[id]?.suspend : undefined;
      const restored = this.session.init(saved?.state);
      if (saved && !restored) this.error.set('The suspended session could not be read. A new game was started.');
      this.release = this.inputs.capture((action, pressed) => this.handle(action, pressed));
      this.console.controls = { pause: () => this.session?.pause(), resume: () => this.session?.resume(), restart: () => this.restart(), exit: () => this.exit() };
      document.addEventListener('visibilitychange', this.autoPause);
      window.addEventListener('blur', this.autoPause);
      this.save.play(id);
      this.session.start();
      // A resumed game waits for the player.
      if (restored) this.session.pause();
      this.focus();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'The game could not start.');
    }
  }

  private handle(action: InputAction, pressed: boolean): boolean {
    const state = this.state();
    if (action === 'back' || action === 'pause') {
      if (!pressed) return true;
      if (action === 'back' && state !== 'running') this.exit(); else if (state !== 'over') this.togglePause();
      return true;
    }
    if (action === 'confirm') {
      if (state !== 'over') return false;
      if (pressed) this.restart();
      return true;
    }
    this.session?.input(action, pressed);
    // While paused or finished, directions move between the buttons instead.
    return state === 'running';
  }

  private autoPause = (): void => {
    if (document.hidden || !document.hasFocus()) this.session?.pause();
  };

  private focus(): void { this.canvas().nativeElement.focus({ preventScroll: true }); }

  private recordScore(): void { if (this.score() > 0) this.save.score(this.game().id, this.score()); }

  private publish(): void {
    this.console.nowPlaying.set({ id: this.game().id, title: this.game().title, score: this.score(), state: this.state() });
  }
}
