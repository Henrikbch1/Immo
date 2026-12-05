import { expect, test } from '@playwright/test';
import { naechsterMonat, neuesSpiel } from './hilfen.ts';

test('Zwei Monate weiter: Meldung mit Link, Bericht zeigt Kopfsatz und Tabelle per Tastatur', async ({
  page,
}) => {
  await neuesSpiel(page);
  await naechsterMonat(page);
  await naechsterMonat(page);

  await page.getByRole('link', { name: 'Bericht ansehen' }).click();
  const h1 = page.getByRole('heading', { level: 1, name: /^Monatsbericht / });
  await expect(h1).toBeVisible();
  await expect(h1).toBeFocused();
  await expect(page.getByText(/Deine Liquidität ist /).first()).toBeVisible();

  // Umschalter per Tastatur: Tab bis „Tabelle“, Leertaste.
  const tabelle = page.getByRole('button', { name: 'Tabelle' });
  await tabelle.focus();
  await page.keyboard.press('Space');
  await expect(tabelle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('table', { name: /Kontobewegung/ })).toBeVisible();

  // Summe = Veränderung: Anfang plus Posten ergibt Ende (Zeilen der Tabelle, nur Zahlen).
  const betraege = await page
    .getByRole('table', { name: /Kontobewegung/ })
    .locator('tbody tr td')
    .allTextContents();
  const zahl = (t: string) =>
    Number(
      t
        .replace(/[^\d,−-]/g, '')
        .replace('−', '-')
        .replace(',', '.'),
    );
  const werte = betraege.map(zahl);
  const anfang = werte[0] ?? 0;
  const ende = werte.at(-1) ?? 0;
  const summe = werte.slice(1, -1).reduce((a, b) => a + b, 0);
  expect(Math.abs(anfang + summe - ende)).toBeLessThan(0.02);
});

test('Einstellung „Nach jedem Monat“ öffnet den Bericht von selbst', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./#/einstellungen');
  await page.getByRole('radio', { name: /Nach jedem Monat/ }).check();
  await page.goto('./#/spiel/aktuell/cockpit');
  await naechsterMonat(page);
  await expect(page.getByRole('heading', { level: 1, name: /^Monatsbericht / })).toBeVisible();
});
