import { expect, test } from '@playwright/test';
import { neuesSpiel } from './hilfen.ts';

/** A1 bis A5 nur mit der Tastatur: Sprunglink, Menü, Dialoge mit Fokusrückgabe, Reflow, reduzierte Bewegung. */

test('Sprunglink setzt den Fokus auf den Inhalt und lässt die Route stehen', async ({ page }) => {
  await neuesSpiel(page);
  const sprung = page.getByRole('link', { name: 'Zum Inhalt springen' });
  await sprung.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#inhalt')).toBeFocused();
  await expect(page).toHaveURL(/#\/spiel\/aktuell\/cockpit/);
});

test('Menü: Escape schließt und der Fokus kehrt zum Knopf zurück', async ({ page }) => {
  await neuesSpiel(page);
  const knopf = page.getByRole('button', { name: 'Menü' });
  await knopf.focus();
  await page.keyboard.press('Enter');
  await expect(knopf).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(knopf).toHaveAttribute('aria-expanded', 'false');
  await expect(knopf).toBeFocused();
});

test('Löschfrage: Abbrechen per Tastatur gibt den Fokus an den Auslöser zurück', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./#/einstellungen');
  const loeschen = page.getByRole('button', { name: 'Spiel löschen' });
  await loeschen.focus();
  await page.keyboard.press('Enter');
  const abbrechen = page.getByRole('button', { name: 'Abbrechen' });
  await abbrechen.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Spiel löschen' })).toBeFocused();
});

test('Reflow bei 320 Pixel Breite: kein waagerechtes Scrollen im Cockpit und in den Einstellungen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await neuesSpiel(page);
  for (const route of ['./#/spiel/aktuell/cockpit', './#/einstellungen', './#/spielstaende']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const breiter = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(breiter, route).toBe(false);
  }
});

test('Reduzierte Bewegung: Monatswechsel funktioniert ohne Animationsabhängigkeit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await neuesSpiel(page);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  await weiter.focus();
  await page.keyboard.press('Enter');
  await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('button', { name: /^Weiter zum nächsten Monat/ })).toBeEnabled();
});
