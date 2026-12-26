import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConsoleService } from './core/services/console.service';
import { RemoteService } from './core/services/remote.service';
import { SaveService } from './core/services/save.service';
import { SettingsService } from './core/services/settings.service';
import { SoundService } from './core/services/sound.service';
import { StandbyComponent } from './features/standby.component';
import { AmbienceComponent } from './shared/ambience.component';
import { ScreensaverComponent } from './shared/screensaver.component';
import { ToastComponent } from './shared/toast.component';

@Component({
  selector: 'pc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StandbyComponent, AmbienceComponent, ScreensaverComponent, ToastComponent],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly console = inject(ConsoleService);
  readonly save = inject(SaveService);
  readonly remote = inject(RemoteService);
  private readonly sound = inject(SoundService);
  readonly settings = inject(SettingsService);
  readonly time = signal(this.now());
  readonly menu = [
    { path: '/', label: 'Home', short: 'Home', icon: 'M3 11 12 4l9 7M6 10v10h12V10' },
    { path: '/library', label: 'Library', short: 'Games', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z' },
    { path: '/discover', label: 'Discover', short: 'Net', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c-6 6-6 12 0 18M12 3c6 6 6 12 0 18' },
    { path: '/trophies', label: 'Trophies', short: 'Awards', icon: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4c0 3 1 4 3 4m10-4h3c0 3-1 4-3 4m-5 4v4m-4 2h8' },
    { path: '/memory', label: 'Memory card', short: 'Card', icon: 'M6 3h9l4 4v14H5V4a1 1 0 0 1 1-1Zm2 3v4m3-4v4m3-3v3' },
    { path: '/link', label: 'Phone link', short: 'Phone', icon: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm3 16h2' },
    { path: '/settings', label: 'Settings', short: 'Setup', icon: 'M4 7h9m4 0h3M15 4v6M4 17h3m4 0h9M9 14v6' },
    { path: '/system', label: 'System', short: 'System', icon: 'M4 5h16v11H4V5Zm5 15h6m-3-4v4' },
  ];

  constructor() {
    setInterval(() => this.time.set(this.now()), 10_000);
  }

  @HostListener('document:click', ['$event']) click(event: Event): void {
    if ((event.target as HTMLElement).closest('button, a') && !(event.target as HTMLElement).closest('.touchpad')) this.sound.play('select');
  }

  private now(): string { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); }
}
