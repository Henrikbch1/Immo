import { expect, test } from '@playwright/test';
import { naechsterMonat, neuesSpiel } from './hilfen.ts';

test('Doppelklick auf „Weiter“ schaltet einen Monat, nicht zwei (U-11)', async ({ page }) => {
  await neuesSpiel(page);
  await page.getByRole('button', { name: /^Weiter zum nächsten Monat/ }).dblclick();
  await expect(page.getByRole('main')).toContainText('Spielmonat Dezember 2026');
  await naechsterMonat(page);
  await expect(page.getByRole('main')).toContainText('Spielmonat Januar 2027');
});

test('Rückgängig-Hinweis verschwindet beim Seitenwechsel, zurücknehmen geht weiter (U-08)', async ({
  page,
}) => {
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt');
  await page
    .getByRole('button', { name: /merken/i })
    .first()
    .click();
  const hinweis = page.getByRole('status').filter({ hasText: 'Angebot gemerkt' });
  await expect(hinweis).toBeVisible();
  // Ein Wechsel im selben Atemzug wäre die Folgeseite des Befehls, dort bliebe der Hinweis.
  await page.waitForTimeout(1100);
  await page.getByRole('link', { name: 'Finanzen' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Finanzen' })).toBeVisible();
  await expect(hinweis).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Rückgängig: / })).toBeVisible();
});

test('Eine Nachricht zu öffnen ist kein Schritt zum Zurücknehmen und zeigt keinen Hinweis', async ({
  page,
}) => {
  await neuesSpiel(page);
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/post?filter=info');
  await page.getByRole('main').getByRole('link').filter({ hasText: 'neu' }).first().click();
  await expect(page.getByText(/^Eingang /)).toBeVisible();
  await expect(page.getByRole('button', { name: /Rückgängig/ })).toHaveCount(0);
});

test('Handy: Meldung nach „Weiter“ ist eine Zeile und weicht beim Seitenwechsel (U-03)', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'handy', 'nur mit Leiste unten');
  await page.setViewportSize({ width: 360, height: 740 });
  await neuesSpiel(page);
  await naechsterMonat(page);
  const leiste = page.getByRole('navigation', { name: 'Hauptnavigation' }).locator('..');
  const hoehe = async () => (await leiste.boundingBox())?.height ?? 0;
  await expect(page.getByRole('link', { name: 'Bericht ansehen' })).toBeVisible();
  expect(await hoehe()).toBeLessThanOrEqual(150);
  await expect(leiste).toContainText('Punkte frei');
  await page.getByRole('link', { name: 'Finanzen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Finanzen' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bericht ansehen' })).toHaveCount(0);
  expect(await hoehe()).toBeLessThanOrEqual(106);
});
