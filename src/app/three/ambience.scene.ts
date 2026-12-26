import * as THREE from 'three';
import type { Background } from '../core/storage/settings';

export interface AmbienceState {
  colour: string;
  background: Background;
  running: boolean;
}

const CUBES = 34;
const ORBS = 5;
const TRAIL = 14;
const FRAME_MS = 1000 / 30;
const STARS = 420;
const CELL = 2;
const RIPPLE_SECONDS = 0.9;

export class AmbienceScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80);
  private readonly cubes: THREE.Group[] = [];
  private readonly layers: Record<Background, THREE.Group> = { horizon: new THREE.Group(), warp: new THREE.Group(), cubes: new THREE.Group() };
  private readonly line = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly point = new THREE.PointsMaterial({ size: 0.12, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly ripple = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), this.ripple);
  private readonly owned: Array<{ dispose(): void }> = [];
  private readonly pointer = new THREE.Vector2();
  private terrain!: THREE.LineSegments;
  private planet!: THREE.Group;
  private warp!: THREE.LineSegments;
  private rippleAge = RIPPLE_SECONDS;
  private readonly orbs: THREE.Sprite[][] = [];
  private readonly glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly edge = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly glow: THREE.SpriteMaterial[] = [];
  private readonly box = new THREE.BoxGeometry(1, 1, 1);
  private readonly edges = new THREE.EdgesGeometry(this.box);
  private readonly dot: THREE.CanvasTexture;
  private frameId = 0;
  private last = 0;
  private time = 0;
  private running = false;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.dot = this.makeDot();
    host.appendChild(this.renderer.domElement);
    this.camera.position.z = 14;
    this.scene.fog = new THREE.Fog(0x000000, 12, 52);
    this.build();
    this.buildHorizon();
    this.buildWarp();
    this.buildStars();
    this.scene.add(...Object.values(this.layers), this.ring);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('pointerdown', this.onTap, { passive: true });
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.schedule);
    this.resize();
  }

  setState({ colour, background, running }: AmbienceState): void {
    for (const material of [this.line, this.point, this.ripple]) material.color.set(colour);
    for (const [name, layer] of Object.entries(this.layers)) layer.visible = name === background;
    this.glass.color.set(colour);
    this.edge.color.set(colour);
    for (const material of this.glow) material.color.set(colour);
    this.running = running;
    this.draw();
    this.schedule();
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('pointerdown', this.onTap);
    document.removeEventListener('visibilitychange', this.schedule);
    for (const resource of [this.glass, this.edge, ...this.glow, this.box, this.edges, this.dot, this.line, this.point, this.ripple, this.ring.geometry, ...this.owned]) resource.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private makeDot(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d')!;
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.25, '#ffffffaa');
    gradient.addColorStop(1, '#ffffff00');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }

  private build(): void {
    const spread = (i: number, step: number, range: number) => ((i * step) % range) - range / 2;
    for (let i = 0; i < CUBES; i++) {
      const cube = new THREE.Group();
      cube.add(new THREE.Mesh(this.box, this.glass), new THREE.LineSegments(this.edges, this.edge));
      cube.position.set(spread(i, 7.3, 30), spread(i, 4.7, 18), -((i * 3.1) % 16));
      cube.scale.setScalar(0.4 + ((i * 1.7) % 1.8));
      cube.rotation.set(i, i * 0.6, 0);
      this.cubes.push(cube);
      this.layers.cubes.add(cube);
    }
    for (let i = 0; i < ORBS; i++) {
      this.orbs.push(Array.from({ length: TRAIL }, (_, j) => {
        const material = new THREE.SpriteMaterial({ map: this.dot, transparent: true, opacity: 0.8 * (1 - j / TRAIL), depthWrite: false, blending: THREE.AdditiveBlending });
        this.glow.push(material);
        const sprite = new THREE.Sprite(material);
        sprite.scale.setScalar(0.9 * (1 - j / (TRAIL * 1.4)));
        this.scene.add(sprite);
        return sprite;
      }));
    }
  }

  private keep<T extends { dispose(): void }>(resource: T): T {
    this.owned.push(resource);
    return resource;
  }

  private geometry(points: number[]): THREE.BufferGeometry {
    const geometry = this.keep(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  }

  private buildHorizon(): void {
    const height = (x: number, z: number) => {
      const ridge = Math.max(0, Math.abs(x) - 8) / 14;
      return -6 + ridge * (3 + 2.6 * Math.sin(x * 0.7) * Math.cos((z / CELL) * (Math.PI / 4)));
    };
    const points: number[] = [];
    for (let z = -46; z <= 14; z += CELL) {
      for (let x = -30; x <= 30; x += CELL) {
        if (x < 30) points.push(x, height(x, z), z, x + CELL, height(x + CELL, z), z);
        if (z < 14) points.push(x, height(x, z), z, x, height(x, z + CELL), z + CELL);
      }
    }
    this.terrain = new THREE.LineSegments(this.geometry(points), this.line);
    this.planet = new THREE.Group();
    const sphere = this.keep(new THREE.SphereGeometry(4.2, 18, 12));
    const torus = this.keep(new THREE.TorusGeometry(6.4, 0.05, 6, 80));
    const ringMesh = new THREE.Mesh(torus, this.glass);
    const halo = new THREE.LineSegments(this.keep(new THREE.EdgesGeometry(torus, 12)), this.edge);
    ringMesh.rotation.x = halo.rotation.x = Math.PI / 2.35;
    this.planet.add(new THREE.LineSegments(this.keep(new THREE.WireframeGeometry(sphere)), this.edge), ringMesh, halo);
    this.planet.position.set(11, 4, -24);
    this.planet.rotation.z = 0.35;
    this.layers.horizon.add(this.terrain, this.planet);
  }

  private buildWarp(): void {
    const points: number[] = [];
    for (let i = 0; i < STARS; i++) {
      const angle = i * 2.39996;
      const radius = 2.5 + ((i * 7.13) % 18);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.7;
      const z = -((i * 3.77) % 40);
      points.push(x, y, z, x, y, z - 1.4);
    }
    this.warp = new THREE.LineSegments(this.geometry(points), this.line);
    const echo = this.warp.clone();
    echo.position.z = -40;
    this.warp.add(echo);
    this.layers.warp.add(this.warp);
  }

  private buildStars(): void {
    const points: number[] = [];
    for (let i = 0; i < STARS; i++) points.push(((i * 13.7) % 70) - 35, ((i * 7.9) % 26) - 3, -20 - ((i * 5.3) % 24));
    this.layers.horizon.add(new THREE.Points(this.geometry(points), this.point));
  }

  private onPointer = (event: PointerEvent): void => {
    this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
  };

  private onTap = (event: PointerEvent): void => {
    if (!this.running) return;
    this.onPointer(event);
    const reach = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.z;
    this.ring.position.set(this.camera.position.x + this.pointer.x * reach * this.camera.aspect, this.camera.position.y - this.pointer.y * reach, 0);
    this.rippleAge = 0;
  };

  private draw(): void {
    this.camera.position.x += (this.pointer.x * 1.6 - this.camera.position.x) * 0.06;
    this.camera.position.y += (-this.pointer.y * 1.1 - this.camera.position.y) * 0.06;
    this.camera.lookAt(0, 0, 0);
    this.terrain.position.z = (this.time * 3) % (CELL * 8);
    this.planet.rotation.y = this.time * 0.08;
    this.warp.position.z = (this.time * 14) % 40;
    const age = Math.min(1, this.rippleAge / RIPPLE_SECONDS);
    this.ripple.opacity = 0.7 * (1 - age);
    this.ring.visible = age < 1;
    this.ring.scale.setScalar(0.2 + age * 3);
    this.cubes.forEach((cube, i) => {
      cube.rotation.x = i + this.time * 0.06 * ((i % 3) - 1.4);
      cube.rotation.y = i * 0.6 + this.time * 0.09;
      cube.position.y = ((((i * 4.7) % 18) + this.time * (0.12 + (i % 5) * 0.03)) % 18) - 9;
    });
    this.orbs.forEach((trail, i) => trail.forEach((sprite, j) => {
      const t = this.time * (0.22 + i * 0.035) - j * 0.045 + i * 1.3;
      sprite.position.set(Math.cos(t) * (6 + i), Math.sin(t * 1.7) * 3.2, Math.sin(t) * 3 - 2);
    }));
    this.renderer.render(this.scene, this.camera);
  }

  private schedule = (): void => {
    if (this.frameId || !this.running || document.hidden) return;
    this.last = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  };

  private frame = (now: number): void => {
    this.frameId = 0;
    if (!this.running || document.hidden) return;
    const elapsed = now - this.last;
    if (elapsed >= FRAME_MS) {
      this.time += Math.min(100, elapsed) / 1000;
      this.rippleAge += Math.min(100, elapsed) / 1000;
      this.last = now;
      this.draw();
    }
    this.frameId = requestAnimationFrame(this.frame);
  };

  private resize = (): void => {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.draw();
  };
}
