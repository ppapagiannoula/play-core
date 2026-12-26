import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConsoleService } from './core/services/console.service';
import { RemoteService } from './core/services/remote.service';
import { SaveService } from './core/services/save.service';
import { SoundService } from './core/services/sound.service';
import { StandbyComponent } from './features/standby.component';

@Component({
  selector: 'pc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StandbyComponent],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly console = inject(ConsoleService);
  readonly save = inject(SaveService);
  /** Injected here so the phone link runs on every screen. */
  readonly remote = inject(RemoteService);
  private readonly sound = inject(SoundService);
  readonly time = signal(this.now());
  readonly menu = [
    { path: '/', label: 'Home', short: 'Home' },
    { path: '/library', label: 'Library', short: 'Games' },
    { path: '/discover', label: 'Discover', short: 'Discover' },
    { path: '/memory', label: 'Memory card', short: 'Card' },
    { path: '/link', label: 'Phone link', short: 'Phone' },
    { path: '/settings', label: 'Settings', short: 'Setup' },
    { path: '/system', label: 'System', short: 'System' },
  ];

  constructor() {
    setInterval(() => this.time.set(this.now()), 10_000);
  }

  @HostListener('document:click', ['$event']) click(event: Event): void {
    if ((event.target as HTMLElement).closest('button, a') && !(event.target as HTMLElement).closest('.touchpad')) this.sound.play('select');
  }

  private now(): string { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); }
}
