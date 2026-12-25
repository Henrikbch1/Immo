import { expect, test } from '@playwright/test';
import { axePruefen, naechsterMonat, neuesSpielMitProfil, SEED_A, setzeSeed } from './hilfen.ts';

test('S5: die geerbte Wohnung steht ab dem Start im Bestand, bringt Miete und lässt sich öffnen (B-07)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // Fester Seed: In rund 3 % der Spiele zahlt der Mieter im ersten Monat nicht, dann fehlt die Miete im Bericht.
  await setzeSeed(page, SEED_A);
  await neuesSpielMitProfil(page, 'Mit Bestand');
  await page.goto('./#/spiel/aktuell/bestand');
  const eintrag = page.getByRole('link', { name: /^Wohnung Bremen, \d+ m²$/ }).first();
  await expect(eintrag).toBeVisible();
  // Noch kein Monat abgeschlossen: kein „0 €“ mit einem Monat, in dem es das Spiel nicht gab.
  const summe = page.getByRole('region', { name: 'Summe deines Bestands' });
  await expect(summe).toContainText('noch offen');
  await expect(summe).not.toContainText('Oktober 2026');
  await eintrag.click();
  await expect(page.getByRole('heading', { level: 1, name: /^Wohnung Bremen, \d+ m²$/ })).toBeVisible();
  await expect(page.getByText(/^Geerbt mit einem Wert von rund/)).toBeVisible();

  // Jeder Reiter und jede Unterseite öffnet schon vor dem ersten Monatsabschluss.
  for (const weg of [
    '?reiter=einheiten',
    '?reiter=finanzierung',
    '?reiter=kosten',
    '?reiter=steuern',
    '?reiter=wert',
    '?reiter=dokumente',
    '?reiter=chronik',
    '/instandhaltung',
    '/weg',
    '/verkauf',
    '/review',
    '/einheit/E1',
  ]) {
    await page.goto(`./#/spiel/aktuell/bestand/O1${weg}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByText(/lässt sich nicht anzeigen|gibt es nicht/)).toHaveCount(0);
  }

  await page.goto('./#/spiel/aktuell/post');
  await page.goto('./#/spiel/aktuell/post?filter=info');
  await page.getByRole('link', { name: /Eure geerbte Wohnung/ }).click();
  await expect(page.getByRole('link', { name: 'Zur geerbten Wohnung' })).toBeVisible();
  await axePruefen(page, 'Nachricht geerbte Wohnung');

  await page.goto('./#/spiel/aktuell/cockpit');
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bericht');
  await expect(page.getByText('1 Miete eingegangen')).toBeVisible();
  await expect(page.locator('main')).toContainText('Hausgeld');
  await page.goto('./#/spiel/aktuell/bestand');
  await expect(summe).toContainText('November 2026');
});
