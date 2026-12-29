import { expect, test } from '@playwright/test';
import { standNachJahren } from './bestandStand.ts';
import { axePruefen, legeStandAb } from './hilfen.ts';

test('Wertentwicklung und Dokumente: Ertrag zerlegt, Wert gegen Restschuld, Weg zu jedem Schriftstück', async ({
  page,
}) => {
  await legeStandAb(page, standNachJahren(4).envelope);
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=wert');
  const feld = page.getByRole('tabpanel');
  await expect(feld.getByRole('img', { name: /^Seit der Übergabe im März 2027/ })).toBeVisible();
  await expect(feld.getByText(/Der Abstand zwischen beiden Linien gehört dir/)).toBeVisible();
  await axePruefen(page, 'Wertentwicklung als Diagramm');
  // Kein Diagramm ragt über die Seite hinaus, auch nicht auf dem Handy.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await feld.getByRole('button', { name: 'Als Tabelle anzeigen' }).click();
  await expect(feld.getByRole('row', { name: /^Kaltmiete/ })).toBeVisible();
  await axePruefen(page, 'Wertentwicklung als Tabelle');

  await page.getByRole('tab', { name: 'Dokumente' }).click();
  await axePruefen(page, 'Dokumente');
  await expect(feld.getByRole('link', { name: 'Darlehensvertrag, Stadtsparkasse' })).toBeVisible();
  const vermietung = feld.getByRole('region', { name: 'Vermietung' });
  await expect(vermietung.getByRole('listitem')).toHaveCount(6);
  await vermietung.getByRole('button', { name: /^Alle \d+ anzeigen$/ }).click();
  expect(await vermietung.getByRole('listitem').count()).toBeGreaterThan(6);

  await feld.getByRole('link', { name: 'Nebenkostenabrechnung 2030' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('2030');
  await page.goBack();
  await expect(page.getByRole('tab', { name: 'Dokumente' })).toHaveAttribute('aria-selected', 'true');
  await feld.getByRole('link', { name: 'Kaufvertrag' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
