import { describe, expect, it } from 'vitest';
import {
  COST,
  HAND_LIMIT,
  RESOURCES,
  apply,
  botMove,
  edgeEnds,
  gainsFor,
  hand,
  inNetwork,
  legalBridges,
  legalHavens,
  newGame,
  scoreOf,
  stormTargets,
  total,
  type Dir,
  type GameState,
} from '../src/engine';

const start = (n = 2, seed = 3, target = 12) =>
  newGame(
    Array.from({ length: n }, (_, i) => ({ name: `G${i}`, color: i, bot: null })),
    target,
    seed,
  );

/** Partia tuż po rozstawieniu, w fazie głównej pierwszego gracza. */
function ready(n = 2, seed = 3): GameState {
  let s = start(n, seed);
  while (s.phase !== 'roll') {
    const m = botMove(s, true);
    if (m.kind === 'act') s = apply(s, m.action).state;
  }
  return { ...structuredClone(s), phase: 'main' };
}
const rich = (s: GameState, p = 0) => {
  s.players[p].hand = hand({ vine: 9, flax: 9, honey: 9, copper: 9, crystal: 9 });
  return s;
};

describe('rozstawienie', () => {
  it('idzie wężykiem i kończy się turą pierwszego gracza', () => {
    let s = start(3);
    const order: number[] = [];
    while (s.phase !== 'roll') {
      if (s.phase === 'setupHaven') order.push(s.turn);
      const m = botMove(s, true);
      if (m.kind === 'act') s = apply(s, m.action).state;
    }
    expect(order).toEqual([0, 1, 2, 2, 1, 0]);
    expect(s.turn).toBe(0);
    expect(s.players.every((p) => total(p.hand) >= 2)).toBe(true);
  });

  it('nie pozwala stawiać obok innej przystani ani na ruinach', () => {
    const s = start();
    const first = legalHavens(s, 0)[0];
    let next = apply(s, { t: 'setupHaven', isle: first }).state;
    next = apply(next, { t: 'setupBridge', key: legalBridges(next, 0)[0] }).state;
    const legal = legalHavens(next, 1);
    expect(legal).not.toContain(first);
    expect(legal.every((i) => next.isles[i].kind !== 'ruins')).toBe(true);
    const ruins = s.isles.find((i) => i.kind === 'ruins')!.id;
    expect(() => apply(s, { t: 'setupHaven', isle: ruins })).toThrow();
  });
});

describe('wiatr', () => {
  it('przynosi surowce ze wszystkich wysp w sieci, a młyn podwaja zbiór', () => {
    const s = ready();
    const mine = s.isles.find((i) => s.buildings[i.id]?.owner === 0)!;
    s.storm = s.isles.find((i) => i.kind === 'ruins')!.id;
    const dir = mine.vane as Dir;
    const at = (st: GameState) => gainsFor(st, dir, 0).find((g) => g.isle === mine.id)?.n;
    expect(at(s)).toBe(1);
    s.buildings[mine.id].type = 'mill';
    expect(at(s)).toBe(2);
    s.storm = mine.id;
    expect(at(s)).toBeUndefined();
  });

  it('pozwala wybrać tylko jeden z dwóch wylosowanych kierunków', () => {
    let s: GameState = { ...ready(), phase: 'roll' };
    for (let i = 0; i < 40 && s.phase !== 'chooseWind'; i++) s = apply({ ...s, rng: i, phase: 'roll' }, { t: 'roll' }).state;
    expect(s.phase).toBe('chooseWind');
    const wrong = ([0, 1, 2, 3, 4, 5] as Dir[]).find((d) => !s.winds!.includes(d))!;
    expect(() => apply(s, { t: 'chooseWind', dir: wrong })).toThrow();
    const { state, events } = apply(s, { t: 'chooseWind', dir: s.winds![0] });
    expect(state.phase).toBe('main');
    const ev = events.find((e) => e.t === 'wind')!;
    const nothing = ev.t === 'wind' && !ev.gains.some((g) => g.player === 0);
    expect(events.some((e) => e.t === 'fished')).toBe(nothing);
  });

  it('wichura ścina nadmiar kart, ale nie posiadaczom latarni', () => {
    const base = ready();
    rich(base, 0);
    rich(base, 1);
    const isle = Number(Object.keys(base.buildings).find((k) => base.buildings[Number(k)].owner === 1));
    base.buildings[isle].type = 'lighthouse';
    let i = 0;
    let out = apply({ ...base, phase: 'roll', rng: i }, { t: 'roll' });
    while (out.state.phase !== 'storm') out = apply({ ...base, phase: 'roll', rng: ++i }, { t: 'roll' });
    expect(total(out.state.players[0].hand)).toBe(HAND_LIMIT);
    expect(total(out.state.players[1].hand)).toBeGreaterThanOrEqual(47);
    const targets = stormTargets(out.state, out.state.wind!);
    expect(targets).not.toContain(out.state.storm);
    expect(apply(out.state, { t: 'moveStorm', isle: targets[0] }).state.storm).toBe(targets[0]);
  });
});

