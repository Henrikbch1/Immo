import { expect, test } from '@playwright/test';
import {
  axePruefen,
  bucheSchritt,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  SEED_A,
  setzeSeed,
} from './hilfen.ts';

/** Alle Bundesländer (Sprint ZL): ganzes Land im Markt, Unterlagen in Bayern ohne Baulasten, Mietkarte der Kreise. */

test('Markt: ganz Bayern wählen, Angebote aus mehreren bayerischen Regionen', async ({ page }) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt');
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();
  if (!(await page.getByLabel('Region', { exact: true }).isVisible()))
    await page.getByText('Filter und Sortierung').click();
  const region = page.getByLabel('Region', { exact: true });
  await expect(region.locator('optgroup')).toHaveCount(16);
  await region.selectOption('land-BY');
  await expect(page).toHaveURL(/region=land-BY/);
  await expect(page.getByText('Aktiv: Bayern')).toBeVisible();
  const karten = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
  await expect(karten.first()).toContainText(/Hof|München|Nürnberg|Regensburg/);
  for (const text of await karten.allInnerTexts()) expect(text).toMatch(/Hof|München|Nürnberg|Regensburg/);
  await neuLaden(page);
  await expect(page.getByText('Aktiv: Bayern')).toBeVisible();
});

test('Bayern: Unterlagen nennen kein Baulastenverzeichnis, das Exposé prüft keine Baulast', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt?region=land-BY&art=ETW');
  const id = await page
    .getByRole('list', { name: 'Angebote' })
    .getByRole('link')
    .first()
    .getAttribute('data-angebot-id');
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
  await expect(page.getByText('0 von 6 Merkmalen geprüft.')).toBeVisible();
  await bucheSchritt(page, 'Unterlagen anfordern');
  for (let i = 0; i < 2; i++) {
    await naechsterMonat(page);
    await page.goto(`./#/spiel/aktuell/markt/${id}/unterlagen`);
    if (await page.getByRole('button', { name: /^Grundbuch/ }).isVisible()) break;
  }
  await page.getByRole('button', { name: /^Grundbuch/ }).click();
  await expect(page.locator('main')).toContainText('Bauaufsicht');
  await expect(page.locator('main')).not.toContainText('Baulastenverzeichnis der');
});

test('Regionen: Karte nach Miete im Bestand, Köln mit Rechenweg des Spiels', async ({ page }) => {
  await page.goto('./#/regionen?ars=05315');
  await expect(page.getByRole('heading', { level: 2, name: 'Köln' })).toBeVisible();
  await page.getByRole('radio', { name: 'Miete im Bestand' }).check();
  await expect(page.getByText('Miete im Bestand je Kreis')).toBeVisible();
  await expect(page.getByText(/^5,50\s€ bis unter 6,50\s€/)).toBeVisible();
  await page.getByRole('button', { name: /^Kaufpreis im Spiel: 4\.941\s€/ }).click();
  await expect(page.getByRole('dialog')).toContainText('mal 12 Monate, mal Kaufpreisfaktor 25,8');
  await page.keyboard.press('Escape');
  await axePruefen(page, 'Regionen, Miete im Bestand');
});
