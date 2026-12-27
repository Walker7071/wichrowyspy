import * as THREE from 'three';
import type { Kind } from '../engine';
import { Kit, ball, box, cone6, dome, isleBody, makeRand, rock, taper, tube10, tube6, type Rand } from './geometry';

export const ISLE_RADIUS = 0.7;

/** Kąt liczony od północy zgodnie z zegarem. Mosty wychodzą co 60°, więc scenografia stoi między nimi. */
const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.sin(a) * r, z: -Math.cos(a) * r };
};
/** Narożniki wolne od mostów. W 210° stoi tabliczka wyspy, więc zostaje pusty. */
const CORNERS = [30, 90, 150, 270, 330];

const STONE = ['#8d8592', '#7a7283', '#9c94a0', '#6d6678'];

function vine(kit: Kit, rand: Rand) {
  for (const deg of CORNERS) {
    const p = polar(deg + (rand() - 0.5) * 12, 0.47 + rand() * 0.06);
    const h = 0.16 + rand() * 0.12;
    kit.add(tube6, '#7b5230', { ...p, y: h / 2, s: [0.022, h, 0.022], rz: (rand() - 0.5) * 0.25 });
    kit.add(ball, '#2f8f4e', { ...p, y: h + 0.06, s: [0.12, 0.1, 0.12], ry: rand() * 3 }, 0.07, rand);
    kit.add(ball, '#4eb364', { x: p.x + 0.05, y: h + 0.13, z: p.z - 0.02, s: 0.07, ry: rand() * 3 }, 0.07, rand);
  }
  // Pnącza zwisające z krawędzi.
  for (let i = 0; i < 11; i++) {
    const a = rand() * 360;
    const len = 0.16 + rand() * 0.34;
    const p = polar(a, ISLE_RADIUS * 0.95);
    kit.add(tube6, '#2f8f4e', { ...p, y: -len / 2, s: [0.014, len, 0.014] });
    for (let k = 0; k < 3; k++) {
      kit.add(rock, k % 2 ? '#4eb364' : '#38a05a', { x: p.x, z: p.z, y: -len * (0.35 + k * 0.32), s: [0.036, 0.026, 0.036], ry: rand() * 3 });
    }
  }
}

function flax(kit: Kit, rand: Rand) {
  for (const deg of CORNERS) {
    const base = polar(deg, 0.48);
    for (let row = -1; row <= 1; row++) {
      for (let k = -2; k <= 2; k++) {
        const x = base.x + row * 0.07 + (rand() - 0.5) * 0.015;
        const z = base.z + k * 0.047;
        if (Math.hypot(x, z) > ISLE_RADIUS * 0.93 || Math.hypot(x, z) < 0.31) continue;
        const h = 0.08 + rand() * 0.04;
        kit.add(cone6, '#6fae7d', { x, y: h / 2, z, s: [0.016, h, 0.016] });
        kit.add(rock, rand() > 0.3 ? '#4b82e6' : '#7fa9f5', { x, y: h + 0.008, z, s: [0.027, 0.02, 0.027], ry: rand() * 3 });
      }
    }
  }
  const p = polar(330, 0.5);
  kit.add(cone6, '#e9dcae', { ...p, y: 0.1, s: [0.07, 0.2, 0.07] });
  kit.add(tube6, '#b9905a', { ...p, y: 0.11, s: [0.05, 0.02, 0.05] });
}

function honey(kit: Kit, rand: Rand) {
  for (const deg of [30, 90, 330]) {
    const p = polar(deg + (rand() - 0.5) * 10, 0.48);
    // Ul z plecionej słomy: coraz mniejsze pierścienie.
    [0.085, 0.09, 0.08, 0.06, 0.034].forEach((r, i) =>
      kit.add(tube10, i % 2 ? '#d99a2b' : '#efb84a', { ...p, y: 0.05 + i * 0.036, s: [r, 0.036, r] }),
    );
    kit.add(box, '#7b5230', { ...p, y: 0.016, s: [0.2, 0.026, 0.2] });
    kit.add(box, '#4a2d15', { x: p.x, y: 0.07, z: p.z + 0.088, s: [0.034, 0.03, 0.014] });
  }
  for (let i = 0; i < 46; i++) {
    const p = polar(rand() * 360, 0.3 + rand() * 0.35);
    const a = ((Math.atan2(p.x, -p.z) * 180) / Math.PI + 360) % 360;
    if (Math.abs(a - 210) < 22) continue;
    kit.add(rock, ['#fff2b0', '#ffffff', '#ffb52e', '#f58a4b'][i % 4], { ...p, y: 0.025, s: [0.02, 0.018, 0.02] });
  }
  const t = polar(150, 0.5);
  kit.add(tube6, '#7b5230', { ...t, y: 0.09, s: [0.024, 0.18, 0.024] });
  kit.add(ball, '#b8c23e', { ...t, y: 0.24, s: [0.13, 0.11, 0.13] }, 0.08, rand);
}

