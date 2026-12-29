import { expect, test } from '@playwright/test';
import { standMitLeererEinheit } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

const SEITE = './#/spiel/aktuell/bestand/O1/vermieten/E1';

test('Staffelmiete: wählen, vergleichen, inserieren, Inserat ändern, im Vertrag wiederfinden', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await legeStandAb(page, standMitLeererEinheit().envelope);
  await page.goto(SEITE);
  await expect(page.getByRole('radio', { name: /^Standardvertrag/ })).toBeChecked();
  const vergleich = page.getByRole('table', { name: /^Kaltmiete in 5 Jahren$/ });
  await expect(vergleich.getByRole('row')).toHaveCount(4);

  await page.getByRole('radio', { name: /^Staffelmiete/ }).check();
  await page.getByLabel('Laufzeit').fill('');
  const knopf = page.getByRole('button', { name: /^Inserat für .* kalt schalten \(ab / });
  await expect(knopf).toHaveAttribute('aria-disabled', 'true');
  await expect(vergleich.getByText('offen')).toHaveCount(3);
  await page.getByLabel('Laufzeit').fill('3');
  await page.getByLabel('Erhöhung im Jahr').fill('12');
  await expect(page.getByText(/weniger Bewerber als bei einem Standardvertrag/)).toBeVisible();
  await axePruefen(page, 'vermieten, Staffelmiete');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await knopf.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/Staffelmiete: jedes Jahr 12\s€ mehr, 3\sJahre lang\./);
  await dialog.getByRole('radio', { name: /Über einen Makler/ }).check();
  await dialog.getByRole('button', { name: /^Über Makler für/ }).click();
  await expect(page.getByText(/Inserat für .* kalt geschaltet/)).toBeVisible();

  const liste = page.getByRole('list', { name: 'Bewerber auf das Inserat' });
  for (let i = 0; i < 6 && !(await liste.isVisible()); i++) {
    await naechsterMonat(page);
    await page.goto(SEITE);
  }
  await expect(liste).toBeVisible();

  // Eine andere Art gilt nicht für die alten Bewerber: Der Dialog sagt es vorher, abbrechen ändert nichts.
  await page.getByRole('button', { name: 'Inserat ändern' }).click();
  await expect(page.getByRole('radio', { name: /^Staffelmiete/ })).toBeChecked();
  await expect(page.getByLabel('Erhöhung im Jahr')).toHaveValue('12');
  await page.getByRole('radio', { name: /^Indexmiete/ }).check();
  await page.getByRole('button', { name: /^Inserat für .* kalt ändern \(ab / }).click();
  await expect(dialog).toContainText('springen ab');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page
    .getByRole('button', { name: /^Mieter wählen, Bewerber/ })
    .first()
    .click();
  await expect(dialog).toContainText('Staffelmiete: jedes Jahr');
  await dialog.getByRole('button', { name: /^Mietvertrag mit Bewerber .* schließen/ }).click();
  await expect(page.getByText(/Mietvertrag mit Bewerber .* geschlossen/)).toBeVisible();
  await page.goto('./#/spiel/aktuell/bestand/O1/einheit/E1');
  await expect(page.getByText(/^Staffelmiete, ab .* \d+\s€$/)).toBeVisible();
});
