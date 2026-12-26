import { Injectable, inject, signal } from '@angular/core';
import { keyToAction, padActions } from '../input/keymap';
import { InputAction } from '../models';
import { SoundService } from './sound.service';

export type InputHandler = (action: InputAction, pressed: boolean) => boolean;

const SECRET: readonly InputAction[] = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right'];
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=file])';

@Injectable({ providedIn: 'root' })
export class InputService {
  private readonly sound = inject(SoundService);
  private handler?: InputHandler;
  private padHeld = new Set<InputAction>();
  private readonly remoteHeld = new Map<string, Set<InputAction>>();
  private polling = 0;
  readonly gamepads = signal<string[]>([]);
  readonly activity = signal(0);
  readonly secret = signal(0);
  private recent: InputAction[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
    window.addEventListener('gamepadconnected', () => this.watchPads());
    window.addEventListener('gamepaddisconnected', () => this.watchPads());
    window.addEventListener('blur', () => this.releaseKeys());
  }

  capture(handler: InputHandler): () => void {
    this.handler = handler;
    return () => { if (this.handler === handler) this.handler = undefined; };
  }

  captureBack(exit: () => void): () => void {
    return this.capture((action, pressed) => {
      if (action === 'back' && pressed) exit();
      return action === 'back';
    });
  }

  emit(action: InputAction, pressed: boolean): void {
    if (pressed) this.record(action);
    if (this.handler?.(action, pressed)) return;
    if (!pressed) return;
    if (action === 'up' || action === 'left') this.moveFocus(-1);
    else if (action === 'down' || action === 'right') this.moveFocus(1);
    else if (action === 'confirm') (document.activeElement as HTMLElement | null)?.click();
    else if (action === 'back') document.querySelector<HTMLElement>('[data-back]')?.click();
  }

  remote(deviceId: string, action: InputAction, pressed: boolean): void {
    const held = this.remoteHeld.get(deviceId) ?? new Set<InputAction>();
    this.remoteHeld.set(deviceId, held);
    if (pressed) held.add(action); else held.delete(action);
    this.emit(action, pressed);
  }

  releaseRemote(deviceId: string): void {
    for (const action of this.remoteHeld.get(deviceId) ?? []) this.emit(action, false);
    this.remoteHeld.delete(deviceId);
  }

  private record(action: InputAction): void {
    this.activity.update((n) => n + 1);
    this.recent = [...this.recent, action].slice(-SECRET.length);
    if (this.recent.join() !== SECRET.join()) return;
    this.recent = [];
    this.secret.update((n) => n + 1);
  }

  private releaseKeys(): void {
    for (const action of ['up', 'down', 'left', 'right'] as const) this.handler?.(action, false);
  }

  private key(event: KeyboardEvent, pressed: boolean): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keyToAction(event.key);
    if (!action) return;
    const target = event.target as HTMLElement | null;
    const typing = !!target?.matches?.('input:not([type=checkbox]):not([type=radio]), textarea');
    if (typing && action !== 'back') return;
    if (event.repeat && (action === 'back' || action === 'pause')) return;
    if (this.handler?.(action, pressed)) {
      if (pressed) this.record(action);
      event.preventDefault();
      return;
    }
    if (!pressed || action === 'pause') return;
    if (event.key.length === 1) return;
    event.preventDefault();
    this.emit(action, true);
  }

  private moveFocus(step: number): void {
    const items = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null && el.tabIndex >= 0);
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = index < 0 ? Math.max(0, items.findIndex((el) => el.closest('main'))) : (index + step + items.length) % items.length;
    items[next].focus();
    this.sound.play('move');
  }

  private watchPads(): void {
    const pads = [...navigator.getGamepads()].filter((p): p is Gamepad => !!p);
    this.gamepads.set(pads.map((p) => p.id));
    cancelAnimationFrame(this.polling);
    if (!pads.length) { this.apply(new Set()); return; }
    const poll = () => {
      const active = new Set<InputAction>();
      for (const pad of navigator.getGamepads()) if (pad) for (const action of padActions(pad)) active.add(action);
      this.apply(active);
      this.polling = requestAnimationFrame(poll);
    };
    this.polling = requestAnimationFrame(poll);
  }

  private apply(active: Set<InputAction>): void {
    for (const action of active) if (!this.padHeld.has(action)) this.emit(action, true);
    for (const action of this.padHeld) if (!active.has(action)) this.emit(action, false);
    this.padHeld = active;
  }
}
