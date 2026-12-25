import { expect, test } from '@playwright/test';
import { standMitMieter } from './bestandStand.ts';
import { legeStandAb, liesOffeneNachrichten, naechsterMonat, neuLaden } from './hilfen.ts';

/**
 * Meilenstein C: zwei Spieljahre mit Bestandsmieter. Weiter, Nachrichten lesen, Verwaltung abgeben, speichern und
 * neu laden. Die Rechnung selbst deckt der 40-Jahre-Property-Test in sim-core ab; hier zählt, dass die Oberfläche
 * den Lauf ohne Fehler und mit stabilem Stand übersteht.
 */
test('Zwei Jahre durchspielen: Verwaltung abgeben, speichern, neu laden', async ({ page }) => {
  test.setTimeout(300_000);
  await legeStandAb(page, standMitMieter().envelope);
  await page.goto('./#/spiel/aktuell/cockpit');
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();

  // Verwaltung abgeben: Dialog, Bestätigung, danach arbeitet sie für dich.
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=kosten');
  await page
    .getByRole('button', { name: /^Hausverwaltung beauftragen/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hausverwaltung beauftragen' }).click();
  await expect(page.getByText('Hausverwaltung beauftragt.')).toBeVisible();
  await expect(page.getByText(/Es arbeitet für dich: Hausverwaltung/)).toBeVisible();

  for (let monat = 1; monat <= 24; monat++) {
    await page.goto('./#/spiel/aktuell/cockpit');
    await naechsterMonat(page);
    if (monat % 6 === 0) await liesOffeneNachrichten(page);
    if (monat === 12) {
      // Zur Jahresmitte speichern und neu laden: der Stand bleibt derselbe.
      await neuLaden(page);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.goto('./#/spiel/aktuell/bestand/O1?reiter=kosten');
      await expect(page.getByText(/Es arbeitet für dich: Hausverwaltung/)).toBeVisible();
    }
  }

  await page.goto('./#/spiel/aktuell/chronik');
  await expect(page.getByRole('heading', { level: 1, name: /Chronik/ })).toBeVisible();
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=kosten');
  await expect(page.getByText(/Es arbeitet für dich: Hausverwaltung/)).toBeVisible();
});
