import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RemoteService } from '../core/services/remote.service';
import { SettingsService } from '../core/services/settings.service';
import { ConfirmButtonComponent } from '../shared/confirm-button.component';

@Component({
  selector: 'pc-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmButtonComponent],
  template: `
    <p class="eyebrow">PLAY//CORE Link</p>
    <h1>Phone companion</h1>
    <p>Use an Android phone as a controller. Both devices must be on the same trusted network, and the bridge must be running on this computer: <code>npm run bridge</code></p>
    <div class="options panel">
      <label><span>Allow phone link<small>Status: {{ remote.state() }}</small></span>
        <input type="checkbox" role="switch" [checked]="settings.value().remote" (change)="settings.update({ remote: $any($event.target).checked })" /></label>
    </div>

    @if (remote.state() === 'unreachable') { <p class="notice warn" role="alert">No bridge found on this computer. Start it with <code>npm run bridge</code>; the console keeps trying.</p> }

    @for (r of remote.requests(); track r.requestId) {
      <div class="notice request" role="alertdialog" aria-label="Pairing request">
        <p><b>{{ r.deviceName }}</b> wants to control this console.</p>
        <div class="actions"><button type="button" class="key primary" (click)="remote.decide(r.requestId, true)">Allow</button><button type="button" class="key" (click)="remote.decide(r.requestId, false)">Deny</button></div>
      </div>
    }

    @if (remote.info(); as info) {
      <dl class="pairing panel">
        <div><dt>Enter on the phone: address</dt><dd>{{ info.addresses.join(' or ') || 'No network' }} <small>port {{ info.port }}</small></dd></div>
        <div><dt>Pairing code</dt><dd class="code" data-testid="pair-code">{{ info.code }}</dd></div>
      </dl>
      <h2>Paired phones</h2>
      <ul class="saves">
        @for (d of info.devices; track d.deviceId) {
          <li><div class="save-name"><b>{{ d.name }}</b><small>{{ d.online ? 'Connected' : 'Not connected' }}</small></div><pc-confirm label="Remove" (confirmed)="remote.revoke(d.deviceId)" /></li>
        } @empty { <li class="empty">No phones paired.</li> }
      </ul>
    }
  `,
})
export class LinkComponent {
  readonly remote = inject(RemoteService);
  readonly settings = inject(SettingsService);
}
