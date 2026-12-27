import { signal } from '@preact/signals';
import { TARGETS, type BotLevel, type PlayerSetup } from '../engine';
import { hasSave, modal, resume, screen, startGame } from '../game';
import { logoSvg } from '../icons';
import { BOT_NAME, BOT_NAMES, points } from '../texts';
import { PLAYER_COLORS } from '../theme';

export function Title() {
  return (
    <main class="title">
      <div class="logo" dangerouslySetInnerHTML={{ __html: logoSvg() }} />
      <p>Gra o latających wyspach dla 2-4 osób przy jednym ekranie</p>
      <nav>
        {hasSave.value && (
          <button class="big primary" onClick={resume}>
            Wróć do partii
          </button>
        )}
        <button class={`big ${hasSave.value ? '' : 'primary'}`} onClick={() => (screen.value = 'setup')}>
          Nowa partia
        </button>
        <button class="big" onClick={() => (modal.value = 'rules')}>
          Jak grać
        </button>
        <button class="big" onClick={() => window.close()}>
          Wyjdź z gry
        </button>
      </nav>
    </main>
  );
}

type Seat = { kind: 'human' | BotLevel | 'off'; name: string; color: number };
const KEY = 'wichrowyspy.stol';
const first: Seat[] = [
  { kind: 'human', name: 'Gracz 1', color: 0 },
  { kind: 'human', name: 'Gracz 2', color: 1 },
  { kind: 'normal', name: BOT_NAMES[0], color: 2 },
  { kind: 'off', name: BOT_NAMES[1], color: 3 },
];
const remembered = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as { seats: Seat[]; length: keyof typeof TARGETS; hide: boolean } | null;
  } catch {
    return null;
  }
})();
const seats = signal<Seat[]>(remembered?.seats ?? first);
const length = signal<keyof typeof TARGETS>(remembered?.length ?? 'standard');
const hide = signal(remembered?.hide ?? true);

const LENGTHS = { short: 'Krótka', standard: 'Zwykła', long: 'Długa' } as const;

export function Setup() {
  const list = seats.value;
  const active = list.filter((s) => s.kind !== 'off');
  const people = active.filter((s) => s.kind === 'human').length;
  const unnamed = active.some((s) => !s.name.trim());
  const update = (i: number, next: Partial<Seat>) =>
    (seats.value = list.map((s, k) => {
      if (k === i) return { ...s, ...next };
      // Zamiana kolorów zamiast blokowania zajętych.
      return next.color !== undefined && s.color === next.color ? { ...s, color: list[i].color } : s;
    }));
  const problem = active.length < 2 ? 'Do gry potrzeba co najmniej dwóch graczy.' : unnamed ? 'Wpisz imię każdego gracza.' : '';

  const start = () => {
    localStorage.setItem(KEY, JSON.stringify({ seats: list, length: length.value, hide: hide.value }));
    const setup: PlayerSetup[] = active.map((s) => ({
      name: s.name.trim(),
      color: s.color,
      bot: s.kind === 'human' ? null : (s.kind as BotLevel),
    }));
    startGame(setup, TARGETS[length.value], hide.value);
  };

  return (
    <main class="setup">
      <section class="dialog wide">
        <header>
          <h2>Kto gra?</h2>
        </header>
        <div class="body">
          <ul class="seats">
            {list.map((seat, i) => (
              <li key={i} class={seat.kind === 'off' ? 'off' : ''} style={{ '--c': PLAYER_COLORS[seat.color].main }}>
                <div class="swatches" role="radiogroup" aria-label={`Kolor miejsca ${i + 1}`}>
                  {PLAYER_COLORS.map((c, k) => (
                    <button
                      key={k}
                      role="radio"
                      aria-checked={seat.color === k}
                      aria-label={c.name}
                      title={c.name}
                      style={{ background: c.main }}
                      disabled={seat.kind === 'off'}
                      onClick={() => update(i, { color: k })}
                    />
                  ))}
                </div>
                <input
                  value={seat.name}
                  maxLength={14}
                  aria-label={`Imię na miejscu ${i + 1}`}
                  disabled={seat.kind === 'off'}
                  onInput={(e) => update(i, { name: e.currentTarget.value })}
                />
                <select
                  value={seat.kind}
                  aria-label={`Kto siedzi na miejscu ${i + 1}`}
                  onChange={(e) => {
                    const kind = e.currentTarget.value as Seat['kind'];
                    const auto = /^Gracz \d$/.test(seat.name) || BOT_NAMES.includes(seat.name);
                    const name = !auto ? seat.name : kind === 'human' ? `Gracz ${i + 1}` : BOT_NAMES[i];
                    update(i, { kind, name });
                  }}
                >
                  <option value="human">Człowiek</option>
                  <option value="easy">{BOT_NAME.easy}</option>
                  <option value="normal">{BOT_NAME.normal}</option>
                  <option value="hard">{BOT_NAME.hard}</option>
                  <option value="off">Puste miejsce</option>
                </select>
              </li>
            ))}
          </ul>
          <div class="options">
            <fieldset class="segments">
              <legend>Długość partii</legend>
              {(Object.keys(LENGTHS) as (keyof typeof LENGTHS)[]).map((k) => (
                <label key={k}>
                  <input type="radio" name="length" checked={length.value === k} onChange={() => (length.value = k)} />
                  <span>
                    {LENGTHS[k]}
                    <small>do {points(TARGETS[k]).replace('punkty', 'punktów')}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {people > 1 && (
              <label class="check">
                <input type="checkbox" checked={hide.value} onChange={(e) => (hide.value = e.currentTarget.checked)} />
                <span>
                  Zasłaniaj karty między turami
                  <small>Gra poprosi o zmianę osoby przy ekranie, żeby nikt nie podglądał.</small>
                </span>
              </label>
            )}
          </div>
        </div>
        <footer>
          <span class="problem" role="status">{problem}</span>
          <button onClick={() => (screen.value = 'title')}>Wróć</button>
          <button class="primary" disabled={!!problem} onClick={start}>
            Zacznij partię
          </button>
        </footer>
      </section>
    </main>
  );
}
