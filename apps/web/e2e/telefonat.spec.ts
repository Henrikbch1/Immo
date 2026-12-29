import { expect, test } from '@playwright/test';
import { axePruefen, neuesSpiel, neuLaden, SEED_A, setzeSeed } from './hilfen.ts';

/** Z27 T2: Verkäufer vor dem Termin anrufen, drei von fünf Fragen stellen, Antworten bleiben in der Akte. */
test('Drei Fragen am Telefon: fragen, Antwort lesen, neu laden', async ({ page }) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt');
  await page.getByRole('list', { name: 'Angebote' }).getByRole('link').first().click();
  const bereich = page.getByRole('region', { name: 'Vorher anrufen' });
  await bereich.getByRole('button', { name: /anrufen/ }).click();
  const telefon = page.getByRole('region', { name: /^Am Telefon: / });
  await expect(telefon.getByRole('heading')).toBeFocused();
  await telefon.getByRole('button', { name: /^Warum wird verkauft\?/ }).click();
  const antwort = telefon.getByRole('listitem').first();
  await expect(antwort).toBeFocused();
  await expect(antwort).toContainText(/„.+“/);
  await telefon.getByRole('button', { name: /^Was wurde zuletzt gemacht/ }).click();
  await axePruefen(page, 'Exposé mit Telefonat');
  await telefon.getByRole('button', { name: /^Wie ist die Gegend/ }).click();
  await expect(telefon.getByRole('button')).toHaveCount(0);
  const vorher = await telefon.textContent();
  await neuLaden(page);
  await expect(telefon).toHaveText(/Aussagen, keine Belege/);
  expect(await telefon.textContent()).toBe(vorher);
});
