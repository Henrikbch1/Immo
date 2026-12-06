import { expect, test } from '@playwright/test';
import { standMitLeererEinheit } from './bestandStand.ts';
import { legeStandAb } from './hilfen.ts';

/**
 * Meilenstein B: ein Bestandsobjekt, sein Kauf-Review mit Erklär-Karte. Export und Import mit gleicher Prüfsumme
 * liegen in `speichern.spec.ts`, die Summe des Monatsberichts in `monatsbericht.spec.ts`, die Vermietung in
 * `vermietung.spec.ts`, das Onboarding in `onboarding.spec.ts`.
 */
test('Kauf-Review: Erwartet gegen tatsächlich, Erklär-Karte per Tastatur öffnen und schließen', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await legeStandAb(page, standMitLeererEinheit().envelope);
  await page.goto('./#/spiel/aktuell/bestand/O1/review');
  await expect(page.getByRole('heading', { level: 1, name: 'Rückblick auf deinen Kauf' })).toBeVisible();

  const tabelle = page.getByRole('table', { name: /Erwartet gegen tatsächlich/ });
  await expect(tabelle).toBeVisible();
  await expect(tabelle.getByRole('row', { name: /Cashflow vor Steuern/ })).toBeVisible();

  const wert = tabelle
    .getByRole('row', { name: /Cashflow vor Steuern/ })
    .getByRole('button')
    .last();
  await wert.focus();
  await page.keyboard.press('Enter');
  const karte = page.getByRole('dialog');
  await expect(karte).toBeVisible();
  await expect(karte.getByRole('heading').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(karte).toBeHidden();
  await expect(wert).toBeFocused();
});
