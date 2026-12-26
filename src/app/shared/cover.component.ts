import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GameManifest } from '../core/models';

const MOTIFS = [
  'M50 20a32 32 0 1 0 .1 0M50 32a20 20 0 1 0 .1 0M50 44a8 8 0 1 0 .1 0',
  'M50 14 82 68H18ZM50 30 68 62H32ZM50 88 18 34h64Z',
  'M-5 95 50 45l55 50M-5 75 50 25l55 50M-5 55 50 5l55 50',
  'M50 12 78 30v34L50 82 22 64V30ZM22 30l28 18 28-18M50 48v34',
  'M8 40h84M8 52h84M8 62h84M8 70h84M50 36 8 96M50 36l42 60M50 36v60M26 36a24 24 0 0 1 48 0',
  'M14 20h30v30H14ZM50 34h36v36H50ZM24 58h22v22H24Z',
];

@Component({
  selector: 'pc-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--cover]': 'game().accent', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#fff" stroke-width="1.4" opacity="0.5"><path [attr.d]="motif()" [attr.transform]="tilt()" /></svg>
    <span class="cover-code">{{ code() }}</span><span class="cover-mark">{{ mark() }}</span>`,
})
export class CoverComponent {
  readonly game = input.required<GameManifest>();
  private readonly seed = computed(() => [...this.game().id].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7));
  readonly motif = computed(() => MOTIFS[this.seed() % MOTIFS.length]);
  readonly tilt = computed(() => `translate(0 14) rotate(${(this.seed() % 7) * 6 - 18} 50 50)`);
  readonly mark = computed(() => this.game().title.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase());
  readonly code = computed(() => (this.game().launch.type === 'canvas' ? 'DISC' : 'NET'));
}
