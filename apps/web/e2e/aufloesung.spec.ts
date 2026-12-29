import { jahrVon } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { standMitAufloesungen } from './bestandStand.ts';
import { axePruefen, legeStandAb } from './hilfen.ts';

test('Jahresbericht löst auf, was aus nicht gekauften Angeboten wurde (Z26)', async ({ page }) => {
  test.setTimeout(90_000);
  const { stand, envelope } = standMitAufloesungen();
  const jahr = jahrVon(stand.uhr.monat) - 1;
  await legeStandAb(page, envelope);
  await page.goto(`./#/spiel/aktuell/jahresbericht?jahr=${jahr}`);

  const abschnitt = page.getByRole('region', { name: 'Was daraus wurde' });
  await expect(abschnitt.getByText(/geprüft und nicht gekauft/)).toBeVisible();
  const faelle = abschnitt.getByRole('listitem');
  expect(await faelle.count()).toBeGreaterThan(0);
  expect(await faelle.count()).toBeLessThanOrEqual(3);
  await expect(faelle.first().getByText(/^(Verkauft für|Letzter Preis)$/)).toBeVisible();
  await expect(abschnitt.getByText('Übersehen:').first()).toBeVisible();
  await axePruefen(page, 'Jahresbericht mit Auflösung');
  // Was in diesem Jahr dazukam, wird nur angekündigt.
  await expect(abschnitt.getByText(/steht im nächsten Bericht/)).toBeVisible();

  // Vom Fall geht es zurück in die Akte.
  await faelle.first().getByRole('link', { name: 'Exposé und deine Akte ansehen' }).click();
  await expect(page).toHaveURL(/markt\/A-/);
});
