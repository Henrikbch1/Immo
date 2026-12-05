import { expect, test } from '@playwright/test';
import {
  bisBankAntwort,
  bucheSchritt,
  liesOffeneNachrichten,
  naechsterMonat,
  neuesSpiel,
  normal,
  raeumeBankAntwortenAuf,
  SEED_KAUF_S1,
  setzeSeed,
} from './hilfen.ts';

test('Kauf von der Suche bis zum Nutzen-Lasten-Wechsel (S1, Standardprofil)', async ({ page }) => {
  test.setTimeout(180_000);
  await setzeSeed(page, SEED_KAUF_S1);
  await neuesSpiel(page);

  // Kleinstes Angebot in Bremen, Unterlagen anfordern, Kauf starten.
  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  const karte = page.getByRole('list', { name: 'Angebote' }).getByRole('link').first();
  const id = await karte.getAttribute('data-angebot-id');
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await bucheSchritt(page, 'Unterlagen anfordern');
  // Die Objektunterlagen brauchen ein bis zwei Monate; erst mit ihnen fragt keine Bank nach.
  const erhalten = page.getByText(/^Unterlagen erhalten, Ergebnis im/);
  for (let i = 0; i < 3 && !(await erhalten.isVisible()); i++) await naechsterMonat(page);
  await expect(erhalten).toBeVisible();
  await page.getByRole('button', { name: 'Kauf starten' }).click();
  await expect(page.getByText('Kauf gestartet. Jetzt kannst du ein Gebot abgeben.')).toBeVisible();

  // Finanzierung bei allen Banken anfragen, Standardwerte.
  await page.goto('./#/spiel/aktuell/finanzen/anfrage?deal=D1&schritt=4');
  await page.getByRole('button', { name: /^Finanzierung bei \d+ Banken anfragen$/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Bankentscheidung/ })).toBeVisible();

  // Antworten kommen nach ein bis zwei Monaten; dann das erste Angebot über den Prüfschritt annehmen.
  const annehmen = page.getByRole('button', { name: /^Angebot der .+ annehmen: / });
  await bisBankAntwort(page, 'D1');
  // Im Posteingang führt „Annehmen“ ebenfalls nur über den Prüfschritt (AK-S17-5).
  await page.goto('./#/spiel/aktuell/post?filter=offen');
  await page
    .getByRole('tabpanel')
    .getByRole('link')
    .filter({ hasText: 'Antwort deiner Bank' })
    .first()
    .click();
  await page.getByRole('button', { name: 'Angebot prüfen und annehmen' }).click();
  const postPruef = page.getByRole('dialog');
  await expect(postPruef.getByRole('button', { name: 'Zurück zur Bearbeitung' })).toBeFocused();
  await postPruef.getByRole('button', { name: 'Zurück zur Bearbeitung' }).click();
  await expect(postPruef).toBeHidden();
  await page.goto('./#/spiel/aktuell/finanzen/finanzierung/D1');
  await annehmen.first().click();
  const pruef = page.getByRole('dialog');
  await expect(pruef.getByText('Offene Punkte')).toBeVisible();
  await pruef.getByRole('button', { name: /^Angebot der .+ annehmen: / }).click();
  await expect(pruef).toBeHidden();
  await liesOffeneNachrichten(page);

  // Gebot zum Angebotspreis: der Verkäufer nimmt an.
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await page.getByRole('button', { name: 'Gebot abgeben' }).click();
  const gebot = page.getByRole('dialog');
  await expect(gebot.getByText('Dein Höchstpreis')).toBeVisible();
  await gebot
    .getByRole('button', { name: /^Gebot über .+ abgeben \(bindet dich nicht, erst der Notarvertrag\)$/ })
    .click();
  await expect(page.getByText(/^Gebot über .+ abgegeben\. Der Verkäufer antwortet/)).toBeVisible();
  await raeumeBankAntwortenAuf(page);
  await naechsterMonat(page);
  await liesOffeneNachrichten(page);

  // Tracker: Einigung, danach liegt der Entwurf vor und die Beurkundung ist aktiv.
  await page.goto('./#/spiel/aktuell/markt/kaeufe/D1');
  const schritte = page.getByRole('list', { name: 'Schritte' });
  await expect(schritte.getByRole('listitem')).toHaveCount(9);
  const beurkunden = page.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ });
  for (let i = 0; i < 6 && !(await beurkunden.isVisible()); i++) {
    await raeumeBankAntwortenAuf(page);
    await naechsterMonat(page);
    await page.goto('./#/spiel/aktuell/markt/kaeufe/D1');
  }
  await expect(schritte.locator('[aria-current="step"]')).toContainText('Beurkundung');
  for (const li of await schritte.getByRole('listitem').all()) {
    await expect(li).toContainText(/(erledigt|aktiv|wartet|blockiert|entfällt)/);
  }
  const plan = page.getByRole('list', { name: /Wann welcher Betrag/ });
  const grestZeile = normal(
    (await plan.getByRole('listitem').filter({ hasText: 'Grunderwerbsteuer' }).textContent()) ?? '',
  );
  const grest = grestZeile.match(/([\d.]+,\d{2}) €/)?.[1] ?? '';
  expect(grest).not.toBe('');

  // Der Primärknopf des aktiven Schritts liegt ohne Scrollen im Blick (S-19).
  await expect(beurkunden).toBeInViewport();
  // Kein Seitenscroll bei 320 px, auch mit dem Zahlungsplan (DoD §7.1).
  const groesse = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 700 });
  const breit = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(breit).toBeLessThanOrEqual(0);
  if (groesse) await page.setViewportSize(groesse);

  // Beurkunden nur über den Prüfschritt mit Vorher und Nachher.
  await beurkunden.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/^Vorher und nachher, ab/)).toBeVisible();
  await dialog.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Vom Kauf zurücktreten' })).toHaveCount(0);

  // Weiter bis zum Nutzen-Lasten-Wechsel: das Objekt steht im Bestand.
  const fertig = page.getByText(/^Abgeschlossen: Die Wohnung ist in deinem Bestand/);
  for (let i = 0; i < 8 && !(await fertig.isVisible()); i++) await naechsterMonat(page);
  await expect(fertig).toBeVisible();

  // Die Buchung der Grunderwerbsteuer im Kontoauszug entspricht dem Zahlungsplan.
  await page.goto('./#/spiel/aktuell/finanzen');
  const buchungen = normal((await page.getByRole('main').textContent()) ?? '');
  expect(buchungen).toContain('Grunderwerbsteuer');
  expect(buchungen).toContain(grest);
});
