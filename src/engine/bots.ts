import { ALL_DIRS, edgeEnds, topology } from './hex';
import { nextRandom } from './rng';
import {
  COST,
  GOAL_NEED,
  GOAL_POINTS,
  HAND_LIMIT,
  YIELD,
  apply,
  buildingsOf,
  canPay,
  gainsFor,
  goalProgress,
  hand,
  inNetwork,
  legalBridges,
  legalHavens,
  legalUpgrades,
  rateFor,
  scoreOf,
  stormTargets,
  total,
  yieldFor,
} from './rules';
import { RESOURCES, type Action, type Dir, type GameState, type Hand, type Res, type Upgrade } from './types';

export type BotMove = { kind: 'act'; action: Action } | { kind: 'offer'; give: Hand; get: Hand };

const NOISE = { easy: 2.2, normal: 1.3, hard: 0.04 } as const;
/** Jak dobry musi być ruch dostępny od ręki względem najlepszego planu, żeby nie czekać. */
const PATIENCE = { easy: 0.85, normal: 0.5, hard: 0.35 } as const;
/** Przybliżona wartość jednego surowca liczona w punktach. */
const RES_VALUE = 0.17;

interface Plan {
  action: Action;
  cost: Hand;
  value: number;
}

const act = (action: Action): BotMove => ({ kind: 'act', action });

/** Średni przychód z jednego wiatru dla każdego surowca. */
export function income(s: GameState, player: number): Hand {
  const out = hand();
  for (const isle of s.isles) {
    if (isle.kind !== 'ruins') out[isle.kind] += yieldFor(s, isle.id, player) / 6;
  }
  return out;
}

function weights(inc: Hand): Hand {
  const out = hand();
  for (const r of RESOURCES) out[r] = 0.75 + 0.75 / (1 + 3 * inc[r]);
  return out;
}

const rollsLeft = (s: GameState) => {
  const lead = Math.max(...s.players.map((p) => scoreOf(s, p.id).open));
  return Math.max(3, (1 - lead / s.target) * 11 * s.players.length);
};

/** Ile punktów warte jest zbliżenie się do zaszczytu przez daną akcję. */
function goalValue(s: GameState, after: GameState, me: number): number {
  let v = 0;
  for (const g of s.goals) {
    if (g.owner !== null) continue;
    const need = GOAL_NEED[g.id];
    const before = Math.min(need, goalProgress(s, g.id, me));
    const now = Math.min(need, goalProgress(after, g.id, me));
    if (now <= before) continue;
    const rival = Math.max(...s.players.filter((p) => p.id !== me).map((p) => goalProgress(s, g.id, p.id)));
    const chance = now >= need ? 1 : rival >= need - 1 ? 0.35 : 0.7;
    v += GOAL_POINTS * chance * ((now * now - before * before) / (need * need));
  }
  return v;
}

function plans(s: GameState, me: number, noise: () => number): Plan[] {
  const inc = income(s, me);
  const w = weights(inc);
  const left = rollsLeft(s);
  const score = scoreOf(s, me).total;
  const list: Plan[] = [];
  const gain = (isle: number, delta: number) => {
    const kind = s.isles[isle].kind;
    return kind === 'ruins' ? 0 : (delta / 6) * left * RES_VALUE * w[kind];
  };
  const finish = (points: number) => (score + points >= s.target ? 50 : 0);
  const openSpots = legalHavens({ ...s, balloon: false }, me).length;

  for (const key of legalBridges(s, me)) {
    const [a, b] = edgeEnds(key);
    const target = inNetwork(s, a, me) ? (inNetwork(s, b, me) ? -1 : b) : a;
    const after = { ...s, bridges: { ...s.bridges, [key]: me } };
    let value = goalValue(s, after, me);
    if (target >= 0) {
      value += gain(target, YIELD.bridge);
      if (!s.buildings[target]) value += openSpots === 0 ? 0.55 : openSpots === 1 ? 0.2 : 0.05;
      if (!s.buildings[target] && s.isles[target].kind === 'ruins') value += 0.6;
    }
    list.push({ action: { t: 'bridge', key }, cost: COST.bridge, value: value + noise() * 0.4 });
  }
  for (const isle of legalHavens(s, me)) {
    const after = { ...s, buildings: { ...s.buildings, [isle]: { owner: me, type: 'haven' as const } } };
    const ruins = s.isles[isle].kind === 'ruins';
    const before = yieldFor(s, isle, me);
    const value = 1 + (ruins ? 1.5 : 0) + gain(isle, YIELD.haven - before) + goalValue(s, after, me) + finish(ruins ? 2 : 1);
    list.push({ action: { t: 'haven', isle }, cost: COST.haven, value: value + noise() });
  }
  for (const to of ['mill', 'market', 'lighthouse'] as Upgrade[]) {
    const owned = buildingsOf(s, me).filter((b) => b.type === to).length;
    for (const isle of legalUpgrades(s, me, to)) {
      const after = { ...s, buildings: { ...s.buildings, [isle]: { owner: me, type: to } } };
      let value = 1 + goalValue(s, after, me) + finish(1);
      if (to === 'mill') value += gain(isle, YIELD.mill - YIELD.haven);
      // Pierwszy targ i pierwsza latarnia działają na całą sieć, kolejne dają już tylko punkty.
      if (to === 'market' && !owned) value += total(inc) * left * RES_VALUE * 0.14;
      if (to === 'lighthouse' && !owned) value += (left / 6) * 2.4 * RES_VALUE;
      if (to !== 'mill') value -= gain(isle, 1) * 0.3;
      list.push({ action: { t: 'upgrade', isle, to }, cost: COST[to], value: value + noise() });
    }
  }
  if (s.deck.length) {
    const after = { ...s, players: s.players.map((p) => (p.id === me ? { ...p, found: p.found + 1 } : p)) };
    list.push({
      action: { t: 'discover' },
      cost: COST.discover,
      value: 0.62 + goalValue(s, after, me) + (score + 1 >= s.target ? 0.4 : 0) + noise() * 0.5,
    });
  }
  return list;
}