function copper(kit: Kit, rand: Rand) {
  for (const deg of CORNERS) {
    const p = polar(deg + (rand() - 0.5) * 14, 0.48);
    const h = 0.14 + rand() * 0.2;
    kit.add(taper, '#a8502b', { ...p, y: h / 2, s: [0.13, h, 0.12], ry: rand() * 3 }, 0.07, rand);
    kit.add(taper, '#c96f42', { x: p.x + 0.02, z: p.z, y: h + 0.03, s: [0.085, 0.07, 0.08], ry: rand() * 3 }, 0.06, rand);
    kit.add(rock, '#ffb07c', { x: p.x * 0.8, z: p.z * 0.8, y: 0.035, s: 0.035, ry: rand() * 3 });
    kit.add(rock, '#3fa58d', { x: p.x * 0.9 + 0.09, z: p.z * 0.88, y: 0.03, s: 0.03, ry: rand() * 3 });
  }
  const m = polar(330, 0.42);
  kit.add(box, '#3b2417', { ...m, y: 0.055, s: [0.1, 0.11, 0.03] });
  kit.add(box, '#7b5230', { x: m.x - 0.056, z: m.z + 0.01, y: 0.06, s: [0.02, 0.13, 0.04] });
  kit.add(box, '#7b5230', { x: m.x + 0.056, z: m.z + 0.01, y: 0.06, s: [0.02, 0.13, 0.04] });
  kit.add(box, '#7b5230', { x: m.x, z: m.z + 0.01, y: 0.13, s: [0.16, 0.022, 0.05] });
}

function crystal(kit: Kit, rand: Rand) {
  const tints = ['#a878ea', '#8b54cf', '#c9a6fb', '#7440bb'];
  for (const deg of CORNERS) {
    const p = polar(deg + (rand() - 0.5) * 10, 0.49);
    for (let k = 0; k < 4; k++) {
      const h = (k === 0 ? 0.32 : 0.13) + rand() * 0.12;
      const w = k === 0 ? 0.055 : 0.035;
      const lean = { rz: (rand() - 0.5) * (k ? 0.9 : 0.25), rx: (rand() - 0.5) * (k ? 0.9 : 0.25) };
      const at = { x: p.x + (k ? (rand() - 0.5) * 0.17 : 0), z: p.z + (k ? (rand() - 0.5) * 0.17 : 0) };
      kit.add(tube6, tints[k], { ...at, ...lean, y: h / 2, s: [w, h, w] }, 0.1, rand);
      const up = new THREE.Vector3(0, h / 2 + w, 0).applyEuler(new THREE.Euler(lean.rx, 0, lean.rz, 'YXZ'));
      kit.add(cone6, tints[(k + 2) % 4], { x: at.x + up.x, z: at.z + up.z, y: h / 2 + up.y, ...lean, s: [w, w * 2, w] }, 0.1, rand);
    }
  }
  for (let i = 0; i < 5; i++) {
    kit.add(cone6, '#9a6ade', { ...polar(rand() * 360, 0.44 * rand() + 0.1), y: -0.62, rx: Math.PI, s: [0.06, 0.4 + rand() * 0.3, 0.06] }, 0.1, rand);
  }
}

function ruins(kit: Kit, rand: Rand) {
  const pillar = (deg: number, r: number, h: number) => {
    const p = polar(deg, r);
    kit.add(box, '#a9b3bb', { ...p, y: 0.02, s: [0.13, 0.04, 0.13] });
    kit.add(tube10, '#d5dbdf', { ...p, y: h / 2 + 0.03, s: [0.042, h, 0.042] }, 0.05, rand);
    return p;
  };
  const a = pillar(318, 0.47, 0.34);
  const b = pillar(345, 0.47, 0.34);
  kit.add(box, '#bcc5cb', { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: 0.4, s: [0.36, 0.06, 0.12], ry: 0.45 });
  pillar(32, 0.48, 0.24);
  pillar(90, 0.5, 0.13);
  pillar(270, 0.5, 0.18);
  const f = polar(150, 0.47);
  kit.add(tube10, '#c6ced3', { ...f, y: 0.045, rz: Math.PI / 2, ry: 0.5, s: [0.042, 0.26, 0.042] });
  // Resztki sterowca dawnych lotników.
  for (let i = 0; i < 4; i++) {
    const p = polar(60 + i * 9, 0.44);
    kit.add(new THREE.TorusGeometry(0.09, 0.009, 4, 10, Math.PI), '#8a6a45', { ...p, y: 0.01, ry: 0.9 });
  }
  for (let i = 0; i < 9; i++) {
    kit.add(rock, i % 3 ? '#8fae8a' : '#b7c0c6', { ...polar(rand() * 360, 0.32 + rand() * 0.3), y: 0.015, s: [0.05, 0.025, 0.04], ry: rand() * 3 });
  }
  kit.add(dome, '#8fae8a', { ...polar(265, 0.36), y: 0, s: [0.07, 0.04, 0.06] });
}

const LOOK: Record<Kind, { ground: string[]; soil: string; dress: (kit: Kit, rand: Rand) => void }> = {
  vine: { ground: ['#6cc070', '#5db566', '#7bcb7a'], soil: '#7a5a3c', dress: vine },
  flax: { ground: ['#b9d9b0', '#a9d0a6', '#c6e2b9'], soil: '#8a6d4e', dress: flax },
  honey: { ground: ['#f3cf66', '#ecc255', '#f8da7c'], soil: '#9a6a34', dress: honey },
  copper: { ground: ['#e0935f', '#d58452', '#e9a372'], soil: '#8c4526', dress: copper },
  crystal: { ground: ['#dccff2', '#cfc0ec', '#e7def8'], soil: '#7d68a3', dress: crystal },
  ruins: { ground: ['#b4c4b2', '#a7b9a8', '#c1cebc'], soil: '#77716b', dress: ruins },
};

export function buildIsle(kind: Kind, seed: number): THREE.BufferGeometry {
  const rand = makeRand(seed + 11);
  const look = LOOK[kind];
  const kit = new Kit();
  kit.raw(isleBody(rand, ISLE_RADIUS, look.ground, look.soil, STONE));
  look.dress(kit, rand);
  return kit.build();
}
