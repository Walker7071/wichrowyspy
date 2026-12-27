import { describe, expect, it } from 'vitest';
import { RESOURCES, TARGETS, newGame, playOut, scoreOf, type BotLevel } from '../src/engine';

const play = (levels: BotLevel[], seed: number) =>
  playOut(newGame(levels.map((bot, i) => ({ name: bot, color: i, bot })), TARGETS.standard, seed));

describe('boty', () => {
  it.each([2, 3, 4])('kończą partie na %i graczy bez niedozwolonych ruchów', (n) => {
    for (let seed = 0; seed < 25; seed++) {
      const s = play((['hard', 'normal', 'easy', 'hard'] as BotLevel[]).slice(0, n), seed * 101);
      expect(s.phase).toBe('over');
      expect(scoreOf(s, s.winner!).total).toBeGreaterThanOrEqual(s.target);
      for (const p of s.players) for (const r of RESOURCES) expect(p.hand[r]).toBeGreaterThanOrEqual(0);
    }
  });

  it('trudny bot wygrywa z łatwym', () => {
    let hard = 0;
    for (let seed = 0; seed < 40; seed++) {
      const s = play(seed % 2 ? ['hard', 'easy'] : ['easy', 'hard'], seed * 37);
      if (s.players[s.winner!].bot === 'hard') hard++;
    }
    expect(hard).toBeGreaterThan(26);
  });
});
