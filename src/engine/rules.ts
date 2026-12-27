import { DIRS, distance, edgeEnds, topology } from './hex';
import { generateMap } from './map';
import { nextRandom, randomInt, shuffle } from './rng';
import {
  RESOURCES,
  type Action,
  type BotLevel,
  type Card,
  type Dir,
  type GameEvent,
  type GameState,
  type Gain,
  type GoalId,
  type Hand,
  type Player,
  type Res,
  type Upgrade,
} from './types';

/* ---------- Stałe zasad ---------- */

export const hand = (h: Partial<Hand> = {}): Hand => ({ vine: 0, flax: 0, honey: 0, copper: 0, crystal: 0, ...h });

export const COST = {
  bridge: hand({ vine: 1, copper: 1 }),
  haven: hand({ vine: 1, flax: 2, honey: 1 }),
  mill: hand({ flax: 2, copper: 2, crystal: 1 }),
  market: hand({ vine: 1, honey: 2, crystal: 1 }),
  lighthouse: hand({ honey: 1, copper: 1, crystal: 2 }),
  discover: hand({ honey: 1, copper: 1, crystal: 1 }),
} as const;

/** Ile surowców daje wyspa: z samym mostem, z przystanią (także rozbudowaną) i z młynem. */
export const YIELD = { bridge: 1, haven: 1, mill: 2 } as const;
export const HAND_LIMIT = 8;
export const BANK_RATE = 3;
export const MARKET_RATE = 2;
export const FAIR_TRADES = 3;
export const WRECK_DRAW = 3;
export const LIGHTHOUSE_DRAW = 2;
export const GOAL_POINTS = 2;
export const TARGETS = { short: 9, standard: 12, long: 16 } as const;

/** Dodatkowe losowe surowce na start dla późniejszych miejsc przy stole. */
export const LATE_START: Record<number, readonly number[]> = { 2: [0, 1], 3: [0, 0, 1], 4: [0, 0, 0, 0] };

const DECK: Record<Card, number> = {
  windcaller: 5,
  stormherd: 5,
  wreck: 4,
  balloon: 3,
  fair: 3,
  vanesmith: 2,
  chronicle: 3,
};

export const GOALS: readonly GoalId[] = ['weaver', 'tastes', 'sails', 'crafts', 'spanner', 'mapper'];
export const GOAL_NEED: Record<GoalId, number> = {
  weaver: 8,
  tastes: 5,
  sails: 4,
  crafts: 3,
  spanner: 5,
  mapper: 3,
};

/* ---------- Nowa gra ---------- */

export interface PlayerSetup {
  name: string;
  color: number;
  bot: BotLevel | null;
}

export function newGame(setup: PlayerSetup[], target: number, seed: number): GameState {
  const rng = { rng: seed | 0 };
  const isles = generateMap(rng, setup.length);
  const deck = shuffle(
    rng,
    (Object.keys(DECK) as Card[]).flatMap((c) => Array<Card>(DECK[c]).fill(c)),
  );
  const goals = shuffle(rng, [...GOALS])
    .slice(0, 3)
    .map((id) => ({ id, owner: null }));
  return {
    v: 1,
    rng: rng.rng,
    target,
    isles,
    buildings: {},
    bridges: {},
    storm: isles.find((i) => i.kind === 'ruins')!.id,
    deck,
    players: setup.map((p, id) => ({ id, ...p, hand: hand(), cards: [], found: 0 })),
    turn: 0,
    round: 0,
    phase: 'setupHaven',
    winds: null,
    wind: null,
    cardPlayed: false,
    fair: 0,
    balloon: false,
    goals,
    setupStep: 0,
    setupIsle: null,
    winner: null,
  };
}

/* ---------- Zapytania ---------- */

export const total = (h: Hand) => RESOURCES.reduce((sum, r) => sum + h[r], 0);
export const canPay = (h: Hand, cost: Hand) => RESOURCES.every((r) => h[r] >= cost[r]);
const pay = (h: Hand, cost: Hand) => RESOURCES.forEach((r) => (h[r] -= cost[r]));
const receive = (h: Hand, gain: Hand) => RESOURCES.forEach((r) => (h[r] += gain[r]));

/** Czy na wyspie kończy się most gracza. */
export function hasBridgeAt(s: GameState, isle: number, player: number): boolean {
  return topology(s.isles).edgesOf[isle].some((key) => s.bridges[key] === player);
}

export const inNetwork = (s: GameState, isle: number, player: number) =>
  s.buildings[isle]?.owner === player || hasBridgeAt(s, isle, player);

