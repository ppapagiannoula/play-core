import { InputAction } from '../core/models';

export const FIELD_WIDTH = 600;
export const FIELD_HEIGHT = 400;

/** Pure game rules plus drawing in a 600x400 coordinate space. No DOM access. */
export interface GameLogic {
  readonly score: number;
  readonly over: boolean;
  readonly status: string;
  reset(): void;
  step(dtMs: number): void;
  input(action: InputAction, pressed: boolean): void;
  draw(ctx: CanvasRenderingContext2D): void;
  serialize(): object;
  restore(state: unknown): boolean;
}

export type Random = () => number;

export const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export function drawBackdrop(c: CanvasRenderingContext2D): void {
  c.fillStyle = '#05080f';
  c.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  c.fillStyle = 'rgba(120,150,200,.10)';
  for (let x = 20; x < FIELD_WIDTH; x += 20) for (let y = 20; y < FIELD_HEIGHT; y += 20) c.fillRect(x, y, 1, 1);
}

export function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, align: CanvasTextAlign = 'left', size = 12, colour = '#8ea0bd'): void {
  c.fillStyle = colour;
  c.font = `${size}px "IBM Plex Mono", monospace`;
  c.textAlign = align;
  c.fillText(text, x, y);
}
