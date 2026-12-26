import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SettingsService } from '../core/services/settings.service';
import { SoundService } from '../core/services/sound.service';
import { ConsoleService } from '../core/services/console.service';
import { THEMES, Theme } from '../core/storage/settings';
import { ConfirmButtonComponent } from '../shared/confirm-button.component';
import { Option, SelectComponent } from '../shared/select.component';

@Component({
  selector: 'pc-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmButtonComponent, SelectComponent],
  template: `
    <p class="eyebrow">System settings</p>
    <h1>Setup</h1>
    @let s = settings.value();
    <div class="options panel">
      <div class="option"><span>System colour<small>{{ s.theme }}</small></span>
        <div class="swatches" role="group" aria-label="System colour">
          @for (t of themes(); track t) { <button type="button" [style.--swatch]="swatches[t]" [attr.aria-label]="t" [attr.aria-pressed]="s.theme === t" (click)="settings.update({ theme: t })"></button> }
        </div></div>
      <label><span>Interface sound<small>Menu and boot tones</small></span><input type="checkbox" role="switch" [checked]="s.sound" (change)="settings.update({ sound: checked($event) }); sound.play('select')" /></label>
      <label><span>Volume<small>{{ s.volume }}%</small></span><input type="range" min="0" max="100" step="5" [value]="s.volume" [disabled]="!s.sound" (change)="settings.update({ volume: +value($event) }); sound.play('select')" /></label>
      <label><span>Scanlines<small>CRT line overlay</small></span><input type="checkbox" role="switch" [checked]="s.scanlines" (change)="settings.update({ scanlines: checked($event) })" /></label>
      <label><span>Screensaver<small>After 90 seconds idle</small></span><input type="checkbox" role="switch" [checked]="s.screensaver" (change)="settings.update({ screensaver: checked($event) })" /></label>
      <div class="option"><span>Background<small>Moves with your pointer</small></span>
        <pc-select label="Background" [options]="backgrounds" [value]="s.background" (changed)="set('background', $event)" /></div>
      <label><span>Menu music<small>Synthesised chiptune loop</small></span><input type="checkbox" role="switch" [checked]="s.music" (change)="settings.update({ music: checked($event) })" /></label>
      <div class="option"><span>Motion<small>Animations and 3D movement</small></span>
        <pc-select label="Motion" [options]="motions" [value]="s.motion" (changed)="set('motion', $event)" /></div>
      <label><span>Quick boot<small>Skip the start-up sequence</small></span><input type="checkbox" role="switch" [checked]="s.quickBoot" (change)="settings.update({ quickBoot: checked($event) })" /></label>
      <div class="option"><span>Touch pad<small>On-screen game controls</small></span>
        <pc-select label="Touch pad" [options]="touch" [value]="s.touchControls" (changed)="set('touchControls', $event)" /></div>
    </div>
    <div class="actions">
      <pc-confirm label="Restore defaults" (confirmed)="settings.reset()" />
      <button type="button" class="key" (click)="console.powerOff()">Shut down</button>
    </div>
  `,
})
export class SettingsComponent {
  readonly settings = inject(SettingsService);
  readonly themes = computed(() => THEMES.filter((t) => t !== 'gold' || this.settings.value().secret));
  readonly backgrounds: Option[] = [{ value: 'horizon', label: 'Neon horizon' }, { value: 'warp', label: 'Star warp' }, { value: 'cubes', label: 'Cube void' }];
  readonly motions: Option[] = [{ value: 'system', label: 'Follow device' }, { value: 'reduced', label: 'Reduced' }, { value: 'full', label: 'Full' }];
  readonly touch: Option[] = [{ value: 'auto', label: 'Automatic' }, { value: 'on', label: 'Always on' }, { value: 'off', label: 'Off' }];
  readonly swatches: Record<Theme, string> = { cobalt: '#2f6bff', emerald: '#2fd45f', crimson: '#e0294a', amber: '#ff9a1f', violet: '#8d4dff', gold: '#e8b923' };
  readonly sound = inject(SoundService);
  readonly console = inject(ConsoleService);
  checked(event: Event): boolean { return (event.target as HTMLInputElement).checked; }
  value(event: Event): string { return (event.target as HTMLInputElement).value; }
  set(key: 'background' | 'motion' | 'touchControls', value: string): void { this.settings.update({ [key]: value }); }
}
