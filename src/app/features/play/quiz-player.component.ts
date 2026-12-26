import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Question } from '../../core/discovery/parsers';
import { GameManifest } from '../../core/models';
import { ConsoleService } from '../../core/services/console.service';
import { DiscoveryService } from '../../core/services/discovery.service';
import { InputService } from '../../core/services/input.service';
import { SaveService } from '../../core/services/save.service';

const POINTS = 10;

@Component({
  selector: 'pc-quiz-player',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="quiz">
      <div class="readout"><span>Score <b data-testid="score">{{ score() }}</b></span><span>{{ progress() }}</span><span>Best <b>{{ best() }}</b></span></div>
      @if (error()) {
        <p class="notice warn" role="alert">{{ error() }}</p>
        <button type="button" class="key primary" (click)="start()">Retry</button>
      } @else if (loading()) {
        <p class="notice" role="status">Fetching questions…</p>
      } @else {
        @if (question(); as q) {
        <h2>{{ q.text }}</h2>
        <div class="answers">
          @for (answer of q.answers; track answer) {
            <button type="button" class="key" [class.right]="picked() && answer === q.correct" [class.wrong]="picked() === answer && answer !== q.correct"
              [attr.aria-disabled]="!!picked()" (click)="pick(answer)">{{ answer }}</button>
          }
        </div>
        @if (picked()) {
          <p role="status">{{ picked() === q.correct ? 'Correct.' : 'Not quite. The answer is ' + q.correct + '.' }}</p>
          <button type="button" class="key primary" data-testid="next" (click)="next()">{{ index() + 1 < questions().length ? 'Next question' : 'See result' }}</button>
        }
        } @else {
          <h2>Round complete: {{ score() }} of {{ questions().length * 10 }}</h2>
          <button type="button" class="key primary" (click)="start()">Play again</button>
        }
      }
      <div class="actions"><button type="button" class="key" (click)="exit()" data-testid="exit">Quit</button></div>
      <p class="fine">Questions from <a href="https://opentdb.com/" target="_blank" rel="noopener">Open Trivia DB</a>,
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>
    </div>
  `,
})
export class QuizPlayerComponent implements OnInit, OnDestroy {
  private readonly discovery = inject(DiscoveryService);
  private readonly save = inject(SaveService);
  private readonly console = inject(ConsoleService);
  private readonly inputs = inject(InputService);
  private readonly router = inject(Router);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly game = input.required<GameManifest>();
  readonly questions = signal<Question[]>([]);
  readonly index = signal(0);
  readonly score = signal(0);
  readonly picked = signal('');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly question = computed(() => this.questions()[this.index()]);
  readonly best = computed(() => Math.max(this.save.best(this.game().id), this.score()));
  readonly progress = computed(() => (this.question() ? `Question ${this.index() + 1} of ${this.questions().length}` : 'Trivia'));
  private release?: () => void;
  private detach?: () => void;
  private destroyed = false;
  private round = 0;

  ngOnInit(): void {
    this.detach = this.console.attach({ pause: () => {}, resume: () => {}, restart: () => void this.start(), exit: () => this.exit() });
    this.release = this.inputs.captureBack(() => this.exit());
    void this.start();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.release?.();
    this.detach?.();
  }

  async start(): Promise<void> {
    const round = ++this.round;
    this.loading.set(true);
    this.error.set('');
    this.score.set(0);
    this.index.set(0);
    this.picked.set('');
    try {
      const questions = await this.discovery.trivia();
      if (this.destroyed || round !== this.round) return;
      this.questions.set(questions);
      this.save.play(this.game().id);
      this.publish('running');
      this.focus('.answers button');
    } catch (error) {
      if (round !== this.round) return;
      this.error.set(error instanceof Error ? error.message : 'Questions could not be loaded.');
    }
    this.loading.set(false);
  }

  pick(answer: string): void {
    if (this.picked()) return;
    this.picked.set(answer);
    if (answer === this.question().correct) {
      this.score.update((s) => s + POINTS);
      this.save.score(this.game().id, this.score());
    }
    this.publish('running');
    this.focus('[data-testid=next]');
  }

  next(): void {
    this.picked.set('');
    this.index.update((i) => i + 1);
    if (this.question()) this.focus('.answers button');
    else this.publish('over');
  }

  exit(): void { void this.router.navigate(['/game', this.game().id]); }

  private focus(selector: string): void {
    setTimeout(() => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus());
  }

  private publish(state: string): void {
    this.console.nowPlaying.set({ id: this.game().id, title: this.game().title, score: this.score(), state });
  }
}
