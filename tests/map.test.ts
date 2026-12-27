import { describe, expect, it } from 'vitest';
import { newGame, topology } from '../src/engine';

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `G${i}`, color: i, bot: null }));

describe('mapa', () => {
  it.each([2, 3, 4])('dla %i graczy jest spójna i nie ma wysp na uboczu', (n) => {
    for (let seed = 0; seed < 60; seed++) {
      const s = newGame(players(n), 12, seed);
      const topo = topology(s.isles);
      const seen = new Set([0]);
      const queue = [0];
      while (queue.length) {
        for (const next of topo.neighbours[queue.pop()!]) {
          if (next >= 0 && !seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
      expect(seen.size).toBe(s.isles.length);
      expect(Math.min(...topo.neighbours.map((ns) => ns.filter((x) => x >= 0).length))).toBeGreaterThanOrEqual(3);
      expect(s.isles.every((i) => (i.kind === 'ruins') === (i.vane === null))).toBe(true);
    }
  });

  it('rozkłada wiatry i surowce po równo', () => {
    const s = newGame(players(4), 12, 5);
    const count = (list: unknown[]) => Object.values(Object.groupBy(list.map(String), (x) => x)).map((g) => g!.length);
    const real = s.isles.filter((i) => i.kind !== 'ruins');
    for (const c of [count(real.map((i) => i.kind)), count(real.map((i) => i.vane))]) {
      expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(1);
    }
  });

  it('to samo ziarno daje tę samą partię', () => {
    expect(newGame(players(3), 12, 77)).toEqual(newGame(players(3), 12, 77));
  });
});
