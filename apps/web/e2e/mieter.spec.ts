import { expect, test } from '@playwright/test';
import { standMitMieter } from './bestandStand.ts';
import { legeStandAb, naechsterMonat } from './hilfen.ts';

test('Mieterhöhung: Assistent zeigt Grenzen mit Quelle, Betrag wird vorgemerkt, Weiter verschickt', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await legeStandAb(page, standMitMieter().envelope);

  // Objekt, Einheiten, Link zum Assistenten.
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=einheiten');
  await page.getByRole('link', { name: 'Mieterhöhung prüfen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Einheit E1' })).toBeVisible();
  await page.getByRole('button', { name: 'Mieterhöhung prüfen' }).click();

  // Schritt 1 zeigt auch die gesperrten Wege mit Grund.
  await expect(page.getByRole('heading', { level: 2, name: /Schritt 1 von 4/ })).toBeVisible();
  await expect(page.getByText('Der Vertrag ist kein Indexmietvertrag.')).toBeVisible();
  await page.getByRole('button', { name: /^Weiter: Grenzen/ }).click();

  // Schritt 2: Grenzen mit Kappung und Quelle; der Schritt steht in der URL.
  await expect(page.getByRole('heading', { level: 2, name: /Schritt 2 von 4/ })).toBeVisible();
  await expect(page).toHaveURL(/schritt=2/);
  await expect(page.getByText(/^Höchstens .*:/)).toBeVisible();
  await expect(page.getByText(/Quelle der Kappung/)).toBeVisible();
  await page.getByRole('button', { name: /^Weiter: Betrag und Folgen/ }).click();
  await page.getByRole('button', { name: /^Weiter: Versand/ }).click();

  // Schritt 4: vormerken, Monatswechsel versendet.
  await page.getByRole('button', { name: /^Mieterhöhung auf .* vormerken/ }).click();
  await expect(page.getByText(/^Vorgemerkt\. Das Schreiben/)).toBeVisible();
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1/einheit/E1');
  await expect(page.getByRole('heading', { level: 1, name: 'Einheit E1' })).toBeVisible();
});
