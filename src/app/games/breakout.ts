import { InputAction } from '../core/models';
import { GameLogic, Random, clamp, drawBackdrop, isNumber } from './engine';

const COLS = 10;
const ROWS = 5;
const PADDLE_HALF = 45;
const PADDLE_Y = 370;
const BALL = 6;

export class BreakoutGame implements GameLogic {
  score = 0;
  lives = 3;
  wave = 1;
  paddleX = 300;
  ball = { x: 300, y: 300, vx: 3, vy: -4 };
  bricks: boolean[] = [];
  private held = new Set<InputAction>();
  private serveDelay = 0;

  constructor(private readonly random: Random = Math.random) {
    this.reset();
  }

  get over(): boolean { return this.lives <= 0; }
  get status(): string { return `Lives ${this.lives} · Wave ${this.wave}`; }

  reset(): void {
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.paddleX = 300;
    this.held.clear();
    this.bricks = Array<boolean>(COLS * ROWS).fill(true);
    this.serve();
  }

  input(action: InputAction, pressed: boolean): void {
    if (pressed) this.held.add(action); else this.held.delete(action);
  }

  private serve(): void {
    const speed = 1 + (this.wave - 1) * 0.12;
    this.ball = { x: this.paddleX, y: 330, vx: (this.random() > 0.5 ? 3 : -3) * speed, vy: -4 * speed };
    this.serveDelay = 700;
  }

  step(dtMs: number): void {
    if (this.over) return;
    const t = dtMs / (1000 / 60);
    if (this.held.has('left')) this.paddleX -= 7 * t;
    if (this.held.has('right')) this.paddleX += 7 * t;
    this.paddleX = clamp(this.paddleX, PADDLE_HALF, 600 - PADDLE_HALF);
    const b = this.ball;
    if (this.serveDelay > 0) { this.serveDelay -= dtMs; b.x = this.paddleX; return; }
    b.x += b.vx * t;
    b.y += b.vy * t;
    if (b.x < BALL) { b.x = BALL; b.vx = Math.abs(b.vx); }
    if (b.x > 600 - BALL) { b.x = 600 - BALL; b.vx = -Math.abs(b.vx); }
    if (b.y < BALL) { b.y = BALL; b.vy = Math.abs(b.vy); }
    if (b.vy > 0 && b.y >= PADDLE_Y - BALL && b.y <= PADDLE_Y + 8 && Math.abs(b.x - this.paddleX) <= PADDLE_HALF + BALL) {
      b.vy = -Math.abs(b.vy);
      b.vx = clamp(b.vx + (b.x - this.paddleX) * 0.07, -7, 7);
    }
    this.hitBrick();
    if (b.y > 410) {
      this.lives--;
      if (this.lives > 0) this.serve();
    }
  }

  private hitBrick(): void {
    const b = this.ball;
    for (let i = 0; i < this.bricks.length; i++) {
      if (!this.bricks[i]) continue;
      const { x, y } = this.brickCentre(i);
      const dx = Math.abs(b.x - x);
      const dy = Math.abs(b.y - y);
      if (dx >= 23 + BALL || dy >= 9 + BALL) continue;
      this.bricks[i] = false;
      this.score += 5;
      // Reflect on the axis with the shallower overlap.
      if (23 + BALL - dx < 9 + BALL - dy) b.vx = b.x < x ? -Math.abs(b.vx) : Math.abs(b.vx);
      else b.vy = b.y < y ? -Math.abs(b.vy) : Math.abs(b.vy);
      break;
    }
    if (this.bricks.every((alive) => !alive)) {
      this.score += 100;
      this.wave++;
      this.bricks = this.bricks.map(() => true);
      this.serve();
    }
  }

  private brickCentre(i: number): { x: number; y: number } {
    return { x: 57 + (i % COLS) * 54, y: 56 + Math.floor(i / COLS) * 25 };
  }

  draw(c: CanvasRenderingContext2D): void {
    drawBackdrop(c);
    const colours = ['#c7745a', '#cd8f5c', '#c9a964', '#8fae7c', '#6f9fc4'];
    this.bricks.forEach((alive, i) => {
      if (!alive) return;
      const { x, y } = this.brickCentre(i);
      c.fillStyle = colours[Math.floor(i / COLS)];
      c.fillRect(x - 23, y - 9, 46, 17);
    });
    c.fillStyle = '#dfe7f5';
    c.fillRect(this.paddleX - PADDLE_HALF, PADDLE_Y, PADDLE_HALF * 2, 8);
    c.fillRect(this.ball.x - BALL, this.ball.y - BALL, BALL * 2, BALL * 2);
  }

  serialize(): object {
    return { score: this.score, lives: this.lives, wave: this.wave, bricks: [...this.bricks] };
  }

  restore(state: unknown): boolean {
    const s = state as { score?: number; lives?: number; wave?: number; bricks?: unknown[] } | null;
    if (!s || !isNumber(s.score) || !isNumber(s.lives) || !isNumber(s.wave) || s.lives < 1 || s.lives > 3 || s.wave < 1) return false;
    if (!Array.isArray(s.bricks) || s.bricks.length !== COLS * ROWS || !s.bricks.every((b) => typeof b === 'boolean') || !s.bricks.some(Boolean)) return false;
    this.reset();
    this.score = s.score;
    this.lives = s.lives;
    this.wave = s.wave;
    this.bricks = [...(s.bricks as boolean[])];
    this.serve();
    return true;
  }
}
