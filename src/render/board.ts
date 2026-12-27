import * as THREE from 'three';
import { DIRS, edgeEnds, type Dir, type GameState, type Isle } from '../engine';
import { RES_ICON, BUILD_ICON, badgeSvg } from '../icons';
import { makeRand, solid } from './geometry';
import { buildIsle } from './isles';
import { buildBridge, buildBuilding, buildCloud, buildStorm } from './pieces';

const SQRT3 = Math.sqrt(3);
/** Szerokość tabliczki wyspy w jednostkach świata. */
const BADGE = 0.98;
export interface Insets { left: number; right: number; top: number; bottom: number }
export type Pick = { isle: number } | { edge: string };
export interface Choices { isles?: number[]; edges?: string[]; onPick: (p: Pick) => void }

interface IsleNode {
  isle: Isle;
  group: THREE.Group;
  badge: THREE.Sprite;
  building: THREE.Group | null;
  signature: string;
  pulse: number;
  lit: boolean;
}
interface Tween { t: number; dur: number; step: (k: number) => void; done?: () => void }

const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
const easeBack = (k: number) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const textureCache = new Map<string, Promise<THREE.Texture>>();
function svgTexture(source: string): Promise<THREE.Texture> {
  let hit = textureCache.get(source);
  if (!hit) {
    hit = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.getContext('2d')!.drawImage(img, 0, 0);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        resolve(tex);
      };
      img.onerror = reject;
      img.src = `data:image/svg+xml;utf8,${encodeURIComponent(source)}`;
    });
    textureCache.set(source, hit);
  }
  return hit;
}

export class Board {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  private sun = new THREE.DirectionalLight('#fff0d2', 2.7);
  private world = new THREE.Group();
  private clouds: THREE.Mesh[] = [];
  private nodes: IsleNode[] = [];
  private bridges = new Map<string, THREE.Mesh>();
  private storm: THREE.Group | null = null;
  private stormAt = -1;
  private markers = new THREE.Group();
  private hits: THREE.Mesh[] = [];
  private choices: Choices | null = null;
  private hovered: THREE.Object3D | null = null;
  private tweens: Tween[] = [];
  private streaks: { mesh: THREE.Mesh; life: number; speed: number; dir: THREE.Vector3 }[] = [];
  private windDir = new THREE.Vector3(1, 0, 0.15);
  private timer = new THREE.Timer();
  private raycaster = new THREE.Raycaster();
  private mapKey = '';
  private insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private zoom = 1;
  private pan = new THREE.Vector3();
  private center = new THREE.Vector3();
  private fitDistance = 18;
  private orbit = false;
  private angle = 0;
  private frame = 0;
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Wywoływane, gdy kursor wskazuje wyspę albo z niej schodzi. */
  onHover: (isle: number | null, x: number, y: number) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = this.sky();
    this.scene.fog = new THREE.Fog('#cfe9ea', 26, 64);
    this.scene.add(new THREE.HemisphereLight('#e2f4ff', '#b98f72', 1.9));
    this.sun.position.set(-7, 12, 5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 8;
    this.sun.shadow.camera.far = 32;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.world, this.markers);
    this.spawnClouds();
    this.listen();
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  /* ---------- Świat ---------- */

  private sky(): THREE.Texture {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 512;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#2f86a6');
    grad.addColorStop(0.45, '#6fbccb');
    grad.addColorStop(1, '#d9f0ec');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private spawnClouds() {
    const rand = makeRand(42);
    const mat = new THREE.MeshStandardMaterial({
      color: '#eaf5f6', emissive: '#9fcdd8', emissiveIntensity: 0.45, flatShading: true, roughness: 1, transparent: true, opacity: 0.8,
    });
    const shapes = Array.from({ length: 5 }, (_, i) => buildCloud(i));
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(shapes[i % 5], mat);
      const s = 0.7 + rand() * 1.5;
      m.scale.setScalar(s);
      m.position.set((rand() - 0.5) * 38, -6 - rand() * 4, (rand() - 0.5) * 30 - 3);
      m.userData.speed = 0.05 + rand() * 0.09;
      this.clouds.push(m);
      this.scene.add(m);
    }
  }

