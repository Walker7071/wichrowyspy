import {
  ALL_DIRS,
  COST,
  RESOURCES,
  canPay,
  legalBridges,
  legalHavens,
  legalUpgrades,
  rateFor,
  total,
  type Dir,
  type GameState,
  type Upgrade,
} from '../engine';
import {
  act,
  game,
  mainAction,
  modal,
  myTurn,
  petals,
  pickPetal,
  previewWind,
  setTool,
  spinning,
  tool,
  viewer,
  windPreview,
  curtain,
  vaneIsle,
} from '../game';
import { BUILD_ICON, UI_ICON, petalPath } from '../icons';
import { BUILD_HINT, BUILD_NAME, CARD_NAME, DIR_NAME, RES_NAME, cardsCount } from '../texts';
import { Cost, Icon, ResIcon } from './bits';

type Build = 'bridge' | 'haven' | Upgrade | 'discover';
export const BUILDS: Build[] = ['bridge', 'haven', 'mill', 'market', 'lighthouse', 'discover'];

function hasRoom(s: GameState, b: Build): boolean {
  switch (b) {
    case 'bridge':
      return legalBridges(s, s.turn).length > 0;
    case 'haven':
      return legalHavens(s, s.turn).length > 0;
    case 'discover':
      return s.deck.length > 0;
    default:
      return legalUpgrades(s, s.turn, b).length > 0;
  }
}

const NO_ROOM: Record<Build, string> = {
  bridge: 'Nie masz gdzie poprowadzić mostu.',
  haven: 'Najpierw doprowadź most do wolnej wyspy.',
  mill: 'Potrzebujesz zwykłej przystani poza ruinami.',
  market: 'Potrzebujesz zwykłej przystani.',
  lighthouse: 'Potrzebujesz zwykłej przystani.',
  discover: 'Wszystkie Odkrycia zostały już zebrane.',
};

export function build(b: Build) {
  const s = game.value;
  if (!s || !myTurn.value || s.phase !== 'main' || !canPay(s.players[s.turn].hand, COST[b]) || !hasRoom(s, b)) return;
  if (b === 'discover') void act({ t: 'discover' });
  else setTool(b);
}

function Hand() {
  const s = game.value!;
  const me = viewer.value;
  const hidden = me === null || curtain.value;
  const p = hidden ? null : s.players[me];
  return (
    <div class="hand">
      {RESOURCES.map((r) => (
        <div key={r} class={`tile ${p && !p.hand[r] ? 'none' : ''}`} data-res={r} title={RES_NAME[r]}>
          <ResIcon res={r} size={36} />
          <b>{p ? p.hand[r] : '?'}</b>
        </div>
      ))}
      <button class="tile cards" disabled={!p || !p.cards.length} onClick={() => (modal.value = 'cards')} title="Twoje Odkrycia (C)">
        <Icon svg={UI_ICON.cards} size={34} />
        <b>{p ? p.cards.length : '?'}</b>
        <span class="sr">Odkrycia</span>
      </button>
    </div>
  );
}

function Builds() {
  const s = game.value!;
  const me = viewer.value;
  const ready = myTurn.value && s.phase === 'main';
  const hand = me === null || curtain.value ? undefined : s.players[me].hand;
  return (
    <div class="builds">
      {BUILDS.map((b, i) => {
        const pay = !!hand && canPay(hand, COST[b]);
        const room = !ready || hasRoom(s, b);
        const active = tool.value === b || (b === 'haven' && s.balloon && ready);
        return (
          <button
            key={b}
            class={`plaque ${active ? 'active' : ''}`}
            aria-disabled={!ready || !pay || !room}
            aria-pressed={active}
            onClick={() => build(b)}
          >
            <Icon svg={BUILD_ICON[b]} size={34} />
            <span>{BUILD_NAME[b]}</span>
            <Cost cost={COST[b]} have={hand} size={15} />
            <span class="tip" role="tooltip">
              <b>
                {BUILD_NAME[b]} <kbd>{i + 1}</kbd>
              </b>
              {BUILD_HINT[b]}
              {ready && !room && <em>{NO_ROOM[b]}</em>}
              {ready && room && !pay && <em>Brakuje ci surowców.</em>}
            </span>
          </button>
        );
      })}
      <button class="plaque trade" aria-disabled={!ready || !hand || !total(hand)} onClick={() => ready && hand && total(hand) && (modal.value = 'trade')}>
        <Icon svg={BUILD_ICON.trade} size={34} />
        <span>Wymiana</span>
        <small>bank {ready ? rateFor(s, s.turn) : me !== null ? rateFor({ ...s, fair: 0 }, me) : 3}:1</small>
        <span class="tip" role="tooltip">
          <b>
            Wymiana <kbd>T</kbd>
          </b>
          Wymień surowce z bankiem albo z innymi graczami.
        </span>
      </button>
    </div>
  );
}

