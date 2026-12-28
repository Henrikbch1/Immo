import { jahrVon } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { standMitLeererEinheit, standMitMieter, standVorJahreswechsel } from './bestandStand.ts';
import { axePruefen, bucheSchritt, legeStandAb, naechsterMonat, neuesSpiel, setzeThema } from './hilfen.ts';

/** Alle Routen aus `src/router.tsx`; Spielrouten brauchen ein angelegtes Spiel. */
const OFFENE_ROUTEN = [
  '#/',
  '#/neu',
  '#/einstellungen',
  '#/quellen',
  '#/daten',
  '#/regionen',
  '#/rechner/darlehen',
  '#/rechner/rechtsform',
  '#/rechner/neubau-afa',
  '#/rechner/kalkulator',
  '#/spielstaende',
  '#/challenges',
  '#/challenges/C2',
  '#/gibt-es-nicht',
];
const SPIEL_ROUTEN = [
  '#/spiel/aktuell/cockpit',
  '#/spiel/aktuell/post',
  '#/spiel/aktuell/markt',
  '#/spiel/aktuell/markt?region=R03&sort=preis&nurNeu=true',
  '#/spiel/aktuell/markt?preisMax=1000',
  // Angebots-Id, die es nicht gibt: Leerzustand des Exposés. Echte Exposés prüft der Test unten.
  '#/spiel/aktuell/markt/A-R03-0-1',
  '#/spiel/aktuell/markt/merkliste',
  '#/spiel/aktuell/markt/analyse?land=BY',
  '#/spiel/aktuell/markt/suchauftraege',
  '#/spiel/aktuell/markt/vergleich',
  '#/spiel/aktuell/markt/kaeufe',
  '#/spiel/aktuell/finanzen/anfrage',
  '#/spiel/aktuell/bank',
  '#/spiel/aktuell/bestand',
  '#/spiel/aktuell/finanzen',
  '#/spiel/aktuell/akademie',
  '#/spiel/aktuell/bericht',
  '#/spiel/aktuell/kalender',
  '#/spiel/aktuell/finanzen?reiter=kredite',
  '#/spiel/aktuell/finanzen?reiter=werkzeuge',
  // Objekt und Angebot, die es nicht gibt: Leerzustände der neuen Seiten.
  '#/spiel/aktuell/bestand/O9',
  '#/spiel/aktuell/bestand/O9/review',
  '#/spiel/aktuell/bestand/O9/vermieten/E9',
  '#/spiel/aktuell/bestand/O9/einheit/E9',
  '#/spiel/aktuell/bestand/O9/weg',
  '#/spiel/aktuell/bestand/O9/instandhaltung',
  '#/spiel/aktuell/bestand/O9/verkauf',
  '#/spiel/aktuell/bestand/O9/broschuere',
  '#/spiel/aktuell/bestand/O9/abrechnung/2027',
  // Ohne Abschluss: Leerzustände von Jahresabschluss, Steuern, Jahresbericht und Debrief.
  '#/spiel/aktuell/jahresabschluss',
  '#/spiel/aktuell/steuern',
  '#/spiel/aktuell/jahresbericht',
  '#/spiel/aktuell/debrief',
  '#/spiel/aktuell/bestand/einheiten',
  '#/spiel/aktuell/portfolio',
  '#/spiel/aktuell/ziele',
  '#/spiel/aktuell/kontakte',
  '#/spiel/aktuell/markt/A-R03-0-1/muster?stufe=1',
];

const TEILE = 3;

