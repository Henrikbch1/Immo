import { expect, type Page, test } from '@playwright/test';
import { standPortfolio } from './bestandStand.ts';
import { legeStandAb, liesOffeneNachrichten, naechsterMonat, neuLaden } from './hilfen.ts';

/**
 * Meilenstein D: ein Portfolio mit zehn Einheiten (zwei Mehrfamilienhäuser) über anderthalb Spieljahre. Der Marktpfad mit
 * Regimen, die Krisen-Engine und der Bestand laufen zusammen. Hier zählt, dass die Oberfläche den Lauf ohne Konsolenfehler und
 * mit stabilem Stand übersteht; die Rechnung selbst decken die Property-Tests in sim-core ab.
 */
function konsolenFehler(page: Page): string[] {
  const fehler: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') fehler.push(m.text());
  });
  page.on('pageerror', (e) => fehler.push(e.message));
  return fehler;
}

test('Zehn Einheiten, anderthalb Jahre, speichern und neu laden, Krise und Labor bleiben erreichbar', async ({
  page,
}) => {
  test.setTimeout(480_000);
  const fehler = konsolenFehler(page);
  await legeStandAb(page, standPortfolio(2).envelope);

  const kopf = async () =>
    (await page
      .getByText(/Spielmonat [A-ZÄÖÜ][a-zäöü]+ \d{4}/)
      .first()
      .textContent()) ?? '';
  let vorReload = '';
  for (let monat = 1; monat <= 18; monat++) {
    await page.goto('./#/spiel/aktuell/cockpit');
    await naechsterMonat(page);
    if (monat % 6 === 0) await liesOffeneNachrichten(page);
    if (monat === 9) {
      await page.goto('./#/spiel/aktuell/cockpit');
      vorReload = await kopf();
      await neuLaden(page);
      await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
      expect(await kopf()).toBe(vorReload);
    }
  }

  await page.goto('./#/spiel/aktuell/krise');
  await expect(page.getByRole('heading', { level: 1, name: /^Krise/ })).toBeVisible();
  await page.goto('./#/spiel/aktuell/finanzen?reiter=liquiditaet');
  await expect(
    page.getByRole('heading', { level: 3, name: 'Prognose für die nächsten zwölf Monate' }),
  ).toBeVisible();
  await expect(page.getByRole('img', { name: /Prognose des Girokontos/ })).toBeVisible({ timeout: 60_000 });
  expect(fehler).toEqual([]);
});