export function yieldFor(s: GameState, isle: number, player: number): number {
  if (s.isles[isle].kind === 'ruins') return 0;
  const b = s.buildings[isle];
  if (b?.owner === player) return b.type === 'mill' ? YIELD.mill : YIELD.haven;
  return hasBridgeAt(s, isle, player) ? YIELD.bridge : 0;
}

export function gainsFor(s: GameState, dir: Dir, only?: number): Gain[] {
  const gains: Gain[] = [];
  for (const isle of s.isles) {
    if (isle.vane !== dir || isle.id === s.storm) continue;
    for (const p of s.players) {
      if (only !== undefined && p.id !== only) continue;
      const n = yieldFor(s, isle.id, p.id);
      if (n) gains.push({ player: p.id, isle: isle.id, res: isle.kind as Res, n });
    }
  }
  return gains;
}

export const buildingsOf = (s: GameState, player: number) =>
  Object.entries(s.buildings)
    .filter(([, b]) => b.owner === player)
    .map(([isle, b]) => ({ isle: Number(isle), type: b.type }));

export const bridgesOf = (s: GameState, player: number) =>
  Object.keys(s.bridges).filter((key) => s.bridges[key] === player);

export const hasUpgrade = (s: GameState, player: number, type: Upgrade) =>
  buildingsOf(s, player).some((b) => b.type === type);

export const rateFor = (s: GameState, player: number) => {
  if (s.fair > 0 && s.turn === player) return 1;
  return hasUpgrade(s, player, 'market') ? MARKET_RATE : BANK_RATE;
};

export interface Score {
  buildings: number;
  ruins: number;
  goals: number;
  chronicles: number;
  /** Punkty widoczne dla wszystkich. */
  open: number;
  total: number;
}

export function scoreOf(s: GameState, player: number): Score {
  let buildings = 0;
  let ruins = 0;
  for (const b of buildingsOf(s, player)) {
    buildings += b.type === 'haven' ? 1 : 2;
    if (s.isles[b.isle].kind === 'ruins') ruins += 1;
  }
  const goals = s.goals.filter((g) => g.owner === player).length * GOAL_POINTS;
  const chronicles = s.players[player].cards.filter((c) => c === 'chronicle').length;
  const open = buildings + ruins + goals;
  return { buildings, ruins, goals, chronicles, open, total: open + chronicles };
}

/** Największa odległość między dwiema wyspami połączonymi mostami gracza. */
function span(s: GameState, player: number): number {
  const parent = s.isles.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const used = new Set<number>();
  for (const key of bridgesOf(s, player)) {
    const [a, b] = edgeEnds(key);
    parent[root(a)] = root(b);
    used.add(a).add(b);
  }
  let best = 0;
  const list = [...used];
  for (const a of list) {
    for (const b of list) {
      if (a < b && root(a) === root(b)) best = Math.max(best, distance(s.isles[a], s.isles[b]));
    }
  }
  return best;
}

/** Ile surowców naraz przynosi graczowi jego najlepszy wiatr (burza się tu nie liczy). */
function bestWind(s: GameState, player: number): number {
  const sum = [0, 0, 0, 0, 0, 0];
  for (const i of s.isles) if (i.vane !== null) sum[i.vane] += yieldFor(s, i.id, player);
  return Math.max(...sum);
}

export function goalProgress(s: GameState, goal: GoalId, player: number): number {
  switch (goal) {
    case 'weaver':
      return bridgesOf(s, player).length;
    case 'tastes':
      return new Set(buildingsOf(s, player).map((b) => s.isles[b.isle].kind).filter((k) => k !== 'ruins')).size;
    case 'sails':
      return bestWind(s, player);
    case 'crafts':
      return new Set(buildingsOf(s, player).map((b) => b.type).filter((t) => t !== 'haven')).size;
    case 'spanner':
      return span(s, player);
    case 'mapper':
      return s.players[player].found;
  }
}

/** Wyspy na linii wiatru przechodzącej przez burzę (w obie strony, bo wiatr zawraca zza krawędzi mapy). */
export function stormTargets(s: GameState, dir: Dir): number[] {
  const from = s.isles[s.storm];
  const [dq, dr] = DIRS[dir];
  const line = s.isles.filter((i) => i.id !== from.id && (i.q - from.q) * dr === (i.r - from.r) * dq);
  return (line.length ? line : s.isles.filter((i) => i.id !== from.id)).map((i) => i.id);
}

export function legalBridges(s: GameState, player: number): string[] {
  if (s.phase === 'setupBridge') {
    return topology(s.isles).edgesOf[s.setupIsle!].filter((key) => s.bridges[key] === undefined);
  }
  return topology(s.isles).edges.filter((key) => {
    if (s.bridges[key] !== undefined) return false;
    const [a, b] = edgeEnds(key);
    return inNetwork(s, a, player) || inNetwork(s, b, player);
  });
}

