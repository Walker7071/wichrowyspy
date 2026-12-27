import * as THREE from 'three';
import type { BuildingType } from '../engine';
import { PLAYER_COLORS } from '../theme';
import {
  Kit,
  ball,
  box,
  cone10,
  dome,
  gable,
  glowing,
  makeRand,
  rock,
  solid,
  taper,
  tube10,
  tube6,
} from './geometry';
import { ISLE_RADIUS } from './isles';

const WALL = '#fdf6e6';
const WOOD = '#8a5a30';
const DARK = '#4a2d15';

const mesh = (g: THREE.BufferGeometry, mat: THREE.Material = solid) => {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

/** Płotek w kolorze gracza wokół wyspy: z daleka widać, czyj to budynek. */
function ring(color: number): THREE.Mesh {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  const r = ISLE_RADIUS * 0.99;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    kit.add(box, i % 2 ? c.main : c.light, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.012, ry: -a, s: [0.05, 0.07, 0.094] });
  }
  return mesh(kit.build());
}

function balloon(color: number): THREE.Group {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const wedge = new THREE.SphereGeometry(0.135, 2, 9, (i / segs) * Math.PI * 2, (Math.PI * 2) / segs);
    kit.add(wedge, i % 2 ? c.main : c.light, { s: [1, 1.1, 1] });
  }
  kit.add(cone10, c.main, { y: -0.135, rx: Math.PI, s: [0.062, 0.07, 0.062] });
  kit.add(box, WOOD, { y: -0.24, s: [0.07, 0.05, 0.07] });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) kit.add(tube6, DARK, { x: x * 0.03, z: z * 0.03, y: -0.19, s: [0.004, 0.08, 0.004] });
  const g = new THREE.Group();
  g.add(mesh(kit.build()));
  return g;
}

function haven(color: number, group: THREE.Group) {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  kit.add(box, '#a7a0a6', { y: 0.02, s: [0.3, 0.05, 0.3] });
  kit.add(box, WALL, { y: 0.115, s: [0.25, 0.15, 0.25] });
  for (let i = 0; i < 3; i++) kit.add(box, WOOD, { y: 0.07 + i * 0.045, s: [0.256, 0.012, 0.256] });
  // Stromy dach w podhalańskim stylu, w kolorze gracza.
  kit.add(gable, c.main, { y: 0.18, s: [0.38, 0.25, 0.36] });
  kit.add(gable, c.dark, { y: 0.172, s: [0.4, 0.05, 0.38] });
  kit.add(gable, WALL, { y: 0.19, s: [0.22, 0.16, 0.365] });
  kit.add(box, DARK, { y: 0.09, z: 0.127, s: [0.065, 0.1, 0.012] });
  kit.add(box, '#ffd873', { y: 0.235, z: 0.184, s: [0.05, 0.05, 0.008] });
  kit.add(box, '#a7a0a6', { x: 0.09, y: 0.36, z: -0.07, s: [0.05, 0.14, 0.05] });
  // Maszt cumowniczy.
  kit.add(tube6, WOOD, { x: 0.24, y: 0.2, z: 0.02, s: [0.013, 0.42, 0.013] });
  kit.add(tube6, WOOD, { x: 0.2, y: 0.39, z: 0.02, rz: Math.PI / 2, s: [0.01, 0.1, 0.01] });
  group.add(mesh(kit.build()));
  const b = balloon(color);
  b.position.set(0.24, 0.78, 0.02);
  b.userData.float = 0.03;
  group.add(b);
}

function mill(color: number, group: THREE.Group) {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  kit.add(tube10, '#a7a0a6', { y: 0.03, s: [0.2, 0.07, 0.2] });
  kit.add(taper, WALL, { y: 0.27, s: [0.165, 0.44, 0.165] });
  kit.add(tube10, WOOD, { y: 0.2, s: [0.162, 0.018, 0.162] });
  kit.add(cone10, c.main, { y: 0.59, s: [0.17, 0.22, 0.17] });
  kit.add(cone10, c.dark, { y: 0.505, s: [0.18, 0.05, 0.18] });
  kit.add(box, DARK, { y: 0.115, z: 0.155, s: [0.075, 0.13, 0.03] });
  kit.add(box, '#ffd873', { y: 0.33, z: 0.128, s: [0.05, 0.06, 0.02] });
  group.add(mesh(kit.build()));
  const sails = new Kit();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const at = (d: number, off = 0) => ({ x: Math.sin(a) * d + Math.cos(a) * off, y: Math.cos(a) * d - Math.sin(a) * off });
    sails.add(box, DARK, { ...at(0.17), rz: -a, s: [0.018, 0.36, 0.014] });
    sails.add(box, i % 2 ? WALL : c.main, { ...at(0.21, 0.046), z: 0.004, rz: -a, s: [0.085, 0.25, 0.008] });
  }
  sails.add(ball, c.dark, { s: 0.03 });
  const s = mesh(sails.build());
  s.position.set(0, 0.47, 0.18);
  s.userData.spin = 1.1;
  group.add(s);
}