  private static spot(i: { q: number; r: number }) {
    return new THREE.Vector3(1.5 * i.q, 0, SQRT3 * (i.r + i.q / 2));
  }

  /** Buduje mapę od nowa tylko wtedy, gdy zmieniła się partia. */
  sync(s: GameState, animate = true) {
    const key = s.isles.map((i) => `${i.q},${i.r},${i.kind}`).join(';');
    if (key !== this.mapKey) {
      this.mapKey = key;
      this.rebuild(s);
      animate = false;
    }
    for (const node of this.nodes) {
      const isle = s.isles[node.isle.id];
      if (isle.vane !== node.isle.vane) {
        node.isle = isle;
        this.paintBadge(node, false);
        this.pulse(isle.id);
      }
      const b = s.buildings[isle.id];
      const sig = b ? `${b.type}:${s.players[b.owner].color}` : '';
      if (sig === node.signature) continue;
      node.signature = sig;
      if (node.building) node.group.remove(node.building);
      node.building = null;
      if (b) {
        const g = buildBuilding(b.type, s.players[b.owner].color);
        node.building = g;
        node.group.add(g);
        if (animate) this.tween(0.6, (k) => g.scale.setScalar(Math.max(0.01, easeBack(k))));
      }
    }
    for (const [k, mesh] of this.bridges) {
      if (s.bridges[k] === undefined) {
        this.world.remove(mesh);
        this.bridges.delete(k);
      }
    }
    for (const [k, owner] of Object.entries(s.bridges)) {
      if (this.bridges.has(k)) continue;
      const mesh = new THREE.Mesh(this.bridgeGeometry(k, s.players[owner].color), solid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.bridges.set(k, mesh);
      this.world.add(mesh);
      if (animate) {
        this.tween(0.5, (t) => {
          mesh.position.y = (1 - easeOut(t)) * 0.7;
          mesh.scale.y = Math.max(0.01, easeOut(t));
        });
      }
    }
    if (this.stormAt !== s.storm) this.moveStorm(s.storm, animate && this.stormAt >= 0);
  }

  private rebuild(s: GameState) {
    this.world.clear();
    this.bridges.clear();
    this.setChoices(null);
    this.hits = [];
    this.tweens = [];
    const rand = makeRand(s.isles.length * 31 + s.isles[0].q);
    this.nodes = s.isles.map((isle) => {
      const group = new THREE.Group();
      group.position.copy(Board.spot(isle));
      group.position.y = (rand() - 0.5) * 0.2;
      const body = new THREE.Mesh(buildIsle(isle.kind, isle.id), solid);
      body.castShadow = true;
      body.receiveShadow = true;
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, sizeAttenuation: true }));
      badge.position.set(-0.2, 0.2, 0.55);
      badge.renderOrder = 5;
      badge.visible = !this.orbit;
      group.add(body, badge);
      this.world.add(group);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.6, 0.5, 10), new THREE.MeshBasicMaterial());
      hit.position.copy(group.position).y -= 0.12;
      hit.userData.isle = isle.id;
      hit.updateMatrixWorld();
      this.hits.push(hit);
      const node: IsleNode = { isle, group, badge, building: null, signature: '', pulse: 0, lit: false };
      this.paintBadge(node, false);
      return node;
    });
    this.stormAt = -1;
    this.storm = buildStorm();
    this.storm.scale.setScalar(0.88);
    this.world.add(this.storm);
    const box = new THREE.Box3();
    for (const n of this.nodes) box.expandByPoint(n.group.position);
    box.getCenter(this.center).setY(0);
    this.sun.position.set(this.center.x - 7, 12, this.center.z + 5);
    this.sun.target.position.copy(this.center);
    this.sun.target.updateMatrixWorld();
    this.resetView();
  }

  private bridgeGeometry(key: string, color: number | null) {
    const [ia, ib] = edgeEnds(key);
    const a = this.nodes[ia].group.position;
    const b = this.nodes[ib].group.position;
    const flat = b.clone().sub(a).setY(0).normalize();
    return buildBridge(
      a.clone().addScaledVector(flat, 0.54).setY(a.y + 0.045),
      b.clone().addScaledVector(flat, -0.54).setY(b.y + 0.045),
      color,
    );
  }

  private paintBadge(node: IsleNode, lit: boolean) {
    const icon = node.isle.kind === 'ruins' ? BUILD_ICON.ruins : RES_ICON[node.isle.kind];
    void svgTexture(badgeSvg(node.isle.vane, icon, lit)).then((tex) => {
      node.badge.material.map = tex;
      node.badge.material.needsUpdate = true;
    });
  }

  private moveStorm(isle: number, animate: boolean) {
    this.stormAt = isle;
    const storm = this.storm!;
    const to = this.nodes[isle].group.position.clone().add(new THREE.Vector3(0, 0.82, -0.12));
    if (!animate) {
      storm.position.copy(to);
      return;
    }
    const from = storm.position.clone();
    this.tween(1.1, (k) => {
      storm.position.lerpVectors(from, to, easeInOut(k));
      storm.position.y += Math.sin(k * Math.PI) * 0.6;
    });
  }

  /* ---------- Efekty ---------- */

  private tween(dur: number, step: (k: number) => void, done?: () => void) {
    step(0);
    this.tweens.push({ t: 0, dur, step, done });
  }

  pulse(isle: number) {
    const node = this.nodes[isle];
    this.paintBadge(node, true);
    node.pulse = 1;
    this.tween(1.5, (k) => (node.pulse = Math.sin(Math.min(1, k) * Math.PI)), () => {
      node.pulse = 0;
      this.paintBadge(node, false);
    });
  }

  /** Wiatr: smugi przelatują nad mapą, a tabliczki zgodnych wysp rosną. */
  blow(dir: Dir, isles: number[], strong: boolean) {
    const [dq, dr] = DIRS[dir];
    this.windDir = Board.spot({ q: dq, r: dr }).normalize();
    isles.forEach((i) => this.pulse(i));
    if (this.calm) return;
    const side = new THREE.Vector3(-this.windDir.z, 0, this.windDir.x);
    const yaw = Math.atan2(this.windDir.x, this.windDir.z);
    for (let i = 0; i < (strong ? 60 : 30); i++) {
      const len = 1.2 + Math.random() * 2.4;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.03 + Math.random() * 0.035, len).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      );
      mesh.rotation.y = yaw;
      mesh.position
        .copy(this.center)
        .addScaledVector(this.windDir, -8 - Math.random() * 5)
        .addScaledVector(side, (Math.random() - 0.5) * 11);
      mesh.position.y = 0.5 + Math.random() * 1.5;
      this.scene.add(mesh);
      this.streaks.push({ mesh, life: 0, speed: (strong ? 13 : 9) + Math.random() * 5, dir: this.windDir });
    }
  }

  /** Podświetla tabliczki wysp zgodnych z kierunkiem, na który gracz właśnie wskazuje. */
  lightDir(dir: Dir | null) {
    for (const n of this.nodes) {
      const on = dir !== null && n.isle.vane === dir && n.isle.id !== this.stormAt;
      if (on !== n.lit) {
        n.lit = on;
        this.paintBadge(n, on);
      }
    }
  }

  /** Położenie wyspy na ekranie, żeby interfejs mógł wypuścić z niej ikonę surowca. */
  project(isle: number, lift = 0.3): { x: number; y: number } {
    const p = this.nodes[isle].group.position.clone();
    p.y += lift;
    p.project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  projectEdge(key: string): { x: number; y: number } {
    const [a, b] = edgeEnds(key).map((i) => this.project(i, 0));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  /* ---------- Wybór pól ---------- */

  setChoices(c: Choices | null) {
    this.choices = c;
    this.markers.clear();
    this.hovered = null;
    this.canvas.style.cursor = '';
    if (!c) return;
    const glow = () => new THREE.MeshBasicMaterial({ color: '#d4ff3a', transparent: true, opacity: 0.9, depthWrite: false });
    for (const id of c.isles ?? []) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 6, 24).rotateX(Math.PI / 2), glow());
      m.position.copy(this.nodes[id].group.position).y += 0.1;
      m.userData.pick = { isle: id };
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.35, 10), new THREE.MeshBasicMaterial({ visible: false }));
      hit.userData.marker = m;
      m.add(hit);
      this.markers.add(m);
    }
    for (const key of c.edges ?? []) {
      const m = new THREE.Mesh(this.bridgeGeometry(key, null), glow());
      m.userData.pick = { edge: key };
      m.renderOrder = 3;
      const [a, b] = edgeEnds(key).map((i) => this.nodes[i].group.position);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(a).add(b).multiplyScalar(0.5);
      hit.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      hit.userData.marker = m;
      m.add(hit);
      this.markers.add(m);
    }
    this.markers.updateMatrixWorld(true);
  }

  private cast(x: number, y: number, list: THREE.Object3D[], deep: boolean) {
    const r = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1),
      this.camera,
    );
    return this.raycaster.intersectObjects(list, deep)[0]?.object ?? null;
  }

  private markerAt(x: number, y: number): THREE.Object3D | null {
    if (!this.choices) return null;
    const hit = this.cast(x, y, this.markers.children, true);
    return hit ? ((hit.userData.marker as THREE.Object3D) ?? hit) : null;
  }

  private listen() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (this.drag && !this.orbit) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        if (this.drag.moved || Math.hypot(dx, dy) > 6) {
          this.drag = { x: e.clientX, y: e.clientY, moved: true };
          const k = (this.fitDistance / this.zoom) * 0.00072 * (900 / c.clientHeight);
          this.pan.x = THREE.MathUtils.clamp(this.pan.x - dx * k, -5, 5);
          this.pan.z = THREE.MathUtils.clamp(this.pan.z - dy * k * 1.3, -5, 5);
          c.style.cursor = 'grabbing';
          this.onHover(null, 0, 0);
          return;
        }
      }
      this.hovered = this.markerAt(e.clientX, e.clientY);
      c.style.cursor = this.hovered ? 'pointer' : '';
      const isle = this.orbit ? null : this.cast(e.clientX, e.clientY, this.hits, false);
      this.onHover((isle?.userData.isle as number) ?? null, e.clientX, e.clientY);
    });
    c.addEventListener('pointerup', (e) => {
      const click = this.drag && !this.drag.moved && e.button === 0;
      this.drag = null;
      c.style.cursor = '';
      if (!click) return;
      const m = this.markerAt(e.clientX, e.clientY);
      if (m) this.choices?.onPick(m.userData.pick as Pick);
    });
    c.addEventListener('pointerleave', () => {
      this.hovered = null;
      this.onHover(null, 0, 0);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(-e.deltaY * 0.0011), 0.75, 2.6);
    }, { passive: false });
    c.addEventListener('dblclick', () => this.resetView());
    addEventListener('resize', () => this.resize());
  }

  /* ---------- Kamera ---------- */

  setInsets(insets: Insets) {
    this.insets = insets;
    this.resize();
  }

  /** Tryb tytułowy: kamera krąży powoli, a tabliczki znikają. */
  setOrbit(on: boolean) {
    this.orbit = on;
    this.angle = 0;
    for (const n of this.nodes) n.badge.visible = !on;
    this.resetView();
  }

  resetView() {
    this.zoom = 1;
    this.pan.set(0, 0, 0);
    this.fit();
  }

  private resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.fit();
  }

  private place(distance: number) {
    const tilt = this.orbit ? 0.5 : 0.87;
    const target = this.center.clone().add(this.pan);
    if (this.orbit) target.y -= 0.6;
    this.camera.position.set(
      target.x + Math.sin(this.angle) * Math.cos(tilt) * distance,
      target.y + Math.sin(tilt) * distance,
      target.z + Math.cos(this.angle) * Math.cos(tilt) * distance,
    );
    this.camera.lookAt(target);
  }

  /** Obrys mapy na ekranie w pikselach dla bieżącego położenia kamery. */
  private outline(w: number, h: number) {
    const v = new THREE.Vector3();
    const out = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const n of this.nodes) {
      for (const [dx, dy, dz] of [[-0.78, 0, 0], [0.78, 0, 0], [0, 0.35, -0.6], [0, 0, 0.95]]) {
        v.copy(n.group.position).add(new THREE.Vector3(dx, dy, dz)).project(this.camera);
        const x = ((v.x + 1) / 2) * w;
        const y = ((1 - v.y) / 2) * h;
        out.x0 = Math.min(out.x0, x);
        out.x1 = Math.max(out.x1, x);
        out.y0 = Math.min(out.y0, y);
        out.y1 = Math.max(out.y1, y);
      }
    }
    return out;
  }

  /** Dobiera odległość i przesunięcie tak, by cała mapa wypełniła wolne pole między panelami. */
  private fit() {
    const w = innerWidth;
    const h = innerHeight;
    // Na ekranie tytułowym archipelag ustępuje miejsca logo i przyciskom.
    const { left, right, top, bottom } = this.orbit ? { left: w * 0.42, right: 0, top: 0, bottom: h * 0.06 } : this.insets;
    this.camera.clearViewOffset();
    if (!this.nodes.length) return;
    let shift = { x: (left - right) / 2, y: (top - bottom) / 2 };
    if (this.orbit) {
      this.fitDistance = 21;
    } else {
      const pan = this.pan.clone();
      this.pan.set(0, 0, 0);
      let lo = 6;
      let hi = 60;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        this.place(mid);
        this.camera.updateMatrixWorld();
        const o = this.outline(w, h);
        if (o.x1 - o.x0 <= w - left - right && o.y1 - o.y0 <= h - top - bottom) hi = mid;
        else lo = mid;
      }
      this.place(hi);
      this.camera.updateMatrixWorld();
      const o = this.outline(w, h);
      shift = { x: (left + w - right - o.x0 - o.x1) / 2, y: (top + h - bottom - o.y0 - o.y1) / 2 };
      this.fitDistance = hi;
      this.pan.copy(pan);
    }
    this.camera.setViewOffset(w, h, -shift.x, -shift.y, w, h);
  }

  /* ---------- Klatka ---------- */

  private tick() {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    const now = this.timer.getElapsed();
    this.frame++;
    if (this.orbit && !this.calm) this.angle += dt * 0.045;
    this.place(this.fitDistance / this.zoom);

    for (const t of [...this.tweens]) {
      t.t += dt;
      const k = Math.min(1, t.t / t.dur);
      t.step(k);
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(t), 1);
        t.done?.();
      }
    }
    for (const n of this.nodes) {
      const s = 1 + Math.max(n.pulse * 0.55, n.lit ? 0.35 : 0);
      n.badge.scale.set(BADGE * s, BADGE * 0.654 * s, 1);
      if (n.building) {
        for (const part of n.building.children) {
          const u = part.userData;
          if (u.spin) part.rotation.z -= dt * u.spin * (1 + n.pulse * 5);
          if (u.turn) part.rotation.y += dt * u.turn;
          if (u.float) part.position.y = 0.78 + Math.sin(now * 1.3 + n.isle.id) * u.float;
        }
      }
    }
    for (const c of this.clouds) {
      c.position.addScaledVector(this.windDir, dt * c.userData.speed * 4);
      if (c.position.x > 21) c.position.x -= 42;
      if (c.position.x < -21) c.position.x += 42;
      if (c.position.z > 14) c.position.z -= 34;
      if (c.position.z < -20) c.position.z += 34;
    }
    if (this.storm) {
      const bolt = this.storm.getObjectByName('bolt')!;
      const beat = now % 3.4;
      bolt.visible = this.calm ? true : beat < 0.12 || (beat > 0.2 && beat < 0.42);
      this.storm.getObjectByName('rain')!.position.y = -0.1 - ((now * 0.9) % 0.12);
      this.storm.rotation.y = Math.sin(now * 0.35) * 0.18;
    }
    for (const m of this.markers.children as THREE.Mesh[]) {
      const mat = m.material as THREE.MeshBasicMaterial;
      const hot = m === this.hovered;
      mat.opacity = hot ? 1 : 0.75 + Math.sin(now * 4) * 0.2;
      mat.color.set(hot ? '#ffffff' : '#d4ff3a');
      if (m.userData.pick.isle !== undefined) m.scale.setScalar(hot ? 1.08 : 1);
    }
    for (const s of [...this.streaks]) {
      s.life += dt;
      s.mesh.position.addScaledVector(s.dir, dt * s.speed);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.sin((s.life / 1.9) * Math.PI)) * 0.75;
      if (s.life > 1.9) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.streaks.splice(this.streaks.indexOf(s), 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
}
