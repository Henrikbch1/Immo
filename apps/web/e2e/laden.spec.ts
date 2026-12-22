import { expect, test } from '@playwright/test';
import { neuesSpiel } from './hilfen.ts';

/** Chunk mit Rechenkern, Welt und Speicher (`vite.config.ts`, P-03). */
const KERN = /\/assets\/kern-[^/]+\.js$/;

test('Startseite steht vor dem Rechenkern und bietet gleich „Weiterspielen“ an', async ({ page }) => {
  await neuesSpiel(page);
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toBeVisible();
  let freigeben = () => {};
  const frei = new Promise<void>((ok) => {
    freigeben = ok;
  });
  await page.route(KERN, async (r) => {
    await frei;
    await r.continue();
  });
  await page.goto('./');
  await page.reload();
  const weiterspielen = page.getByRole('link', { name: 'Weiterspielen' });
  await expect(weiterspielen).toBeVisible();
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toHaveCount(0);
  const vorher = await weiterspielen.boundingBox();
  freigeben();
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toBeVisible();
  expect((await weiterspielen.boundingBox())?.y).toBe(vorher?.y);
});

test('Kommt der Rechenkern nicht an: Meldung statt leerer Seite, der Stand bleibt erhalten', async ({
  page,
}) => {
  await neuesSpiel(page);
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toBeVisible();
  await page.route(KERN, (r) => r.abort());
  await page.goto('./');
  await page.reload();
  const meldung = page.getByRole('alert').filter({ hasText: 'Das Spiel ließ sich nicht laden' });
  await expect(meldung).toBeVisible();
  await expect(page.getByText(/löschen und neu beginnen/)).toHaveCount(0);
  await page.unroute(KERN);
  await meldung.getByRole('button', { name: 'Neu laden' }).click();
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toBeVisible();
});