interface Reach {
  /** Ile kart jeszcze brakuje po wykorzystaniu wymian z bankiem. */
  short: number;
  trades: Action[];
  burned: number;
}

function reach(s: GameState, me: number, cost: Hand): Reach {
  const h = { ...s.players[me].hand };
  const trades: Action[] = [];
  let burned = 0;
  let fair = s.fair;
  let missing = RESOURCES.flatMap((r) => Array<Res>(Math.max(0, cost[r] - h[r])).fill(r));
  while (missing.length) {
    const rate = fair > 0 ? 1 : rateFor({ ...s, fair: 0 }, me);
    const give = [...RESOURCES].sort((a, b) => h[b] - cost[b] - (h[a] - cost[a]))[0];
    if (h[give] - cost[give] < rate) break;
    const get = missing[0];
    h[give] -= rate;
    h[get] += 1;
    burned += rate;
    fair -= 1;
    trades.push({ t: 'bank', give, get });
    missing = missing.slice(1);
  }
  return { short: missing.length, trades, burned };
}

const spend = (p: Plan, r: Reach) => (total(p.cost) + Math.max(0, r.burned - r.trades.length)) * RES_VALUE * 0.62;

function rank(s: GameState, me: number, list: Plan[]) {
  const perRound = Math.max(0.5, total(income(s, me)) * s.players.length);
  return list
    .map((plan) => {
      const r = reach(s, me, plan.cost);
      const net = plan.value - spend(plan, r);
      return { plan, reach: r, net, score: net * Math.pow(0.8, (r.short * 1.6) / perRound) };
    })
    .sort((a, b) => b.score - a.score);
}

/** Wartość karty surowca w ręce gracza: rośnie, gdy brakuje jej do planu, maleje przy nadmiarze. */
function worth(s: GameState, player: number, need: Hand): Hand {
  const w = weights(income(s, player));
  const h = s.players[player].hand;
  const out = hand();
  for (const r of RESOURCES) {
    out[r] = w[r] + (h[r] < need[r] ? 1 : 0) - (h[r] > need[r] ? 0.22 * (h[r] - need[r]) : 0);
  }
  return out;
}

function wish(s: GameState, player: number): Hand {
  const view: GameState = { ...s, turn: player, phase: 'main', balloon: false, fair: 0 };
  return rank(view, player, plans(view, player, () => 0))[0]?.plan.cost ?? hand();
}

/** Czy bot przyjmie ofertę: oddaje `lose`, dostaje `win`. */
export function botAccepts(s: GameState, bot: number, lose: Hand, win: Hand): boolean {
  const me = s.players[bot];
  if (!me.bot || !canPay(me.hand, lose)) return false;
  if (scoreOf(s, s.turn).open >= s.target - 2) return false;
  const w = worth(s, bot, wish(s, bot));
  const value = (h: Hand) => RESOURCES.reduce((sum, r) => sum + h[r] * w[r], 0);
  const margin = { easy: 0.95, normal: 1.12, hard: 1.25 }[me.bot];
  return value(win) >= value(lose) * margin;
}

