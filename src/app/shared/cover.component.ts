import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GameManifest } from '../core/models';

/** Original typographic disc sleeve, so no third-party artwork is needed. */
@Component({
  selector: 'pc-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--accent]': 'game().accent', 'aria-hidden': 'true' },
  template: `<span class="cover-mark">{{ mark() }}</span><span class="cover-code">{{ code() }}</span>`,
})
export class CoverComponent {
  readonly game = input.required<GameManifest>();
  readonly mark = computed(() => this.game().title.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase());
  readonly code = computed(() => (this.game().launch.type === 'canvas' ? 'DISC' : 'NET'));
}
