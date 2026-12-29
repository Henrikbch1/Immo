import { expect, test } from '@playwright/test';
import { standMitLeererEinheit } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

const SEITE = './#/spiel/aktuell/bestand/O1/vermieten/E1';

test('Selbst einziehen: vergleichen, einziehen, Folgen auf Bestand und Steuern, wieder ausziehen', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await legeStandAb(page, standMitLeererEinheit().envelope);
  await page.goto(SEITE);
  await expect(page.getByRole('heading', { name: 'Oder selbst einziehen' })).toBeVisible();
  await axePruefen(page, 'vermieten, Einzug');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Selbst einziehen' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/weniger Miete ab/);
  await dialog.getByRole('button', { name: /^Einziehen für 1\.500/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Dein Zuhause mit/ })).toBeVisible();
  await expect(page.getByText(/^Du bist eingezogen\./)).toBeVisible();
  await axePruefen(page, 'Dein Zuhause');

  for (let i = 0; i < 4; i++) await naechsterMonat(page);
  await page.goto(SEITE);
  await expect(page.getByText(/In der Lebenshaltung ist das schon abgezogen\./)).toBeVisible();

  await page.goto('./#/spiel/aktuell/bestand/O1');
  await expect(page.getByText(/1\sEinheit von dir bewohnt/)).toBeVisible();
  await expect(page.getByText(/Das kostet dich etwa/)).toHaveCount(0);

  await page.goto('./#/spiel/aktuell/steuern');
  await expect(
    page.getByText(/Monate selbst gewohnt\. Für diese\s+Zeit gibt es keine Abschreibung/),
  ).toBeVisible();

  await page.goto(SEITE);
  await page.getByRole('button', { name: 'Ausziehen' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Ausziehen für/ })
    .click();
  await expect(page.getByRole('button', { name: /^Inserat für .* kalt schalten/ })).toBeVisible();
});
