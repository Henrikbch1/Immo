import { expect, test } from '@playwright/test';
import { bucheSchritt, naechsterMonat, neuesSpiel, SEED_A, setzeSeed } from './hilfen.ts';

test('Merkliste: merken, Notiz, Entfernen und Rückgängig', async ({ page }) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);

  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  await expect(page.getByRole('link', { name: 'Merkliste' })).toBeVisible();
  const stern = page.getByRole('button', { name: /^Merken: / }).first();
  await expect(stern).toHaveAttribute('aria-pressed', 'false');
  await stern.click();
  await expect(page.getByRole('button', { name: /^Merken: / }).first()).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('./#/spiel/aktuell/markt/merkliste');
  await expect(page.getByRole('heading', { level: 1, name: 'Merkliste' })).toBeVisible();
  const liste = page.getByRole('list', { name: 'Gemerkte Angebote' });
  await expect(liste.getByRole('listitem')).toHaveCount(1);
  await expect(liste).toContainText('Status: noch verfügbar');
  await expect(liste).toContainText(/Preis unverändert seit dem Merken/);

  // Nach ein paar Monaten steht die Preisänderung seit dem Merken da, mit oder ohne Delta.
  for (let i = 0; i < 3; i++) await naechsterMonat(page);
  await expect(liste).toContainText(/Preis (unverändert|gesenkt um .+|erhöht um .+) seit dem Merken/);

  await liste.getByRole('textbox', { name: /^Notiz/ }).fill('Balkon prüfen');
  await liste.getByRole('button', { name: /^Notiz speichern/ }).click();
  await expect(liste.getByText('Notiz gespeichert.')).toBeVisible();

  // Entfernen mit Rückgängig: der Hinweis der Shell nimmt es zurück.
  await liste.getByRole('button', { name: /^Entfernen/ }).click();
  await expect(page.getByText('Merke Angebote mit dem Stern, um sie hier zu sammeln.')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Gemerkte Angebote' }).getByRole('listitem')).toHaveCount(1);
});

test('Rückgängig: nach der Besichtigung gibt es keinen Rückgängig-Knopf mehr', async ({ page }) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  const karte = page.getByRole('list', { name: 'Angebote' }).getByRole('link').first();
  const id = await karte.getAttribute('data-angebot-id');
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
  await page.getByRole('button', { name: /^Merken: / }).click();
  await expect(page.getByRole('button', { name: 'Rückgängig', exact: true })).toBeVisible();
  await bucheSchritt(page, 'Besichtigung buchen');
  await expect(page.getByRole('button', { name: /^Rückgängig/ })).toHaveCount(0);
  await naechsterMonat(page);
});

test('Rückgängig übersteht das Neuladen: der Monatsanfang liegt im gespeicherten Stand', async ({ page }) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt?region=R01&sort=preis');
  const stern = page.getByRole('button', { name: /^Merken: / }).first();
  await expect(stern).toHaveAttribute('aria-pressed', 'false');
  await stern.click();
  await expect(stern).toHaveAttribute('aria-pressed', 'true');
  const zurueck = page.getByRole('button', { name: /^Rückgängig: / });
  await expect(zurueck).toBeVisible();

  // Warten, bis der Autosave die Merkliste in IndexedDB geschrieben hat, dann neu laden.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((fertig) => {
            const anfrage = indexedDB.open('immo');
            anfrage.onsuccess = () => {
              const get = anfrage.result.transaction('spielstaende').objectStore('spielstaende').get('auto');
              get.onsuccess = () => {
                anfrage.result.close();
                fertig(Object.keys(get.result?.snapshot?.merkliste ?? {}).length);
              };
            };
          }),
      ),
    )
    .toBe(1);
  await page.reload();
  await expect(stern).toHaveAttribute('aria-pressed', 'true');
  await expect(zurueck).toBeVisible();
  await zurueck.click();
  await expect(stern).toHaveAttribute('aria-pressed', 'false');
});
