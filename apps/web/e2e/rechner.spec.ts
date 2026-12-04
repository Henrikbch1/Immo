import { expect, test } from '@playwright/test';

test('Darlehensrechner: 300.000 Euro, 4,0 % Zins, 2 % Tilgung ergeben 1.500 Euro Rate', async ({ page }) => {
  await page.goto('./#/rechner/darlehen');
  await page.getByLabel('Darlehensbetrag').fill('300.000');
  await page.getByLabel('Sollzins pro Jahr').fill('4,0');
  await page.getByLabel('Anfängliche Tilgung pro Jahr').fill('2,0');
  const rate = page
    .getByRole('term')
    .filter({ hasText: 'Monatsrate' })
    .locator('xpath=following-sibling::dd[1]');
  await expect(rate).toContainText(/1\.500,00/);
});

test('Kalkulator: Bundesland wechseln ändert die Grunderwerbsteuer', async ({ page }) => {
  await page.goto('./#/rechner/kalkulator');
  const land = page.getByLabel('Bundesland');
  await land.selectOption('BY');
  await expect(land).toHaveValue('BY');
  await expect(land.locator('option:checked')).toContainText('3,5');
  await land.selectOption('BB');
  await expect(land).toHaveValue('BB');
  await expect(land.locator('option:checked')).toContainText('6,5');
});
