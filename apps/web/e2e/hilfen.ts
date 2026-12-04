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

/** Fester Seed für E2E: wirkt nur im Build `--mode e2e` (Test-Hook in `src/spiel/app.ts`). */
export const SEED_A = '5eed0000000000000000000000000a01';
export const SEED_B = '5eed0000000000000000000000000b02';

/** Setzt den Seed für das nächste neue Spiel, vor dem ersten Laden. */
export async function setzeSeed(page: Page, seed: string): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem('immo.e2e.seed', s);
  }, seed);
}

/** Schaltet einen Monat weiter und wartet, bis der Monatsabschluss gerechnet ist. */
export async function naechsterMonat(page: Page): Promise<void> {
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  await weiter.click();
  await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
}

/** Bucht im offenen Exposé einen Prüfschritt über den Bestätigungsdialog. */
export async function bucheSchritt(
  page: Page,
  knopf: 'Besichtigung buchen' | 'Unterlagen anfordern',
): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${knopf}`) }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: knopf }).click();
  await expect(dialog).toBeHidden();
}

/** Leerzeichen-Varianten (geschützt, schmal) als normales Leerzeichen, für Textvergleiche. */
export function normal(text: string): string {
  return text.replace(/[  ]/g, ' ');
}