function setupHaven(s: GameState, me: number, noise: () => number): Action {
  const topo = topology(s.isles);
  const have = income(s, me);
  const ownWinds = new Set(s.isles.filter((i) => inNetwork(s, i.id, me)).map((i) => i.vane));
  const fresh = (id: number, taken?: string) => {
    const isle = s.isles[id];
    if (isle.kind === 'ruins') return 0.15;
    return (have[isle.kind] > 0 || isle.kind === taken ? 0.45 : 1) + (ownWinds.has(isle.vane) ? 0 : 0.2);
  };
  const scored = legalHavens(s, me).map((id) => {
    const near = topo.neighbours[id].filter((n) => n >= 0);
    const best = near.map((n) => fresh(n, s.isles[id].kind)).sort((a, b) => b - a);
    return { id, v: fresh(id) * 2 + (best[0] ?? 0) + (best[1] ?? 0) * 0.5 + near.length * 0.12 + noise() };
  });
  scored.sort((a, b) => b.v - a.v);
  return { t: 'setupHaven', isle: scored[0].id };
}

function setupBridge(s: GameState, me: number, noise: () => number): Action {
  const have = income(s, me);
  const scored = legalBridges(s, me).map((key) => {
    const [a, b] = edgeEnds(key);
    const isle = s.isles[a === s.setupIsle ? b : a];
    const v = isle.kind === 'ruins' ? 0.2 : (have[isle.kind] > 0 ? 0.4 : 1) + (s.buildings[isle.id] ? 0 : 0.35);
    return { key, v: v + noise() };
  });
  scored.sort((a, b) => b.v - a.v);
  return { t: 'setupBridge', key: scored[0].key };
}

const threat = (s: GameState, me: number, p: number) =>
  p === me ? 0 : 0.6 + 0.8 * (scoreOf(s, p).open / Math.max(1, ...s.players.map((o) => scoreOf(s, o.id).open)));

function stormValue(s: GameState, me: number, isle: number, steal: boolean): number {
  let v = -yieldFor(s, isle, me) * 0.9;
  for (const p of s.players) {
    if (p.id === me || !inNetwork(s, isle, p.id)) continue;
    v += threat(s, me, p.id) * (yieldFor(s, isle, p.id) * 0.5 + (total(p.hand) ? (steal ? 1.6 : 0.6) : 0));
  }
  return v;
}

function cardMove(s: GameState, me: number, noise: () => number): Action | null {
  if (s.cardPlayed) return null;
  const p = s.players[me];
  const has = (c: string) => p.cards.includes(c as never);
  if (has('wreck') && total(p.hand) <= HAND_LIMIT) return { t: 'playWreck' };
  if (has('windcaller')) {
    const best = ALL_DIRS.map((dir) => ({ dir, n: gainsFor(s, dir, me).reduce((a, g) => a + g.n, 0) })).sort(
      (a, b) => b.n - a.n,
    )[0];
    if (best.n >= 3) return { t: 'playWindcaller', dir: best.dir };
  }
  if (has('stormherd')) {
    const best = s.isles
      .filter((i) => i.id !== s.storm)
      .map((i) => ({ isle: i.id, v: stormValue(s, me, i.id, true) + noise() }))
      .sort((a, b) => b.v - a.v)[0];
    if (best.v > 2 || (yieldFor(s, s.storm, me) >= 2 && best.v > 0)) return { t: 'playStormherd', isle: best.isle };
  }
  if (has('balloon') && canPay(p.hand, COST.haven)) {
    const view = { ...s, balloon: true };
    const best = rank(view, me, plans(view, me, noise)).find((r) => r.plan.action.t === 'haven');
    const linked = legalHavens(s, me);
    if (best && best.plan.action.t === 'haven' && !linked.includes(best.plan.action.isle)) return { t: 'playBalloon' };
  }
  if (has('fair') && total(p.hand) >= 5) {
    const now = rank(s, me, plans(s, me, noise)).filter((r) => r.reach.short === 0 && r.net > 0)[0];
    const view = { ...s, fair: 3 };
    const then = rank(view, me, plans(view, me, noise)).filter((r) => r.reach.short === 0 && r.net > 0)[0];
    if (then && (!now || then.net > now.net + 0.4)) return { t: 'playFair' };
  }
  if (has('vanesmith')) {
    const mine = buildingsOf(s, me)
      .filter((b) => s.isles[b.isle].vane !== null)
      .sort((a, b) => yieldFor(s, b.isle, me) - yieldFor(s, a.isle, me));
    const covered = ALL_DIRS.map((dir) => gainsFor({ ...s, storm: -1 }, dir, me).reduce((a, g) => a + g.n, 0));
    const empty = ALL_DIRS.find((d) => covered[d] === 0);
    const spare = mine.find((b) => covered[s.isles[b.isle].vane!] > yieldFor(s, b.isle, me));
    if (empty !== undefined && spare) return { t: 'playVanesmith', isle: spare.isle, dir: empty };
  }
  return null;
}

