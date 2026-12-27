import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, type Page, test } from '@playwright/test';
import { standMitMfh, standPortfolio } from './bestandStand.ts';
import {
  axePruefen,
  bucheSchritt,
  legeStandAb,
  naechsterMonat,
  neuesSpiel,
  SEED_A,
  setzeSeed,
  setzeThema,
} from './hilfen.ts';

/** Sammelt Konsolenfehler und unbehandelte Ausnahmen; der Test schlägt am Ende bei jedem fehl. */
function konsolenFehler(page: Page): string[] {
  const fehler: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') fehler.push(m.text());
  });
  page.on('pageerror', (e) => fehler.push(e.message));
  return fehler;
}

test('Markt: Mehrfamilienhaus finden, Exposé mit Einheiten, Unterlagen prüfen jede Einheit', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const fehler = konsolenFehler(page);
  // Fester Seed: Das Angebot bleibt bis zum Ergebnis der Unterlagen am Markt (kein zufälliges Wegkaufen).
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt?art=MFH');
  const haus = page.getByRole('list', { name: 'Angebote' }).getByRole('link').first();
  await expect(haus).toContainText('Mehrfamilienhaus');
  await haus.click();
  await expect(
    page.getByRole('heading', { level: 1, name: /^Exposé, Mehrfamilienhaus mit \d Einheiten/ }),
  ).toBeVisible();
  const tabelle = page.getByRole('table', { name: /Einheiten mit Fläche, Miete laut Exposé/ });
  await expect(tabelle).toBeVisible();
  const n = await tabelle.getByRole('rowheader').count();
  expect(n).toBeGreaterThanOrEqual(3);
  // Das Haus von der Straße: jede Einheit ist ein Knopf, der ihren Grundriss zeigt.
  const knoepfe = page.getByRole('button', { name: /^Wohnung \d, / });
  await expect(knoepfe).toHaveCount(n);
  await knoepfe.last().click();
  await expect(knoepfe.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /^Grundriss\. / })).toBeVisible();
  await axePruefen(page, 'Exposé Mehrfamilienhaus');
  // Vor der Prüfung ist alles unbekannt, es gibt kein Merkmal Sonderumlage (kein WEG).
  await expect(tabelle.getByText('unbekannt, Unterlagen prüfen')).toHaveCount(n);
  await expect(page.getByText('Sonderumlage der Eigentümergemeinschaft')).toHaveCount(0);
  await expect(
    page.getByText(/Du zahlst ihm .* vom Kaufpreis/).or(page.getByText(/keine Maklerprovision/)),
  ).toBeVisible();

  await bucheSchritt(page, 'Unterlagen anfordern');
  // Die Unterlagen eines Hauses brauchen länger als die einer Wohnung.
  const offen = tabelle.getByText('unbekannt, Unterlagen prüfen');
  for (let i = 0; i < 5 && (await offen.count()) > 0; i++) await naechsterMonat(page);
  await expect(offen).toHaveCount(0);
  expect(fehler).toEqual([]);
});

test('Objekt-Detail Mehrfamilienhaus: vermietet als Text, Einheiten, Kosten des Hauses', async ({ page }) => {
  test.setTimeout(180_000);
  const fehler = konsolenFehler(page);
  await legeStandAb(page, standMitMfh().envelope);
  await page.goto('./#/spiel/aktuell/bestand');
  await page.getByRole('link', { name: /^Haus Bremen, \d Einheiten/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Haus Bremen, \d Einheiten/ })).toBeVisible();
  await expect(page.getByText(/\d\u00a0von\u00a0\d Einheiten vermietet/)).toBeVisible();

  await page.getByRole('tab', { name: 'Einheiten und Mieter' }).click();
  const einheiten = page.getByRole('table', { name: /Einheiten mit Status/ });
  await expect(einheiten).toBeVisible();
  expect(await einheiten.getByRole('rowheader').count()).toBeGreaterThanOrEqual(3);
  await expect(page.getByRole('heading', { level: 3, name: 'Das Haus' })).toBeVisible();

  await page.getByRole('tab', { name: 'Kosten und Instandhaltung' }).click();
  await expect(page.getByRole('heading', { name: 'Kosten des Hauses' })).toBeVisible();
  await expect(page.getByText(/keine Eigentümergemeinschaft und kein Hausgeld/)).toBeVisible();

  // Jahreswechsel: Die Abrechnung gilt für das ganze Haus.
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=kosten');
  await expect(page.getByRole('link', { name: /^Abrechnung \d{4} für das ganze Haus/ })).toBeVisible();
  // S-39 zeigt die Einheiten des Hauses portfolioweit.
  await page.goto('./#/spiel/aktuell/bestand/einheiten');
  await expect(page.getByRole('table').getByRole('rowheader').first()).toBeVisible();
  expect(fehler).toEqual([]);
});

