import { expect, test } from '@playwright/test';
import { standMitLeererEinheit, standMitMieter, standMitSchaeden } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

const INSTANDHALTUNG = './#/spiel/aktuell/bestand/O1/instandhaltung';

test.describe('Gebäude, Schäden und Ereignisse (Z11)', () => {
  test('Schaden: Deckung mit Begründung, Melden und Selbst tragen', async ({ page }) => {
    test.setTimeout(90_000);
    await legeStandAb(page, standMitSchaeden().envelope);
    await page.goto(INSTANDHALTUNG);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Instandhaltung und Modernisierung' }),
    ).toBeVisible();

    const wasser = page.getByRole('listitem').filter({ hasText: 'Leitungswasserschaden' });
    await expect(wasser).toContainText('Schaden 3.000');
    await expect(wasser).toContainText('Die Versicherung zahlt nach Abzug des Selbstbehalts');
    await expect(wasser).toContainText(/Der Versicherer zahlt/);

    // Starkregen ohne Elementarschutz: keine Leistung, der Text nennt den Grund.
    const regen = page.getByRole('listitem').filter({ hasText: 'Starkregenschaden' });
    await expect(regen).toContainText('Die Police deckt diese Gefahr nicht');
    await expect(regen).not.toContainText('Der Versicherer zahlt');

    await wasser.getByRole('button', { name: 'Beim Versicherer melden' }).click();
    await expect(page.getByText('Schaden gemeldet.', { exact: true })).toBeVisible();
    await expect(wasser).toContainText('Gemeldet, der Versicherer prüft');

    await regen.getByRole('button', { name: 'Selbst tragen' }).click();
    await expect(regen).toContainText('Selbst getragen');
    await axePruefen(page, INSTANDHALTUNG);
  });

  test('Drei Angebote: Vergleich nebeneinander passt aufs Handy, danach beauftragen', async ({ page }) => {
    await legeStandAb(page, standMitMieter().envelope);
    await page.goto(INSTANDHALTUNG);
    await page.getByLabel('Bauteil', { exact: true }).selectOption('HEIZUNG');
    await page.getByRole('radio', { name: /Modernisierung/ }).check();
    await page.getByRole('button', { name: / planen$/ }).click();
    await page.getByRole('button', { name: 'Drei Angebote einholen' }).click();
    const vergleich = page.getByRole('table', { name: /Drei Angebote für dieselbe Arbeit/ });
    await expect(vergleich.getByRole('columnheader')).toHaveCount(3);
    await expect(vergleich.getByRole('row', { name: /^Du zahlst/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
    await axePruefen(page, `${INSTANDHALTUNG}, Angebote`);
    await page.getByRole('button', { name: 'Angebot 2 beauftragen' }).click();
    await expect(vergleich).toHaveCount(0);
  });

  test('Ereignis: Posteingang nennt Folgen, Standardfolge und Lerntext; ohne Antwort geht es nicht weiter', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await legeStandAb(page, standMitSchaeden().envelope);
    // Der Monatsschritt erzeugt die Ereignisse zu den beiden Schäden; sie stoppen „Weiter“, bis du antwortest.
    await naechsterMonat(page);
    await page.goto('./#/spiel/aktuell/post?filter=offen');
    const eintrag = page
      .getByRole('tabpanel')
      .getByRole('link', { name: /Starkregen hat dein Haus überflutet/ });
    await expect(eintrag).toBeVisible();
    await eintrag.click();
    const artikel = page.getByRole('article');
    await expect(
      artikel.getByRole('heading', { level: 2, name: 'Starkregen hat dein Haus überflutet' }),
    ).toBeVisible();
    await expect(artikel).toContainText('Gut zu wissen');
    await expect(artikel).toContainText('Antwortest du nicht rechtzeitig, gilt die Standardfolge');
    await expect(artikel.getByRole('radio', { name: /Beim Versicherer melden/ })).toBeVisible();
    await expect(artikel.getByRole('radio', { name: /Selbst tragen/ })).toBeVisible();
    // Die Folgenvorschau nennt die Deckung nach dem Stand: ohne Elementarschutz zahlt niemand.
    await expect(artikel).toContainText('Nach deinem Stand: Die Police deckt diese Gefahr nicht');
    await expect(artikel).toContainText('Gilt, wenn du bis zur Frist nicht antwortest.');
    await expect(artikel).not.toContainText(/[–—]/);
    await axePruefen(page, 'post/EREIGNIS');

    // Offene Ereignisse halten „Weiter“ an.
    await page.goto('./#/spiel/aktuell/cockpit');
    const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
    await weiter.click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Weiter geht es erst, wenn du entschieden hast.' }),
    ).toBeVisible();
  });

  test('Frist verstreichen lassen: die Standardfolge gilt, das Ereignis ist nicht mehr offen', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // Leere Wohnung: nach zwei Monaten fragt E-V2, ob du den Leerstand meldest (Standard: nicht melden, Frist zwei Monate).
    await legeStandAb(page, standMitLeererEinheit().envelope);
    let gesehen = false;
    for (let i = 0; i < 6 && !gesehen; i++) {
      await naechsterMonat(page);
      await page.goto('./#/spiel/aktuell/post?filter=offen');
      gesehen =
        (await page
          .getByRole('tabpanel')
          .getByRole('link', { name: /Die Wohnung steht leer/ })
          .count()) > 0;
      await page.goto('./#/spiel/aktuell/cockpit');
    }
    expect(gesehen).toBe(true);
    await page.goto('./#/spiel/aktuell/post?filter=offen');
    await page
      .getByRole('tabpanel')
      .getByRole('link', { name: /Die Wohnung steht leer/ })
      .click();
    await expect(page.getByRole('article')).toContainText('gilt die Standardfolge „Nicht melden“');
    // Frist (zwei Monate) verstreichen lassen.
    await page.goto('./#/spiel/aktuell/cockpit');
    await naechsterMonat(page);
    await naechsterMonat(page);
    await naechsterMonat(page);
    await page.goto('./#/spiel/aktuell/post?filter=offen');
    await expect(
      page.getByRole('tabpanel').getByRole('link', { name: /Die Wohnung steht leer/ }),
    ).toHaveCount(0);
  });

  test('Maßnahme: planen, Angebote vergleichen, beauftragen, Tracker zeigt den Schritt', async ({ page }) => {
    test.setTimeout(90_000);
    await legeStandAb(page, standMitMieter().envelope);
    await page.goto(INSTANDHALTUNG);
    // Ab 600 px eine Tabelle, darunter ein Registereintrag je Bauteil (kein seitliches Scrollen).
    if ((page.viewportSize()?.width ?? 0) >= 600)
      await expect(page.getByRole('table', { name: /Bauteile mit Alter/ })).toBeVisible();
    else await expect(page.getByRole('heading', { level: 3, name: 'Heizung' })).toBeVisible();
    await page.getByLabel('Bauteil', { exact: true }).selectOption('HEIZUNG');
    await page.getByRole('radio', { name: /Modernisierung/ }).check();
    await page.getByRole('button', { name: /Heizung: Modernisierung planen/ }).click();
    await page.getByRole('button', { name: 'Drei Angebote einholen' }).click();
    const projekt = page.getByRole('article');
    await expect(projekt.locator('dt', { hasText: 'Mehrmiete' })).toHaveCount(3);
    await expect(projekt).toContainText('Mieter');
    await axePruefen(page, INSTANDHALTUNG);
    await projekt.getByRole('button', { name: /^Angebot 2 beauftragen/ }).click();
    await expect(projekt.locator('[aria-current="step"]')).toContainText(/Beauftragt|angekündigt/);
  });
});
