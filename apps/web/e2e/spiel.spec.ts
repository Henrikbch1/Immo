import { expect, test } from '@playwright/test';
import { standMitLeererEinheit } from './bestandStand.ts';
import { legeStandAb, neuesSpiel, neuLaden, warteAufSpeichern } from './hilfen.ts';

test('Neues Spiel S1 in drei Klicks, zwölf Monate weiter, Reload behält das Spiel', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Neues Spiel starten' }).click();
  await page.getByRole('button', { name: 'Mit Standardwerten starten' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();

  const kontostand = page
    .getByRole('term')
    .filter({ hasText: 'Kontostand' })
    .locator('xpath=following-sibling::dd[1]');
  const vorher = (await kontostand.first().textContent()) ?? '';

  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  for (let i = 0; i < 12; i++) {
    await weiter.click();
    await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  }
  await expect(kontostand.first()).not.toHaveText(vorher);
  const nachher = (await kontostand.first().textContent()) ?? '';

  await neuLaden(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(kontostand.first()).toHaveText(nachher);
});

test('Gespeichertes Spiel erscheint auf der Startseite als Weiterspielen', async ({ page }) => {
  await neuesSpiel(page);
  await warteAufSpeichern(page);
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Weiterspielen' })).toBeVisible();
});

test('Cockpit läuft bei 320 px auch mit siebenstelligem Konto nicht über (B-10)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await legeStandAb(page, standMitLeererEinheit().envelope);
  const breit = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(breit).toBeLessThanOrEqual(0);
});
