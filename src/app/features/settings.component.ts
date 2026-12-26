import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SettingsService } from '../core/services/settings.service';
import { SoundService } from '../core/services/sound.service';
import { ConsoleService } from '../core/services/console.service';
import { ConfirmButtonComponent } from '../shared/confirm-button.component';

@Component({
  selector: 'pc-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmButtonComponent],
  template: `
    <p class="eyebrow">System settings</p>
    <h1>Setup</h1>
    @let s = settings.value();
    <div class="options">
      <label><span>Interface sound<small>Menu and boot tones</small></span><input type="checkbox" role="switch" [checked]="s.sound" (change)="settings.update({ sound: checked($event) }); sound.play('select')" /></label>
      <label><span>Volume<small>{{ s.volume }}%</small></span><input type="range" min="0" max="100" step="5" [value]="s.volume" [disabled]="!s.sound" (change)="settings.update({ volume: +value($event) }); sound.play('select')" /></label>
      <label><span>Scanlines<small>CRT line overlay</small></span><input type="checkbox" role="switch" [checked]="s.scanlines" (change)="settings.update({ scanlines: checked($event) })" /></label>
      <label><span>Motion<small>Animations and 3D movement</small></span>
        <select (change)="settings.update({ motion: $any(value($event)) })">
          <option value="system" [selected]="s.motion === 'system'">Follow device</option>
          <option value="reduced" [selected]="s.motion === 'reduced'">Reduced</option>
          <option value="full" [selected]="s.motion === 'full'">Full</option>
        </select></label>
      <label><span>Quick boot<small>Skip the start-up sequence</small></span><input type="checkbox" role="switch" [checked]="s.quickBoot" (change)="settings.update({ quickBoot: checked($event) })" /></label>
      <label><span>Touch pad<small>On-screen game controls</small></span>
        <select (change)="settings.update({ touchControls: $any(value($event)) })">
          <option value="auto" [selected]="s.touchControls === 'auto'">Automatic</option>
          <option value="on" [selected]="s.touchControls === 'on'">Always on</option>
          <option value="off" [selected]="s.touchControls === 'off'">Off</option>
        </select></label>
    </div>
    <div class="actions">
      <pc-confirm label="Restore defaults" (confirmed)="settings.reset()" />
      <button type="button" class="key" (click)="console.powerOff()">Shut down</button>
    </div>
  `,
})
export class SettingsComponent {
  readonly settings = inject(SettingsService);
  readonly sound = inject(SoundService);
  readonly console = inject(ConsoleService);
  checked(event: Event): boolean { return (event.target as HTMLInputElement).checked; }
  value(event: Event): string { return (event.target as HTMLInputElement).value; }
}
