import { GameLogic, HeldInput, Random, clamp, drawBackdrop, isNumber, label } from './engine';

type Body = { x: number; y: number; r: number; vy: number; core: boolean };

const SHIP = 12;
const LIVES = 3;

export class MeteorGame extends HeldInput implements GameLogic {
  score = 0;
  lives = LIVES;
  ship = { x: 300, y: 340 };
  bodies: Body[] = [];
  private elapsed = 0;
  private spawnIn = 0;
  private shield = 0;

  constructor(private readonly random: Random = Math.random) {
    super();
    this.reset();
  }

  get over(): boolean { return this.lives <= 0; }
  get level(): number { return 1 + Math.floor(this.elapsed / 20_000); }
  get status(): string { return `Hull ${this.lives} · Sector ${this.level}`; }

  reset(): void {
    this.score = 0;
    this.lives = LIVES;
    this.elapsed = 0;
    this.clear();
  }

  step(dtMs: number): void {
    if (this.over) return;
    const t = dtMs / (1000 / 60);
    this.elapsed += dtMs;
    this.shield = Math.max(0, this.shield - dtMs);
    if (this.held.has('left')) this.ship.x -= 5.5 * t;
    if (this.held.has('right')) this.ship.x += 5.5 * t;
    if (this.held.has('up')) this.ship.y -= 4.5 * t;
    if (this.held.has('down')) this.ship.y += 4.5 * t;
    this.ship.x = clamp(this.ship.x, SHIP, 600 - SHIP);
    this.ship.y = clamp(this.ship.y, 60, 400 - SHIP);
    this.spawnIn -= dtMs;
    if (this.spawnIn <= 0) this.spawn();
    for (const body of this.bodies) body.y += body.vy * t;
    this.bodies = this.bodies.filter((body) => !this.collide(body));
  }

  private spawn(): void {
    this.spawnIn = Math.max(170, 520 - this.level * 55);
    const core = this.random() > 0.78;
    const r = core ? 8 : 12 + this.random() * 16;
    this.bodies.push({ x: r + this.random() * (600 - r * 2), y: -r, r, vy: 2 + this.random() * 1.6 + this.level * 0.35, core });
  }

  private collide(body: Body): boolean {
    if (Math.hypot(body.x - this.ship.x, body.y - this.ship.y) < body.r + SHIP - 3) {
      if (body.core) { this.score += 25; return true; }
      if (this.shield) return false;
      this.lives--;
      this.shield = 1500;
      return true;
    }
    if (body.y <= 400 + body.r) return false;
    if (!body.core) this.score += 2;
    return true;
  }

  private clear(): void {
    this.held.clear();
    this.ship = { x: 300, y: 340 };
    this.bodies = [];
    this.spawnIn = 600;
    this.shield = 0;
  }

  draw(c: CanvasRenderingContext2D): void {
    drawBackdrop(c);
    for (const body of this.bodies) {
      c.fillStyle = body.core ? '#7df3c0' : '#8b6f86';
      c.beginPath();
      const sides = body.core ? 4 : 7;
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2 + body.y / 60;
        const radius = body.r * (body.core || i % 2 ? 1 : 0.78);
        c.lineTo(body.x + Math.cos(angle) * radius, body.y + Math.sin(angle) * radius);
      }
      c.fill();
    }
    const { x, y } = this.ship;
    c.fillStyle = this.shield && Math.floor(this.shield / 120) % 2 ? '#5b6b8c' : '#e8f0ff';
    c.beginPath();
    c.moveTo(x, y - 16);
    c.lineTo(x + SHIP, y + SHIP);
    c.lineTo(x, y + 5);
    c.lineTo(x - SHIP, y + SHIP);
    c.fill();
    c.fillStyle = '#ffb347';
    c.fillRect(x - 3, y + 9, 6, 4 + (this.elapsed % 120) / 20);
    label(c, `SECTOR ${this.level}`, 14, 24);
  }

  serialize(): object {
    return { score: this.score, lives: this.lives, elapsed: Math.round(this.elapsed) };
  }

  restore(state: unknown): boolean {
    const s = state as { score?: number; lives?: number; elapsed?: number } | null;
    if (!s || !isNumber(s.score) || !isNumber(s.lives) || !isNumber(s.elapsed) || s.score < 0 || s.elapsed < 0 || !Number.isInteger(s.lives) || s.lives < 1 || s.lives > LIVES) return false;
    this.reset();
    this.score = s.score;
    this.lives = s.lives;
    this.elapsed = s.elapsed;
    return true;
  }
}
