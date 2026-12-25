import { expect, test } from '@playwright/test';
import { naechsterMonat, neuLaden } from './hilfen.ts';

async function starteGefuehrt(page: import('@playwright/test').Page) {
  await page.goto('./#/lernpfad/K2');
  await page.getByRole('button', { name: 'Kapitel beginnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
}

test('K2: geführter Start, Hinweis erscheint einmal je Bildschirm und bleibt nach Neuladen weg', async ({
  page,
}) => {
  await starteGefuehrt(page);
  const hinweis = page.getByRole('complementary', { name: 'Hinweis zum Einstieg' });
  await expect(hinweis).toContainText('Schritt 2 von 12');
  await expect(hinweis.getByRole('button', { name: 'Hinweise überspringen' })).toBeVisible();

  // Die Navigation bleibt unverändert: jeder Bereich ist erreichbar, der Hinweis blockiert nichts.
  await page
    .getByRole('link', { name: /^Markt/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();
  await page.goBack();
  await expect(hinweis).toBeVisible();

  await hinweis.getByRole('button', { name: 'Verstanden' }).click();
  await expect(hinweis).toBeHidden();
  await neuLaden(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(hinweis).toBeHidden();
});

test('K2: Hinweise lassen sich ganz überspringen', async ({ page }) => {
  await starteGefuehrt(page);
  await page.getByRole('button', { name: 'Hinweise überspringen' }).click();
  await expect(page.getByRole('complementary', { name: 'Hinweis zum Einstieg' })).toBeHidden();
  await neuLaden(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Hinweis zum Einstieg' })).toBeHidden();
});

test('K2: Musterprüfung am ersten Angebot in fünf Schritten, Fading mit Rückmeldung', async ({ page }) => {
  test.setTimeout(120_000);
  await starteGefuehrt(page);
  for (let i = 0; i < 3; i++) await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/markt');
  await page.getByRole('list', { name: 'Angebote' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: /Exposé/ })).toBeVisible();
  await page.getByRole('link', { name: 'Geführte Prüfung in fünf Schritten' }).click();

  await expect(page.getByRole('heading', { level: 1, name: /Musterprüfung: Übung 1 von 3/ })).toBeVisible();
  for (let nr = 1; nr <= 5; nr++) {
    await expect(page.getByText(`Schritt ${nr} von 5`)).toBeVisible();
    await expect(page.locator('p.border-l-3')).toContainText('€');
    await page.getByRole('button', { name: nr === 5 ? 'Fertig' : /^Weiter: / }).click();
  }
  await expect(page.getByRole('heading', { name: 'Geschafft' })).toBeVisible();

  // Stufe 2: Schritt 3 selbst rechnen, falsche Antwort bekommt eine konkrete Rückmeldung.
  await page.getByRole('link', { name: 'Weiter mit Angebot 2' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /Prüfung mit Rückmeldung: Übung 2 von 3/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Weiter: / }).click();
  await page.getByRole('button', { name: /^Weiter: / }).click();
  await expect(page.getByText('Schritt 3 von 5')).toBeVisible();
  await page.getByLabel('Deine Antwort in Euro').fill('1');
  await page.getByRole('button', { name: 'Prüfe meine Antwort' }).click();
  await expect(page.locator('p[role=status]').filter({ hasText: /Richtig sind/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lösung zeigen' }).click();
  await expect(page.getByRole('button', { name: /^Weiter: / })).toBeEnabled();
});
