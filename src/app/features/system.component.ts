import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BROWSER_STORE } from '../core/services/browser-storage';
import { CatalogService } from '../core/services/catalog.service';
import { InputService } from '../core/services/input.service';
import { RemoteService } from '../core/services/remote.service';
import { SaveService } from '../core/services/save.service';

interface Check { name: string; ok: boolean; detail: string }

function probeWebGl(): Check {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return { name: 'WebGL 2', ok: false, detail: 'Unavailable. The 3D unit is replaced by buttons.' };
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { name: 'WebGL 2', ok: true, detail: renderer };
}

@Component({
  selector: 'pc-system',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="eyebrow">System information</p>
    <h1>PC-01</h1>
    <dl class="table">
      @for (row of info(); track row[0]) { <div><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div> }
    </dl>
    <h2>Diagnostics</h2>
    <button type="button" class="key primary" (click)="run()">Run self-test</button>
    <ul class="checks" aria-live="polite">
      @for (c of checks(); track c.name) { <li [class.fail]="!c.ok"><i class="led" [class.on]="c.ok"></i><b>{{ c.name }}</b><span>{{ c.ok ? 'Pass' : 'Fail' }}</span><small>{{ c.detail }}</small></li> }
    </ul>
  `,
})
export class SystemComponent {
  private readonly catalog = inject(CatalogService);
  private readonly inputs = inject(InputService);
  private readonly save = inject(SaveService);
  private readonly remote = inject(RemoteService);
  private readonly store = inject(BROWSER_STORE);
  readonly checks = signal<Check[]>([]);
  readonly info = computed<[string, string][]>(() => [
    ['System software', '1.0'],
    ['Installed games', String(this.catalog.games().filter((g) => g.launch.type === 'canvas').length)],
    ['Network titles', String(this.catalog.games().filter((g) => g.launch.type === 'iframe').length)],
    ['Network list saved', this.catalog.syncedAt().slice(0, 10) || 'Not loaded'],
    ['Controllers', this.inputs.gamepads().join(', ') || 'None detected (press a button on the pad)'],
    ['Phone link', this.remote.state()],
    ['Memory card', `${this.save.bytesUsed()} bytes`],
    ['Display', `${innerWidth} × ${innerHeight} at ${devicePixelRatio}×`],
    ['Network', navigator.onLine ? 'Online' : 'Offline'],
  ]);

  run(): void {
    let storage: Check = { name: 'Storage', ok: false, detail: 'Blocked or unavailable' };
    try {
      this.store!.setItem('playcore.selftest', 'ok');
      const ok = this.store!.getItem('playcore.selftest') === 'ok';
      this.store!.removeItem('playcore.selftest');
      storage = { name: 'Storage', ok, detail: ok ? 'Write and read succeeded' : 'Read back failed' };
    } catch { /* reported as failed */ }
    const canvas = !!document.createElement('canvas').getContext('2d');
    this.checks.set([
      probeWebGl(),
      { name: 'Canvas 2D', ok: canvas, detail: canvas ? 'Installed games can draw' : 'Installed games cannot run' },
      storage,
      { name: 'Audio', ok: typeof AudioContext !== 'undefined', detail: typeof AudioContext !== 'undefined' ? 'Web Audio present' : 'No Web Audio' },
      { name: 'Card integrity', ok: !this.save.warning(), detail: this.save.warning() || 'No problems reported' },
    ]);
  }
}
