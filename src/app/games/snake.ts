import { InputAction } from '../core/models';
import { GameLogic, Random, drawBackdrop, isNumber } from './engine';

type Point = { x: number; y: number };
const COLS = 20;
const ROWS = 12;
const CELL = 30;
const TOP = 20;
const VECTORS: Partial<Record<InputAction, Point>> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export class SnakeGame implements GameLogic {
  score = 0;
  over = false;
  body: Point[] = [];
  food: Point = { x: 0, y: 0 };
  private direction: Point = { x: 1, y: 0 };
  /** Turns queued between ticks so a quick two-key corner is not lost. */
  private turns: Point[] = [];
  private elapsed = 0;

  constructor(private readonly random: Random = Math.random) {
    this.reset();
  }

  get status(): string { return `Length ${this.body.length}`; }

  reset(): void {
    this.body = [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }];
    this.direction = { x: 1, y: 0 };
    this.turns = [];
    this.elapsed = 0;
    this.score = 0;
    this.over = false;
    this.food = { x: 14, y: 6 };
  }

  input(action: InputAction, pressed: boolean): void {
    const next = VECTORS[action];
    if (!pressed || !next || this.turns.length >= 2) return;
    const last = this.turns[this.turns.length - 1] ?? this.direction;
    if (next.x + last.x === 0 && next.y + last.y === 0) return;
    if (next.x !== last.x || next.y !== last.y) this.turns.push(next);
  }

  step(dtMs: number): void {
    if (this.over) return;
    const interval = Math.max(70, 130 - this.body.length * 2);
    this.elapsed += dtMs;
    while (this.elapsed >= interval && !this.over) {
      this.elapsed -= interval;
      this.advance();
    }
  }

  private advance(): void {
    this.direction = this.turns.shift() ?? this.direction;
    const head = { x: this.body[0].x + this.direction.x, y: this.body[0].y + this.direction.y };
    const ate = head.x === this.food.x && head.y === this.food.y;
    const solid = ate ? this.body : this.body.slice(0, -1);
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS || solid.some((p) => p.x === head.x && p.y === head.y)) {
      this.over = true;
      return;
    }
    this.body.unshift(head);
    if (!ate) { this.body.pop(); return; }
    this.score += 10;
    this.placeFood();
  }

  private placeFood(): void {
    const free: Point[] = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!this.body.some((p) => p.x === x && p.y === y)) free.push({ x, y });
    if (!free.length) { this.over = true; return; }
    this.food = free[Math.floor(this.random() * free.length)];
  }

  draw(c: CanvasRenderingContext2D): void {
    drawBackdrop(c);
    c.strokeStyle = '#24344f';
    c.strokeRect(0.5, TOP + 0.5, COLS * CELL - 1, ROWS * CELL - 1);
    c.fillStyle = '#e0a458';
    c.fillRect(this.food.x * CELL + 9, TOP + this.food.y * CELL + 9, 12, 12);
    this.body.forEach((p, i) => {
      c.fillStyle = i === 0 ? '#e6f2c4' : '#8fae66';
      c.fillRect(p.x * CELL + 3, TOP + p.y * CELL + 3, CELL - 6, CELL - 6);
    });
  }

  serialize(): object {
    return { body: this.body.map((p) => ({ ...p })), food: { ...this.food }, direction: { ...this.direction }, score: this.score };
  }

  restore(state: unknown): boolean {
    const s = state as { body?: Point[]; food?: Point; direction?: Point; score?: number } | null;
    const inField = (p?: Point) => !!p && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS;
    const d = s?.direction;
    if (!s || !Array.isArray(s.body) || s.body.length < 1 || !s.body.every(inField) || !inField(s.food) || !isNumber(s.score) || !d || Math.abs(d.x) + Math.abs(d.y) !== 1) return false;
    this.reset();
    this.body = s.body.map((p) => ({ x: p.x, y: p.y }));
    this.food = { ...s.food! };
    this.direction = { ...d };
    this.score = s.score;
    return true;
  }
}
