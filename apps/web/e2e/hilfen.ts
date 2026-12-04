import { expect, type Page } from '@playwright/test';

/** Legt über die Oberfläche ein Standardspiel (S1) an und landet im Cockpit. */
export async function neuesSpiel(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('link', { name: 'Neues Spiel starten' }).click();
  await page.getByRole('button', { name: 'Mit Standardwerten starten' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
}

/** Setzt das Thema wie in den Einstellungen (Speicher und `data-theme`), vor dem ersten Laden. */
export async function setzeThema(page: Page, thema: 'hell' | 'dunkel'): Promise<void> {
  await page.addInitScript((t) => {
    localStorage.setItem('immo.thema', t);
  }, thema);
}
