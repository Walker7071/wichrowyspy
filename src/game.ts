import { batch, computed, signal } from '@preact/signals';
import { audio } from './audio';
import {
  ALL_DIRS,
  IllegalAction,
  apply,
  botAccepts,
  botMove,
  buildingsOf,
  canPay,
  findBotPartner,
  gainsFor,
  legalBridges,
  legalHavens,
  legalUpgrades,
  newGame,
  stormTargets,
  type Action,
  type Card,
  type Dir,
  type GameEvent,
  type GameState,
  type Hand,
  type PlayerSetup,
  type Res,
  type Upgrade,
} from './engine';
import type { Board, Pick } from './render/board';

export type Tool = 'bridge' | 'haven' | Upgrade | 'windcaller' | 'stormherd' | 'vanesmith';
export type Modal = 'trade' | 'cards' | 'rules' | 'menu' | 'log' | null;
export interface LogEntry { id: number; events: GameEvent }
export interface Settings { sound: boolean; music: boolean; speed: 'calm' | 'fast' }
export interface Offer { from: number; give: Hand; get: Hand }

const SAVE = 'wichrowyspy.save';
const SETTINGS = 'wichrowyspy.settings';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

/* ---------- Stan interfejsu ---------- */

export const screen = signal<'title' | 'setup' | 'play'>('title');
export const game = signal<GameState | null>(null);
export const privacy = signal(true);
export const tool = signal<Tool | null>(null);
/** Wyspa wybrana dla Kowala wiatrowskazów, zanim padnie kierunek. */
export const vaneIsle = signal<number | null>(null);
export const modal = signal<Modal>(null);
export const curtain = signal(false);
export const spinning = signal(false);
export const busy = signal(false);
export const log = signal<LogEntry[]>([]);
export const notice = signal<{ id: number; text: string; bad?: boolean } | null>(null);
export const banner = signal<{ id: number; title: string; text: string } | null>(null);
export const offer = signal<Offer | null>(null);
export const hover = signal<{ isle: number; x: number; y: number } | null>(null);
export const showResults = signal(false);
export const settings = signal<Settings>(load(SETTINGS, { sound: true, music: true, speed: 'calm' }));
export const hasSave = signal(!!localStorage.getItem(SAVE));

export const humans = computed(() => game.value?.players.filter((p) => !p.bot).length ?? 0);

/** Czyją rękę pokazuje belka. Przy kilku ludziach podczas tury bota nie pokazujemy niczyjej. */
export const viewer = computed<number | null>(() => {
  const s = game.value;
  if (!s) return null;
  if (!s.players[s.turn].bot) return s.turn;
  return humans.value === 1 ? s.players.find((p) => !p.bot)!.id : null;
});
export const myTurn = computed(() => {
  const s = game.value;
  return !!s && s.phase !== 'over' && !s.players[s.turn].bot && !busy.value && !curtain.value;
});

/** Skala interfejsu: układ projektujemy dla okna 1400x840 i powiększamy albo zmniejszamy w całości. */
const fitScale = () => Math.max(0.8, Math.min(1.8, innerWidth / 1400, innerHeight / 840));
export const uiScale = signal(fitScale());
addEventListener('resize', () => (uiScale.value = fitScale()));

let board: Board;
let counter = 0;
let botTimer = 0;
let offeredStamp = '';
let session = 0;
const askedHumans = new Map<number, number>();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pace = () => (settings.value.speed === 'fast' ? 0.45 : 1);

export function attachBoard(b: Board) {
  board = b;
  board.onHover = (isle, x, y) => (hover.value = isle === null || screen.value !== 'play' ? null : { isle, x, y });
}
export const getBoard = () => board;

export function saveSettings(next: Partial<Settings>) {
  settings.value = { ...settings.value, ...next };
  localStorage.setItem(SETTINGS, JSON.stringify(settings.value));
  audio.set(settings.value.sound, settings.value.music);
}

export function say(text: string, bad = false) {
  const id = ++counter;
  notice.value = { id, text, bad };
  if (bad) audio.play('no');
  setTimeout(() => notice.value?.id === id && (notice.value = null), 2600);
}

