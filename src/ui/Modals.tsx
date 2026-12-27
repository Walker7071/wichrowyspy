import { useState } from 'preact/hooks';
import { RESOURCES, canPay, rateFor, scoreOf, total, type Card, type Hand, type Res } from '../engine';
import {
  act,
  answerOffer,
  botReply,
  game,
  liftCurtain,
  modal,
  myTurn,
  offer,
  playCard,
  rematch,
  saveSettings,
  screen,
  settings,
  showResults,
  toTitle,
} from '../game';
import { BUILD_ICON, CARD_ICON, petalPath } from '../icons';
import { CARD_NAME, CARD_TEXT, RES_NAME, RULES, plural, points } from '../texts';
import { PLAYER_COLORS } from '../theme';
import { Dialog, HandList, Icon, ResIcon } from './bits';
import { LogLines, zero } from './Hud';

const close = () => (modal.value = null);

/* ---------- Wymiana ---------- */

function Stepper({ value, max, onChange, res }: { value: number; max: number; onChange: (n: number) => void; res: Res }) {
  return (
    <div class={`stepper ${value ? 'on' : ''}`}>
      <button class="face" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`Dodaj: ${RES_NAME[res]}`}>
        <ResIcon res={res} size={38} />
        <b>{value}</b>
      </button>
      <button class="minus" disabled={!value} onClick={() => onChange(value - 1)} aria-label={`Odejmij: ${RES_NAME[res]}`}>
        −
      </button>
    </div>
  );
}

export function Trade() {
  const s = game.value!;
  const me = s.players[s.turn];
  const [give, setGive] = useState<Hand>(zero());
  const [get, setGet] = useState<Hand>(zero());
  const [answers, setAnswers] = useState<Record<number, boolean> | null>(null);
  const rate = rateFor(s, me.id);
  const change = (side: 'give' | 'get', r: Res, n: number) => {
    setAnswers(null);
    if (side === 'give') setGive({ ...give, [r]: n });
    else setGet({ ...get, [r]: n });
  };
  const givenKinds = RESOURCES.filter((r) => give[r]);
  const gotKinds = RESOURCES.filter((r) => get[r]);
  const bankOk = givenKinds.length === 1 && gotKinds.length === 1 && give[givenKinds[0]] === rate && get[gotKinds[0]] === 1;
  const ready = total(give) > 0 && total(get) > 0 && !RESOURCES.some((r) => give[r] && get[r]);
  const reset = () => {
    setGive(zero());
    setGet(zero());
    setAnswers(null);
  };
  const deal = async (withId: number) => {
    await act({ t: 'trade', with: withId, give, get });
    reset();
  };
  const row = (side: 'give' | 'get', value: Hand) => (
    <div class="steppers">
      {RESOURCES.map((r) => (
        <Stepper key={r} res={r} value={value[r]} max={side === 'give' ? me.hand[r] : 9} onChange={(n) => change(side, r, n)} />
      ))}
    </div>
  );
  return (
    <Dialog title="Wymiana" onClose={close}>
      <div class="trade">
        <h3>
          Oddajesz <small>masz: <HandList hand={me.hand} size={18} /></small>
        </h3>
        {row('give', give)}
        <h3>Dostajesz</h3>
        {row('get', get)}
        <ul class="partners">
          <li>
            <span class="who">Bank</span>
            <span class="hint">
              {s.fair > 0 ? `Jarmark: 1 za 1, zostało ${s.fair}` : `${rate} takie same za 1 dowolny`}
            </span>
            <button
              class="primary"
              disabled={!bankOk || !myTurn.value}
              onClick={async () => {
                await act({ t: 'bank', give: givenKinds[0], get: gotKinds[0] });
                reset();
              }}
            >
              Wymień z bankiem
            </button>
          </li>
          {s.players
            .filter((p) => p.id !== me.id)
            .map((p) => {
              const able = canPay(p.hand, get);
              const said = answers?.[p.id];
              return (
                <li key={p.id} style={{ '--c': PLAYER_COLORS[p.color].main }}>
                  <span class="who dot">{p.name}</span>
                  <span class="hint">
                    {!ready
                      ? 'Ułóż ofertę powyżej'
                      : p.bot
                        ? said === undefined ? 'Czeka na ofertę' : said ? 'Zgadza się' : 'Odmawia'
                        : able ? 'Decyduje przy ekranie' : 'Nie ma tych surowców'}
                  </span>
                  {p.bot && said === undefined ? (
                    <button disabled={!ready || !myTurn.value} onClick={() => setAnswers({ ...answers, [p.id]: botReply(p.id, give, get) })}>
                      Zapytaj
                    </button>
                  ) : (
                    <button class="primary" disabled={!ready || !able || said === false || !myTurn.value} onClick={() => void deal(p.id)}>
                      {p.bot ? 'Wymień się' : `${p.name}: przyjmuję`}
                    </button>
                  )}
                </li>
              );
            })}
        </ul>
      </div>
    </Dialog>
  );
}

