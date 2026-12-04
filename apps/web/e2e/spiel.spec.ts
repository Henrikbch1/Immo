import { expect, test } from '@playwright/test';
import { neuesSpiel } from './hilfen.ts';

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

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(kontostand.first()).toHaveText(nachher);
});

test('Gespeichertes Spiel erscheint auf der Startseite als Weiterspielen', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Weiterspielen' })).toBeVisible();
});
