import { expect, test } from '@playwright/test';
import { standPortfolio } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

test('Der erste Monatsbericht mit Miete zeigt, was nach Kosten und Rate bleibt (Z27)', async ({ page }) => {
  await legeStandAb(page, standPortfolio(2).envelope);
  await page.goto('./#/spiel/aktuell/cockpit');
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bericht');
  const abschnitte = page.getByRole('region', { name: /Deine erste Miete/ });
  await expect(abschnitte).toHaveCount(2);
  const mitDarlehen = abschnitte.filter({ hasText: 'Rate an die Bank' });
  await expect(mitDarlehen).toHaveCount(1);
  await expect(mitDarlehen).toContainText('Bleibt im Monat');
  await axePruefen(page, 'Monatsbericht mit erster Miete');

  await page.goto('./#/spiel/aktuell/cockpit');
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bericht');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Monatsbericht');
  await expect(abschnitte).toHaveCount(0);
});
