/** Rozgrywa partie botów i wypisuje statystyki balansu: npm run simulate -- 200 */
import { bridgesOf, buildingsOf, newGame, playOut, scoreOf, TARGETS, type BotLevel } from '../src/engine';

const games = Number(process.argv[2] ?? 100);
const only = process.argv[3] ? [Number(process.argv[3])] : [2, 3, 4];
const target = TARGETS[(process.argv[4] ?? 'standard') as keyof typeof TARGETS];
const levels = (process.argv[5]?.split(',') ?? []) as BotLevel[];

for (const n of only) {
  const seats = Array(n).fill(0);
  const rounds: number[] = [];
  const winnerTypes: Record<string, number> = {};
  const allGoals: Record<string, [number, number]> = {};
  let unfinished = 0;
  let margin = 0;
  let bridges = 0;
  let found = 0;
  const t0 = performance.now();
  for (let g = 0; g < games; g++) {
    const setup = Array.from({ length: n }, (_, i) => ({
      name: `B${i}`,
      color: i,
      bot: levels[(i + g) % Math.max(1, levels.length)] ?? ('hard' as BotLevel),
    }));
    const s = playOut(newGame(setup, target, 1000 + g * 7919));
    if (s.winner === null) {
      unfinished++;
      continue;
    }
    seats[levels.length ? levels.indexOf(s.players[s.winner].bot!) : s.winner]++;
    rounds.push(s.round);
    for (const b of buildingsOf(s, s.winner)) winnerTypes[b.type] = (winnerTypes[b.type] ?? 0) + 1;
    const second = Math.max(...s.players.filter((p) => p.id !== s.winner).map((p) => scoreOf(s, p.id).total));
    margin += scoreOf(s, s.winner).total - second;
    bridges += bridgesOf(s, s.winner).length;
    found += s.players[s.winner].found;
    for (const goal of s.goals) {
      const e = (allGoals[goal.id] ??= [0, 0]);
      e[1]++;
      if (goal.owner !== null) e[0]++;
    }
  }
  rounds.sort((a, b) => a - b);
  const done = rounds.length || 1;
  const per = (v: number) => (v / done).toFixed(1);
  console.log(
    `${n} graczy | rundy: mediana ${rounds[done >> 1]}, 10-90%: ${rounds[Math.floor(done * 0.1)]}-${rounds[Math.floor(done * 0.9)]}` +
      ` | wygrane ${levels.length ? levels.join('/') : 'wg miejsca'}: ${seats.map((v) => Math.round((v / done) * 100) + '%').join(' ')} | przewaga ${per(margin)}` +
      ` | mosty ${per(bridges)} | odkrycia ${per(found)} | budynki ${JSON.stringify(Object.fromEntries(Object.entries(winnerTypes).map(([k, v]) => [k, per(v)])))}` +
      ` | zaszczyty ${Object.entries(allGoals).map(([k, [a, b]]) => `${k} ${Math.round((a / b) * 100)}%`).join(', ')}` +
      ` | bez końca ${unfinished} | ${((performance.now() - t0) / games).toFixed(0)} ms/partia`,
  );
}
