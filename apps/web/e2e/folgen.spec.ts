import { expect, test } from '@playwright/test';
import { standMitFeuchte, standMitLeererEinheit, VERSTECKT } from './bestandStand.ts';
import {
  axePruefen,
  bucheSchritt,
  legeStandAb,
  naechsterMonat,
  neuesSpiel,
  SEED_KAUF_S1,
  setzeSeed,
} from './hilfen.ts';

/** Übersehene Mängel werden echt (Sprint ZF, Plan 13 §4). */
test.describe('Folgen übersehener Mängel (ZF)', () => {
  test('Gutachter vor dem Kauf: bestellen, Bericht als Nachricht, Feuchte und Sanierungsbedarf geprüft', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await setzeSeed(page, SEED_KAUF_S1);
    await neuesSpiel(page);
    await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
    await page
      .getByRole('link', { name: /Eigentumswohnung/ })
      .first()
      .click();
    await expect(page.getByRole('button', { name: /^Gutachter bestellen/ })).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/[–—]| · /);
    await axePruefen(page, 'expose mit Gutachter');
    const adresse = page.url();
    await bucheSchritt(page, 'Gutachter bestellen');
    await naechsterMonat(page);
    await page.goto(adresse);
    await expect(page.getByText(/^Bericht erhalten, Ergebnis im/)).toBeVisible();
    await expect(page.getByText('laut Gutachter').first()).toBeVisible();
    await page.goto('./#/spiel/aktuell/post');
    await page.getByRole('link', { name: /Der Bericht des Gutachters ist da/ }).click();
    await expect(page.locator('main')).toContainText('Der Gutachter war in');
  });

  test('ohne Prüfung gekauft: die Heizung zeigt sich bei der Übergabe, die Feuchte bleibt verdeckt', async ({
    page,
  }) => {
    await legeStandAb(page, standMitLeererEinheit(VERSTECKT).envelope);
    await page.goto('./#/spiel/aktuell/post');
    await page.getByRole('link', { name: /Die Heizung ist am Ende/ }).click();
    await expect(page.locator('main')).toContainText(/9\.600\s€/);
    await expect(page.locator('main')).toContainText('ohne Besichtigung gekauft');
    await axePruefen(page, 'nachricht mangel');

    const maengel = page.getByRole('region', { name: 'Mängel' });
    await page.goto('./#/spiel/aktuell/bestand/O1?reiter=ueberblick');
    await expect(maengel).toContainText('Heizung am Ende ihrer Lebensdauer');
    // Die Feuchte ist noch verdeckt und darf nirgends stehen.
    await expect(maengel).not.toContainText('Feuchte');
  });

  test('sichtbare Feuchte: Sanierung aus dem Überblick beauftragen, danach ist die Wand trocken', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitFeuchte());
    await page.goto('./#/spiel/aktuell/bestand/O1?reiter=ueberblick');
    const maengel = page.getByRole('region', { name: 'Mängel' });
    const sanieren = page.getByRole('button', { name: /sanieren lassen, fertig im/ });
    await expect(sanieren).toBeVisible();
    await axePruefen(page, 'ueberblick mit Mängeln');
    await sanieren.click();
    await expect(maengel).toContainText('Die Sanierung läuft');
    await expect(page.locator('main')).not.toContainText(/[–—]| · /);
    for (let i = 0; i < 6 && ((await maengel.textContent()) ?? '').includes('Sanierung läuft'); i++)
      await naechsterMonat(page);
    await expect(maengel).not.toContainText('Feuchte');
    await page.goto('./#/spiel/aktuell/post?filter=info');
    await expect(page.getByRole('link', { name: /Die Wand ist trocken/ })).toBeVisible();
  });
});
