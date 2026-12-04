import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { bucheSchritt, naechsterMonat, neuesSpiel, setzeThema } from './hilfen.ts';

/** Alle Routen aus `src/router.tsx`; Spielrouten brauchen ein angelegtes Spiel. */
const OFFENE_ROUTEN = [
  '#/',
  '#/neu',
  '#/einstellungen',
  '#/quellen',
  '#/daten',
  '#/regionen',
  '#/rechner/darlehen',
  '#/rechner/kalkulator',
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
  '#/spiel/aktuell/markt/kaeufe',
  '#/spiel/aktuell/finanzen/anfrage',
  '#/spiel/aktuell/bestand',
  '#/spiel/aktuell/finanzen',
  '#/spiel/aktuell/akademie',
];

for (const thema of ['hell', 'dunkel'] as const) {
  test.describe(`axe, Thema ${thema}`, () => {
    test.beforeEach(async ({ page }) => {
      await setzeThema(page, thema);
    });

    async function pruefe(page: import('@playwright/test').Page, route: string) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await axe(page, route);
    }

    async function axe(page: import('@playwright/test').Page, route: string) {
      await page.evaluate(() => document.fonts.ready);
      const ergebnis = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const schwer = ergebnis.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const kurz = schwer.map(
        (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
      );
      expect(kurz, route).toEqual([]);
    }

    for (const route of OFFENE_ROUTEN) {
      test(`ohne Spiel ${route}`, async ({ page }) => {
        await pruefe(page, route);
      });
    }

    test('mit Spiel, alle Spielrouten', async ({ page }) => {
      await neuesSpiel(page);
      for (const route of SPIEL_ROUTEN) await pruefe(page, route);
    });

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
      await page.getByRole('switch', { name: /^Merken: / }).click();
      await page.getByRole('button', { name: 'Kauf starten' }).click();
      await expect(page.getByText('Kauf gestartet. Jetzt kannst du ein Gebot abgeben.')).toBeVisible();

      // Gebotsdialog offen.
      await page.getByRole('button', { name: 'Gebot abgeben' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Dein Höchstpreis')).toBeVisible();
      await axe(page, 'Gebotsdialog');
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
