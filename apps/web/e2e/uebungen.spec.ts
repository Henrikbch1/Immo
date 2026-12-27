import { expect, type Page, test } from '@playwright/test';
import { axePruefen, setzeThema } from './hilfen.ts';

/** Kein Gedankenstrich im Text und nichts ragt über den Rand hinaus. */
async function textUndBreite(page: Page) {
  await expect(page.locator('main')).not.toContainText(/[–—]/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

for (const thema of ['hell', 'dunkel'] as const) {
  test.describe(`Übungen der Akademie (${thema})`, () => {
    test.beforeEach(({ page }) => setzeThema(page, thema));

    test('Energieausweis prüfen: vom Eintrag in der Akademie bis zum zweiten Ausweis', async ({ page }) => {
      await page.goto('./#/akademie');
      await page.getByRole('link', { name: /^Energieausweis prüfen/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Energieausweis prüfen' })).toBeVisible();
      await page.getByRole('radio').first().check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await expect(page.getByRole('status').filter({ hasText: /Richtig/ })).toBeVisible();
      await textUndBreite(page);
      await axePruefen(page, `uebung-ausweis-${thema}`);
      await page.getByRole('button', { name: 'Nächster Ausweis' }).click();
      await expect(page.getByRole('heading', { level: 2, name: /^Ausweis 2/ })).toBeVisible();
    });
  });
}
