/** Uruchamia aplikację (źródła albo spakowany plik .exe) i sprawdza, że gra się wczytuje i zapisuje. */
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';

const [exe, shot] = process.argv.slice(2);
const profile = `--user-data-dir=${mkdtempSync(join(tmpdir(), 'wichrowyspy-'))}`;
const packed = exe && exe !== '-' && existsSync(exe);
const app = await _electron.launch(packed ? { executablePath: exe, args: [profile] } : { args: ['.', profile] });
const page = await app.firstWindow();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.getByRole('button', { name: 'Nowa partia' }).click();
await page.getByRole('button', { name: 'Zacznij partię' }).click();
await page.waitForTimeout(900);
const facts = {
  gracze: (await page.locator('.players li').count()) === 4,
  ...(await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      czcionki: [...document.fonts].some((f) => f.family.includes('Brygada') && f.status === 'loaded'),
      zapis: !!localStorage.getItem('wichrowyspy.save'),
      grafika: !!document.getElementById('board').getContext('webgl2'),
    };
  })),
};
const ok = Object.values(facts).every(Boolean);
if (shot) await page.screenshot({ path: shot });
await app.close();
console.log(ok && !errors.length ? 'ok: aplikacja działa' : `BŁĄD ${JSON.stringify(facts)} ${errors.join(' | ')}`);
process.exitCode = ok && !errors.length ? 0 : 1;
