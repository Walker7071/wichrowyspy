import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Rand = () => number;

export function makeRand(seed: number): Rand {
  let a = (seed * 2654435761) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Place {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  s?: number | [number, number, number];
}

const color = new THREE.Color();

/** Zbiera proste bryły w jedną siatkę z kolorem w wierzchołkach, żeby wyspa była jednym rysowaniem. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, tint: string | number, at: Place = {}, jitter = 0, rand?: Rand): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    const s = at.s ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0, 'YXZ')),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    g.applyMatrix4(m);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      color.set(tint);
      if (jitter && rand) color.offsetHSL((rand() - 0.5) * jitter * 0.15, 0, (rand() - 0.5) * jitter);
      for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  /** Dodaje gotową geometrię, która ma już kolory. */
  raw(g: THREE.BufferGeometry): this {
    this.parts.push(g);
    return this;
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    merged.computeVertexNormals();
    this.parts = [];
    return merged;
  }
}

export const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 });
export const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });

/* Podstawowe bryły współdzielone przez wszystkie modele. */
export const box = new THREE.BoxGeometry(1, 1, 1);
export const ball = new THREE.IcosahedronGeometry(1, 1);
export const rock = new THREE.IcosahedronGeometry(1, 0);
export const cone4 = new THREE.ConeGeometry(1, 1, 4);
export const cone6 = new THREE.ConeGeometry(1, 1, 6);
export const cone10 = new THREE.ConeGeometry(1, 1, 10);
export const tube6 = new THREE.CylinderGeometry(1, 1, 1, 6);
export const tube10 = new THREE.CylinderGeometry(1, 1, 1, 10);
export const taper = new THREE.CylinderGeometry(0.72, 1, 1, 8);
export const dome = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);

/** Dach dwuspadowy: podstawa 1x1, wysokość 1, kalenica wzdłuż osi Z. */
export const gable = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0, 1).closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();

/** Bryła wyspy: pierścienie z szumem od darni po skalny czubek na dole. */
export function isleBody(rand: Rand, radius: number, ground: string[], soil: string, stone: string[]): THREE.BufferGeometry {
  const n = 18;
  const wobble = Array.from({ length: n }, () => 0.93 + rand() * 0.12);
  const ring = (y: number, scale: number, noise: number, lift = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.06;
      const r = radius * wobble[i] * scale * (1 + (rand() - 0.5) * noise);
      return new THREE.Vector3(Math.cos(a) * r, y + (rand() - 0.5) * lift, Math.sin(a) * r);
    });
  const rings = [
    ring(0.012, 0.46, 0.1, 0.006),
    ring(0.004, 0.78, 0.06, 0.012),
    ring(-0.03, 1, 0, 0.02),
    ring(-0.13, 0.98, 0.04, 0.05),
    ring(-0.36, 0.8, 0.16, 0.12),
    ring(-0.66, 0.5, 0.26, 0.18),
    ring(-0.95, 0.2, 0.5, 0.2),
  ];
  const top = new THREE.Vector3(0, 0.015, 0);
  const tip = new THREE.Vector3((rand() - 0.5) * 0.12, -1.18 - rand() * 0.25, (rand() - 0.5) * 0.12);
  const pos: number[] = [];
  const col: number[] = [];
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: string, j: number) => {
    pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    color.set(tint).offsetHSL(0, 0, (rand() - 0.5) * j);
    for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
  };
  const pick = (list: string[]) => list[Math.floor(rand() * list.length)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(top, rings[0][j], rings[0][i], ground[0], 0.008);
    rings.slice(0, -1).forEach((up, k) => {
      const low = rings[k + 1];
      const tint = () => (k < 2 ? pick(ground) : k === 2 ? soil : pick(stone));
      const j2 = k < 2 ? 0.012 : 0.035;
      face(up[i], up[j], low[j], tint(), j2);
      face(up[i], low[j], low[i], tint(), j2);
    });
    face(rings[6][i], rings[6][j], tip, pick(stone), 0.04);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
