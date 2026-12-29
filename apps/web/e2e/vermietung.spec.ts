import { expect, test } from '@playwright/test';
import { standMitLeererEinheit } from './bestandStand.ts';
import { axePruefen, naechsterMonat } from './hilfen.ts';

test('Leere Einheit: inserieren, Bewerber prüfen, Mietvertrag schließen, Einheit vermietet', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { envelope } = standMitLeererEinheit();
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Neues Spiel starten' })).toBeVisible();
  await page.evaluate(
    (e) =>
      new Promise<void>((fertig, fehler) => {
        const anfrage = indexedDB.open('immo');
        anfrage.onerror = () => fehler(anfrage.error);
        anfrage.onsuccess = () => {
          const tx = anfrage.result.transaction('spielstaende', 'readwrite');
          tx.objectStore('spielstaende').put(e);
          tx.oncomplete = () => {
            anfrage.result.close();
            fertig();
          };
          tx.onerror = () => fehler(tx.error);
        };
      }),
    envelope,
  );
  await page.reload();
  await page.getByRole('link', { name: 'Weiterspielen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();

  // Bestand: das Objekt mit leerer Einheit, Leerstandshinweis mit Kosten.
  await page.goto('./#/spiel/aktuell/bestand');
  await page.getByRole('link', { name: /^Wohnung Bremen, \d+ m²$/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Wohnung Bremen, \d+ m²$/ })).toBeVisible();
  await expect(page.getByText(/Eine Einheit steht leer\. Das kostet dich etwa/)).toBeVisible();
  await page.getByRole('link', { name: 'Leere Einheit vermieten' }).click();

  // Inserat schalten über den Prüfschritt.
  await expect(page.getByRole('heading', { level: 1, name: /^Wohnung mit .* vermieten$/ })).toBeVisible();
  await expect(page.getByText(/^Der Grundriss ist (gut|brauchbar|schwierig)\. Er bringt/)).toBeVisible();
  await page.getByRole('button', { name: /^Inserat für .* kalt schalten \(ab / }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Selbst inserieren/ }).check();
  await dialog.getByRole('button', { name: /^Inserat für .* kalt schalten/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Inserat für .* kalt geschaltet/)).toBeVisible();

  // Bewerber kommen im Lauf der Monate.
  const liste = page.getByRole('list', { name: 'Bewerber auf das Inserat' });
  for (let i = 0; i < 6 && !(await liste.isVisible()); i++) {
    await naechsterMonat(page);
    await page.goto('./#/spiel/aktuell/bestand/O1/vermieten/E1');
  }
  await expect(liste).toBeVisible();
  await expect(liste).toContainText('Risiko');
  await axePruefen(page, 'vermieten, Bewerber');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Prüfen: eine Prüfung anstoßen, Ergebnis nach dem nächsten Monat.
  await liste
    .getByRole('button', { name: /^Gehaltsnachweis prüfen/ })
    .first()
    .click();
  await expect(page.getByText(/wird geprüft\. Das Ergebnis liegt im nächsten Monat vor/)).toBeVisible();
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1/vermieten/E1');
  await expect(liste).toContainText(/geprüft: .* netto/);

  // Mietvertrag schließen.
  await liste
    .getByRole('button', { name: /^Mieter wählen/ })
    .first()
    .click();
  const vertrag = page.getByRole('dialog');
  await expect(vertrag.getByText(/Kaution .* Treuhandkonto/)).toBeVisible();
  await vertrag.getByRole('button', { name: /^Mietvertrag mit Bewerber .* schließen: / }).click();
  await expect(vertrag).toBeHidden();
  await expect(page.getByText(/Mietvertrag mit Bewerber .* geschlossen, Beginn/)).toBeVisible();

  // Einheit ist vermietet (Beginn steht aus oder läuft).
  await page.goto('./#/spiel/aktuell/bestand/O1?reiter=einheiten');
  await expect(page.getByRole('tabpanel')).toContainText(/vermietet/);
});

test('Objekt-Detail: Reiter per Tastatur, letzter Reiter bleibt je Objekt erhalten', async ({ page }) => {
  const { envelope } = standMitLeererEinheit();
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Neues Spiel starten' })).toBeVisible();
  await page.evaluate(
    (e) =>
      new Promise<void>((fertig, fehler) => {
        const anfrage = indexedDB.open('immo');
        anfrage.onerror = () => fehler(anfrage.error);
        anfrage.onsuccess = () => {
          const tx = anfrage.result.transaction('spielstaende', 'readwrite');
          tx.objectStore('spielstaende').put(e);
          tx.oncomplete = () => {
            anfrage.result.close();
            fertig();
          };
          tx.onerror = () => fehler(tx.error);
        };
      }),
    envelope,
  );
  await page.reload();
  await page.getByRole('link', { name: 'Weiterspielen' }).click();
  await page.goto('./#/spiel/aktuell/bestand/O1');
  const ueberblick = page.getByRole('tab', { name: 'Überblick' });
  await expect(ueberblick).toHaveAttribute('aria-selected', 'true');
  await ueberblick.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /^Einheiten/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /^Einheiten/ })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Chronik' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('Ganze Chronik öffnen');

  // Weg und zurück: der Reiter bleibt.
  await page.goto('./#/spiel/aktuell/bestand');
  await page.getByRole('link', { name: /^Wohnung Bremen, \d+ m²$/ }).click();
  await expect(page.getByRole('tab', { name: 'Chronik' })).toHaveAttribute('aria-selected', 'true');
});