function market(color: number, group: THREE.Group) {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  const stall = (x: number, z: number, ry: number, k: number) => {
    const local = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
    const put = (g: THREE.BufferGeometry, tint: string, px: number, py: number, pz: number, s: [number, number, number], rx = 0) => {
      const v = new THREE.Vector3(px, py, pz).applyMatrix4(local);
      kit.add(g, tint, { x: v.x, y: v.y, z: v.z, ry, rx, s });
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(tube6, WOOD, sx * 0.1, 0.13, sz * 0.075, [0.01, 0.26, 0.01]);
    put(box, WOOD, 0, 0.085, 0.02, [0.22, 0.03, 0.13]);
    for (let i = 0; i < 5; i++) put(box, i % 2 ? WALL : c.main, -0.1 + i * 0.05, 0.28, 0, [0.05, 0.02, 0.24], 0.28);
    for (let i = 0; i < 4; i++) put(rock, ['#4b82e6', '#f0a21a', '#4eb364', '#a878ea'][(i + k) % 4], -0.075 + i * 0.05, 0.12, 0.03, [0.022, 0.022, 0.022]);
  };
  stall(-0.13, 0.05, 0.35, 0);
  stall(0.14, 0.07, -0.35, 2);
  // Wieża targowa z kopułą.
  kit.add(box, WALL, { y: 0.19, z: -0.12, s: [0.15, 0.36, 0.15] });
  kit.add(box, c.dark, { y: 0.375, z: -0.12, s: [0.18, 0.03, 0.18] });
  kit.add(dome, c.main, { y: 0.39, z: -0.12, s: [0.09, 0.13, 0.09] });
  kit.add(tube6, DARK, { y: 0.56, z: -0.12, s: [0.007, 0.12, 0.007] });
  kit.add(box, '#ffd873', { y: 0.27, z: -0.042, s: [0.06, 0.08, 0.01] });
  kit.add(box, c.light, { x: 0.045, y: 0.59, z: -0.12, s: [0.09, 0.05, 0.006] });
  group.add(mesh(kit.build()));
}

function lighthouse(color: number, group: THREE.Group) {
  const c = PLAYER_COLORS[color];
  const kit = new Kit();
  kit.add(tube10, '#a7a0a6', { y: 0.03, s: [0.19, 0.07, 0.19] });
  for (let i = 0; i < 5; i++) {
    const r = 0.135 - i * 0.013;
    kit.add(tube10, i % 2 ? WALL : c.main, { y: 0.115 + i * 0.1, s: [r, 0.1, r] });
  }
  kit.add(tube10, DARK, { y: 0.575, s: [0.115, 0.022, 0.115] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    kit.add(tube6, DARK, { x: Math.cos(a) * 0.072, z: Math.sin(a) * 0.072, y: 0.64, s: [0.007, 0.12, 0.007] });
  }
  kit.add(cone10, c.dark, { y: 0.755, s: [0.11, 0.12, 0.11] });
  group.add(mesh(kit.build()));
  const lamp = mesh(new Kit().add(ball, '#fff0a8', { s: 0.05 }).build(), glowing);
  lamp.position.y = 0.64;
  lamp.castShadow = false;
  group.add(lamp);
  const beams = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff2b5', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  for (const side of [0, Math.PI]) {
    const g = new THREE.ConeGeometry(0.1, 0.62, 10, 1, true).rotateZ(Math.PI / 2).translate(0.31, 0, 0);
    const beam = new THREE.Mesh(g, beamMat);
    beam.rotation.y = side;
    beams.add(beam);
  }
  beams.position.y = 0.64;
  beams.userData.turn = 0.7;
  group.add(beams);
}

const MODEL: Record<BuildingType, (color: number, group: THREE.Group) => void> = { haven, mill, market, lighthouse };

export function buildBuilding(type: BuildingType, color: number): THREE.Group {
  const g = new THREE.Group();
  MODEL[type](color, g);
  g.add(ring(color));
  return g;
}

/** Most linowy między dwoma punktami. Łuk lekko opada, a liny i proporce mają kolor gracza. */
export function buildBridge(a: THREE.Vector3, b: THREE.Vector3, color: number | null): THREE.BufferGeometry {
  const c = color === null ? { main: '#ffffff', light: '#ffffff', dark: '#ffffff' } : PLAYER_COLORS[color];
  const kit = new Kit();
  const dir = b.clone().sub(a);
  const yaw = Math.atan2(dir.x, dir.z);
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.085);
  const at = (t: number, lift = 0) => {
    const p = a.clone().lerp(b, t);
    p.y += -0.09 * 4 * t * (1 - t) + lift;
    return p;
  };
  const n = 11;
  for (let i = 0; i <= n; i++) {
    const p = at(i / n);
    kit.add(box, i % 2 ? '#c48a4d' : '#a86f38', { x: p.x, y: p.y, z: p.z, ry: yaw, s: [0.17, 0.018, 0.052] });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const p = at(i / 6, 0.1).addScaledVector(side, s);
      const q = at((i + 1) / 6, 0.1).addScaledVector(side, s);
      const mid = p.clone().add(q).multiplyScalar(0.5);
      const len = p.distanceTo(q);
      kit.add(box, c.main, { x: mid.x, y: mid.y, z: mid.z, ry: yaw, rx: -Math.asin((q.y - p.y) / len), s: [0.034, 0.034, len * 1.04] });
    }
    for (const t of [0, 1]) {
      const p = at(t, 0.07).addScaledVector(side, s);
      kit.add(tube6, DARK, { x: p.x, y: p.y, z: p.z, s: [0.018, 0.2, 0.018] });
      kit.add(rock, c.light, { x: p.x, y: p.y + 0.12, z: p.z, s: 0.028 });
    }
  }
  return kit.build();
}