function announce(title: string, text: string) {
  const id = ++counter;
  banner.value = { id, title, text };
  setTimeout(() => banner.value?.id === id && (banner.value = null), 2300);
}

/* ---------- Cykl partii ---------- */

function save() {
  const s = game.value;
  if (!s || s.phase === 'over') {
    localStorage.removeItem(SAVE);
    hasSave.value = false;
    return;
  }
  localStorage.setItem(SAVE, JSON.stringify({ game: s, privacy: privacy.value, log: log.value.slice(-60) }));
  hasSave.value = true;
}

function enter(s: GameState) {
  session++;
  clearTimeout(botTimer);
  offeredStamp = '';
  askedHumans.clear();
  batch(() => {
    game.value = s;
    screen.value = 'play';
    modal.value = null;
    tool.value = null;
    vaneIsle.value = null;
    offer.value = null;
    busy.value = false;
    spinning.value = false;
    showResults.value = false;
    curtain.value = false;
  });
  board.sync(s, false);
  board.setOrbit(false);
  if (needsCurtain(null, s)) curtain.value = true;
  proceed();
}

export function startGame(players: PlayerSetup[], target: number, hide: boolean, seed = (Math.random() * 2 ** 31) | 0) {
  privacy.value = hide;
  log.value = [];
  enter(newGame(players, target, seed));
  save();
}

export function rematch() {
  const s = game.value!;
  const order = [...s.players.slice(1), s.players[0]];
  startGame(order.map(({ name, color, bot }) => ({ name, color, bot })), s.target, privacy.value);
}

export function resume() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE) ?? '');
    if (data.game?.v !== 1) throw new Error('nieznany zapis');
    privacy.value = data.privacy;
    log.value = data.log ?? [];
    counter = Math.max(counter, ...log.value.map((l) => l.id), 0);
    enter(data.game);
  } catch {
    localStorage.removeItem(SAVE);
    hasSave.value = false;
    say('Nie udało się odczytać zapisu. Zacznij nową partię.', true);
  }
}

export function toTitle() {
  session++;
  clearTimeout(botTimer);
  batch(() => {
    modal.value = null;
    screen.value = 'title';
    hover.value = null;
    curtain.value = false;
    offer.value = null;
    tool.value = null;
  });
  board.setChoices(null);
  board.setOrbit(true);
}

function needsCurtain(prev: GameState | null, next: GameState) {
  if (!privacy.value || next.players.filter((p) => !p.bot).length < 2) return false;
  if (next.players[next.turn].bot || next.phase === 'over' || next.phase.startsWith('setup')) return false;
  return !prev || prev.turn !== next.turn || prev.phase.startsWith('setup');
}

/* ---------- Wykonanie ruchu i pokaz zdarzeń ---------- */

const flights: ((from: { x: number; y: number }, res: Res, n: number, player: number, i: number) => void)[] = [];
export const onFlight = (fn: (typeof flights)[number]) => {
  flights.push(fn);
};

export async function act(action: Action): Promise<void> {
  const prev = game.value;
  if (!prev || busy.value) return;
  let result: ReturnType<typeof apply>;
  try {
    result = apply(prev, action);
  } catch (e) {
    if (e instanceof IllegalAction) return say(e.message, true);
    throw e;
  }
  const run = session;
  const { state, events } = result;
  busy.value = true;
  tool.value = null;
  vaneIsle.value = null;
  board.setChoices(null);
  previewWind(null);

  if (events[0]?.t === 'rolled') {
    spinning.value = true;
    audio.play('roll');
    await sleep(900 * pace());
    if (run !== session) return;
    spinning.value = false;
  }
  batch(() => {
    game.value = state;
    log.value = [...log.value, ...events.filter((e) => e.t !== 'turn').map((e) => ({ id: ++counter, events: e }))].slice(-200);
  });
  board.sync(state);
  for (const e of events) {
    const wait = present(e, state);
    if (wait) await sleep(wait * pace());
    if (run !== session) return;
  }
  save();
  if (needsCurtain(prev, state)) {
    modal.value = null;
    curtain.value = true;
  }
  busy.value = false;
  proceed();
}

