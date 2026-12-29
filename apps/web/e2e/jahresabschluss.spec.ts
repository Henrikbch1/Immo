import { jahrVon } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { standVorJahreswechsel } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat, setzeThema } from './hilfen.ts';

test('Ein Jahr mit allen Pflichten: Abschluss, Steuererklärung, Steuern, Jahresbericht, Rückblick mit Vorsatz', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { stand, envelope } = standVorJahreswechsel();
  const jahr = jahrVon(stand.uhr.monat);
  await legeStandAb(page, envelope);

  // Jahreswechsel: der Abschluss des gespielten Jahres steht bereit.
  await naechsterMonat(page);
  const bereit = page.getByRole('link', { name: /Jahresabschluss bereit|Pflichten? offen/ }).first();
  await expect(bereit).toBeVisible();
  await page.goto(`./#/spiel/aktuell/jahresabschluss?jahr=${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Jahresabschluss ${jahr}` })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: `Pflichten ${jahr}` })).toBeVisible();

  // Steuererklärung abgeben: die Pflicht ist danach erledigt.
  await page.getByRole('button', { name: 'Steuererklärung abgeben' }).click();
  await expect(page.getByRole('button', { name: 'Steuererklärung abgeben' })).toHaveCount(0);
  await expect(page.getByText(`Steuererklärung ${jahr} abgegeben.`)).toBeVisible();

  // Steuern: Anlage V mit Summenzeile, Erklär-Karte der AfA.
  await page.goto(`./#/spiel/aktuell/steuern?jahr=${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Steuern ${jahr}` })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /Anlage V/ })).toBeVisible();

  // Jahresbericht: vier Kernzahlen, Erklär-Karte öffnet und schließt.
  await page.goto(`./#/spiel/aktuell/jahresbericht?jahr=${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Dein Investmentjahr ${jahr}` })).toBeVisible();
  await page.getByRole('button', { name: /^Wie wurde das berechnet\? Vermögen/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // Rückblick: fünf Karten, Vorsatz speichern.
  await page.goto(`./#/spiel/aktuell/debrief?jahr=${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Dein Jahr in Zahlen' })).toBeVisible();
  for (const titel of [
    'Was war geplant?',
    'Was ist passiert?',
    'Wie sah es in fünf Bereichen aus?',
    'Was machst du anders?',
  ]) {
    await page.getByRole('button', { name: 'Nächste Karte' }).click();
    await expect(page.getByRole('heading', { level: 1, name: titel })).toBeFocused();
  }
  await page.getByLabel(`Dein Vorsatz fürs Jahr ${jahr + 1}`).fill('Reserve aufbauen');
  await page.getByRole('button', { name: new RegExp(`^Vorsatz speichern und ${jahr + 1} beginnen`) }).click();
  await expect(page.getByRole('heading', { name: 'Vorsatz gespeichert' })).toBeVisible();
  // Kein Haltepunkt: Im Posteingang wartet noch eine Entscheidung.
  await expect(page.getByText('Hier kannst du gut aufhören')).toHaveCount(0);

  // Der Abschluss zeigt den abgeschlossenen Rückblick; „Weiter“ läuft ohne Halt.
  await page.goto(`./#/spiel/aktuell/jahresabschluss?jahr=${jahr}`);
  await expect(page.getByText('Du hast den Rückblick abgeschlossen.')).toBeVisible();
  await naechsterMonat(page);
});

for (const thema of ['hell', 'dunkel'] as const) {
  test(`axe mit Daten, Thema ${thema}: Jahresabschluss, Steuern, Jahresbericht, Rückblick`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { stand, envelope } = standVorJahreswechsel();
    const jahr = jahrVon(stand.uhr.monat);
    await setzeThema(page, thema);
    await legeStandAb(page, envelope);
    await naechsterMonat(page);
    for (const route of ['jahresabschluss', 'steuern', 'jahresbericht', 'debrief']) {
      await page.goto(`./#/spiel/aktuell/${route}?jahr=${jahr}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await axePruefen(page, route);
    }
    // Karte 3 des Rückblicks mit dem Fünfer-Raster.
    await page.goto(`./#/spiel/aktuell/debrief?jahr=${jahr}`);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Nächste Karte' }).click();
    await axePruefen(page, 'debrief Karte 4');
  });
}

test('Schmales Handy (320 px): Jahresabschluss, Steuern, Bericht und Rückblick scrollen nicht seitwärts', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 700 });
  const { stand, envelope } = standVorJahreswechsel();
  const jahr = jahrVon(stand.uhr.monat);
  await legeStandAb(page, envelope);
  await naechsterMonat(page);
  for (const route of ['jahresabschluss', 'steuern', 'jahresbericht', 'debrief']) {
    await page.goto(`./#/spiel/aktuell/${route}?jahr=${jahr}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const zuBreit = await page.evaluate(() => {
      const d = document.documentElement;
      if (d.scrollWidth <= d.clientWidth) return [];
      return [...document.querySelectorAll('main *')]
        .filter((e) => e.getBoundingClientRect().right > d.clientWidth + 1)
        .slice(0, 5)
        .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 60)}`);
    });
    expect(zuBreit, route).toEqual([]);
  }
});