describe('budowa', () => {
  it('pobiera koszt i pilnuje połączenia z siecią', () => {
    const s = rich(ready());
    const key = legalBridges(s, 0).find((k) => edgeEnds(k).some((i) => !inNetwork(s, i, 0) && !s.buildings[i]))!;
    const { state } = apply(s, { t: 'bridge', key });
    for (const r of RESOURCES) expect(state.players[0].hand[r]).toBe(9 - COST.bridge[r]);
    const isle = edgeEnds(key).find((i) => !inNetwork(s, i, 0))!;
    expect(legalHavens(state, 0)).toContain(isle);
    const before = scoreOf(state, 0).total;
    const built = apply(state, { t: 'haven', isle }).state;
    expect(scoreOf(built, 0).total).toBeGreaterThan(before);
    const far = s.isles.find((i) => !s.buildings[i.id] && !inNetwork(s, i.id, 0))!;
    expect(() => apply(s, { t: 'haven', isle: far.id })).toThrow();
  });

  it('nie rusza stanu wejściowego', () => {
    const s = rich(ready());
    const copy = structuredClone(s);
    apply(s, { t: 'discover' });
    expect(s).toEqual(copy);
  });

  it('odrzuca budowę bez surowców', () => {
    const s = ready();
    s.players[0].hand = hand();
    expect(() => apply(s, { t: 'bridge', key: legalBridges(s, 0)[0] })).toThrow();
    expect(() => apply(s, { t: 'discover' })).toThrow();
  });
});

describe('wymiana', () => {
  it('kurs banku to 3:1, z targiem 2:1, a na jarmarku 1:1', () => {
    const s = rich(ready());
    const paid = (st: GameState) => 9 - apply(st, { t: 'bank', give: 'vine', get: 'crystal' }).state.players[0].hand.vine;
    expect(paid(s)).toBe(3);
    const isle = Number(Object.keys(s.buildings).find((k) => s.buildings[Number(k)].owner === 0));
    s.buildings[isle].type = 'market';
    expect(paid(s)).toBe(2);
    s.players[0].cards = ['fair'];
    const fair = apply(s, { t: 'playFair' }).state;
    expect(paid(fair)).toBe(1);
    expect(fair.fair).toBe(3);
  });

  it('między graczami niczego nie tworzy ani nie gubi', () => {
    const s = rich(rich(ready()), 1);
    const sum = (st: GameState) => st.players.reduce((n, p) => n + total(p.hand), 0);
    const { state } = apply(s, { t: 'trade', with: 1, give: hand({ vine: 2 }), get: hand({ honey: 1 }) });
    expect(sum(state)).toBe(sum(s));
    expect(state.players[0].hand).toMatchObject({ vine: 7, honey: 10 });
    expect(() => apply(s, { t: 'trade', with: 1, give: hand({ vine: 1 }), get: hand() })).toThrow();
  });
});

describe('odkrycia', () => {
  it('pozwala zagrać tylko jedno na turę', () => {
    const s = ready();
    s.players[0].cards = ['wreck', 'wreck'];
    const { state } = apply(s, { t: 'playWreck' });
    expect(total(state.players[0].hand)).toBe(total(s.players[0].hand) + 3);
    expect(() => apply(state, { t: 'playWreck' })).toThrow();
  });

  it('balon pozwala zbudować przystań bez mostu', () => {
    const s = rich(ready());
    s.players[0].cards = ['balloon'];
    const far = s.isles.find((i) => !s.buildings[i.id] && !inNetwork(s, i.id, 0))!;
    const { state } = apply(s, { t: 'playBalloon' });
    const built = apply(state, { t: 'haven', isle: far.id }).state;
    expect(built.buildings[far.id].owner).toBe(0);
    expect(built.balloon).toBe(false);
  });
});

it('kończy grę, gdy aktywny gracz osiągnie cel', () => {
  const s = rich(ready());
  s.target = scoreOf(s, 0).total + 1;
  const isle = Number(Object.keys(s.buildings).find((k) => s.buildings[Number(k)].owner === 0));
  const { state } = apply(s, { t: 'upgrade', isle, to: 'market' });
  expect(state).toMatchObject({ phase: 'over', winner: 0 });
  expect(() => apply(state, { t: 'endTurn' })).toThrow();
});