/** Odtwarza jedno zdarzenie i zwraca, ile milisekund potrzeba na jego pokazanie. */
function present(e: GameEvent, s: GameState): number {
  const name = (id: number) => s.players[id].name;
  switch (e.t) {
    case 'haven':
    case 'upgrade':
    case 'bridge':
      audio.play('build');
      return 420;
    case 'start':
      e.gains.forEach((g, i) => flights.forEach((f) => f(board.project(g.isle), g.res, g.n, g.player, i)));
      return 500;
    case 'wind': {
      audio.play('wind');
      board.blow(e.dir, s.isles.filter((i) => i.vane === e.dir && i.id !== s.storm).map((i) => i.id), false);
      e.gains.forEach((g, i) => flights.forEach((f) => f(board.project(g.isle), g.res, g.n, g.player, i)));
      return 1100;
    }
    case 'fished':
      flights.forEach((f) => f({ x: innerWidth / 2, y: innerHeight * 0.45 }, e.res, 1, e.player, 0));
      return 500;
    case 'gale':
      audio.play('gale');
      board.blow(e.dir, [], true);
      announce('Wichura!', 'Burza odlatuje z wiatrem');
      return 1200;
    case 'storm':
      audio.play('storm');
      return 900;
    case 'discover':
      audio.play('card');
      return 250;
    case 'card':
    case 'vane':
      audio.play('card');
      return 450;
    case 'wreck':
      e.res.forEach((r, i) => flights.forEach((f) => f({ x: innerWidth / 2, y: innerHeight * 0.45 }, r, 1, e.player, i)));
      return 500;
    case 'bank':
    case 'trade':
      audio.play('trade');
      return 250;
    case 'goal':
      audio.play('goal');
      announce('Zaszczyt zdobyty', name(e.player));
      return 1300;
    case 'turn':
      if (e.round > 0) audio.play('turn');
      return 0;
    case 'win':
      audio.play('win');
      showResults.value = true;
      return 0;
    default:
      return 0;
  }
}

/** Po każdym ruchu: albo odświeża wybór pól dla człowieka, albo zleca ruch botowi. */
export function proceed() {
  const s = game.value;
  if (!s || s.phase === 'over' || screen.value !== 'play') return;
  if (!s.players[s.turn].bot) return refreshChoices();
  clearTimeout(botTimer);
  const quick = s.phase === 'roll' || s.phase.startsWith('setup');
  botTimer = window.setTimeout(() => void botStep(), (quick ? 520 : 800) * pace());
}

async function botStep() {
  const s = game.value;
  if (!s || busy.value || !s.players[s.turn].bot || screen.value !== 'play') return;
  const stamp = `${s.round}:${s.turn}`;
  const move = botMove(s, offeredStamp === stamp);
  if (move.kind === 'act') return act(move.action);
  offeredStamp = stamp;
  const partner = findBotPartner(s, move.give, move.get);
  if (partner !== null) return act({ t: 'trade', with: partner, give: move.give, get: move.get });
  // Ludzi bot pyta najwyżej co trzecią rundę, żeby nie przerywać gry.
  const asked = askedHumans.get(s.turn) ?? -9;
  if (s.round - asked >= 3 && s.players.some((p) => !p.bot && canPay(p.hand, move.get))) {
    askedHumans.set(s.turn, s.round);
    offer.value = { from: s.turn, give: move.give, get: move.get };
    audio.play('card');
    return;
  }
  proceed();
}

export function answerOffer(by: number | null) {
  const o = offer.value;
  offer.value = null;
  if (o && by !== null) void act({ t: 'trade', with: by, give: o.give, get: o.get });
  else proceed();
}

/** Odpowiedzi botów na ofertę człowieka. */
export const botReply = (bot: number, give: Hand, get: Hand) => botAccepts(game.value!, bot, get, give);

export function liftCurtain() {
  curtain.value = false;
  audio.play('click');
  proceed();
}

/* ---------- Wybór pól na mapie ---------- */

export function setTool(next: Tool | null) {
  tool.value = tool.value === next ? null : next;
  vaneIsle.value = null;
  if (next) audio.play('click');
  refreshChoices();
}

