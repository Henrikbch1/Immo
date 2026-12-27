import { expect, test } from '@playwright/test';
import { standMitSchaeden, standPortfolio } from './bestandStand.ts';
import { legeStandAb } from './hilfen.ts';

/** Keine internen Kennungen in der Oberfläche (U-06): weder „O1“ und „E1-2“ noch Vorgangs- und Vertragsnummern. */
const KENNUNG = /\b(O\d+|E\d+(-\d+)?|MV\d+|D\d+|A-R\d+\S*)\b/;

test('Objekte und Einheiten heißen überall nach Ort und Größe, nie nach ihrer Kennung', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'Inhalt ist auf beiden Breiten derselbe.');
  test.setTimeout(120_000);
  const objekt = 'spiel/aktuell/bestand/O1';
  const routen = [
    'spiel/aktuell/cockpit',
    'spiel/aktuell/bestand',
    'spiel/aktuell/bestand/einheiten',
    'spiel/aktuell/portfolio',
    'spiel/aktuell/finanzen',
    'spiel/aktuell/bank',
    'spiel/aktuell/steuern',
    'spiel/aktuell/kalender',
    'spiel/aktuell/krise',
    'spiel/aktuell/bericht',
    'spiel/aktuell/chronik',
    'spiel/aktuell/jahresabschluss',
    objekt,
    `${objekt}?reiter=einheiten`,
    `${objekt}?reiter=kosten`,
    `${objekt}/instandhaltung`,
    `${objekt}/verkauf`,
    `${objekt}/broschuere`,
  ];
  const funde: string[] = [];
  for (const stand of [standPortfolio(4), standMitSchaeden()]) {
    await legeStandAb(page, stand.envelope);
    for (const route of routen) {
      await page.goto(`./#/${route}`);
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const main = page.locator('main');
      const texte = [
        ...(await main.allInnerTexts()).join('\n').split('\n'),
        ...(await main
          .locator('[aria-label], option')
          .evaluateAll((liste) => liste.map((e) => e.getAttribute('aria-label') ?? e.textContent ?? ''))),
      ];
      for (const t of texte) if (KENNUNG.test(t)) funde.push(`${route}: ${t.slice(0, 100)}`);
    }
  }
  expect([...new Set(funde)]).toEqual([]);
});