/** Szuka uczciwej wymiany 1:1 albo 2:1, która przybliża plan. */
function offerFor(s: GameState, me: number, need: Hand): { give: Hand; get: Hand } | null {
  const h = s.players[me].hand;
  const w = worth(s, me, need);
  const lack = RESOURCES.filter((r) => h[r] < need[r]).sort((a, b) => w[b] - w[a])[0];
  const spare = RESOURCES.filter((r) => h[r] > need[r]).sort((a, b) => w[a] - w[b])[0];
  if (!lack || !spare) return null;
  return { give: hand({ [spare]: h[spare] - need[spare] >= 3 ? 2 : 1 }), get: hand({ [lack]: 1 }) };
}

/**
 * Następny ruch bota. `offered` mówi, że w tej turze bot już składał ofertę graczom,
 * więc nie proponuje kolejnej.
 */
export function botMove(s: GameState, offered: boolean): BotMove {
  const me = s.turn;
  const level = s.players[me].bot ?? 'normal';
  const rng = { rng: (s.rng ^ 0x5bd1e995 ^ (total(s.players[me].hand) << 8)) | 0 };
  const noise = () => (nextRandom(rng) - 0.5) * NOISE[level];

  switch (s.phase) {
    case 'setupHaven':
      return act(setupHaven(s, me, noise));
    case 'setupBridge':
      return act(setupBridge(s, me, noise));
    case 'roll':
      return act({ t: 'roll' });
    case 'chooseWind': {
      const w = worth(s, me, wish(s, me));
      const value = (dir: Dir) => {
        let v = noise();
        const gains = gainsFor(s, dir);
        for (const g of gains) v += g.player === me ? g.n * w[g.res] : -0.3 * threat(s, me, g.player) * g.n;
        return gains.some((g) => g.player === me) ? v : v + 0.9;
      };
      const [a, b] = s.winds!;
      return act({ t: 'chooseWind', dir: value(a) >= value(b) ? a : b });
    }
    case 'storm': {
      const best = stormTargets(s, s.wind!)
        .map((isle) => ({ isle, v: stormValue(s, me, isle, false) + noise() }))
        .sort((a, b) => b.v - a.v)[0];
      return act({ t: 'moveStorm', isle: best.isle });
    }
  }

  const card = cardMove(s, me, noise);
  if (card) return act(card);

  const ranked = rank(s, me, plans(s, me, noise));
  const best = ranked[0];
  const ready = ranked.filter((r) => r.reach.short === 0 && r.net > 0);
  const go = (r: (typeof ranked)[number]) => act(r.reach.trades[0] ?? r.plan.action);
  if (best && ready.length) {
    if (ready[0] === best || ready[0].net >= 40) return go(ready[0]);
    const crowded = total(s.players[me].hand) >= HAND_LIMIT - 1;
    if (crowded || ready[0].score >= best.score * PATIENCE[level]) return go(ready[0]);
  }
  if (!offered && level !== 'easy' && best && best.reach.short > 0 && best.reach.short <= 2) {
    const offer = offerFor(s, me, best.plan.cost);
    if (offer) return { kind: 'offer', ...offer };
  }
  return act({ t: 'endTurn' });
}

/** Rozgrywa ofertę bota wśród innych botów. Zwraca id chętnego albo null. */
export function findBotPartner(s: GameState, give: Hand, get: Hand): number | null {
  const others = s.players
    .filter((p) => p.id !== s.turn && p.bot)
    .sort((a, b) => scoreOf(s, a.id).open - scoreOf(s, b.id).open);
  return others.find((p) => botAccepts(s, p.id, get, give))?.id ?? null;
}

/** Cała tura bota bez animacji. Używane w testach i symulacjach. */
export function playOut(s: GameState, maxSteps = 6000): GameState {
  let offeredIn = '';
  for (let i = 0; i < maxSteps && s.phase !== 'over'; i++) {
    const stamp = `${s.round}:${s.turn}`;
    const move = botMove(s, offeredIn === stamp);
    if (move.kind === 'offer') {
      offeredIn = stamp;
      const partner = findBotPartner(s, move.give, move.get);
      if (partner !== null) s = apply(s, { t: 'trade', with: partner, give: move.give, get: move.get }).state;
      continue;
    }
    s = apply(s, move.action).state;
  }
  return s;
}
