import '@fontsource-variable/brygada-1918';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import './styles.css';
import { render } from 'preact';
import { audio } from './audio';
import { newGame } from './engine';
import { attachBoard, game, saveSettings } from './game';
import { Board } from './render/board';
import { App } from './ui/App';

const board = new Board(document.getElementById('board') as HTMLCanvasElement);
attachBoard(board);

// Tło ekranu tytułowego: gotowy archipelag z kilkoma budynkami.
const demo = newGame([0, 1, 2, 3].map((color) => ({ name: '', color, bot: null })), 99, 20);
demo.isles.forEach((isle, i) => {
  if (i % 3 === 0) {
    demo.buildings[isle.id] = { owner: (i / 3) % 4, type: (['haven', 'mill', 'market', 'lighthouse'] as const)[((i / 3) * 3) % 4] };
  }
});
board.sync(demo, false);
board.setOrbit(true);

saveSettings({});
addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

render(<App />, document.getElementById('app')!);

if (import.meta.env.DEV) Object.assign(window, { game, board });