export function BotOffer() {
  const o = offer.value;
  const s = game.value;
  if (!o || !s) return null;
  const bot = s.players[o.from];
  return (
    <Dialog
      title={`${bot.name} proponuje wymianę`}
      foot={
        <>
          <button onClick={() => answerOffer(null)}>Nikt nie chce</button>
          {s.players
            .filter((p) => !p.bot && canPay(p.hand, o.get))
            .map((p) => (
              <button key={p.id} class="primary" onClick={() => answerOffer(p.id)}>
                {p.name}: przyjmuję
              </button>
            ))}
        </>
      }
    >
      <p class="swap">
        <span>Daje</span>
        <HandList hand={o.give} size={40} />
        <Icon svg={BUILD_ICON.trade} size={30} />
        <span>Chce</span>
        <HandList hand={o.get} size={40} />
      </p>
    </Dialog>
  );
}

/* ---------- Odkrycia ---------- */

export function Cards() {
  const s = game.value!;
  const me = s.players[s.turn].bot ? s.players.find((p) => !p.bot)! : s.players[s.turn];
  const kinds = [...new Set(me.cards)];
  const canPlay = myTurn.value && s.phase === 'main' && !s.cardPlayed;
  const why = !myTurn.value || s.phase !== 'main' ? 'Odkrycia zagrywasz w swojej turze, po wyborze wiatru.' : s.cardPlayed ? 'W tej turze już zagrano Odkrycie.' : '';
  const blocked = (c: Card) => {
    if (c === 'balloon' && !canPay(me.hand, { vine: 1, flax: 2, honey: 1, copper: 0, crystal: 0 })) return 'Brakuje surowców na przystań.';
    return '';
  };
  return (
    <Dialog title="Twoje Odkrycia" onClose={close} wide>
      {why && <p class="lead">{why}</p>}
      <ul class="deck">
        {kinds.map((c) => {
          const n = me.cards.filter((x) => x === c).length;
          const stop = blocked(c);
          return (
            <li key={c} class={`card ${c}`}>
              <span class="art">
                <Icon svg={CARD_ICON[c]} size={64} />
              </span>
              <h3>
                {CARD_NAME[c]}
                {n > 1 && <small> ×{n}</small>}
              </h3>
              <p>{CARD_TEXT[c]}</p>
              {c === 'chronicle' ? (
                <em>+{points(n)}</em>
              ) : (
                <button class="primary" disabled={!canPlay || !!stop} onClick={() => playCard(c)}>
                  {stop || 'Zagraj'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

/* ---------- Pozostałe okna ---------- */

const RosetteMark = ({ size }: { size: number }) => (
  <svg class="mark" width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <path key={a} transform={`rotate(${a})`} d={petalPath(48, 17)} fill="currentColor" />
    ))}
  </svg>
);

export function Rules() {
  return (
    <Dialog title="Jak grać" onClose={close} wide>
      <div class="rules">
        {RULES.map((r) => (
          <section key={r.title}>
            {r.icon === 'rosette' ? <RosetteMark size={44} /> : <Icon svg={BUILD_ICON[r.icon as keyof typeof BUILD_ICON]} size={44} />}
            <div>
              <h3>{r.title}</h3>
              <ul>
                {r.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </section>
        ))}
        <p class="keys">
          Skróty: <kbd>Spacja</kbd> losowanie i koniec tury, <kbd>1</kbd>-<kbd>6</kbd> budowa, <kbd>T</kbd> wymiana, <kbd>C</kbd> Odkrycia,{' '}
          <kbd>Esc</kbd> anuluj. Mapę przesuwasz myszą, przybliżasz kółkiem, a dwuklik przywraca widok.
        </p>
      </div>
    </Dialog>
  );
}

export function Menu() {
  const set = settings.value;
  const toggle = (label: string, on: boolean, change: (v: boolean) => void) => (
    <label class="check">
      <input type="checkbox" checked={on} onChange={(e) => change(e.currentTarget.checked)} />
      <span>{label}</span>
    </label>
  );
  return (
    <Dialog title="Menu" onClose={close}>
      <div class="menu">
        {toggle('Dźwięki', set.sound, (sound) => saveSettings({ sound }))}
        {toggle('Muzyka i szum wiatru', set.music, (music) => saveSettings({ music }))}
        {toggle('Szybsze animacje i boty', set.speed === 'fast', (v) => saveSettings({ speed: v ? 'fast' : 'calm' }))}
        <button
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen();
          }}
        >
          Pełny ekran
        </button>
        <button onClick={() => (modal.value = 'rules')}>Jak grać</button>
        {screen.value === 'play' && <button onClick={toTitle}>Zapisz i wyjdź do ekranu tytułowego</button>}
      </div>
    </Dialog>
  );
}

export const LogView = () => (
  <Dialog title="Przebieg partii" onClose={close}>
    <LogLines limit={120} />
  </Dialog>
);

export function Curtain() {
  const s = game.value!;
  const p = s.players[s.turn];
  const c = PLAYER_COLORS[p.color];
  return (
    <div class="curtain" style={{ '--c': c.main, '--d': c.dark, '--ink': c.ink }} role="dialog" aria-modal="true" aria-label={`Teraz gra ${p.name}`}>
      <RosetteMark size={150} />
      <h2>{p.name}</h2>
      <p>Twoja kolej. Reszta niech na chwilę odwróci wzrok.</p>
      <button class="big" autoFocus onClick={liftCurtain}>
        Pokaż moje karty
      </button>
    </div>
  );
}

export function Results() {
  const s = game.value!;
  const rows = s.players.map((p) => ({ p, score: scoreOf(s, p.id) })).sort((a, b) => Number(b.p.id === s.winner) - Number(a.p.id === s.winner) || b.score.total - a.score.total);
  return (
    <Dialog
      title={`Wygrywa ${s.players[s.winner!].name}`}
      wide
      foot={
        <>
          <button onClick={() => (showResults.value = false)}>Obejrzyj mapę</button>
          <button onClick={toTitle}>Ekran tytułowy</button>
          <button class="primary" onClick={rematch}>
            Rewanż
          </button>
        </>
      }
    >
      <table class="results">
        <thead>
          <tr>
            <th scope="col">Gracz</th>
            <th scope="col">Budynki</th>
            <th scope="col">Ruiny</th>
            <th scope="col">Zaszczyty</th>
            <th scope="col">Kroniki</th>
            <th scope="col">Razem</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ p, score }) => (
            <tr key={p.id} style={{ '--c': PLAYER_COLORS[p.color].main }}>
              <th scope="row">{p.name}</th>
              <td>{score.buildings}</td>
              <td>{score.ruins}</td>
              <td>{score.goals}</td>
              <td>{score.chronicles}</td>
              <td>{score.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="lead">Partia trwała {plural(s.round, 'rundę', 'rundy', 'rund')}.</p>
    </Dialog>
  );
}
