import { expect, test } from '@playwright/test';
import { standMitKurzarbeit } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

test('Startassistent: Dein Leben läuft weiter ist an und lässt sich abschalten', async ({ page }) => {
  await page.goto('./#/neu');
  await page.getByRole('button', { name: /^Weiter/ }).click();
  await page.getByRole('button', { name: /^Weiter/ }).click();
  const schalter = page.getByRole('checkbox', { name: 'Dein Leben läuft weiter' });
  await expect(schalter).toBeChecked();
  await expect(schalter).toHaveAccessibleDescription(/steigen jeden Januar/);
  await axePruefen(page, 'Startassistent, Schritt 3');
  await schalter.uncheck();
  await page.getByRole('button', { name: /^Spiel starten/ }).click();
  await expect(page).toHaveURL(/cockpit/);
});

test('Kurzarbeit: Folgen in Euro vor der Wahl, danach steht die Zeit unter Demnächst', async ({ page }) => {
  await legeStandAb(page, standMitKurzarbeit());
  await page.goto('./#/spiel/aktuell/post');
  await page.getByRole('link', { name: /Deine Firma meldet Kurzarbeit an/ }).click();
  await expect(page.getByRole('heading', { name: 'Deine Firma meldet Kurzarbeit an' })).toBeVisible();
  await expect(page.getByText(/Netto im Monat: [\d.]+\s€ statt [\d.]+\s€, bis /).first()).toBeVisible();
  await expect(page.getByText(/Aktionspunkt weniger im Monat, bis /)).toBeVisible();
  await axePruefen(page, 'Posteingang mit Lebensereignis');
  await page.getByRole('radio', { name: /^Ausgaben senken/ }).check();
  await page.getByRole('button', { name: 'Entscheiden' }).click();
  await page.goto('./#/spiel/aktuell/cockpit');
  const zeile = page.getByText(/^Kurzarbeit bis .+ Netto, 1\sAktionspunkt weniger im Monat$/);
  await expect(zeile).toBeVisible();
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/cockpit');
  await expect(zeile).toBeVisible();
});
