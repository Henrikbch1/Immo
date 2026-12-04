import { expect, test } from '@playwright/test';
import { neuesSpiel } from './hilfen.ts';

test('Markt: Liste nach Monatswechsel, Filter in der URL, Link zum Exposé', async ({ page }) => {
  await neuesSpiel(page);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  for (let i = 0; i < 2; i++) {
    await weiter.click();
    await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  }
  await page.goto('./#/spiel/aktuell/markt?sort=preis');
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Angebote' }).getByRole('link').first()).toBeVisible();

  const filter = page.getByText('Filter und Sortierung');
  if (!(await page.getByLabel('Höchstpreis in Euro').isVisible())) await filter.click();
  await page.getByLabel('Höchstpreis in Euro').fill('1');
  await expect(page).toHaveURL(/preisMax=1/);
  await expect(page.getByText('Keine Angebote mit diesen Filtern')).toBeVisible();
  await page.getByRole('button', { name: 'Alle zurücksetzen' }).first().click();

  await page.getByRole('list', { name: 'Angebote' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Exposé' })).toBeVisible();
});
