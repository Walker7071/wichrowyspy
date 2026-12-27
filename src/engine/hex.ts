import type { Dir, Isle } from './types';

/** Sąsiedzi pola w układzie osiowym dla heksów z płaską górą, od północy zgodnie z zegarem. */
export const DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

export const ALL_DIRS: readonly Dir[] = [0, 1, 2, 3, 4, 5];

export const cellKey = (q: number, r: number) => `${q},${r}`;

export const distance = (a: { q: number; r: number }, b: { q: number; r: number }) =>
  (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

export const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export const edgeEnds = (key: string): [number, number] => {
  const [a, b] = key.split('-').map(Number);
  return [a, b];
};

export interface Topology {
  /** neighbours[id][dir] to id sąsiedniej wyspy albo -1. */
  neighbours: number[][];
  edges: string[];
  edgesOf: string[][];
}

const cache = new WeakMap<Isle[], Topology>();
const bySignature = new Map<string, Topology>();

/** Układ sąsiedztwa nie zmienia się w trakcie partii, więc liczymy go raz na mapę. */
export function topology(isles: Isle[]): Topology {
  const hit = cache.get(isles);
  if (hit) return hit;
  const signature = isles.map((i) => cellKey(i.q, i.r)).join(';');
  let topo = bySignature.get(signature);
  if (!topo) {
    const at = new Map(isles.map((i) => [cellKey(i.q, i.r), i.id]));
    const neighbours = isles.map((i) => DIRS.map(([dq, dr]) => at.get(cellKey(i.q + dq, i.r + dr)) ?? -1));
    const edges = new Set<string>();
    const edgesOf = neighbours.map((ns, id) =>
      ns.filter((n) => n >= 0).map((n) => {
        const key = edgeKey(id, n);
        edges.add(key);
        return key;
      }),
    );
    topo = { neighbours, edges: [...edges], edgesOf };
    if (bySignature.size > 64) bySignature.clear();
    bySignature.set(signature, topo);
  }
  cache.set(isles, topo);
  return topo;
}
