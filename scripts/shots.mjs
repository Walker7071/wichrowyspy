/**
 * Przeklikuje grę w przeglądarce i robi zrzuty ekranu.
 *   npm run dev -- --port 5199 --host 127.0.0.1
 *   node scripts/shots.mjs mysz <katalog>    rozstawienie i tura prawdziwą myszą, okna dialogowe
 *   node scripts/shots.mjs partia <katalog>  cała partia do ekranu wyników, z przyspieszonym zegarem
 */
import { chromium } from 'playwright-core';

const [mode = 'mysz', out = '.'] = process.argv.slice(2);
const [width, height] = (process.env.SIZE ?? '1440x860').split('x').map(Number);
const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? 'chrome',
  args: ['--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width, height } });
page.setDefaultTimeout(6000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const state = () => page.evaluate(() => ({ phase: game.value.phase, turn: game.value.turn, round: game.value.round, bot: game.value.players[game.value.turn].bot }));
const button = (name) => page.getByRole('button', { name, exact: true });
const check = (ok, what) => {
  console.log(ok ? '  ok  ' : '  BŁĄD', what);
  if (!ok) process.exitCode = 1;
};

if (mode === 'partia') {
  await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => real(fn, (ms ?? 0) / 14, ...rest);
  });
}
await page.goto('http://127.0.0.1:5199/');
await page.waitForTimeout(1200);

if (mode === 'mysz') {
  await shot('1-tytul');
  await button('Jak grać').click();
  await shot('2-zasady');
  await page.keyboard.press('Escape');
  await button('Nowa partia').click();
  await shot('3-ustawienia');
  await button('Zacznij partię').click();
  await page.waitForTimeout(700);
  // Rozstawienie prawdziwymi kliknięciami w wyspy i mosty.
  for (let guard = 0; guard < 60; guard++) {
    const s = await state();
    if (!s.phase.startsWith('setup')) break;
    if (!s.bot) {
      const at = await page.evaluate(async () => {
        const { botMove } = await import('/src/engine/index.ts');
        const { action } = botMove(game.value, true);
        return action.t === 'setupHaven' ? board.project(action.isle, 0.05) : board.projectEdge(action.key);
      });
      await page.mouse.click(at.x, at.y);
    }
    await page.waitForTimeout(350);
  }
  check(!(await state()).phase.startsWith('setup'), 'rozstawienie myszą dochodzi do końca');
  await shot('4-zaslona');
  await button('Pokaż moje karty').click();
  await button('Losuj wiatr').click();
  await page.waitForTimeout(1300);
  await shot('5-wybor');
  const s = await state();
  check(['chooseWind', 'storm', 'main'].includes(s.phase), `po losowaniu faza ${s.phase}`);
  if (s.phase === 'chooseWind') await page.locator('.petal.can').first().click();
  if (s.phase === 'storm') {
    await page.waitForTimeout(3500);
    const at = await page.evaluate(async () => {
      const e = await import('/src/engine/index.ts');
      return board.project(e.stormTargets(game.value, game.value.wind)[0], 0.05);
    });
    await page.mouse.click(at.x, at.y);
  }
  await page.waitForTimeout(500);
  await shot('6-wiatr');
  await page.waitForTimeout(2600);
  // Pełna ręka, żeby obejrzeć budowanie, wymianę i Odkrycia.
  await page.evaluate(() => {
    const next = structuredClone(game.value);
    const me = next.players[next.turn];
    me.hand = { vine: 5, flax: 4, honey: 3, copper: 4, crystal: 3 };
    me.cards = ['windcaller', 'stormherd', 'balloon', 'chronicle', 'fair'];
    game.value = next;
  });
  await page.keyboard.press('1');
  await page.waitForTimeout(400);
  await shot('7-most');
  const at = await page.evaluate(async () => {
    const e = await import('/src/engine/index.ts');
    return board.projectEdge(e.legalBridges(game.value, game.value.turn)[0]);
  });
  const count = () => page.evaluate(() => Object.keys(game.value.bridges).length);
  const before = await count();
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(900);
  check((await count()) === before + 1, 'most postawiony kliknięciem');
  await page.keyboard.press('t');
  await page.locator('.steppers').first().locator('.face').first().click({ clickCount: 3, delay: 40 });
  await page.locator('.steppers').nth(1).locator('.face').nth(4).click();
  await shot('8-wymiana');
  const crystal = () => page.evaluate(() => game.value.players[game.value.turn].hand.crystal);
  const had = await crystal();
  await button('Wymień z bankiem').click();
  await page.waitForTimeout(500);
  check((await crystal()) === had + 1, 'wymiana z bankiem');
  await page.keyboard.press('Escape');
  await page.keyboard.press('c');
  await page.waitForTimeout(250);
  await shot('9-odkrycia');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Space');
  await page.waitForTimeout(700);
  check((await page.locator('.curtain').count()) === 1, 'po zakończeniu tury pojawia się zasłona');
  await page.reload();
  await page.waitForTimeout(900);
  await button('Wróć do partii').click();
  await page.waitForTimeout(500);
  check((await state()).turn === 1, 'zapis wraca do tej samej tury');
} else {
  await button('Nowa partia').click();
  await page.locator('select').nth(1).selectOption('hard');
  await page.locator('select').nth(3).selectOption('normal');
  await button('Zacznij partię').click();
  let middle = false;
  const until = Date.now() + 100_000;
  while (Date.now() < until) {
    const s = await page.evaluate(async () => {
      const g = game.value;
      if (g.phase !== 'over' && !g.players[g.turn].bot) {
        const { botMove } = await import('/src/engine/index.ts');
        const m = botMove(g, true);
        if (m.kind === 'act') await act(m.action);
      }
      const no = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Nikt nie chce');
      no?.click();
      return { phase: g.phase, round: g.round };
    });
    if (s.phase === 'over') break;
    if (!middle && s.round >= 6) {
      middle = true;
      await shot('10-srodek');
    }
    await page.waitForTimeout(25);
  }
  check((await state()).phase === 'over', 'partia człowieka z trzema botami dochodzi do końca');
  await page.waitForTimeout(500);
  await shot('11-wyniki');
  await button('Obejrzyj mapę').click();
  await page.waitForTimeout(700);
  await shot('12-koniec');
}
check(errors.length === 0, `konsola bez błędów ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
