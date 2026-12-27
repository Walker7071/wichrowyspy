import { GOAL_NEED, RESOURCES, bridgesOf, buildingsOf, goalProgress, inNetwork, scoreOf, total, yieldFor, type GameEvent, type Res } from '../engine';
import { banner, game, getBoard, hover, log, modal, notice, saveSettings, settings, uiScale, viewer } from '../game';
import { BUILD_ICON, GOAL_ICON, UI_ICON } from '../icons';
import { BUILD_NAME, CARD_NAME, DIR_NAME, GOAL_NAME, GOAL_TEXT, KIND_NAME, RES_NAME } from '../texts';
import { PLAYER_COLORS } from '../theme';
import { HandList, Icon, ResIcon } from './bits';

export function Players() {
  const s = game.value!;
  return (
    <ol class="players" aria-label="Gracze">
      {s.players.map((p) => {
        const score = scoreOf(s, p.id);
        const mine = viewer.value === p.id || s.phase === 'over';
        const c = PLAYER_COLORS[p.color];
        return (
          <li key={p.id} data-player={p.id} class={s.turn === p.id ? 'now' : ''} style={{ '--c': c.main, '--ink': c.ink }} aria-current={s.turn === p.id}>
            <span class="pts" title={mine && score.chronicles ? `W tym ${score.chronicles} z Kroniki` : 'Punkty'}>
              {mine ? score.total : score.open}
            </span>
            <span class="name">{p.name}</span>
            <span class="stats">
              <span title="Surowce na ręce">
                <Icon svg={UI_ICON.hand} size={15} label="Surowce" />
                {total(p.hand)}
              </span>
              <span title="Odkrycia na ręce">
                <Icon svg={UI_ICON.cards} size={15} label="Odkrycia" />
                {p.cards.length}
              </span>
              <span title="Mosty">
                <Icon svg={BUILD_ICON.bridge} size={15} label="Mosty" />
                {bridgesOf(s, p.id).length}
              </span>
              <span title="Budynki">
                <Icon svg={BUILD_ICON.haven} size={15} label="Budynki" />
                {buildingsOf(s, p.id).length}
              </span>
            </span>
          </li>
        );
      })}
      <li class="target">Gramy do {s.target} punktów</li>
    </ol>
  );
}

