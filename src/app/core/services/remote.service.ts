import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { isInstalled } from '../models';
import { PairedDevice, RemoteCommand, encodeMessage, parseBridgeMessage } from '../remote/protocol';
import { CatalogService } from './catalog.service';
import { ConsoleService } from './console.service';
import { InputService } from './input.service';
import { SettingsService } from './settings.service';

const URL_HOST = 'ws://127.0.0.1:8787/host';

export interface PairingInfo { code: string; codeExpiresAt: number; addresses: string[]; port: number; devices: PairedDevice[] }

@Injectable({ providedIn: 'root' })
export class RemoteService {
  private readonly settings = inject(SettingsService);
  private readonly console = inject(ConsoleService);
  private readonly catalog = inject(CatalogService);
  private readonly input = inject(InputService);
  private readonly router = inject(Router);
  private socket?: WebSocket;
  private retry = 0;
  private attempts = 0;
  readonly state = signal<'off' | 'connecting' | 'online' | 'unreachable'>('off');
  readonly info = signal<PairingInfo | null>(null);
  readonly requests = signal<{ requestId: string; deviceName: string }[]>([]);
  private readonly screen = signal('/');

  constructor() {
    this.router.events.subscribe(() => this.screen.set(this.router.url));
    effect(() => {
      const enabled = this.settings.value().remote;
      untracked(() => (enabled ? this.connect() : this.disconnect()));
    });
    effect(() => {
      const status = { powered: this.console.power() === 'on', screen: this.screen(), game: this.console.nowPlaying() };
      if (this.state() === 'online') this.send('status', status);
    });
    effect(() => {
      const games = this.catalog.games();
      if (this.state() !== 'online') return;
      this.send('catalog', {
        games: games.map((g) => ({
          id: g.id, title: g.title, genre: g.genre, description: g.description.slice(0, 200),
          source: isInstalled(g) || g.launch.type !== 'iframe' ? 'console' : g.launch.provider,
        })),
      });
    });
  }

  decide(requestId: string, approve: boolean): void {
    this.send('pair.decision', { requestId, approve });
    this.requests.update((list) => list.filter((r) => r.requestId !== requestId));
  }

  revoke(deviceId: string): void { this.send('device.revoke', { deviceId }); }

  private send(type: string, fields: object = {}): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(encodeMessage(type, fields));
  }

  private connect(): void {
    if (this.socket) return;
    this.state.set('connecting');
    const socket = new WebSocket(URL_HOST);
    this.socket = socket;
    socket.onopen = () => { this.attempts = 0; this.state.set('online'); this.send('host.hello'); };
    socket.onmessage = (event) => this.receive(String(event.data));
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = undefined;
      this.info.set(null);
      this.requests.set([]);
      // 4000 means another console tab took over; do not fight it.
      if (event.code === 4000) { this.state.set('off'); return; }
      this.state.set('unreachable');
      this.retry = window.setTimeout(() => this.connect(), Math.min(15_000, 1000 * 2 ** this.attempts++));
    };
  }

  private disconnect(): void {
    clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
    this.info.set(null);
    this.requests.set([]);
    this.state.set('off');
  }

  private receive(raw: string): void {
    const m = parseBridgeMessage(raw);
    if (!m) return;
    switch (m.type) {
      case 'host.ready': this.info.set(m); break;
      case 'pair.request': this.requests.update((list) => [...list, m]); break;
      case 'pair.cancel': this.requests.update((list) => list.filter((r) => r.requestId !== m.requestId)); break;
      case 'input': this.input.remote(m.deviceId, m.action, m.pressed); break;
      case 'input.release': this.input.releaseRemote(m.deviceId); break;
      case 'command': this.command(m); break;
    }
  }

  private command(c: RemoteCommand): void {
    if (c.name === 'power') { if (c.on) this.console.powerOn(true); else this.console.powerOff(); return; }
    if (this.console.power() !== 'on') return;
    if (c.name === 'navigate') void this.router.navigate([c.screen === 'home' ? '/' : `/${c.screen}`]);
    else if (c.name === 'launch') { if (this.catalog.find(c.gameId)) void this.router.navigate(['/play', c.gameId]); }
    else this.console.controls?.[c.name]();
  }
}
