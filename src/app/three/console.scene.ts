import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type ConsolePart = 'power' | 'eject' | 'memory' | 'tray';

export interface ConsoleSceneEvents {
  activate(part: ConsolePart): void;
  hover(part: ConsolePart | null): void;
  contextChange(lost: boolean): void;
}

export interface ConsoleState {
  powered: boolean;
  /** Label colour of the disc in the tray, or null when empty. */
  disc: string | null;
  reducedMotion: boolean;
}

const LID_OPEN = -1.25;
const SEQUENCE_MS = 1500;

/**
 * The PC-01 hardware model. Framework independent: construct, setState(), dispose().
 * Frames are only rendered while something is moving.
 */
export class ConsoleScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private readonly unit = new THREE.Group();
  private readonly lid = new THREE.Group();
  private readonly disc = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly targets: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly observer: ResizeObserver;
  private led!: THREE.MeshBasicMaterial;
  private discLabel!: THREE.MeshStandardMaterial;
  private state: ConsoleState = { powered: false, disc: null, reducedMotion: false };
  private frameId = 0;
  private lastTime = 0;
  private sequence = 1;
  private yaw = -0.32;
  private dragX: number | null = null;
  private moved = 0;
  private hovered: ConsolePart | null = null;
  private lost = false;

  /** Throws when WebGL is unavailable. */
  constructor(private readonly host: HTMLElement, private readonly events: ConsoleSceneEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const canvas = this.renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    this.lighting();
    this.build();

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    document.addEventListener('visibilitychange', this.invalidate);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
  }

  setState(next: ConsoleState): void {
    const discChanged = next.disc !== this.state.disc;
    this.state = { ...next };
    this.led.color.set(next.powered ? '#4d8dff' : '#d08a2e');
    if (next.disc) this.discLabel.color.set(next.disc);
    if (discChanged) this.sequence = next.disc && !next.reducedMotion ? 0 : 1;
    this.pose();
    this.invalidate();
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.invalidate);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onDown);
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointerleave', this.onLeave);
    canvas.removeEventListener('webglcontextlost', this.onLost);
    canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  private keep<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private lighting(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = this.keep(pmrem.fromScene(room, 0.04)).texture;
    this.scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xe8efff, 1.6);
    key.position.set(3, 6, 4);
    const rim = new THREE.DirectionalLight(0x3d6dff, 1.4);
    rim.position.set(-5, 2, -4);
    this.scene.add(key, rim);
  }

  private brushed(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const tone = 90 + ((i * 53) % 90);
      c.fillStyle = `rgb(${tone},${tone},${tone})`;
      c.fillRect((i * 97) % 256, (i * 31) % 256, 60 + (i % 80), 1);
    }
    const texture = this.keep(new THREE.CanvasTexture(canvas));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  private build(): void {
    const material = (color: number, metalness: number, roughness: number) => this.keep(new THREE.MeshStandardMaterial({ color, metalness, roughness }));
    const aluminium = material(0xaab3bf, 0.9, 0.42);
    aluminium.roughnessMap = this.brushed();
    const graphite = material(0x1a2130, 0.5, 0.45);
    const black = material(0x06080d, 0.3, 0.6);
    const chrome = material(0xd6dde6, 1, 0.18);
    this.led = this.keep(new THREE.MeshBasicMaterial({ color: 0xd08a2e }));
    this.discLabel = material(0x5f7fb8, 0.35, 0.4);

    const add = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.unit, part?: ConsolePart) => {
      const mesh = new THREE.Mesh(this.keep(geometry), mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      if (part) { mesh.userData['part'] = part; this.targets.push(mesh); }
      return mesh;
    };
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const cylinder = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 48);

    // Chassis: graphite base, aluminium deck, dark front fascia.
    add(box(4.2, 0.5, 2.9), graphite, 0, 0, 0);
    add(box(4.24, 0.14, 2.94), aluminium, 0, 0.32, 0);
    add(box(4.0, 0.36, 0.06), black, 0, -0.01, 1.46);
    for (let i = 0; i < 9; i++) add(box(0.05, 0.3, 0.1), black, 2.11, 0, -1 + i * 0.25);
    for (const x of [-1.7, 1.7]) for (const z of [-1.1, 1.1]) add(cylinder(0.16, 0.12), black, x, -0.31, z);

    // Front panel controls.
    add(cylinder(0.11, 0.08), chrome, -1.66, 0, 1.5, this.unit, 'power').rotation.x = Math.PI / 2;
    add(box(0.06, 0.06, 0.02), this.led, -1.42, 0, 1.5);
    add(box(0.28, 0.1, 0.08), chrome, -1.08, 0, 1.5, this.unit, 'eject');
    for (const x of [0.35, 1.3]) {
      add(box(0.72, 0.09, 0.04), chrome, x, 0.07, 1.49, this.unit, 'memory');
      add(box(0.62, 0.035, 0.05), black, x, 0.07, 1.495);
      add(box(0.62, 0.11, 0.05), graphite, x, -0.09, 1.49);
    }

    // Disc well on the deck.
    add(cylinder(1.08, 0.02), black, -0.55, 0.4, 0, this.unit, 'tray');
    add(new THREE.TorusGeometry(1.1, 0.03, 12, 72), chrome, -0.55, 0.41, 0).rotation.x = Math.PI / 2;
    add(cylinder(0.12, 0.09), chrome, -0.55, 0.43, 0);
    // Nameplate and vent strip to the right of the well.
    add(box(1.0, 0.02, 0.16), graphite, 1.3, 0.4, 0.95);
    for (let i = 0; i < 7; i++) add(box(1.1, 0.02, 0.045), black, 1.3, 0.4, -0.9 + i * 0.13);

    add(cylinder(0.94, 0.025), chrome, 0, 0, 0, this.disc);
    add(cylinder(0.62, 0.028), this.discLabel, 0, 0.002, 0, this.disc);
    add(box(0.5, 0.004, 0.09), black, 0, 0.018, 0.36, this.disc);
    add(cylinder(0.16, 0.035), black, 0, 0.004, 0, this.disc);
    this.disc.position.set(-0.55, 0.46, 0);

    // Smoked lid, hinged along the back edge.
    const smoked = this.keep(new THREE.MeshPhysicalMaterial({ color: 0x27354f, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false }));
    add(cylinder(1.12, 0.05), smoked, 0, 0, 1.14, this.lid, 'tray');
    add(new THREE.TorusGeometry(1.12, 0.035, 12, 72), aluminium, 0, 0, 1.14, this.lid).rotation.x = Math.PI / 2;
    this.lid.position.set(-0.55, 0.53, -1.14);

    this.unit.add(this.disc, this.lid);
    this.scene.add(this.unit);
    this.camera.position.set(0, 3.9, 6.6);
    this.camera.lookAt(0, 0.1, 0);
  }

  private pose(): void {
    const t = this.sequence;
    const ease = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
    // Lid opens, disc drops in, lid closes.
    this.lid.rotation.x = LID_OPEN * (ease(t / 0.3) - ease((t - 0.65) / 0.3));
    this.disc.visible = !!this.state.disc;
    this.disc.position.y = 0.46 + 1.4 * (1 - ease((t - 0.2) / 0.45));
    this.unit.rotation.y = this.yaw;
  }

  private get spinning(): boolean {
    return !!this.state.disc && this.state.powered && !this.state.reducedMotion;
  }

  private invalidate = (): void => {
    if (this.frameId || this.lost || document.hidden) return;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.render);
  };

  private render = (time: number): void => {
    this.frameId = 0;
    if (this.lost) return;
    const dt = Math.min(50, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    this.sequence = Math.min(1, this.sequence + dt / SEQUENCE_MS);
    if (this.spinning && this.sequence > 0.65) this.disc.rotation.y += dt * 0.006;
    this.pose();
    this.renderer.render(this.scene, this.camera);
    if (!document.hidden && (this.sequence < 1 || this.spinning)) this.frameId = requestAnimationFrame(this.render);
  };

  private resize(): void {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Keep the whole unit in frame on narrow viewports.
    this.camera.fov = this.camera.aspect < 1.5 ? (2 * Math.atan(Math.tan((32 * Math.PI) / 360) * (1.5 / this.camera.aspect)) * 180) / Math.PI : 32;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  private pick(event: PointerEvent): ConsolePart | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(pointer, this.camera);
    return (this.raycaster.intersectObjects(this.targets, false)[0]?.object.userData['part'] as ConsolePart | undefined) ?? null;
  }

  private setHover(part: ConsolePart | null): void {
    if (part === this.hovered) return;
    this.hovered = part;
    this.renderer.domElement.style.cursor = part ? 'pointer' : 'grab';
    this.events.hover(part);
  }

  private onDown = (event: PointerEvent): void => { this.dragX = event.clientX; this.moved = 0; };

  private onMove = (event: PointerEvent): void => {
    if (this.dragX === null) { this.setHover(this.pick(event)); return; }
    const delta = event.clientX - this.dragX;
    this.dragX = event.clientX;
    this.moved += Math.abs(delta);
    this.yaw = Math.min(0.9, Math.max(-0.9, this.yaw + delta * 0.006));
    this.pose();
    this.invalidate();
  };

  private onUp = (event: PointerEvent): void => {
    const wasClick = this.dragX !== null && this.moved < 6;
    this.dragX = null;
    const part = wasClick ? this.pick(event) : null;
    if (part) this.events.activate(part);
  };

  private onLeave = (): void => { this.dragX = null; this.setHover(null); };

  private onLost = (event: Event): void => {
    event.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.events.contextChange(true);
  };

  private onRestored = (): void => {
    this.lost = false;
    this.events.contextChange(false);
    this.invalidate();
  };
}
