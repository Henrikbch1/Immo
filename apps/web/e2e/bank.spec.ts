import { expect, test } from '@playwright/test';
import {
  axePruefen,
  bisBankAntwort,
  bucheSchritt,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  normal,
  SEED_KAUF_S1,
  setzeSeed,
} from './hilfen.ts';

test('Bestätigung, Gebot, Antrag über den Vermittler, Zusage (Z24)', async ({ page }) => {
  test.setTimeout(180_000);
  await setzeSeed(page, SEED_KAUF_S1);
  await neuesSpiel(page);

  // Bestätigung holen: Der Brief nennt Betrag und Ablauf und übersteht das Neuladen.
  await page.goto('./#/spiel/aktuell/bank');
  await page.getByRole('button', { name: 'Bestätigung anfragen' }).click();
  const brief = page.getByRole('article', { name: 'Brief der Stadtsparkasse' });
  await expect(brief.getByText('Kaufpreis bis')).toBeVisible();
  await expect(brief.getByText(/^Gültig bis Ende /)).toBeVisible();
  await axePruefen(page, 'Brief');
  await neuLaden(page);
  await expect(brief.getByText('Kaufpreis bis')).toBeVisible();
  for (const thema of ['Was müsste sich ändern?', 'Dispo kündigen']) {
    await page.getByRole('tab', { name: thema }).click();
    await axePruefen(page, `Thema ${thema}`);
  }

  // Der Marktfilter lässt nur Passendes übrig und nennt die Zahl.
  await page.goto('./#/spiel/aktuell/markt?region=alle&sort=preis&bestaetigt=true');
  const angebote = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
  await expect(angebote.first()).toBeVisible();
  await expect(page.getByText(/^\d+ Angebote? von \d+/)).toBeVisible();

  // Ein Angebot aus Bremen: Das Exposé stellt den Preis neben die Bestätigung.
  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  const id = await angebote.first().getAttribute('data-angebot-id');
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await expect(
    page.getByText(/^Der Angebotspreis .*Finanzierungsbestätigung der Stadtsparkasse/),
  ).toBeVisible();
  await bucheSchritt(page, 'Unterlagen anfordern');
  const erhalten = page.getByText(/^Unterlagen erhalten, Ergebnis im/);
  for (let i = 0; i < 3 && !(await erhalten.isVisible()); i++) await naechsterMonat(page);
  await page.getByRole('button', { name: 'Kauf starten' }).click();

  // Ein Gebot weit über der Bestätigung warnt, bleibt aber möglich.
  await page.getByRole('button', { name: 'Gebot abgeben' }).click();
  const gebot = page.getByRole('dialog');
  await gebot.getByLabel('Dein Gebot').fill('400.000');
  await expect(gebot.getByText(/Liegt über deiner Finanzierungsbestätigung/).first()).toBeVisible();
  await expect(gebot.getByRole('button', { name: /^Gebot über 400\.000/ })).toBeEnabled();
  await axePruefen(page, 'Gebotsdialog');
  await page.keyboard.press('Escape');

  // Anfrage nur über den Vermittler: Die Eingabe übersteht das Neuladen, es antworten Banken, die du noch nicht kanntest.
  await page.goto('./#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=4');
  for (const bank of ['Stadtsparkasse', 'Regionalbank', 'Direktbank']) await page.getByLabel(bank).uncheck();
  await page.getByLabel('Kreditvermittler').check();
  await axePruefen(page, 'Banken wählen');
  await neuLaden(page);
  await expect(page.getByLabel('Direktbank')).not.toBeChecked();
  await page.getByRole('button', { name: 'Finanzierung über den Vermittler anfragen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Bankentscheidung/ })).toBeVisible();
  await bisBankAntwort(page, 'D1');
  await expect(page.getByText('Über deinen Kreditvermittler').first()).toBeVisible();
  await page
    .getByRole('button', { name: /^Angebot der .+ annehmen: / })
    .first()
    .click();
  const pruef = page.getByRole('dialog');
  const annehmen = pruef.getByRole('button', { name: /^Angebot der .+ annehmen: / });
  expect(normal((await annehmen.textContent()) ?? '')).toMatch(
    /Hypothekenbank|Genossenschaftsbank|Pfandbriefbank/,
  );
  await annehmen.click();
  await expect(pruef).toBeHidden();
});