test('Portfolio mit 200 Objekten: Linse wechseln, gruppieren, Zeile öffnen', async ({ page }) => {
  test.setTimeout(180_000);
  const fehler = konsolenFehler(page);
  await legeStandAb(page, standPortfolio(200).envelope);
  const t0 = Date.now();
  await page.goto('./#/spiel/aktuell/portfolio');
  await expect(page.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeVisible();
  await expect(page.getByText(/^200 Objekte mit [\d.]+ Einheiten/)).toBeVisible();
  const ladezeit = Date.now() - t0;
  const tabelle = page.getByRole('table');
  const sichtbar = await tabelle.getByRole('row').count();
  expect(sichtbar).toBeLessThan(80);
  console.log(`MESSUNG Portfolio 200 Objekte: Seite bereit nach ${ladezeit} ms, ${sichtbar} Zeilen im DOM`);

  // Linse wechseln: nur die Anzeige ändert sich, die Bewertung hat Icon und Wort.
  await page.getByRole('button', { name: 'Wert', exact: true }).click();
  const handy = test.info().project.name === 'handy';
  if (handy) {
    // Schmal: Karten statt Tabelle, jede Karte nennt die Bewertung als Text.
    await expect(
      page
        .getByRole('list')
        .getByText(/in Ordnung|Achtung|kritisch/)
        .first(),
    ).toBeVisible();
    await page.getByLabel('Gruppieren').selectOption('REGION');
    // Der Name steht auch am Balken oben; gemeint ist die Karte im Register.
    await page
      .getByRole('region', { name: 'Objekte' })
      .getByRole('link', { name: /^Haus Bremen, \d+ Einheiten, Nr\. 1$/ })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: /^Haus Bremen, \d+ Einheiten/ })).toBeVisible();
    expect(fehler).toEqual([]);
    return;
  }
  await expect(page.getByRole('columnheader', { name: 'Bewertung: Wert' })).toBeVisible();
  await expect(tabelle.getByText(/in Ordnung|Achtung|kritisch/).first()).toBeVisible();

  // Gruppieren nach Region.
  await page.getByLabel('Gruppieren').selectOption('REGION');
  await expect(tabelle.getByText(/200 Objekte, Marktwert/)).toBeVisible();

  // Auswahl und Massenaktion mit Folgenvorschau.
  await tabelle.getByRole('checkbox', { name: /, Nr\. 1 auswählen$/ }).check();
  await expect(page.getByRole('toolbar', { name: 'Massenaktionen' })).toContainText('1 Objekt ausgewählt');
  await page.getByRole('button', { name: 'Verwaltung beauftragen' }).click();
  await expect(page.getByText(/wechselt zur Hausverwaltung|haben diese Verwaltung schon/)).toBeVisible();

  // Zeile öffnen.
  await tabelle.getByRole('link', { name: /^Haus Bremen, \d+ Einheiten, Nr\. 1$/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Haus Bremen, \d+ Einheiten/ })).toBeVisible();
  expect(fehler).toEqual([]);
});

test('Portfolio: Route bleibt klein (gzip der Seite unter 40 kB)', async () => {
  test.skip(test.info().project.name !== 'desktop', 'Größe hängt nicht vom Gerät ab');
  const dir = 'dist-e2e/assets';
  const dateien = readdirSync(dir).filter((f) => /^Portfolio-.*\.js$/.test(f));
  expect(dateien.length).toBeGreaterThan(0);
  const kb = dateien.reduce((a, f) => a + gzipSync(readFileSync(`${dir}/${f}`)).length, 0) / 1024;
  console.log(`MESSUNG Portfolio-Chunk gzip: ${kb.toFixed(1)} kB`);
  expect(kb).toBeLessThan(40);
});

for (const thema of ['hell', 'dunkel'] as const) {
  test(`axe, Thema ${thema}: Portfolio, Exposé und Objekt-Detail Mehrfamilienhaus`, async ({ page }) => {
    test.setTimeout(180_000);
    await setzeThema(page, thema);
    const pruefe = async (route: string) => {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await axePruefen(page, `${route} (${thema})`);
    };
    await legeStandAb(page, standMitMfh().envelope);
    await pruefe('#/spiel/aktuell/portfolio');
    await pruefe('#/spiel/aktuell/portfolio?linse=RISIKO&gruppe=OBJEKTART&ansicht=karten');
    await pruefe('#/spiel/aktuell/bestand/O1?reiter=einheiten');
    await pruefe('#/spiel/aktuell/bestand/O1?reiter=kosten');
    await pruefe('#/spiel/aktuell/markt?art=MFH');
    await page.goto('./#/spiel/aktuell/markt?art=MFH');
    const id = await page
      .getByRole('list', { name: 'Angebote' })
      .getByRole('link')
      .first()
      .getAttribute('data-angebot-id');
    await pruefe(`#/spiel/aktuell/markt/${id}`);
  });
}
