import { expect, test } from '@playwright/test';
import { standVorNotar } from './bestandStand.ts';
import { axePruefen, legeStandAb } from './hilfen.ts';

/** Notartermin (Z27 T4): vorlesen lassen, nachfragen, gehen und wiederkommen, unterschreiben. */
test('Notartermin: Abschnitt für Abschnitt, nachfragen, unterschreiben', async ({ page }) => {
  await legeStandAb(page, standVorNotar().envelope);
  await page.goto('./#/spiel/aktuell/markt/kaeufe/D1');
  await page.getByRole('link', { name: 'Vertrag vorher durchgehen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Kaufvertrag:/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);

  await page.getByText('Haben Sie alles geprüft?').click();
  await expect(page.getByText(/Baulasten stehen dort nicht/)).toBeVisible();
  await page.getByRole('button', { name: 'Weiter vorlesen' }).click();
  const preis = page.getByRole('heading', { level: 2, name: /Kaufpreis und wann du zahlst/ });
  await expect(preis).toBeFocused();
  await expect(page.getByText(/Abschnitt 2 von 7/)).toBeVisible();
  await page.getByRole('button', { name: 'Alles auf einmal zeigen' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Unterschreiben?' })).toBeVisible();
  await axePruefen(page, 'Notartermin vor der Unterschrift');

  await page.getByRole('link', { name: 'Gehen, ohne zu unterschreiben' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Kauf:/ })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Alles auf einmal zeigen' }).click();
  const unterschreiben = page.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ });
  await unterschreiben.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ })
    .click();
  await expect(page.getByText(/^Unterschrieben im/)).toBeVisible();
  await expect(unterschreiben).toHaveCount(0);
  await axePruefen(page, 'Unterschriebener Kaufvertrag');
});
