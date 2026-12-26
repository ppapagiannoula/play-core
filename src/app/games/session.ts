import { InputAction } from '../core/models';
import { FIELD_HEIGHT, FIELD_WIDTH, GameLogic, label } from './engine';

export type SessionState = 'ready' | 'running' | 'paused' | 'over' | 'stopped';

export interface SessionEvents {
  score(score: number, status: string): void;
  state(state: SessionState): void;
}

const STEP = 1000 / 60;

/** Owns one game's lifecycle, its animation frame loop and canvas resolution. */
export class GameSession {
  state: SessionState = 'ready';
  private readonly ctx: CanvasRenderingContext2D;
  private frameId = 0;
  private last = 0;
  private pending = 0;
  private reported = '';
  private observer?: ResizeObserver;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly game: GameLogic, private readonly events: SessionEvents) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw 2D canvas games.');
    this.ctx = ctx;
  }

  /** Sizes the canvas, optionally restores a suspended game, and draws the first frame. */
  init(savedState?: unknown): boolean {
    this.game.reset();
    const restored = savedState !== undefined && this.game.restore(savedState);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.canvas);
    }
    this.resize();
    this.report();
    return restored;
  }

  start(): void {
    if (this.state !== 'ready' && this.state !== 'stopped') return;
    this.setState('running');
    this.loop();
  }

  pause(): void {
    if (this.state !== 'running') return;
    cancelAnimationFrame(this.frameId);
    this.setState('paused');
    this.render();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.setState('running');
    this.loop();
  }

  restart(): void {
    cancelAnimationFrame(this.frameId);
    this.game.reset();
    this.pending = 0;
    this.setState('ready');
    this.report();
    this.start();
  }

  stop(): void {
    cancelAnimationFrame(this.frameId);
    this.setState('stopped');
  }

  dispose(): void {
    this.stop();
    this.observer?.disconnect();
  }

  input(action: InputAction, pressed: boolean): void {
    // Releases are always delivered so a key let go during pause does not stick.
    if (pressed && this.state !== 'running') return;
    this.game.input(action, pressed);
  }

  snapshot(): { score: number; state: object } | null {
    return this.game.over ? null : { score: this.game.score, state: this.game.serialize() };
  }

  private loop(): void {
    this.last = performance.now();
    this.pending = 0;
    this.frameId = requestAnimationFrame(this.frame);
  }

  private frame = (time: number): void => {
    if (this.state !== 'running') return;
    this.pending += Math.min(100, Math.max(0, time - this.last));
    this.last = time;
    while (this.pending >= STEP && !this.game.over) {
      this.game.step(STEP);
      this.pending -= STEP;
    }
    this.report();
    if (this.game.over) this.setState('over');
    this.render();
    if (this.state === 'running') this.frameId = requestAnimationFrame(this.frame);
  };

  private report(): void {
    const key = `${this.game.score}|${this.game.status}`;
    if (key === this.reported) return;
    this.reported = key;
    this.events.score(this.game.score, this.game.status);
  }

  private setState(state: SessionState): void {
    if (this.state === state) return;
    this.state = state;
    this.events.state(state);
  }

  private resize(): void {
    const ratio = typeof devicePixelRatio === 'number' ? Math.min(devicePixelRatio, 2) : 1;
    const width = Math.round((this.canvas.clientWidth || FIELD_WIDTH) * ratio);
    this.canvas.width = width;
    this.canvas.height = Math.round((width * FIELD_HEIGHT) / FIELD_WIDTH);
    this.render();
  }

  private render(): void {
    const scale = this.canvas.width / FIELD_WIDTH;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.game.draw(this.ctx);
    if (this.state !== 'paused' && this.state !== 'over') return;
    this.ctx.fillStyle = 'rgba(3,6,12,.74)';
    this.ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    label(this.ctx, this.state === 'over' ? 'GAME OVER' : 'PAUSED', 300, 196, 'center', 26, '#eef2fa');
    label(this.ctx, this.state === 'over' ? 'Press Restart to play again' : 'Press P or Resume', 300, 224, 'center', 12);
  }
}
