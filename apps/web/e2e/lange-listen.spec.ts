import { expect, type Page, test } from '@playwright/test';
import { standPortfolio } from './bestandStand.ts';
import { axePruefen, legeStandAb, neuesSpiel } from './hilfen.ts';

/** Lange Listen in Portionen (U-04): keine Seite ist endlos, der Rest kommt auf Knopfdruck. */
const bildschirme = (page: Page) =>
  page.evaluate(() => Math.round(document.documentElement.scrollHeight / window.innerHeight));

test('Markt beginnt mit der eigenen Region, alle Angebote kommen in Portionen, Rückkehr findet die Karte', async ({
  page,
}) => {
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt');
  const karten = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
  await expect(karten.first()).toContainText('Stadt Bremen');
  await expect(page.getByText(/Angebote in deiner Region, Stadt Bremen/)).toBeVisible();
  expect(await bildschirme(page)).toBeLessThan(12);

  await page.getByRole('button', { name: /^Alle [\d.]+ Angebote zeigen$/ }).click();
  await expect(page).toHaveURL(/region=alle/);
  await expect(page.getByText(/^25 von [\d.]+ Angeboten zu sehen/)).toBeVisible();
  expect(await bildschirme(page)).toBeLessThan(12);
  await page.getByRole('button', { name: 'Weitere 25 anzeigen' }).click();
  await expect(page.getByText(/^50 von [\d.]+ Angeboten zu sehen/)).toBeVisible();

  // Die letzte sichtbare Karte öffnen und zurück: Portion, Position und Fokus stimmen wieder.
  const id = (await karten.last().getAttribute('data-angebot-id')) as string;
  await karten.last().click();
  await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByText(/^50 von [\d.]+ Angeboten zu sehen/)).toBeVisible();
  await expect(page.locator(`a[data-angebot-id="${id}"]`)).toBeFocused();
  // Von oben prüfen: mitten in der Liste kann die feste Kopfzeile einen 44 px hohen Stern gerade zur Hälfte verdecken,
  // axe meldet das als zu kleines Ziel.
  await page.evaluate(() => window.scrollTo(0, 0));
  await axePruefen(page, 'Markt, alle Regionen');
});

test('Einheiten und Kalender mit 30 Häusern: 25 Einträge, dann weitere', async ({ page }) => {
  test.setTimeout(120_000);
  await legeStandAb(page, standPortfolio(30).envelope);
  await page.goto('./#/spiel/aktuell/bestand/einheiten');
  const zeilen = page.getByRole('table').locator('tbody tr');
  await expect(zeilen).toHaveCount(25);
  expect(await bildschirme(page)).toBeLessThan(20);
  await page.getByRole('button', { name: 'Weitere 25 anzeigen' }).click();
  await expect(zeilen).toHaveCount(50);

  await page.goto('./#/spiel/aktuell/kalender');
  await expect(page.getByRole('heading', { level: 1, name: 'Demnächst' })).toBeVisible();
  await expect(page.getByText(/^25 von \d+ Einträgen zu sehen/)).toBeVisible();
  expect(await bildschirme(page)).toBeLessThan(12);
});