export function buildStorm(): THREE.Group {
  const rand = makeRand(5);
  const g = new THREE.Group();
  const kit = new Kit();
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 0.3], [0.27, -0.02, 0.05, 0.22], [-0.28, -0.01, 0.02, 0.23], [0.1, 0.13, -0.08, 0.22],
    [-0.13, 0.12, 0.05, 0.2], [0.42, -0.05, -0.02, 0.13], [-0.44, -0.05, -0.02, 0.14], [0.08, -0.03, 0.2, 0.2], [-0.12, -0.03, -0.18, 0.2],
  ];
  for (const [x, y, z, r] of puffs) kit.add(ball, '#4b5372', { x, y, z, s: [r, r * 0.78, r], ry: rand() * 3 }, 0.09, rand);
  g.add(mesh(kit.build()));
  const boltShape = new THREE.Shape();
  boltShape.moveTo(0.02, 0).lineTo(-0.09, -0.24).lineTo(-0.01, -0.22).lineTo(-0.06, -0.48).lineTo(0.09, -0.16).lineTo(0.02, -0.18).lineTo(0.08, 0).closePath();
  const bolt = new THREE.Mesh(
    new THREE.ExtrudeGeometry(boltShape, { depth: 0.02, bevelEnabled: false }),
    new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true }),
  );
  bolt.position.set(0, -0.14, 0.12);
  bolt.name = 'bolt';
  g.add(bolt);
  const drops = 70;
  const pos = new Float32Array(drops * 6);
  for (let i = 0; i < drops; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.42;
    const y = -rand() * 0.75;
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r - 0.012, y - 0.08, Math.sin(a) * r], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#dbe8ff', transparent: true, opacity: 0.65 }));
  rain.position.y = -0.1;
  rain.name = 'rain';
  g.add(rain);
  return g;
}

/** Kłąb chmury z kilku spłaszczonych brył. */
export function buildCloud(seed: number): THREE.BufferGeometry {
  const rand = makeRand(seed + 300);
  const kit = new Kit();
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const r = (0.55 - Math.abs(t) * 0.55) * (0.8 + rand() * 0.5) + 0.16;
    kit.add(ball, '#ffffff', { x: t * 2.5, y: r * 0.3, z: (rand() - 0.5) * 0.6, s: [r * 1.15, r * 0.7, r], ry: rand() * 3 });
  }
  return kit.build();
}