for (const thema of ['hell', 'dunkel'] as const) {
  test.describe(`axe, Thema ${thema}`, () => {
    test.beforeEach(async ({ page }) => {
      await setzeThema(page, thema);
    });

    async function pruefe(page: import('@playwright/test').Page, route: string) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await axePruefen(page, route);
    }

    for (const route of OFFENE_ROUTEN) {
      test(`ohne Spiel ${route}`, async ({ page }) => {
        await pruefe(page, route);
      });
    }

    // In Teilen, sonst sprengen rund 40 Seiten in einem Test auf langsamen Rechnern die Zeitgrenze.
    for (let teil = 0; teil < TEILE; teil++) {
      test(`mit Spiel, alle Spielrouten, Teil ${teil + 1} von ${TEILE}`, async ({ page }) => {
        await neuesSpiel(page);
        for (const route of SPIEL_ROUTEN.filter((_, i) => i % TEILE === teil)) await pruefe(page, route);
      });
    }

    test('Markt und echtes Exposé, vor und nach Besichtigung und Unterlagen', async ({ page }) => {
      await neuesSpiel(page);
      await pruefe(page, '#/spiel/aktuell/markt?region=R01');
      const id = await page
        .getByRole('list', { name: 'Angebote' })
        .getByRole('link')
        .first()
        .getAttribute('data-angebot-id');
      const expose = `#/spiel/aktuell/markt/${id}`;
      await pruefe(page, expose);
      await bucheSchritt(page, 'Besichtigung buchen');
      await bucheSchritt(page, 'Unterlagen anfordern');
      await naechsterMonat(page);
      await naechsterMonat(page);
      await pruefe(page, expose);
      // Einen Monat später steht das Ergebnis der Checkliste in der Tabelle (Z25).
      await naechsterMonat(page);
      await pruefe(page, expose);
    });

    test('Bestand mit Objekt: Detail-Reiter, Vermietung, Review, Bericht und Finanzen', async ({ page }) => {
      test.setTimeout(120_000);
      await legeStandAb(page, standMitLeererEinheit().envelope);
      for (const reiter of ['ueberblick', 'einheiten', 'finanzierung']) {
        await pruefe(page, `#/spiel/aktuell/bestand/O1?reiter=${reiter}`);
      }
      for (const route of [
        '#/spiel/aktuell/bestand/O1/vermieten/E1',
        '#/spiel/aktuell/bestand/O1/review',
        '#/spiel/aktuell/bericht',
        '#/spiel/aktuell/finanzen',
        '#/spiel/aktuell/finanzen?reiter=kredite',
        '#/spielstaende',
      ]) {
        await pruefe(page, route);
      }
    });

    test('Einheit mit Mieter: Mieterhöhungs-Assistent in allen vier Schritten', async ({ page }) => {
      test.setTimeout(120_000);
      await legeStandAb(page, standMitMieter().envelope);
      await pruefe(page, '#/spiel/aktuell/bestand/O1/einheit/E1');
      for (const schritt of [1, 2, 3, 4]) {
        await pruefe(page, `#/spiel/aktuell/bestand/O1/einheit/E1?schritt=${schritt}`);
      }
      await pruefe(page, '#/spiel/aktuell/bestand/O1/instandhaltung');
      // S-39 mit Tabelle und Schnellfiltern.
      await pruefe(page, '#/spiel/aktuell/bestand/einheiten');
      await pruefe(page, '#/spiel/aktuell/bestand/einheiten?filter=erhoehung');
    });

    test('Bewirtschaftung II: Abrechnung, Eigentümergemeinschaft, Kalender, Dialog zur Abrechnung', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      const { stand, envelope } = standVorJahreswechsel();
      const jahr = jahrVon(stand.uhr.monat);
      await legeStandAb(page, envelope);
      await pruefe(page, '#/spiel/aktuell/kalender');
      await pruefe(page, '#/spiel/aktuell/bestand/O1/weg');
      await naechsterMonat(page);
      const abrechnung = `#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`;
      await pruefe(page, abrechnung);
      await page.getByRole('button', { name: `Abrechnung ${jahr} erstellen` }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await axePruefen(page, `${abrechnung} (Dialog)`);
      await page.getByRole('button', { name: 'Abbrechen' }).click();
      await pruefe(page, '#/spiel/aktuell/kalender');
    });

    test('Bewirtschaftung V: Chronik, Reiter Kosten mit Verwaltungsvergleich, Steuern, Dialog', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await legeStandAb(page, standMitMieter().envelope);
      await pruefe(page, '#/spiel/aktuell/chronik');
      await pruefe(page, '#/spiel/aktuell/bestand/O1?reiter=kosten');
      await pruefe(page, '#/spiel/aktuell/bestand/O1?reiter=chronik');
      await pruefe(page, '#/spiel/aktuell/bestand/O1?reiter=steuern');
      await page.goto('./#/spiel/aktuell/bestand/O1?reiter=kosten');
      await page
        .getByRole('button', { name: /^Hausverwaltung beauftragen/ })
        .first()
        .click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await axePruefen(page, 'Dialog Verwaltung');
    });

    test('Kauf: Anfrage in vier Schritten, Tracker, Bankentscheidung, Gebot und Merkliste', async ({
      page,
    }) => {
      await neuesSpiel(page);
      await pruefe(page, '#/spiel/aktuell/markt?region=R01');
      const id = await page
        .getByRole('list', { name: 'Angebote' })
        .getByRole('link')
        .first()
        .getAttribute('data-angebot-id');
      await page.goto(`./#/spiel/aktuell/markt/${id}`);
      await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
      await page.getByRole('button', { name: /^Merken: / }).click();
      await page.getByRole('button', { name: 'Kauf starten' }).click();
      await expect(page.getByText('Kauf gestartet. Jetzt kannst du ein Gebot abgeben.')).toBeVisible();

      // Gebotsdialog offen.
      await page.getByRole('button', { name: 'Gebot abgeben' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Dein Höchstpreis')).toBeVisible();
      await axePruefen(page, 'Gebotsdialog');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      for (const route of [
        '#/spiel/aktuell/markt/merkliste',
        '#/spiel/aktuell/markt/kaeufe',
        '#/spiel/aktuell/markt/kaeufe/D1',
        '#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=1',
        '#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=2',
        '#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=3',
        '#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=4',
        '#/spiel/aktuell/finanzen/finanzierung/D1',
      ]) {
        await pruefe(page, route);
      }
    });
  });
}
