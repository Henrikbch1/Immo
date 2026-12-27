import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Legt über die Oberfläche ein Standardspiel (S1) an und landet im Cockpit. */
export async function neuesSpiel(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('link', { name: 'Neues Spiel starten' }).click();
  await page.getByRole('button', { name: 'Mit Standardwerten starten' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
}

/** Legt über den Startassistenten ein Spiel mit dem benannten Profil an („Paar mit zwei Einkommen“) und landet im Cockpit. */
export async function neuesSpielMitProfil(page: Page, profilName: string): Promise<void> {
  await page.goto('./');
  await page.getByRole('link', { name: 'Neues Spiel starten' }).click();
  await page.getByRole('button', { name: /^Weiter/ }).click();
  await page.getByRole('radio', { name: new RegExp(profilName) }).check();
  await page.getByRole('button', { name: /^Weiter/ }).click();
  await page.getByRole('button', { name: /^Spiel starten, / }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
}

/** Setzt das Thema wie in den Einstellungen (Speicher und `data-theme`), vor dem ersten Laden. */
export async function setzeThema(page: Page, thema: 'hell' | 'dunkel' | 'kontrast'): Promise<void> {
  await page.addInitScript((t) => {
    localStorage.setItem('immo.thema', t);
  }, thema);
}

/** Fester Seed für E2E: wirkt nur im Build `--mode e2e` (Test-Hook in `src/spiel/app.ts`). */
export const SEED_A = '5eed0000000000000000000000000a01';
export const SEED_B = '5eed0000000000000000000000000b02';
/** Seed für den Kauf mit S1: das kleinste Angebot in Bremen bleibt über die Wartezeit am Markt und ist für S1 finanzierbar. */
export const SEED_KAUF_S1 = '5eed0000000000000000000000000017';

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
  // Das abgerissene Kalenderblatt blendet noch 320 ms aus; axe würde sonst dessen Zwischenfarben messen.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
}

/**
 * Wartet, bis der Autosave durch ist. Er läuft nach der Anzeige weiter; wer vorher neu lädt, bricht ihn ab und sieht den
 * Stand davor. `data-speicherstatus` setzt nur der Build `--mode e2e` (Test-Hook in `src/spiel/app.ts`).
 */
export async function warteAufSpeichern(page: Page): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-speicherstatus', 'gespeichert');
}

/** Lädt die Seite nach einer Änderung am Spiel neu, sobald sie gespeichert ist. */
export async function neuLaden(page: Page): Promise<void> {
  await warteAufSpeichern(page);
  await page.reload();
}

/** Bucht im offenen Exposé einen Prüfschritt über den Bestätigungsdialog. */
export async function bucheSchritt(
  page: Page,
  knopf: 'Besichtigung buchen' | 'Unterlagen anfordern' | 'Gutachter bestellen',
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

/**
 * Geht Monat für Monat weiter, bis alle angefragten Banken geantwortet haben. Eine Absage oder Rückfrage hält
 * „Weiter“ an, bis du sie in der Nachricht gelesen hast; das tut die Hilfe wie ein Spieler.
 */
export async function bisBankAntwort(page: Page, kauf: string): Promise<void> {
  const laeuft = page.getByText(/^Bank prüft, Antwort erwartet/).first();
  const annehmen = page.getByRole('button', { name: /^Angebot der .+ annehmen: / }).first();
  const seite = `./#/spiel/aktuell/finanzen/finanzierung/${kauf}`;
  for (let i = 0; i < 8; i++) {
    if (await annehmen.isVisible()) return;
    const zurEntscheidung = page.getByRole('link', { name: 'Zur Entscheidung' }).first();
    if (await zurEntscheidung.isVisible()) {
      await zurEntscheidung.click();
      const kenntnis = page.getByRole('button', { name: /Kenntnis nehmen$/ });
      if ((await kenntnis.count()) > 0) await kenntnis.click();
      // Ein Angebot nimmst du auf der Entscheidungsseite an, mit Prüfschritt.
      await page.goto(seite);
    } else if (await laeuft.isVisible()) {
      await naechsterMonat(page);
    } else {
      return;
    }
  }
}

/**
 * Nimmt offene Hinweise zur Kenntnis (Absagen, Antworten des Verkäufers), die „Weiter“ anhalten. Entscheidungen
 * mit Annehmen und Ablehnen bleiben offen; die trifft der Test an der richtigen Stelle.
 */
export async function liesOffeneNachrichten(page: Page): Promise<void> {
  await page.goto('./#/spiel/aktuell/post?filter=offen');
  const kenntnis = page.getByRole('button', { name: /Kenntnis nehmen$/ });
  for (let i = 0; i < 6; i++) {
    const nachrichten = page.getByRole('tabpanel').getByRole('link');
    const anzahl = await nachrichten.count();
    let gelesen = false;
    for (let n = 0; n < anzahl && !gelesen; n++) {
      await nachrichten.nth(n).click();
      if ((await kenntnis.count()) > 0) {
        await kenntnis.click();
        gelesen = true;
      }
      await page.goto('./#/spiel/aktuell/post?filter=offen');
    }
    if (!gelesen) return;
  }
}

/**
 * Lehnt offene Bankangebote ab und nimmt Absagen zur Kenntnis, damit der Posteingang aufgeräumt ist. Nach der
 * Annahme eines Angebots halten die übrigen „Weiter“ nicht mehr an; wer will, lehnt sie trotzdem ab.
 */
export async function raeumeBankAntwortenAuf(page: Page): Promise<void> {
  await page.goto('./#/spiel/aktuell/post?filter=offen');
  for (let i = 0; i < 6; i++) {
    const nachrichten = page
      .getByRole('tabpanel')
      .getByRole('link')
      .filter({ hasText: 'Antwort deiner Bank' });
    if ((await nachrichten.count()) === 0) return;
    await nachrichten.first().click();
    const kenntnis = page.getByRole('button', { name: /Kenntnis nehmen$/ });
    const ablehnen = page.getByRole('button', { name: 'Angebot ablehnen' });
    if ((await kenntnis.count()) > 0) await kenntnis.click();
    else if ((await ablehnen.count()) > 0) await ablehnen.click();
    else return;
    await page.goto('./#/spiel/aktuell/post?filter=offen');
  }
}

/** Legt einen vorbereiteten Spielstand (Envelope aus `bestandStand.ts`) in IndexedDB und lädt die Seite neu. */
export async function legeStandAb(page: Page, envelope: Record<string, unknown>): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Neues Spiel starten' }).first()).toBeVisible();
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
}

/** Axe über die offene Seite (WCAG 2.2 AA); schwere und kritische Verstöße schlagen fehl. */
export async function axePruefen(page: Page, route: string) {
  await page.evaluate(() => document.fonts.ready);
  const ergebnis = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const schwer = ergebnis.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    schwer.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    route,
  ).toEqual([]);
}
