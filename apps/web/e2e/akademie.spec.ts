import { expect, test } from '@playwright/test';
import { standMitBindungsende } from './anschlussStand.ts';
import { axePruefen, legeStandAb, setzeThema } from './hilfen.ts';

test.describe('Akademie, Mentor und Archiv (Z20)', () => {
  test('Begriff im Kalkulator öffnet das Glossar, die Suche nach NKA findet die Nebenkostenabrechnung', async ({
    page,
  }) => {
    await page.goto('./#/rechner/kalkulator');
    await page
      .getByRole('link', { name: /^Bierdeckel/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Bierdeckelrechnung' })).toBeVisible();
    await axePruefen(page, 'glossar-begriff');

    await page.goto('./#/akademie');
    await expect(page.getByRole('heading', { level: 1, name: 'Akademie' })).toBeVisible();
    await axePruefen(page, 'akademie');
    await page.getByRole('searchbox', { name: 'Begriff oder Abkürzung suchen' }).fill('NKA');
    await page.getByRole('button', { name: 'Suchen' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Glossar' })).toBeVisible();
    await page.getByRole('link', { name: 'Nebenkostenabrechnung' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nebenkostenabrechnung' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/[–—]/);
  });

  for (const thema of ['hell', 'dunkel'] as const) {
    test(`Lektion mit der Tastatur bis zum Abschluss (${thema})`, async ({ page }) => {
      await setzeThema(page, thema);
      await page.goto('./#/lektion/l01');
      await expect(page.getByRole('heading', { level: 1, name: 'Erst rechnen, dann anrufen' })).toBeVisible();
      const weiter = page.getByRole('button', { name: 'Weiter', exact: true });
      while (await weiter.isVisible()) {
        await weiter.focus();
        await page.keyboard.press('Enter');
        await expect(page.locator(':focus')).toHaveText(/^Schritt \d+ von \d+/);
      }
      await page.getByRole('radio', { name: /Kaufnebenkosten, Hausgeld und Bankrate/ }).focus();
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Antwort prüfen' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Richtig.')).toBeVisible();
      await axePruefen(page, `lektion-${thema}`);
      await page.getByRole('button', { name: 'Lektion abschließen' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Lektion abgeschlossen' })).toBeVisible();
      await page.goto('./#/akademie');
      await expect(page.getByText(/Abgeschlossen: 1 von\s44/)).toBeVisible();
    });
  }

  for (const thema of ['hell', 'dunkel'] as const) {
    test(`Grundriss lesen: Suchbild, Vergleich und Übung (${thema})`, async ({ page }) => {
      await setzeThema(page, thema);
      await page.goto('./#/akademie');
      await page.locator('summary').filter({ hasText: 'Wohnung und Haus lesen' }).click();
      await page.getByRole('link', { name: 'Gefangene Zimmer und Schläuche' }).click();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Gefangene Zimmer und Schläuche' }),
      ).toBeVisible();
      const weiter = page.getByRole('button', { name: 'Weiter', exact: true });
      while (await weiter.isVisible()) await weiter.click();
      // Das gesuchte Zimmer lässt sich direkt in der Zeichnung wählen.
      await page.locator('.waehlbar').first().click();
      await expect(page.getByRole('radio', { checked: true })).toHaveCount(1);
      await page.getByRole('radio', { name: /^Schlafen/ }).check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).first().click();
      await expect(page.getByText('Richtig.')).toBeVisible();
      await expect(page.locator('main')).not.toContainText(/[–—]/);
      await axePruefen(page, `lektion-grundriss-${thema}`);

      await page.goto('./#/uebung/schnitt');
      await expect(page.getByRole('heading', { level: 1, name: 'Schnitt erkennen' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: /^Paar 1/ })).toBeVisible();
      await page.getByRole('radio', { name: 'Wohnung A' }).check();
      await page.getByRole('button', { name: 'Antwort prüfen' }).click();
      await expect(page.getByText('Spricht dafür').first()).toBeVisible();
      await expect(page.locator('main')).not.toContainText(/[–—]/);
      await axePruefen(page, `uebung-schnitt-${thema}`);
      await page.getByRole('button', { name: 'Nächstes Paar' }).click();
      await expect(page.getByRole('heading', { level: 2, name: /^Paar 2/ })).toBeVisible();
    });
  }

  for (const thema of ['hell', 'dunkel'] as const) {
    test(`Zehn Exposés: eine Runde ohne Spielstand bis zur Auflösung (${thema})`, async ({ page }) => {
      await setzeThema(page, thema);
      await page.goto('./#/akademie');
      await page.getByRole('link', { name: /Zehn Exposés/ }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Exposé 1 von 10' })).toBeVisible();
      await axePruefen(page, `uebung-exposes-${thema}`);
      for (let i = 1; i <= 10; i++) {
        await page.getByRole('button', { name: i % 3 ? 'Weglegen' : 'Ansehen' }).click();
        // Der Fokus steht auf dem nächsten Blatt, damit es ohne Maus weitergeht.
        if (i < 10) await expect(page.getByRole('heading', { name: `Exposé ${i + 1} von 10` })).toBeFocused();
      }
      await expect(page.getByRole('heading', { name: /richtig einsortiert/ })).toBeFocused();
      await expect(page.getByRole('row', { name: /^Grenze: \d+\sMonatsmieten/ })).toBeVisible();
      await axePruefen(page, `uebung-exposes-ende-${thema}`);
      await page.getByRole('button', { name: 'Neue Runde' }).click();
      await expect(page.getByText(/^Von den letzten 10 Exposés hast du \d+ richtig\.$/)).toBeVisible();
    });
  }

  test('Mentor: Hinweis zum Bindungsende einmal, ohne Vorauswahl; ausblenden wirkt; Panel mit Esc', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitBindungsende(6).envelope);
    await page.goto('./#/spiel/aktuell/cockpit');
    const karte = page.getByRole('region', { name: 'Zinsbindung endet bald' });
    await expect(karte).toBeVisible();
    for (const n of ['Warum zeigst du mir das?', 'Später', 'Nicht mehr zu diesem Thema'])
      await expect(karte.getByRole('button', { name: n })).toBeVisible();
    await expect(page.locator('main input:checked')).toHaveCount(0);
    await axePruefen(page, 'mentor-karte');

    const knopf = page.getByRole('button', { name: /^Mentor/ });
    await knopf.click();
    await expect(page.getByRole('heading', { level: 2, name: 'Mentor' })).toBeFocused();
    await expect(page.getByText('Wie hoch ist die Restschuld zum Bindungsende?')).toBeVisible();
    await axePruefen(page, 'mentor-panel');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { level: 2, name: 'Mentor' })).toBeHidden();
    await expect(knopf).toBeFocused();

    await karte.getByRole('button', { name: 'Nicht mehr zu diesem Thema' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'sind aus' })).toBeVisible();
    await page.goto('./#/spiel/aktuell/finanzen');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Zinsbindung endet bald' })).toHaveCount(0);
    await page.goto('./#/einstellungen');
    await page.getByRole('button', { name: /Wieder einschalten/ }).click();
    await expect(page.getByText('Kein Thema ausgeblendet.')).toBeVisible();
  });

  test('Mentor im Profi-Modus: keine Karte, das Panel bleibt erreichbar', async ({ page }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitBindungsende(6).envelope);
    await page.goto('./#/einstellungen');
    await page.getByRole('radio', { name: /Profi/ }).check();
    await page.goto('./#/spiel/aktuell/cockpit');
    await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Zinsbindung endet bald' })).toHaveCount(0);
    await page.getByRole('button', { name: /^Mentor/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Mentor' })).toBeVisible();
  });

  test('Archiv: Notiz ins Tagebuch, die Suche findet sie', async ({ page }) => {
    test.setTimeout(120_000);
    await legeStandAb(page, standMitBindungsende(6).envelope);
    await page.goto('./#/spiel/aktuell/debrief/archiv');
    await expect(page.getByRole('heading', { level: 1, name: 'Archiv' })).toBeVisible();
    await page
      .getByRole('textbox', { name: /Was willst du dir merken/ })
      .fill('Anschluss rechtzeitig prüfen');
    await page.getByRole('button', { name: 'Notiz speichern' }).click();
    await expect(page.getByText('Notiz gespeichert.')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Im Archiv suchen' }).fill('anschluss');
    await expect(page.getByText('Anschluss rechtzeitig prüfen')).toBeVisible();
    await axePruefen(page, 'archiv');
  });
});