export function Goals() {
  const s = game.value!;
  const me = viewer.value;
  return (
    <section class="goals" aria-label="Zaszczyty">
      <h3>
        Zaszczyty <small>po 2 punkty</small>
      </h3>
      <ul>
        {s.goals.map((g) => {
          const owner = g.owner === null ? null : s.players[g.owner];
          return (
            <li key={g.id} class={owner ? 'taken' : ''} style={owner ? { '--c': PLAYER_COLORS[owner.color].main, '--ink': PLAYER_COLORS[owner.color].ink } : {}}>
              <span class="seal">
                <Icon svg={GOAL_ICON[g.id]} size={26} />
              </span>
              <span>
                <b>{GOAL_NAME[g.id]}</b>
                {owner ? `Zdobywa ${owner.name}` : GOAL_TEXT[g.id]}
              </span>
              {!owner && me !== null && (
                <span class="progress" title="Twój postęp">
                  {Math.min(GOAL_NEED[g.id], goalProgress(s, g.id, me))}/{GOAL_NEED[g.id]}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Line({ e }: { e: GameEvent }) {
  const s = game.value!;
  const Who = ({ id }: { id: number }) => (
    <b class="who" style={{ '--c': PLAYER_COLORS[s.players[id].color].main }}>
      {s.players[id].name}
    </b>
  );
  const open = (id: number) => viewer.value === id;
  const sum = (list: { player: number; res: Res; n: number }[], id: number) => {
    const m = new Map<Res, number>();
    for (const g of list) if (g.player === id) m.set(g.res, (m.get(g.res) ?? 0) + g.n);
    return [...m];
  };
  switch (e.t) {
    case 'haven':
      return <><Who id={e.player} /> stawia przystań: {KIND_NAME[s.isles[e.isle].kind].toLowerCase()}</>;
    case 'bridge':
      return <><Who id={e.player} /> buduje most</>;
    case 'upgrade':
      return <><Who id={e.player} /> stawia budynek: {BUILD_NAME[e.to].toLowerCase()}</>;
    case 'start':
      return <><Who id={e.player} /> zbiera zapasy na start</>;
    case 'rolled':
      return <><Who id={e.player} /> losuje: {e.winds[0] === e.winds[1] ? `wichura ${DIR_NAME[e.winds[0]]}` : e.winds.map((w) => DIR_NAME[w]).join(' lub ')}</>;
    case 'wind':
      return (
        <>
          {e.card ? 'Zaklęty wiatr' : 'Wiatr'} {DIR_NAME[e.dir]}
          {s.players.map((p) => {
            const got = sum(e.gains, p.id);
            return got.length ? (
              <span key={p.id} class="got">
                <Who id={p.id} />
                {got.map(([r, n]) => <span key={r}>+{n}<ResIcon res={r} size={16} /></span>)}
              </span>
            ) : null;
          })}
        </>
      );
    case 'fished':
      return <><Who id={e.player} /> wyławia z chmur 1 surowiec {open(e.player) && <ResIcon res={e.res} size={16} />}</>;
    case 'gale':
      return e.blown.length || e.lit.length ? (
        <>
          Wichura:
          {e.blown.map((b) => <span key={b.player} class="got"><Who id={b.player} /> traci {b.n}</span>)}
          {e.lit.map((b) => <span key={b.player} class="got"><Who id={b.player} /> +{b.res.length} z latarni</span>)}
        </>
      ) : <>Wichura nikomu nic nie zabrała</>;
    case 'storm':
      return (
        <>
          Burza wisi nad: {KIND_NAME[s.isles[e.to].kind].toLowerCase()}
          {e.hits.map((h) => <span key={h.player} class="got"><Who id={h.player} /> {e.stolen ? 'oddaje 1' : 'traci 1'}</span>)}
        </>
      );
    case 'discover':
      return <><Who id={e.player} /> zdobywa Odkrycie{open(e.player) && `: ${CARD_NAME[e.card]}`}</>;
    case 'bank':
      return <><Who id={e.player} /> i bank: {e.n}<ResIcon res={e.give} size={16} /> za 1<ResIcon res={e.get} size={16} /></>;
    case 'trade':
      return <><Who id={e.player} /> daje <HandList hand={e.give} size={16} />, <Who id={e.with} /> daje <HandList hand={e.get} size={16} /></>;
    case 'card':
      return <><Who id={e.player} /> zagrywa: {CARD_NAME[e.card]}</>;
    case 'wreck':
      return <><Who id={e.player} /> znajduje {e.res.length} surowce</>;
    case 'vane':
      return <><Who id={e.player} /> obraca wiatrowskaz {DIR_NAME[e.dir]}</>;
    case 'goal':
      return <><Who id={e.player} /> zdobywa zaszczyt: {GOAL_NAME[e.goal]}</>;
    case 'win':
      return <><Who id={e.player} /> wygrywa partię</>;
    default:
      return null;
  }
}

export const LogLines = ({ limit }: { limit: number }) => (
  <ul class="lines">
    {log.value.slice(-limit).map((l) => (
      <li key={l.id}>
        <Line e={l.events} />
      </li>
    ))}
  </ul>
);

export function LogBox() {
  if (!log.value.length) return null;
  return (
    <button class="logbox" onClick={() => (modal.value = 'log')} title="Pokaż przebieg partii">
      <LogLines limit={4} />
    </button>
  );
}

export function Corner() {
  const on = settings.value.sound || settings.value.music;
  return (
    <div class="corner">
      <button class="round" onClick={() => saveSettings({ sound: !on, music: !on })} aria-label={on ? 'Wycisz' : 'Włącz dźwięk'} title={on ? 'Wycisz' : 'Włącz dźwięk'}>
        <Icon svg={on ? UI_ICON.sound : UI_ICON.mute} size={20} />
      </button>
      <button class="round" onClick={() => (modal.value = 'rules')} aria-label="Jak grać" title="Jak grać">
        <Icon svg={UI_ICON.help} size={20} />
      </button>
      <button class="round" onClick={() => (modal.value = 'menu')} aria-label="Menu" title="Menu (Esc)">
        <Icon svg={UI_ICON.menu} size={20} />
      </button>
    </div>
  );
}

export function Tooltip() {
  const h = hover.value;
  const s = game.value;
  if (!h || !s) return null;
  const isle = s.isles[h.isle];
  const b = s.buildings[isle.id];
  const users = s.players.filter((p) => inNetwork(s, isle.id, p.id));
  const k = uiScale.value;
  const flip = h.x > innerWidth - 300 * k;
  return (
    <aside class="tooltip" style={{ left: `${h.x / k + (flip ? -18 : 18)}px`, top: `${Math.min(h.y / k + 14, innerHeight / k - 190)}px`, transform: flip ? 'translateX(-100%)' : 'none' }}>
      <b>{KIND_NAME[isle.kind]}</b>
      {isle.kind === 'ruins' ? (
        <p>Nie dają surowców. Pierwszy budynek przynosi 1 punkt więcej i Odkrycie.</p>
      ) : (
        <p>
          Daje {RES_NAME[isle.kind]} <ResIcon res={isle.kind} size={18} />, gdy wiatr wieje {DIR_NAME[isle.vane!]}.
        </p>
      )}
      {b && <p>{BUILD_NAME[b.type]}, właściciel: {s.players[b.owner].name}</p>}
      {isle.kind !== 'ruins' && users.length > 0 && (
        <p>Zbierają: {users.map((p) => `${p.name} (${yieldFor(s, isle.id, p.id)})`).join(', ')}</p>
      )}
      {s.storm === isle.id && <p class="bad">Wisi tu burza, więc wyspa nic nie daje.</p>}
    </aside>
  );
}

export function Messages() {
  const n = notice.value;
  const b = banner.value;
  return (
    <>
      {n && <p key={n.id} class={`notice ${n.bad ? 'bad' : ''}`} role="alert">{n.text}</p>}
      {b && (
        <div key={b.id} class="banner" role="status">
          <strong>{b.title}</strong>
          <span>{b.text}</span>
        </div>
      )}
    </>
  );
}

/** Ikony surowców lecące z wyspy do ręki albo do tabliczki gracza. */
export function launch(from: { x: number; y: number }, res: Res, n: number, player: number, i: number) {
  const target =
    viewer.value === player
      ? document.querySelector(`.tile[data-res="${res}"]`)
      : document.querySelector(`.players [data-player="${player}"] .pts`);
  if (!target || !getBoard()) return;
  // Wszystko wewnątrz interfejsu jest przeskalowane, więc piksele ekranu dzielimy przez skalę.
  const scale = uiScale.value;
  from = { x: from.x / scale, y: from.y / scale };
  const to = target.getBoundingClientRect();
  const layer = document.getElementById('flights')!;
  for (let k = 0; k < n; k++) {
    const el = document.createElement('span');
    el.className = 'flight';
    el.innerHTML = document.querySelector(`.tile[data-res="${res}"] .icon`)?.innerHTML ?? '';
    layer.append(el);
    const x = (to.left + to.width / 2) / scale;
    const y = (to.top + to.height / 2) / scale;
    const lift = Math.min(from.y, y) - 90 - k * 26;
    el.animate(
      [
        { transform: `translate(${from.x}px, ${from.y}px) scale(0)`, opacity: 0 },
        { transform: `translate(${from.x}px, ${from.y - 34}px) scale(1.35)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${(from.x + x) / 2}px, ${lift}px) scale(1.1)`, opacity: 1, offset: 0.62, easing: 'ease-in' },
        { transform: `translate(${x}px, ${y}px) scale(0.6)`, opacity: 0.6 },
      ],
      { duration: 1050, delay: 160 + i * 70 + k * 110, easing: 'ease-out', fill: 'backwards' },
    ).onfinish = () => {
      el.remove();
      target.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 220 });
    };
  }
}

export const zero = () => Object.fromEntries(RESOURCES.map((r) => [r, 0])) as Record<Res, number>;
