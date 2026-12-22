import { expect, test } from '@playwright/test';
import { standMitKuendigung, standMitMieter, standMitSaeumigemMieter } from './bestandStand.ts';
import { legeStandAb, naechsterMonat } from './hilfen.ts';

test('Mieterhöhung: Assistent zeigt Grenzen mit Quelle, Betrag wird vorgemerkt, Weiter verschickt', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await legeStandAb(page, standMitMieter().envelope);

  // Objekt, Einheiten, Link zum Assistenten.
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=einheiten');
  await page.getByRole('link', { name: 'Mieterhöhung prüfen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mieter und Miete' })).toBeVisible();
  await page.getByRole('button', { name: 'Mieterhöhung prüfen' }).click();

  // Schritt 1 zeigt auch die gesperrten Wege mit Grund.
  await expect(page.getByRole('heading', { level: 2, name: /Schritt 1 von 4/ })).toBeVisible();
  await expect(page.getByText('Der Vertrag ist kein Indexmietvertrag.')).toBeVisible();
  await page.getByRole('button', { name: /^Weiter: Grenzen/ }).click();

  // Schritt 2: Grenzen mit Kappung und Quelle; der Schritt steht in der URL.
  await expect(page.getByRole('heading', { level: 2, name: /Schritt 2 von 4/ })).toBeVisible();
  await expect(page).toHaveURL(/schritt=2/);
  await expect(page.getByText(/^Höchstens .*:/)).toBeVisible();
  await expect(page.getByText(/Quelle der Kappung/)).toBeVisible();
  await page.getByRole('button', { name: /^Weiter: Betrag und Folgen/ }).click();
  await page.getByRole('button', { name: /^Weiter: Versand/ }).click();

  // Schritt 4: vormerken, Monatswechsel versendet.
  await page.getByRole('button', { name: /^Mieterhöhung auf .* vormerken/ }).click();
  await expect(page.getByText(/^Vorgemerkt\. Das Schreiben/)).toBeVisible();
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1/einheit/E1');
  await expect(page.getByRole('heading', { level: 1, name: 'Mieter und Miete' })).toBeVisible();
});

test('Kappung je Gemeinde: Bremen 15 %, Delmenhorst 20 % (Rückfall Bundesrecht)', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [region, prozent] of [
    [undefined, '15'],
    ['R09', '20'],
  ] as const) {
    await legeStandAb(page, standMitMieter(region).envelope);
    await page.goto('./#/spiel/aktuell/bestand/O1/einheit/E1?schritt=2');
    await expect(page.getByRole('heading', { level: 2, name: /Schritt 2 von 4/ })).toBeVisible();
    await expect(page.getByText(new RegExp(`Kappungsgrenze von ${prozent}\\s?%`)).first()).toBeVisible();
    await expect(page.getByText(/Quelle der Kappung/)).toBeVisible();
  }
});

test('Störung: Mieter zahlt nicht, Nachricht mit Optionen, Mahnung, Folgemonat zeigt die Stufe', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await legeStandAb(page, standMitSaeumigemMieter().envelope);
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/post?filter=offen');
  await page
    .getByRole('tabpanel')
    .getByRole('link', { name: /Dein Mieter zahlt nicht/ })
    .first()
    .click();
  await expect(page.getByText(/Eigenmächtig räumen darfst du nie/)).toBeVisible();
  await page.getByRole('radio', { name: /^Mahnen/ }).check();
  await page.getByRole('button', { name: 'Entscheiden' }).click();
  await page.goto('./#/spiel/aktuell/bestand/einheiten?filter=rueckstand');
  await expect(page.getByRole('heading', { level: 1, name: 'Einheiten und Mieter' })).toBeVisible();
  await expect(page.getByText(/Zahlt im Rückstand: .*, gemahnt/)).toBeVisible();
});

test('Mieterwechsel: Auszug, Leerstand, Inserat in Bremen an der Mietpreisbremse begrenzt', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await legeStandAb(page, standMitKuendigung().envelope);
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=einheiten');
  await expect(page.getByRole('cell', { name: 'leer, wird hergerichtet' })).toBeVisible();
  await page.getByRole('table').getByRole('link', { name: 'Vermieten' }).click();
  await expect(page.getByText(/gilt die Mietpreisbremse/)).toBeVisible();
  await expect(page.getByRole('img', { name: /Grenze der Mietpreisbremse/ })).toBeVisible();
  await page.getByRole('textbox', { name: /Kaltmiete/ }).fill('9999');
  await expect(page.getByRole('alert')).toContainText('über der Mietpreisbremse');
  await expect(page.getByRole('button', { name: /^Inserat für .* kalt schalten/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});
