import { expect, test } from '@playwright/test';
import {
  bisBankAntwort,
  bucheSchritt,
  naechsterMonat,
  neuesSpielMitProfil,
  SEED_A,
  setzeSeed,
} from './hilfen.ts';

test('Absage der Bank: Hauptgrund mit Zahl ohne Scrollen und ein Hebel (S3)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Der Blick ohne Scrollen gilt für 1280 × 800.');
  test.setTimeout(180_000);
  await setzeSeed(page, SEED_A);
  await neuesSpielMitProfil(page, 'Wenig Eigenkapital, gutes Einkommen');

  // Das teuerste Angebot der Region liegt über dem Haushaltsrahmen.
  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  const karte = page.getByRole('list', { name: 'Angebote' }).getByRole('link').first();
  const id = await karte.getAttribute('data-angebot-id');
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await bucheSchritt(page, 'Unterlagen anfordern');
  const erhalten = page.getByText(/^Unterlagen erhalten, Ergebnis im/);
  for (let i = 0; i < 3 && !(await erhalten.isVisible()); i++) await naechsterMonat(page);
  await page.getByRole('button', { name: 'Kauf starten' }).click();

  await page.goto('./#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=1');
  // Ein Darlehen, das der Haushalt nicht trägt: Schritt 1 nimmt den Betrag, Schritt 4 stellt die Anfrage.
  await page.getByLabel('Darlehensbetrag').fill('400.000');
  await page.goto('./#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=4');
  await page.getByRole('button', { name: /^Finanzierung bei \d+ Banken anfragen$/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Bankentscheidung/ })).toBeVisible();
  await bisBankAntwort(page, 'D1');

  // Der Hauptgrund steht direkt unter der Überschrift der Karte und liegt im sichtbaren Bereich.
  const hauptgrund = page.getByText(/^Hauptgrund: /).first();
  await expect(hauptgrund).toBeVisible();
  await expect(hauptgrund).toContainText(/\d/);
  await expect(hauptgrund).toBeInViewport();

  // Ein Hebel mit berechneter Wirkung oder die Auskunft, dass keine Bank finanziert.
  const hebel = page.getByRole('heading', { name: 'Was würde helfen?' }).first();
  const keine = page.getByText('Mit diesem Profil finanziert keine Bank dieses Objekt.').first();
  await expect(hebel.or(keine)).toBeVisible();
});
