import { expect, test } from '@playwright/test';
import { standMitBindungsende } from './anschlussStand.ts';
import { axePruefen, legeStandAb, naechsterMonat, setzeThema } from './hilfen.ts';

/** Objekt O1 mit Darlehen L1 (Restschuld 125.000 €), Zinsbindung weit entfernt. */
const stand = () => standMitBindungsende(60).envelope;

test('Käuferbroschüre: Preis ändern, Angaben auf dem Blatt, Druck ohne App-Rahmen', async ({ page }) => {
  await legeStandAb(page, stand());
  await page.goto('./#/spiel/aktuell/bestand/O1/verkauf');
  await page.getByRole('link', { name: 'Käuferbroschüre ansehen' }).click();
  const blatt = page.getByRole('article');
  await expect(blatt.getByRole('heading', { name: 'Bekannte Mängel' })).toBeVisible();
  await page.getByLabel('Kaufpreis in der Broschüre').fill('200000');
  await expect(blatt).toContainText('200.000');
  // Dein Darlehen geht den Käufer nichts an.
  await expect(blatt).not.toContainText(/Restschuld|Darlehen|125\.000/);
  await expect(page.locator('main')).not.toContainText(/[–—]| · /);
  for (const thema of ['hell', 'dunkel'] as const) {
    await setzeThema(page, thema);
    await axePruefen(page, `broschuere ${thema}`);
  }
  await page.emulateMedia({ media: 'print' });
  await expect(blatt).toBeVisible();
  await expect(page.getByRole('button', { name: /Drucken/ })).toBeHidden();
  await expect(page.locator('header').first()).toBeHidden();
  await expect(page.locator('footer')).toBeHidden();
});

test.describe('Verkauf ohne Gratis-Gewinn (Z16)', () => {
  test('Gutachten, Netto-Vorschau, Inserat, Gebot, Vollzug: der Verkauf läuft bis zum Ende, Restschuld und Makler fließen ab', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await legeStandAb(page, stand());
    await page.goto('./#/spiel/aktuell/bestand/O1/verkauf');
    await expect(page.getByRole('heading', { level: 1, name: 'Verkaufen' })).toBeVisible();

    // Wertband mit Methode; das Gutachten kostet Honorar und ändert den Wert nicht.
    await expect(page.getByText(/Was dein Objekt wert ist/)).toBeVisible();
    await expect(page.getByText(/Grundlage ist das, was du über das Objekt weißt/)).toBeVisible();
    await page.getByRole('button', { name: /Gutachten beauftragen für/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Gutachten beauftragen' }).click();
    await expect(page.getByText(/Dein Gutachten ist bestellt/)).toBeVisible();

    // Netto-Vorschau vor dem Inserat (AK-S26-2): Makler, Restschuld und Steuer stehen im Wasserfall.
    const vorschau = page.getByText(/Von .* Verkaufspreis bleiben dir/);
    await expect(vorschau).toBeVisible();
    await expect(page.getByText(/Ohne Makler blieben dir/)).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/[–—]| · /);

    for (const thema of ['hell', 'dunkel'] as const) {
      await setzeThema(page, thema);
      await axePruefen(page, `verkauf ${thema}`);
    }

    // Inserieren über den Prüfschritt.
    await page.getByRole('button', { name: /Objekt für .* inserieren/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Offene Punkte');
    await dialog.getByRole('button', { name: /inserieren$/ }).click();
    await expect(page.getByRole('heading', { name: 'Dein Verkauf läuft' })).toBeVisible();

    // Monate weiter, bis ein Gebot da ist, und annehmen.
    const annehmen = page.getByRole('button', { name: /^Gebot über .* annehmen$/ }).first();
    for (let i = 0; i < 14 && !(await annehmen.isVisible()); i++) {
      await naechsterMonat(page);
      await page.goto('./#/spiel/aktuell/bestand/O1/verkauf');
    }
    await expect(annehmen).toBeVisible();
    await annehmen.click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /verbindlich annehmen/ })
      .click();
    await expect(page.getByText(/Du hast ein Gebot angenommen/)).toBeVisible();

    // Beurkundung und Vollzug: das Objekt verlässt den Bestand.
    for (let i = 0; i < 6; i++) {
      await naechsterMonat(page);
      await page.goto('./#/spiel/aktuell/bestand/O1/verkauf');
      if (await page.getByText(/gehört dir nicht mehr/).isVisible()) break;
    }
    await expect(page.getByText(/gehört dir nicht mehr/)).toBeVisible();

    // Die Akte: Ergebnis als Diagramm und Tabelle, danach im Bestand unter den geschlossenen Akten.
    await expect(page.getByRole('heading', { level: 1, name: /^Geschlossene Akte: / })).toBeVisible();
    await axePruefen(page, 'geschlossene Akte');
    await page.getByRole('button', { name: 'Als Tabelle anzeigen' }).click();
    await expect(page.getByRole('table', { name: 'Teile des Ergebnisses' })).toContainText('Verkaufskosten');
    await axePruefen(page, 'geschlossene Akte als Tabelle');
    await page.goto('./#/spiel/aktuell/bestand');
    await page
      .getByRole('region', { name: 'Geschlossene Akten' })
      .getByRole('link', { name: /^Wohnung / })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: /^Geschlossene Akte: / })).toBeVisible();

    await page.goto('./#/spiel/aktuell/post');
    await expect(page.getByRole('tabpanel').getByRole('link', { name: /Verkauf vollzogen/ })).toBeVisible();
  });
});