/** Sześciopłatkowa rozeta: znak wiatru, wybór kierunku i główny przycisk tury w jednym. */
function Rosette() {
  const s = game.value!;
  const open = petals.value;
  const spin = spinning.value;
  const lit = (d: Dir) => !spin && (s.phase === 'chooseWind' ? s.winds!.includes(d) : s.wind === d);
  const label = (() => {
    if (tool.value) return 'Anuluj';
    if (s.players[s.turn].bot && s.phase !== 'over') return s.round ? `Runda ${s.round}` : 'Start';
    if (s.phase === 'roll') return 'Losuj wiatr';
    if (s.phase === 'chooseWind') return 'Wybierz płatek';
    if (s.phase === 'main') return 'Koniec tury';
    if (s.phase === 'storm') return 'Wskaż wyspę';
    if (s.phase.startsWith('setup')) return 'Start';
    return `Runda ${s.round}`;
  })();
  const clickable = myTurn.value && (s.phase === 'roll' || s.phase === 'main');
  const choosing = s.phase === 'chooseWind' && open.length > 0;
  return (
    <div class={`rosette ${spin ? 'spin' : ''} ${choosing ? 'choosing' : ''}`}>
      <svg viewBox="-130 -130 260 260" aria-label="Rozeta wiatrów">
        <circle r="124" class="rim" />
        <circle r="113" class="face" />
        <circle r="104" class="groove" />
        {ALL_DIRS.map((d) => {
          const can = open.includes(d);
          return (
            <g
              key={d}
              transform={`rotate(${d * 60})`}
              class={`petal ${lit(d) ? 'lit' : ''} ${can ? 'can' : ''}`}
              style={{ '--i': d }}
              role={can ? 'button' : undefined}
              tabIndex={can ? 0 : undefined}
              aria-label={can ? `Wiatr ${DIR_NAME[d]}` : undefined}
              onClick={() => pickPetal(d)}
              onKeyDown={(e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  pickPetal(d);
                }
              }}
              onPointerEnter={() => can && previewWind(d)}
              onPointerLeave={() => previewWind(null)}
              onFocus={() => can && previewWind(d)}
              onBlur={() => previewWind(null)}
            >
              <path d={petalPath(103, 37)} class="body" />
              <path d={`M0 -46V-92`} class="vein" />
            </g>
          );
        })}
      </svg>
      {choosing &&
        open.map((d) => {
          const gains = windPreview(d);
          const a = (d * Math.PI) / 3;
          return (
            <span
              key={d}
              class="gainpill"
              style={{ left: `${50 + Math.sin(a) * 61}%`, top: `${Math.min(50 - Math.cos(a) * 61, 91)}%` }}
              title={`Wiatr ${DIR_NAME[d]}`}
            >
              {gains.length ? gains.map(([r, n]) => (
                <span key={r}>
                  {n}
                  <ResIcon res={r} size={20} />
                </span>
              )) : '1 losowy'}
            </span>
          );
        })}
      <button class="hub" disabled={!clickable} onClick={mainAction}>
        {spin ? '…' : label}
      </button>
    </div>
  );
}

function prompt(s: GameState): string {
  const p = s.players[s.turn];
  if (s.phase === 'over') return `Wygrywa ${p.name}`;
  if (p.bot) return `Teraz gra ${p.name}`;
  const me = p.name;
  switch (tool.value) {
    case 'bridge': return 'Wskaż miejsce na most';
    case 'haven': return 'Wskaż wyspę na przystań';
    case 'mill': return 'Wskaż przystań, która zmieni się w młyn';
    case 'market': return 'Wskaż przystań, która zmieni się w targ';
    case 'lighthouse': return 'Wskaż przystań, która zmieni się w latarnię';
    case 'windcaller': return `${CARD_NAME.windcaller}: wybierz płatek rozety`;
    case 'stormherd': return `${CARD_NAME.stormherd}: wskaż wyspę dla burzy`;
    case 'vanesmith':
      return vaneIsle.value === null ? 'Wskaż wyspę ze swoim budynkiem' : 'Wybierz nowy kierunek na rozecie';
  }
  switch (s.phase) {
    case 'setupHaven': return `${me}, postaw ${s.setupStep < s.players.length ? 'pierwszą' : 'drugą'} przystań`;
    case 'setupBridge': return `${me}, poprowadź z niej most`;
    case 'roll': return `${me}, wylosuj wiatry`;
    case 'chooseWind': return `${me}, wybierz wiatr, który powieje`;
    case 'storm': return `${me}, wskaż, dokąd poleci burza`;
    case 'main':
      if (s.balloon) return 'Balon gotowy: wskaż dowolną wolną wyspę';
      if (s.fair) return `Jarmark: zostały wymiany 1:1 (${s.fair})`;
      return `${me}, buduj i handluj albo zakończ turę`;
  }
  return '';
}

export function Beam() {
  const s = game.value!;
  const me = viewer.value;
  const count = me === null ? 0 : total(s.players[me].hand);
  return (
    <section class="beam" aria-label="Twój ruch">
      <p class="prompt" role="status">{prompt(s)}</p>
      <div class="wood">
        <Hand />
        <div class="gap">
          {me !== null && !curtain.value && count > 8 && <span class="over" title="Wichura zabierze losową nadwyżkę ponad 8">{cardsCount(count)}: uważaj na wichurę</span>}
        </div>
        <Builds />
      </div>
      <Rosette />
    </section>
  );
}
