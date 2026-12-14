import { expect, test } from '@playwright/test';
import { axePruefen, naechsterMonat, setzeThema } from './hilfen.ts';

const THEMEN = ['hell', 'dunkel'] as const;

test('H4 Zinswende: Start aus dem Lernpfad, Zins folgt der Bundesbank-Reihe, Verlauf nur bis heute', async ({
  page,
}) => {
  await page.goto('./#/lernpfad');
  const liste = page.getByRole('list', { name: 'Historische Szenarien' });
  await expect(liste.locator('> li')).toHaveCount(2);
  await liste.getByRole('link', { name: 'Zinswende 2021 bis 2025', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zinswende 2021 bis 2025' })).toBeVisible();
  await expect(page.getByText(/Reihen der Deutschen Bundesbank, Stand/)).toBeVisible();
  await page.getByRole('button', { name: 'Szenario beginnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  for (let i = 0; i < 3; i++) await naechsterMonat(page);

  await page.goto('./#/szenarien/h4-zinswende/ende');
  await expect(page.getByRole('heading', { level: 1, name: 'Bisheriger Verlauf' })).toBeVisible();
  await expect(page.getByText('Was dieser Zeitraum zeigt')).toHaveCount(0);
  await page.getByRole('button', { name: 'Als Tabelle zeigen' }).click();
  const zeilen = page.getByRole('table').locator('tbody tr');
  // Juli bis Oktober 2021: quartalsweise Zeilen plus der aktuelle Monat; Juli 2021 lag bei 1,34 % (SUD119).
  await expect(zeilen).toHaveCount(2);
  await expect(zeilen.first()).toContainText('1,34');
});

test('K4 und K5: aktiv im Lernpfad, Start ins Cockpit, Musterlösung läuft durch', async ({ page }) => {
  for (const [id, titel] of [
    ['K4', 'Das erste Jahr'],
    ['K5', 'Mieterhöhung rechtssicher'],
  ] as const) {
    await page.goto(`./#/lernpfad/${id}`);
    await expect(page.getByRole('heading', { level: 1, name: `${id}: ${titel}` })).toBeVisible();
    await page.goto(`./#/lernpfad/${id}/loesung`);
    await expect(page.getByRole('heading', { level: 1, name: `Musterlösung ${id}` })).toBeVisible();
  }
  await page.goto('./#/lernpfad/K5');
  await page.getByRole('button', { name: 'Kapitel beginnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
});

for (const thema of THEMEN) {
  test(`axe: Szenarien, Start und Verlauf (${thema})`, async ({ page }) => {
    await setzeThema(page, thema);
    for (const route of [
      '#/szenarien',
      '#/szenarien/h2-niedrigzins',
      '#/szenarien/h4-zinswende',
      '#/quellen',
    ]) {
      await page.goto(`./${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await axePruefen(page, `${route} (${thema})`);
    }
    await page.goto('./#/szenarien/h4-zinswende');
    await page.getByRole('button', { name: 'Szenario beginnen' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
    await naechsterMonat(page);
    await page.goto('./#/szenarien/h4-zinswende/ende');
    await expect(page.getByRole('heading', { level: 1, name: 'Bisheriger Verlauf' })).toBeVisible();
    await axePruefen(page, `Szenario-Verlauf (${thema})`);
  });
}