export function refreshChoices() {
  const s = game.value;
  if (!s || !myTurn.value) return board.setChoices(null);
  const me = s.turn;
  const isles = (list: number[], make: (isle: number) => Action) =>
    board.setChoices({ isles: list, onPick: (p: Pick) => 'isle' in p && void act(make(p.isle)) });
  const edges = (list: string[], make: (key: string) => Action) =>
    board.setChoices({ edges: list, onPick: (p: Pick) => 'edge' in p && void act(make(p.edge)) });

  if (s.phase === 'setupHaven') return isles(legalHavens(s, me), (isle) => ({ t: 'setupHaven', isle }));
  if (s.phase === 'setupBridge') return edges(legalBridges(s, me), (key) => ({ t: 'setupBridge', key }));
  if (s.phase === 'storm') return isles(stormTargets(s, s.wind!), (isle) => ({ t: 'moveStorm', isle }));
  if (s.phase !== 'main') return board.setChoices(null);
  const t = tool.value ?? (s.balloon ? 'haven' : null);
  switch (t) {
    case 'bridge':
      return edges(legalBridges(s, me), (key) => ({ t: 'bridge', key }));
    case 'haven':
      return isles(legalHavens(s, me), (isle) => ({ t: 'haven', isle }));
    case 'mill':
    case 'market':
    case 'lighthouse':
      return isles(legalUpgrades(s, me, t), (isle) => ({ t: 'upgrade', isle, to: t }));
    case 'stormherd':
      return isles(s.isles.filter((i) => i.id !== s.storm).map((i) => i.id), (isle) => ({ t: 'playStormherd', isle }));
    case 'vanesmith':
      return board.setChoices({
        isles: vaneTargets(s),
        onPick: (p) => {
          if ('isle' in p) vaneIsle.value = p.isle;
          board.setChoices(null);
        },
      });
    default:
      return board.setChoices(null);
  }
}

export const vaneTargets = (s: GameState) =>
  buildingsOf(s, s.turn)
    .filter((b) => s.isles[b.isle].vane !== null)
    .map((b) => b.isle);

export function playCard(card: Card) {
  modal.value = null;
  switch (card) {
    case 'wreck':
      return void act({ t: 'playWreck' });
    case 'fair':
      return void act({ t: 'playFair' }).then(() => (modal.value = 'trade'));
    case 'balloon':
      return void act({ t: 'playBalloon' });
    case 'windcaller':
    case 'stormherd':
    case 'vanesmith':
      return setTool(card);
  }
}

/** Kierunki, które można teraz kliknąć na rozecie. */
export const petals = computed<Dir[]>(() => {
  const s = game.value;
  if (!s || !myTurn.value) return [];
  if (s.phase === 'chooseWind') return s.winds!;
  if (tool.value === 'windcaller') return [...ALL_DIRS];
  if (tool.value === 'vanesmith' && vaneIsle.value !== null) {
    return ALL_DIRS.filter((d) => d !== s.isles[vaneIsle.value!].vane);
  }
  return [];
});

export function pickPetal(dir: Dir) {
  if (!petals.value.includes(dir)) return;
  const s = game.value!;
  if (s.phase === 'chooseWind') return void act({ t: 'chooseWind', dir });
  if (tool.value === 'windcaller') return void act({ t: 'playWindcaller', dir });
  if (tool.value === 'vanesmith') return void act({ t: 'playVanesmith', isle: vaneIsle.value!, dir });
}

export function windPreview(dir: Dir): [Res, number][] {
  const s = game.value;
  const me = viewer.value;
  if (!s || me === null) return [];
  const sum = new Map<Res, number>();
  for (const g of gainsFor(s, dir, me)) sum.set(g.res, (sum.get(g.res) ?? 0) + g.n);
  return [...sum];
}

/** Główny przycisk w środku rozety: losuje wiatr albo kończy turę. */
export function mainAction() {
  const s = game.value;
  if (!s || !myTurn.value) return;
  if (tool.value) return setTool(null);
  if (s.phase === 'roll') void act({ t: 'roll' });
  else if (s.phase === 'main') void act({ t: 'endTurn' });
}

export function previewWind(dir: Dir | null) {
  board?.lightDir(dir);
}

export function wipeSave() {
  localStorage.removeItem(SAVE);
  hasSave.value = false;
}
