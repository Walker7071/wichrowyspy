import { DIRS, cellKey, distance } from './hex';
import { randomInt, shuffle } from './rng';
import { RESOURCES, type Dir, type Isle, type Kind } from './types';

const RADIUS = 3;
const SIZE: Record<number, { isles: number; ruins: number }> = {
  2: { isles: 21, ruins: 1 },
  3: { isles: 26, ruins: 2 },
  4: { isles: 31, ruins: 2 },
};

type Cell = { q: number; r: number };

const around = (cells: Map<string, Cell>, c: Cell) =>
  DIRS.map(([dq, dr]) => cells.get(cellKey(c.q + dq, c.r + dr))).filter((n): n is Cell => !!n);

function connected(cells: Map<string, Cell>): boolean {
  const first = cells.values().next().value;
  if (!first) return false;
  const seen = new Set([cellKey(first.q, first.r)]);
  const queue = [first];
  while (queue.length) {
    for (const n of around(cells, queue.pop()!)) {
      const key = cellKey(n.q, n.r);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(n);
      }
    }
  }
  return seen.size === cells.size;
}

/** Wycina z dużego heksagonu dziury i zatoki, pilnując, by żadna wyspa nie została na uboczu. */
function carve(rng: { rng: number }, count: number): Cell[] {
  const cells = new Map<string, Cell>();
  for (let q = -RADIUS; q <= RADIUS; q++) {
    for (let r = -RADIUS; r <= RADIUS; r++) {
      if (Math.abs(q + r) <= RADIUS) cells.set(cellKey(q, r), { q, r });
    }
  }
  let guard = 2000;
  while (cells.size > count && guard-- > 0) {
    const list = [...cells.values()];
    const c = list[randomInt(rng, list.length)];
    // Brzeg wycinamy chętniej niż środek, ale dziury w środku też się zdarzają.
    const d = distance(c, { q: 0, r: 0 });
    if (randomInt(rng, 10) > [0, 1, 3, 9][d]) continue;
    const key = cellKey(c.q, c.r);
    const near = around(cells, c);
    cells.delete(key);
    if (near.some((n) => around(cells, n).length < 3) || !connected(cells)) cells.set(key, c);
  }
  return [...cells.values()].sort((a, b) => a.q - b.q || a.r - b.r);
}

export function generateMap(rng: { rng: number }, players: number): Isle[] {
  const { isles: count, ruins } = SIZE[players];
  const cells = carve(rng, count);
  const index = new Map(cells.map((c, i) => [cellKey(c.q, c.r), i]));
  const near = cells.map((c) =>
    DIRS.map(([dq, dr]) => index.get(cellKey(c.q + dq, c.r + dr))).filter((n): n is number => n !== undefined),
  );

  let best: Isle[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 160 && bestScore > 0; attempt++) {
    const kinds: Kind[] = shuffle(
      rng,
      cells.map((_, i) => (i < ruins ? 'ruins' : RESOURCES[(i - ruins + attempt) % 5])),
    );
    const vanes = shuffle(
      rng,
      cells.slice(ruins).map((_, i) => ((i + attempt) % 6) as Dir),
    );
    let v = 0;
    const isles: Isle[] = cells.map((c, id) => ({
      id,
      q: c.q,
      r: c.r,
      kind: kinds[id],
      vane: kinds[id] === 'ruins' ? null : vanes[v++],
    }));
    let score = 0;
    const seen = new Set<string>();
    for (const isle of isles) {
      if (isle.vane !== null) {
        const pair = `${isle.kind}${isle.vane}`;
        if (seen.has(pair)) score += 3;
        seen.add(pair);
      }
      for (const n of near[isle.id]) {
        if (n < isle.id) continue;
        if (isles[n].kind === isle.kind) score += isle.kind === 'ruins' ? 12 : 3;
        if (isles[n].vane === isle.vane) score += 1;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      best = isles;
    }
  }
  return best;
}
