/**
 * Meilenstein M-E (Z21 T9): Lernpfad bis K5, eine Challenge mit Ironman und Vergleich, Ziel anlegen mit Prognose,
 * Jahreswechsel mit „Dein Investmentjahr“; Stände kommen aus der echten Welt der App (Musterlösungen).
 */
import { jahrVon } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { standVorJahreswechsel } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat, setzeThema } from './hilfen.ts';
import { challengeFertig, kapitelFertig } from './lernpfadStand.ts';

for (const id of ['K4', 'K5']) {
  test(`Lernpfad ${id}: nach der Musterlösung führt das Banner zum Abschluss`, async ({ page }) => {
    test.setTimeout(90_000);
    await legeStandAb(page, kapitelFertig(id));
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`^${id}: Geschafft`) }),
    ).toBeVisible();
  });
}

test('Challenge: Liste, Start als Ironman, Banner mit Frist', async ({ page }) => {
  await page.goto('./#/akademie');
  await page.getByRole('link', { name: 'Zu den Challenges' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Challenges' })).toBeVisible();
  await expect(page.getByText('Noch nicht gespielt')).toHaveCount(5);
  await page.getByRole('link', { name: 'Bankabsage verstehen und beheben' }).click();
  await expect(page.getByText('Daran erkennst du den Abschluss')).toBeVisible();
  await page.getByRole('radio', { name: /Ironman/ }).check();
  await page.getByRole('button', { name: 'Challenge beginnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  const banner = page.getByRole('status').filter({ hasText: 'Bankabsage verstehen und beheben' });
  await expect(banner).toContainText(/Noch \d+ Monate Frist/);
  await banner.getByRole('link', { name: 'Stand ansehen' }).click();
  await expect(page.getByText('Gespielt als Ironman.')).toBeVisible();
  await expect(page.getByText('noch offen', { exact: false }).first()).toBeVisible();
});

test('Challenge: nach dem Ausgang der Vergleich als Tabellen, Bestwert in der Liste', async ({ page }) => {
  test.setTimeout(90_000);
  await legeStandAb(page, challengeFertig('C1'));
  await page.getByRole('link', { name: 'Zum Vergleich' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Aufgabe erreicht' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(3);
  await expect(page.getByRole('cell', { name: 'gleich' }).first()).toBeVisible();
  await axePruefen(page, 'Vergleich C1');
  // Nach dem Neuladen ist das Ergebnis dasselbe (gleicher Stand, gleiche Befehle).
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Aufgabe erreicht' })).toBeVisible();
  await page.getByRole('link', { name: 'Andere Challenge' }).click();
  await expect(page.getByText('Erreicht', { exact: true })).toHaveCount(1);
});

test('Ziel anlegen, Prognose rechnen, Ziel im Cockpit', async ({ page }) => {
  test.setTimeout(90_000);
  await legeStandAb(page, kapitelFertig('K2'));
  await page.getByRole('link', { name: 'Ziel setzen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ziele und Meilensteine' })).toBeVisible();
  await page.getByRole('button', { name: 'Ziel anlegen' }).nth(1).click();
  await page.getByRole('button', { name: 'Prognose rechnen' }).click();
  await expect(page.getByText(/Marktpfaden zwischen/)).toBeVisible();
  await expect(page.getByText(/Was folgt daraus\?/)).toHaveCount(4);
  await axePruefen(page, 'Ziele');
  await page.goto('./#/spiel/aktuell/cockpit');
  await expect(page.getByRole('link', { name: 'Ziele und Meilensteine' })).toBeVisible();
});

test('Jahreswechsel: Dein Investmentjahr mit Meilensteinen und Lernfortschritt', async ({ page }) => {
  test.setTimeout(120_000);
  const { stand, envelope } = standVorJahreswechsel();
  const jahr = jahrVon(stand.uhr.monat);
  await legeStandAb(page, envelope);
  await naechsterMonat(page);
  await page.goto(`./#/spiel/aktuell/jahresbericht?jahr=${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Dein Investmentjahr ${jahr}` })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Meilensteine' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Lernfortschritt' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Eine Frage zum Mitnehmen' })).toBeVisible();
});

for (const thema of ['hell', 'dunkel'] as const) {
  test(`axe: Challenges und Ziele (${thema})`, async ({ page }) => {
    test.setTimeout(90_000);
    await setzeThema(page, thema);
    for (const route of ['#/challenges', '#/challenges/C1', '#/challenges/C5', '#/challenges/C1/ergebnis']) {
      await page.goto(`./${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await axePruefen(page, `${route} (${thema})`);
    }
    await legeStandAb(page, challengeFertig('C4'));
    await page.goto('./#/challenges/C4/ergebnis');
    await expect(page.getByRole('table').first()).toBeVisible();
    await axePruefen(page, `Vergleich C4 (${thema})`);
    await page.goto('./#/spiel/aktuell/ziele');
    await expect(page.getByRole('heading', { level: 1, name: 'Ziele und Meilensteine' })).toBeVisible();
    await axePruefen(page, `Ziele (${thema})`);
  });
}
