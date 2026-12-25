import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { naechsterMonat, neuesSpiel, neuLaden } from './hilfen.ts';

/** Prüfsumme der Fußzeile (die ersten zwölf Zeichen). */
async function fusszeilenHash(page: import('@playwright/test').Page): Promise<string> {
  const code = page.locator('footer code');
  await expect(code).toBeVisible();
  return (await code.textContent()) ?? '';
}

test('Spielstände: speichern, exportieren, löschen, importieren, laden mit gleicher Prüfsumme', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await neuesSpiel(page);
  for (let i = 0; i < 3; i++) await naechsterMonat(page);

  await page.getByRole('button', { name: 'Menü' }).click();
  await page.getByRole('link', { name: 'Spiel speichern unter …' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Spielstände' })).toBeVisible();
  const hash = await fusszeilenHash(page);

  await page.getByLabel('Name (freiwillig)').fill('Vor dem Kauf');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByText('Gespeichert als „Vor dem Kauf“.')).toBeVisible();
  const liste = page.getByRole('list').filter({ hasText: 'Autosave' }).first();
  await expect(liste).toContainText('Vor dem Kauf');
  await expect(liste).toContainText('Nettovermögen');

  // Exportieren als Datei.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Vor dem Kauf exportieren' }).click();
  // Pfad ohne Umlaute: Chromium nimmt Dateien aus Pfaden mit Sonderzeichen (Testname) beim Hochladen nicht an.
  const datei = join(mkdtempSync(join(tmpdir(), 'immo-')), 'vor-dem-kauf.immosave');
  const d = await download;
  expect(d.suggestedFilename()).toBe('Vor-dem-Kauf.immosave');
  await d.saveAs(datei);

  // Löschen mit Namenseingabe, dann endgültig aus dem Papierkorb.
  await page.getByRole('button', { name: 'Vor dem Kauf löschen' }).click();
  const dialog = page.getByRole('dialog');
  const loeschen = dialog.getByRole('button', { name: 'In den Papierkorb' });
  await expect(loeschen).toHaveAttribute('aria-disabled', 'true');
  await dialog.getByLabel('Name des Spielstands').fill('vor dem kauf');
  await loeschen.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/liegt im Papierkorb und ist 30 Tage wiederherstellbar/)).toBeVisible();
  await page.getByRole('button', { name: 'Vor dem Kauf wiederherstellen' }).click();
  await expect(page.getByRole('button', { name: 'Vor dem Kauf löschen' })).toBeVisible();
  await page.getByRole('button', { name: 'Vor dem Kauf löschen' }).click();
  await dialog.getByLabel('Name des Spielstands').fill('Vor dem Kauf');
  await dialog.getByRole('button', { name: 'In den Papierkorb' }).click();
  await page.getByRole('button', { name: 'Vor dem Kauf endgültig löschen' }).click();
  await expect(page.getByRole('button', { name: /^Vor dem Kauf / })).toHaveCount(0);

  // Importieren, laden: dieselbe Prüfsumme.
  await page.locator('#import-datei').setInputFiles(datei);
  await expect(page.getByText(/„vor-dem-kauf“ ist importiert/)).toBeVisible();
  await page.getByRole('button', { name: 'Laden' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Laden' }).click();
  await expect(page.getByText(/ist geladen/)).toBeVisible();
  expect(await fusszeilenHash(page)).toBe(hash);

  // Nach dem Neuladen bleibt der Stand bestehen.
  await neuLaden(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Spielstände' })).toBeVisible();
  expect(await fusszeilenHash(page)).toBe(hash);
});

test('Spielstände: eine kaputte Datei wird mit Hinweis abgelehnt', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./#/spielstaende');
  const kaputt = join(mkdtempSync(join(tmpdir(), 'immo-')), 'kaputt.immosave');
  writeFileSync(kaputt, 'das ist keine Spielstand-Datei');
  await page.locator('#import-datei').setInputFiles(kaputt);
  const meldung = page.locator('#inhalt p[role=status]');
  await expect(meldung).toContainText('Datei prüfen');
  await expect(meldung).toContainText('keine Spielstand-Datei von Immo');
});