export function legalHavens(s: GameState, player: number): number[] {
  const topo = topology(s.isles);
  if (s.phase === 'setupHaven') {
    const free = s.isles.filter(
      (i) =>
        i.kind !== 'ruins' && !s.buildings[i.id] && topo.edgesOf[i.id].some((key) => s.bridges[key] === undefined),
    );
    const apart = free.filter((i) => topo.neighbours[i.id].every((n) => n < 0 || !s.buildings[n]));
    // Gdy zabraknie miejsca z dala od innych, wolno stanąć obok sąsiada.
    return (apart.length ? apart : free).map((i) => i.id);
  }
  return s.isles.filter((i) => !s.buildings[i.id] && (s.balloon || hasBridgeAt(s, i.id, player))).map((i) => i.id);
}

export function legalUpgrades(s: GameState, player: number, to: Upgrade): number[] {
  return buildingsOf(s, player)
    .filter((b) => b.type === 'haven' && !(to === 'mill' && s.isles[b.isle].kind === 'ruins'))
    .map((b) => b.isle);
}

/* ---------- Wykonywanie akcji ---------- */

export class IllegalAction extends Error {}
const must = (ok: unknown, why: string) => {
  if (!ok) throw new IllegalAction(why);
};

function takeRandom(s: GameState, p: Player): Res | null {
  const n = total(p.hand);
  if (!n) return null;
  let pick = randomInt(s, n);
  for (const r of RESOURCES) {
    if (pick < p.hand[r]) {
      p.hand[r] -= 1;
      return r;
    }
    pick -= p.hand[r];
  }
  return null;
}

const drawRandom = (s: GameState, p: Player): Res => {
  const res = RESOURCES[Math.floor(nextRandom(s) * RESOURCES.length)];
  p.hand[res] += 1;
  return res;
};

function drawCard(s: GameState, p: Player, ruins: boolean, events: GameEvent[]) {
  const card = s.deck.pop();
  if (!card) return;
  p.cards.push(card);
  p.found += 1;
  events.push({ t: 'discover', player: p.id, card, ruins });
}

function blow(s: GameState, dir: Dir, events: GameEvent[]) {
  s.wind = dir;
  const gains = gainsFor(s, dir);
  for (const g of gains) s.players[g.player].hand[g.res] += g.n;
  events.push({ t: 'wind', player: s.turn, dir, gains, card: false });
  if (!gains.some((g) => g.player === s.turn)) {
    events.push({ t: 'fished', player: s.turn, res: drawRandom(s, s.players[s.turn]) });
  }
}

function gale(s: GameState, dir: Dir, events: GameEvent[]) {
  const blown: { player: number; n: number }[] = [];
  const lit: { player: number; res: Res[] }[] = [];
  for (const p of s.players) {
    if (hasUpgrade(s, p.id, 'lighthouse')) {
      lit.push({ player: p.id, res: Array.from({ length: LIGHTHOUSE_DRAW }, () => drawRandom(s, p)) });
      continue;
    }
    const over = total(p.hand) - HAND_LIMIT;
    if (over <= 0) continue;
    for (let i = 0; i < over; i++) takeRandom(s, p);
    blown.push({ player: p.id, n: over });
  }
  events.push({ t: 'gale', player: s.turn, dir, blown, lit });
}

function landStorm(s: GameState, isle: number, steal: boolean, events: GameEvent[]) {
  const me = s.players[s.turn];
  const from = s.storm;
  s.storm = isle;
  const hits: { player: number; res: Res }[] = [];
  for (const p of s.players) {
    if (p.id === me.id || !inNetwork(s, isle, p.id) || hasUpgrade(s, p.id, 'lighthouse')) continue;
    const res = takeRandom(s, p);
    if (!res) continue;
    if (steal) me.hand[res] += 1;
    hits.push({ player: p.id, res });
  }
  events.push({ t: 'storm', player: me.id, from, to: isle, hits, stolen: steal });
}

function settle(s: GameState, events: GameEvent[]) {
  if (s.round === 0) return;
  for (const g of s.goals) {
    if (g.owner === null && goalProgress(s, g.id, s.turn) >= GOAL_NEED[g.id]) {
      g.owner = s.turn;
      events.push({ t: 'goal', player: s.turn, goal: g.id });
    }
  }
  if (scoreOf(s, s.turn).total >= s.target) {
    s.phase = 'over';
    s.winner = s.turn;
    events.push({ t: 'win', player: s.turn });
  }
}

