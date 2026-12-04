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

test('Exposé: Prüfschritt mit Folgenvorschau, Escape gibt den Fokus zurück, Rückkehr zur Karte im Markt', async ({
  page,
}) => {
  await neuesSpiel(page);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  for (let i = 0; i < 2; i++) {
    await weiter.click();
    await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  }
  await page.goto('./#/spiel/aktuell/markt?sort=preis');
  const karte = page.getByRole('list', { name: 'Angebote' }).getByRole('link').nth(1);
  const id = await karte.getAttribute('data-angebot-id');
  await karte.click();
  await expect(page.getByRole('heading', { level: 1, name: /Exposé/ })).toBeVisible();

  const knopf = page.getByRole('button', { name: /Besichtigung buchen/ });
  await knopf.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Kontostand danach')).toBeVisible();
  await expect(dialog.getByText('Fertig im Monat')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(knopf).toBeFocused();

  await knopf.click();
  await dialog.getByRole('button', { name: 'Besichtigung buchen' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Besichtigung gebucht' })).toBeVisible();

  await page.getByRole('link', { name: 'Zurück zum Markt' }).click();
  await expect(page).toHaveURL(/sort=preis/);
  await expect(page.locator(`a[data-angebot-id="${id}"]`)).toBeFocused();
});
