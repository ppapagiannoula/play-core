import { InputAction } from '../core/models';
import { GameLogic, Random, clamp, drawBackdrop, isNumber, label } from './engine';

const TARGET = 11;
const HALF_PADDLE = 38;
const BALL = 6;

export class PongGame implements GameLogic {
  playerScore = 0;
  cpuScore = 0;
  playerY = 200;
  ball = { x: 300, y: 200, vx: 0, vy: 0 };
  private cpuY = 200;
  private held = new Set<InputAction>();
  private serveDelay = 0;

  constructor(private readonly random: Random = Math.random) {
    this.reset();
  }

  get score(): number { return this.playerScore; }
  get over(): boolean { return this.playerScore >= TARGET || this.cpuScore >= TARGET; }
  get status(): string { return `You ${this.playerScore} : ${this.cpuScore} System`; }

  reset(): void {
    this.playerScore = 0;
    this.cpuScore = 0;
    this.playerY = 200;
    this.cpuY = 200;
    this.held.clear();
    this.serve(1);
  }

  input(action: InputAction, pressed: boolean): void {
    if (pressed) this.held.add(action); else this.held.delete(action);
  }

  private serve(direction: number): void {
    const vy = (this.random() * 2.5 + 1) * (this.random() > 0.5 ? 1 : -1);
    this.ball = { x: 300, y: 200, vx: 4.2 * direction, vy };
    this.serveDelay = 600;
  }

  step(dtMs: number): void {
    if (this.over) return;
    const t = dtMs / (1000 / 60);
    if (this.held.has('up')) this.playerY -= 5.5 * t;
    if (this.held.has('down')) this.playerY += 5.5 * t;
    this.playerY = clamp(this.playerY, HALF_PADDLE, 400 - HALF_PADDLE);
    // The system paddle has a top speed, so sharp returns can beat it.
    this.cpuY = clamp(this.cpuY + clamp(this.ball.y - this.cpuY, -3.6 * t, 3.6 * t), HALF_PADDLE, 400 - HALF_PADDLE);
    if (this.serveDelay > 0) { this.serveDelay -= dtMs; return; }
    const b = this.ball;
    b.x += b.vx * t;
    b.y += b.vy * t;
    if (b.y < BALL) { b.y = BALL; b.vy = Math.abs(b.vy); }
    if (b.y > 400 - BALL) { b.y = 400 - BALL; b.vy = -Math.abs(b.vy); }
    if (b.vx < 0 && b.x <= 41 && b.x >= 24 && Math.abs(b.y - this.playerY) <= HALF_PADDLE + BALL) this.bounce(this.playerY, 1);
    if (b.vx > 0 && b.x >= 559 && b.x <= 576 && Math.abs(b.y - this.cpuY) <= HALF_PADDLE + BALL) this.bounce(this.cpuY, -1);
    if (b.x < -BALL) { this.cpuScore++; this.serve(-1); }
    else if (b.x > 600 + BALL) { this.playerScore++; this.serve(1); }
  }

  private bounce(paddleY: number, direction: number): void {
    this.ball.vx = Math.min(10, Math.abs(this.ball.vx) * 1.05) * direction;
    this.ball.vy = clamp(this.ball.vy + (this.ball.y - paddleY) * 0.07, -7, 7);
  }

  draw(c: CanvasRenderingContext2D): void {
    drawBackdrop(c);
    c.fillStyle = '#2c4066';
    for (let y = 8; y < 400; y += 24) c.fillRect(299, y, 2, 12);
    c.fillStyle = '#cfdcf2';
    c.fillRect(26, this.playerY - HALF_PADDLE, 9, HALF_PADDLE * 2);
    c.fillRect(565, this.cpuY - HALF_PADDLE, 9, HALF_PADDLE * 2);
    c.fillRect(this.ball.x - BALL, this.ball.y - BALL, BALL * 2, BALL * 2);
    label(c, String(this.playerScore), 255, 44, 'center', 28, '#dfe7f5');
    label(c, String(this.cpuScore), 345, 44, 'center', 28, '#dfe7f5');
    label(c, 'YOU', 255, 62, 'center', 10);
    label(c, 'SYSTEM', 345, 62, 'center', 10);
  }

  serialize(): object {
    return { playerScore: this.playerScore, cpuScore: this.cpuScore };
  }

  restore(state: unknown): boolean {
    const s = state as { playerScore?: number; cpuScore?: number } | null;
    const valid = (v: unknown): v is number => isNumber(v) && Number.isInteger(v) && v >= 0 && v < TARGET;
    if (!s || !valid(s.playerScore) || !valid(s.cpuScore)) return false;
    this.reset();
    this.playerScore = s.playerScore;
    this.cpuScore = s.cpuScore;
    return true;
  }
}