function startTurn(s: GameState, player: number, events: GameEvent[]) {
  s.turn = player;
  s.phase = 'roll';
  s.winds = null;
  s.wind = null;
  s.cardPlayed = false;
  s.fair = 0;
  s.balloon = false;
  events.push({ t: 'turn', player, round: s.round });
}

/** Kolejność rozstawiania: 1, 2, 3, 3, 2, 1. */
export const setupPlayer = (step: number, players: number) => (step < players ? step : players * 2 - 1 - step);

function playCard(s: GameState, card: Card, events: GameEvent[]) {
  const me = s.players[s.turn];
  must(s.phase === 'main', 'Odkrycia zagrywasz po wyborze wiatru.');
  must(!s.cardPlayed, 'W turze możesz zagrać jedno Odkrycie.');
  const at = me.cards.indexOf(card);
  must(at >= 0, 'Nie masz tego Odkrycia.');
  me.cards.splice(at, 1);
  s.cardPlayed = true;
  events.push({ t: 'card', player: me.id, card });
}

/** Zwraca nowy stan i listę zdarzeń do pokazania. Stan wejściowy pozostaje nietknięty. */
export function apply(prev: GameState, a: Action): { state: GameState; events: GameEvent[] } {
  must(prev.phase !== 'over', 'Partia jest zakończona.');
  const s: GameState = { ...structuredClone({ ...prev, isles: [] }), isles: prev.isles };
  const events: GameEvent[] = [];
  const me = s.players[s.turn];
  const main = () => must(s.phase === 'main', 'Najpierw wybierz wiatr.');

  switch (a.t) {
    case 'setupHaven': {
      must(s.phase === 'setupHaven' && legalHavens(s, me.id).includes(a.isle), 'Tu nie postawisz pierwszej przystani.');
      s.buildings[a.isle] = { owner: me.id, type: 'haven' };
      s.setupIsle = a.isle;
      s.phase = 'setupBridge';
      events.push({ t: 'haven', player: me.id, isle: a.isle });
      break;
    }
    case 'setupBridge': {
      must(s.phase === 'setupBridge' && legalBridges(s, me.id).includes(a.key), 'Most musi wychodzić z nowej przystani.');
      s.bridges[a.key] = me.id;
      s.setupIsle = null;
      s.setupStep += 1;
      events.push({ t: 'bridge', player: me.id, key: a.key });
      const n = s.players.length;
      if (s.setupStep > n) {
        // Po drugiej przystani każda wyspa w sieci daje po jednym surowcu.
        const gains: Gain[] = s.isles
          .filter((i) => i.kind !== 'ruins' && inNetwork(s, i.id, me.id))
          .map((i) => ({ player: me.id, isle: i.id, res: i.kind as Res, n: 1 }));
        for (const g of gains) me.hand[g.res] += g.n;
        const extra = Array.from({ length: LATE_START[n][me.id] }, () => drawRandom(s, me));
        events.push({ t: 'start', player: me.id, gains, extra });
      }
      if (s.setupStep === n * 2) {
        s.round = 1;
        startTurn(s, 0, events);
      } else {
        s.turn = setupPlayer(s.setupStep, n);
        s.phase = 'setupHaven';
      }
      break;
    }
    case 'roll': {
      must(s.phase === 'roll', 'Wiatry już wylosowane.');
      const winds: [Dir, Dir] = [randomInt(s, 6) as Dir, randomInt(s, 6) as Dir];
      s.winds = winds;
      events.push({ t: 'rolled', player: me.id, winds });
      if (winds[0] !== winds[1]) {
        s.phase = 'chooseWind';
        break;
      }
      blow(s, winds[0], events);
      gale(s, winds[0], events);
      s.phase = 'storm';
      break;
    }
    case 'chooseWind': {
      must(s.phase === 'chooseWind' && s.winds?.includes(a.dir), 'Wybierz jeden z wylosowanych wiatrów.');
      blow(s, a.dir, events);
      s.phase = 'main';
      break;
    }
    case 'moveStorm': {
      must(s.phase === 'storm' && stormTargets(s, s.wind!).includes(a.isle), 'Burza leci tylko wzdłuż linii wiatru.');
      landStorm(s, a.isle, false, events);
      s.phase = 'main';
      break;
    }
    case 'bridge': {
      main();
      must(canPay(me.hand, COST.bridge), 'Brakuje surowców na most.');
      must(legalBridges(s, me.id).includes(a.key), 'Most musi łączyć się z twoją siecią.');
      pay(me.hand, COST.bridge);
      s.bridges[a.key] = me.id;
      events.push({ t: 'bridge', player: me.id, key: a.key });
      break;
    }
    case 'haven': {
      main();
      must(canPay(me.hand, COST.haven), 'Brakuje surowców na przystań.');
      must(legalHavens(s, me.id).includes(a.isle), 'Do tej wyspy musi prowadzić twój most.');
      pay(me.hand, COST.haven);
      s.buildings[a.isle] = { owner: me.id, type: 'haven' };
      s.balloon = false;
      events.push({ t: 'haven', player: me.id, isle: a.isle });
      if (s.isles[a.isle].kind === 'ruins') drawCard(s, me, true, events);
      break;
    }
    case 'upgrade': {
      main();
      must(canPay(me.hand, COST[a.to]), 'Brakuje surowców na rozbudowę.');
      must(legalUpgrades(s, me.id, a.to).includes(a.isle), 'Rozbudować możesz tylko swoją przystań.');
      pay(me.hand, COST[a.to]);
      s.buildings[a.isle].type = a.to;
      events.push({ t: 'upgrade', player: me.id, isle: a.isle, to: a.to });
      break;
    }
    case 'discover': {
      main();
      must(s.deck.length > 0, 'Wszystkie Odkrycia zostały już zebrane.');
      must(canPay(me.hand, COST.discover), 'Brakuje surowców na Odkrycie.');
      pay(me.hand, COST.discover);
      drawCard(s, me, false, events);
      break;
    }
    case 'bank': {
      main();
      const rate = rateFor(s, me.id);
      must(a.give !== a.get && me.hand[a.give] >= rate, 'Za mało surowców na wymianę.');
      me.hand[a.give] -= rate;
      me.hand[a.get] += 1;
      if (s.fair > 0) s.fair -= 1;
      events.push({ t: 'bank', player: me.id, give: a.give, n: rate, get: a.get });
      break;
    }
    case 'trade': {
      main();
      const other = s.players[a.with];
      const amounts = [...Object.values(a.give), ...Object.values(a.get)];
      must(other && other.id !== me.id, 'Wybierz innego gracza.');
      must(amounts.every((n) => Number.isInteger(n) && n >= 0), 'Nieprawidłowa oferta.');
      must(total(a.give) > 0 && total(a.get) > 0, 'Obie strony muszą coś oddać.');
      must(canPay(me.hand, a.give) && canPay(other.hand, a.get), 'Ktoś nie ma tych surowców.');
      pay(me.hand, a.give);
      receive(other.hand, a.give);
      pay(other.hand, a.get);
      receive(me.hand, a.get);
      events.push({ t: 'trade', player: me.id, with: other.id, give: a.give, get: a.get });
      break;
    }
    case 'playWindcaller': {
      playCard(s, 'windcaller', events);
      const gains = gainsFor(s, a.dir, me.id);
      for (const g of gains) me.hand[g.res] += g.n;
      events.push({ t: 'wind', player: me.id, dir: a.dir, gains, card: true });
      break;
    }
    case 'playStormherd': {
      must(s.isles[a.isle] && a.isle !== s.storm, 'Burza musi zmienić miejsce.');
      playCard(s, 'stormherd', events);
      landStorm(s, a.isle, true, events);
      break;
    }
    case 'playBalloon': {
      must(canPay(me.hand, COST.haven), 'Balon wymaga surowców na przystań.');
      playCard(s, 'balloon', events);
      s.balloon = true;
      break;
    }
    case 'playWreck': {
      playCard(s, 'wreck', events);
      events.push({ t: 'wreck', player: me.id, res: Array.from({ length: WRECK_DRAW }, () => drawRandom(s, me)) });
      break;
    }
    case 'playFair': {
      playCard(s, 'fair', events);
      s.fair = FAIR_TRADES;
      break;
    }
    case 'playVanesmith': {
      const isle = s.isles[a.isle];
      must(isle?.vane !== null && s.buildings[a.isle]?.owner === me.id, 'Wybierz wyspę ze swoim budynkiem.');
      must(isle.vane !== a.dir, 'Wiatrowskaz już tak stoi.');
      playCard(s, 'vanesmith', events);
      s.isles = s.isles.map((i) => (i.id === a.isle ? { ...i, vane: a.dir } : i));
      events.push({ t: 'vane', player: me.id, isle: a.isle, dir: a.dir });
      break;
    }
    case 'endTurn': {
      main();
      const next = (s.turn + 1) % s.players.length;
      if (next === 0) s.round += 1;
      startTurn(s, next, events);
      return { state: s, events };
    }
  }
  settle(s, events);
  return { state: s, events };
}
