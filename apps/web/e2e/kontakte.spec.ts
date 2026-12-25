import { expect, type Page, test } from '@playwright/test';
import {
  axePruefen,
  legeStandAb,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  SEED_A,
  setzeSeed,
  setzeThema,
} from './hilfen.ts';
import { standMitKontakten } from './netzwerkStand.ts';

/** Die Seite darf nie breiter als das Fenster sein. */
async function ohneUeberlauf(page: Page): Promise<void> {
  const [seite, fenster] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(seite).toBeLessThanOrEqual(fenster as number);
}

test('Kennenlernen: aus dem Cockpit ins Adressbuch, Kosten, Rückgängig, Monatswechsel und Neuladen', async ({
  page,
}) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.getByRole('link', { name: 'Deine Kontakte' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kontakte' })).toBeVisible();
  await expect(page.getByText('Noch steht hier niemand')).toBeVisible();
  await expect(page.getByText('noch 12 freie Aktionspunkte')).toBeVisible();

  const buch = page.getByRole('region', { name: 'Dein Adressbuch' });
  const neu = page.getByRole('region', { name: 'Kennenlernen' });
  const makler = neu.getByRole('listitem').filter({ hasText: 'Makler, Stadt Bremen' });
  await expect(makler).toContainText('Die Beziehung beginnt bei 10 von 100.');
  await makler.getByRole('button', { name: /^Kennenlernen für 60/ }).click();
  await expect(buch.getByRole('heading', { level: 3 })).toBeFocused();
  await expect(buch).toContainText('Flüchtig bekannt, 10 von 100');
  await expect(page.getByText('noch 10 freie Aktionspunkte')).toBeVisible();
  await ohneUeberlauf(page);

  await page.getByRole('button', { name: 'Rückgängig' }).first().click();
  await expect(page.getByText('Noch steht hier niemand')).toBeVisible();
  await expect(page.getByText('noch 12 freie Aktionspunkte')).toBeVisible();
  await makler.getByRole('button', { name: /^Kennenlernen für 60/ }).click();

  // Erst nach der Pause geht das nächste Treffen; der Knopf nennt den Monat.
  const treffen = buch.getByRole('button', { name: /^Treffen für 60/ });
  await expect(treffen).toHaveAttribute('aria-disabled', 'true');
  await expect(buch).toContainText('Das nächste Treffen geht ab Januar 2027');
  await naechsterMonat(page);
  await naechsterMonat(page);
  await expect(treffen).toHaveAttribute('aria-disabled', 'false');
  await expect(buch).toContainText('steigt von 10 auf 18');
  await treffen.click();
  await expect(buch).toContainText('Flüchtig bekannt, 18 von 100');

  await neuLaden(page);
  await expect(buch).toContainText('Flüchtig bekannt, 18 von 100');
  await page.goto('./#/spiel/aktuell/finanzen');
  await expect(page.getByText('Treffen mit einem Kontakt').first()).toBeVisible();
});

test('Hinweis des Maklers: im Markt, beim Kontakt und im Exposé; Bank und Handwerker zeigen ihren Teil', async ({
  page,
}) => {
  const { envelope, hinweisId, stand } = standMitKontakten();
  await legeStandAb(page, envelope);

  await page.goto('./#/spiel/aktuell/markt');
  const hinweise = page.getByRole('region', { name: 'Über deine Kontakte' });
  await expect(hinweise).toContainText('Ohne Inserat, nur du siehst es.');
  await hinweise.getByRole('link').first().click();
  await expect(page).toHaveURL(new RegExp(`${hinweisId}$`));
  await expect(page.getByText(/Hinweis deines Maklers, ohne öffentliches Inserat/)).toBeVisible();
  await expect(page.getByText(/^Dein Makler bietet dir/)).toContainText('vom Kaufpreis');

  await page.goto('./#/spiel/aktuell/markt');
  await page.getByRole('link', { name: 'Kontakte', exact: true }).click();
  const buch = page.getByRole('region', { name: 'Dein Adressbuch' });
  await expect(buch.getByRole('listitem')).toHaveCount(3);
  await expect(buch.locator(`a[data-angebot-id="${hinweisId}"]`)).toBeVisible();
  await expect(buch).toContainText('4 % Abschlag');

  await page.goto('./#/spiel/aktuell/bank');
  const berater = page.getByRole('region', { name: 'Deine Bankberater' });
  await expect(berater.getByRole('listitem')).toHaveCount(3);
  await expect(berater).toContainText('Flüchtig bekannt, 18 von 100');
  await expect(berater).toContainText('keinen Einfluss');
  await berater.getByRole('link', { name: 'Kontakte treffen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kontakte' })).toBeVisible();

  // Drei Angebote für eine Maßnahme: der Abschlag steckt drin und wird genannt.
  await page.goto('./#/spiel/aktuell/bestand/O1/instandhaltung');
  await page.getByRole('button', { name: / planen$/ }).click();
  await page.getByRole('button', { name: 'Drei Angebote einholen' }).click();
  await expect(page.getByText(/^Darin stecken schon/)).toContainText('4 % Abschlag');
  expect(stand.netzwerk?.kontakte['HANDWERKER-R01']?.beziehung).toBe(42);
});

for (const thema of ['hell', 'dunkel'] as const) {
  test(`axe und Breite, Thema ${thema}`, async ({ page }) => {
    await setzeThema(page, thema);
    await legeStandAb(page, standMitKontakten().envelope);
    for (const route of ['kontakte', 'markt', 'bank', 'cockpit']) {
      await page.goto(`./#/spiel/aktuell/${route}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await axePruefen(page, route);
    }
    await page.goto('./#/spiel/aktuell/kontakte');
    await page.getByText('So rechnet das Spiel mit Kontakten').click();
    await axePruefen(page, 'kontakte, Regeln offen');
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 740 });
      await ohneUeberlauf(page);
    }
  });
}
