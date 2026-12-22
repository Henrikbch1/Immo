import { expect, test } from '@playwright/test';
import { standKurzVorBindungsende, standMitAbsage, standMitBindungsende } from './anschlussStand.ts';
import { axePruefen, legeStandAb, naechsterMonat, setzeThema } from './hilfen.ts';

test.describe('Kredite, Anschluss und Bank (Z15)', () => {
  test('Bindungsende in 12 Monaten: Posteingang nennt Frist und Standardfolge, der Assistent vergleicht, Umschuldung steht fest', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitBindungsende(13).envelope);
    await naechsterMonat(page);

    await page.goto('./#/spiel/aktuell/post?filter=offen');
    const eintrag = page.getByRole('tabpanel').getByRole('link', { name: /Zinsbindung endet in 12 Monaten/ });
    await expect(eintrag).toBeVisible();
    await eintrag.click();
    const artikel = page.getByRole('article');
    await expect(artikel).toContainText('Standardfolge');
    await expect(artikel).not.toContainText(/[–—]/);
    await artikel.getByRole('link', { name: 'Zum Anschluss-Assistenten' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Anschluss für Darlehen L1' })).toBeVisible();
    await expect(page.getByText(/Wenn du nichts wählst, läuft dein Darlehen ab/)).toBeVisible();
    const gruppe = page.getByRole('group', { name: /Wie soll es nach der Zinsbindung weitergehen/ });
    // Nichts ist vorgewählt, auch die robusteste Option nicht.
    await expect(gruppe.getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(gruppe.getByRole('radio', { name: /Objekt verkaufen/ })).toBeDisabled();
    await expect(gruppe).toContainText('Verkauf-Assistenten');

    // Prolongation und Umschuldung im Vergleich: Δ Rate, Cashflow, Stresswert.
    const prolongation = gruppe.getByRole('radio', { name: /Prolongation bei deiner Bank/ });
    const umschuldung = gruppe.getByRole('radio', { name: /Umschuldung zu einer anderen Bank/ });
    await expect(prolongation).toBeEnabled();
    await expect(umschuldung).toBeEnabled();
    await expect(gruppe).toContainText('Änderung der Rate');
    await expect(gruppe).toContainText('Cashflow des Objekts im Monat');
    await expect(gruppe).toContainText(/Rate bei .* mehr Zins/);
    await expect(gruppe).toContainText('Robusteste Option, wenn die Zinsen steigen');
    await axePruefen(page, 'anschluss');

    await umschuldung.check();
    await page.getByRole('button', { name: 'Umschuldung zu einer anderen Bank wählen' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Offene Punkte');
    await expect(dialog).toContainText('Danach ist die Wahl fest');
    await dialog.getByRole('button', { name: /verbindlich wählen/ }).click();
    await expect(page.getByText('Deine Wahl steht fest')).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
  });

  test('ohne Entscheidung greift die Standardfolge und steht im Posteingang', async ({ page }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standKurzVorBindungsende().envelope);
    await naechsterMonat(page);
    await naechsterMonat(page);
    await page.goto('./#/spiel/aktuell/post');
    await expect(
      page.getByRole('tabpanel').getByRole('link', { name: /Standardfolge nach Ende der Zinsbindung/ }),
    ).toBeVisible();
  });

  test('Kredite: Tabelle, Bindungskalender, Detail mit Tilgungsplan und Sondertilgung', async ({ page }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitBindungsende(30).envelope);
    await page.goto('./#/spiel/aktuell/finanzen?reiter=kredite');
    await expect(page.getByText(/^1 Darlehen endet \d{4}$/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Anschluss planen für L1' })).toBeVisible();
    await page.getByRole('link', { name: 'Darlehen L1' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Darlehen L1' })).toBeVisible();
    await page.getByLabel('Betrag der Sondertilgung').fill('5.000');
    await expect(page.getByText(/sparst du .* Zinsen/)).toBeVisible();
    await axePruefen(page, 'kredit-detail');
    await page.getByRole('button', { name: /5\.000.* zurückzahlen/ }).click();
    await expect(page.getByLabel('Betrag der Sondertilgung')).toHaveValue('');
  });

  test('Kaufserie am Limit: die Bank lehnt ab, die Bankseite erklärt Rahmen und Hebel', async ({ page }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitAbsage().envelope);
    // Die Bank nennt den Grund mit Zahl.
    await page.goto('./#/spiel/aktuell/finanzen/finanzierung/D2');
    const grund = page.getByText(/^Die Bank bietet weniger an, weil: /).first();
    await expect(grund).toBeVisible();
    await expect(grund).toContainText(/\d/);
    await expect(
      page.getByText(/Gemessen an deinem Einkommen akzeptiert die Bank höchstens/).first(),
    ).toBeVisible();
    await expect(page.getByText(/Der Cashflow deines Bestands zum Vertragszins wäre/).first()).toBeVisible();
    await page.goto('./#/spiel/aktuell/bank');
    await expect(page.getByRole('heading', { level: 1, name: 'Bank' })).toBeVisible();
    await expect(page.getByText('Rahmen frei').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Portfoliobetrachtung' })).toBeVisible();
    const berater = page.getByRole('region', { name: 'Deine Bankberater' });
    await expect(berater.getByRole('listitem')).toHaveCount(3);
    await expect(berater).toContainText('Auf Kreditrahmen und Prüfung hat die Beziehung keinen Einfluss.');
    await axePruefen(page, 'bank');
  });

  for (const thema of ['hell', 'dunkel'] as const) {
    test(`axe in Kredite, Anschluss und Bank, Thema ${thema}`, async ({ page }) => {
      test.setTimeout(120_000);
      await setzeThema(page, thema);
      await legeStandAb(page, standMitBindungsende(10).envelope);
      for (const route of [
        '#/spiel/aktuell/finanzen?reiter=kredite',
        '#/spiel/aktuell/finanzen/kredit/L1',
        '#/spiel/aktuell/finanzen/kredit/L1/anschluss',
        '#/spiel/aktuell/bank',
      ]) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await axePruefen(page, `${route} (${thema})`);
      }
    });
  }
});
