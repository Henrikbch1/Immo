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

    test('Nebenkosten abrechnen: fünf Schritte bis zum Schreiben, dann mit eigenen Zahlen', async ({
      page,
    }) => {
      await page.goto('./#/uebung/nebenkosten');
      await page.getByRole('checkbox').first().check();
      await page.getByRole('button', { name: 'Auswahl prüfen' }).click();
      await textUndBreite(page);
      await axePruefen(page, `uebung-nebenkosten-1-${thema}`);
      await page.getByRole('button', { name: 'Weiter', exact: true }).click();
      for (const n of [2, 3, 4]) {
        await expect(
          page.getByRole('heading', { level: 2, name: new RegExp(`^Schritt ${n} von 5`) }),
        ).toBeFocused();
        await page.getByRole('textbox', { name: 'Dein Ergebnis' }).fill('100');
        await page.getByRole('button', { name: 'Ergebnis prüfen' }).click();
        await textUndBreite(page);
        await page.getByRole('button', { name: 'Weiter', exact: true }).click();
      }
      await page.getByRole('radio').nth(1).check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await page.getByRole('button', { name: 'Abrechnung ansehen' }).click();
      await expect(page.getByRole('article', { name: 'Betriebskostenabrechnung' })).toBeVisible();
      await textUndBreite(page);
      await axePruefen(page, `uebung-nebenkosten-brief-${thema}`);

      await page.getByRole('link', { name: 'Mit eigenen Zahlen rechnen' }).click();
      await page.getByRole('textbox', { name: 'Gebäudereinigung' }).fill('2.340');
      // 2.340 € × 62 ÷ 780 = 186 €
      await expect(page.getByRole('row', { name: /Gebäudereinigung.*186,00\s€/ })).toBeVisible();
      await textUndBreite(page);
      await axePruefen(page, `rechner-nebenkosten-${thema}`);
    });

    test('Handwerkerangebote vergleichen: Antwort, Rechnung auf gleichem Stand, nächste Runde', async ({
      page,
    }) => {
      await page.goto('./#/akademie');
      await page.getByRole('link', { name: /^Handwerkerangebote vergleichen Drei/ }).click();
      await expect(page.getByRole('article')).toHaveCount(3);
      await page.getByRole('radio').first().check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await expect(page.getByRole('table', { name: 'Auf gleichem Stand' })).toBeVisible();
      await textUndBreite(page);
      await axePruefen(page, `uebung-angebote-${thema}`);
      await page.getByRole('button', { name: 'Nächste Runde' }).click();
      await expect(page.getByRole('heading', { level: 2, name: /^Runde 2/ })).toBeFocused();
    });

    test('Miete erhöhen: drei Fragen zu einem Vertrag, dann der nächste Fall', async ({ page }) => {
      await page.goto('./#/uebung/mieterhoehung');
      await page.getByRole('radio').first().check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await page.getByRole('button', { name: 'Weiter', exact: true }).click();
      await expect(page.getByRole('heading', { level: 2, name: /^Frage 2 von 3/ })).toBeFocused();
      await page.getByRole('textbox', { name: 'Dein Ergebnis' }).fill('500');
      await page.getByRole('button', { name: 'Ergebnis prüfen' }).click();
      await textUndBreite(page);
      await axePruefen(page, `uebung-mieterhoehung-${thema}`);
      await page.getByRole('button', { name: 'Weiter', exact: true }).click();
      await page.getByRole('radio').nth(2).check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await expect(page.getByRole('status').filter({ hasText: /^Richtig/ })).toBeVisible();
      await page.getByRole('button', { name: 'Nächster Fall' }).click();
      await expect(page.getByRole('heading', { level: 2, name: /^Frage 1 von 3/ })).toBeFocused();
    });
  });
}
