import { useSignalEffect } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import {
  act,
  curtain,
  game,
  getBoard,
  mainAction,
  modal,
  myTurn,
  offer,
  onFlight,
  refreshChoices,
  screen,
  setTool,
  showResults,
  tool,
  uiScale,
  viewer,
} from '../game';
import { Beam, BUILDS, build } from './Beam';
import { Corner, Goals, LogBox, Messages, Players, Tooltip, launch } from './Hud';
import { BotOffer, Cards, Curtain, LogView, Menu, Results, Rules, Trade } from './Modals';
import { Setup, Title } from './Title';

onFlight(launch);

function keys(e: KeyboardEvent) {
  const el = e.target as HTMLElement;
  if (el.matches('input, select, textarea') || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'Escape') {
    if (modal.value) modal.value = null;
    else if (tool.value) setTool(null);
    else if (screen.value === 'setup') screen.value = 'title';
    else modal.value = 'menu';
    return;
  }
  if (screen.value !== 'play' || modal.value || curtain.value || offer.value || !myTurn.value) return;
  if (e.key === ' ' || e.key === 'Enter') {
    if (el.closest('button, [role="button"]')) return;
    e.preventDefault();
    mainAction();
  } else if (/^[1-6]$/.test(e.key)) build(BUILDS[Number(e.key) - 1]);
  else if (e.key.toLowerCase() === 't' && game.value?.phase === 'main') modal.value = 'trade';
  else if (e.key.toLowerCase() === 'c' && viewer.value !== null && game.value?.players[viewer.value].cards.length) modal.value = 'cards';
}

function Play() {
  useEffect(() => {
    const k = uiScale.value;
    getBoard().setInsets({ left: 225 * k, right: 255 * k, top: 72 * k, bottom: 206 * k });
  }, [uiScale.value]);
  useSignalEffect(() => {
    // Gdy zmienia się tura albo wybrane narzędzie, mapa pokazuje inne pola do kliknięcia.
    if (myTurn.value && game.value) refreshChoices();
  });
  return (
    <>
      <Players />
      <Goals />
      <LogBox />
      <Corner />
      <Beam />
      <Tooltip />
      {curtain.value && <Curtain />}
      {showResults.value && <Results />}
      <BotOffer />
    </>
  );
}

export function App() {
  useEffect(() => {
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  }, []);
  const m = modal.value;
  const play = screen.value === 'play' && !!game.value;
  return (
    <div class="ui" style={{ zoom: uiScale.value }}>
      {screen.value === 'title' && <Title />}
      {screen.value === 'setup' && <Setup />}
      {play && <Play />}
      {play && m === 'trade' && <Trade />}
      {play && m === 'cards' && <Cards />}
      {play && m === 'log' && <LogView />}
      {m === 'rules' && <Rules />}
      {m === 'menu' && <Menu />}
      <Messages />
      <div id="flights" aria-hidden="true" />
    </div>
  );
}

if (import.meta.env.DEV) Object.assign(window, { act });
