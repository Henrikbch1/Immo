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
  });
}
