import { monatsSchritt, neuesSpiel as neuerStand } from '@immo/sim-core';
import { expect, type Page, test } from '@playwright/test';
import { weltDerApp } from '../src/spiel/welt.ts';
import { verpacke } from './bestandStand.ts';
import {
  axePruefen,
  legeStandAb,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  SEED_A,
  setzeSeed,
} from './hilfen.ts';

/** Sprint ZP: Plattformen und Preisverlauf, Vergleich mehrerer Angebote, Marktanalyse, Suchaufträge. */

const angebote = (page: Page) => page.getByRole('list', { name: 'Angebote' }).getByRole('link');

async function start(page: Page): Promise<void> {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
}

test('Exposé: Inserate, Preisverlauf und Preis im Vergleich, weiter zum Vergleich mit den günstigsten', async ({
  page,
}) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW&gesenkt=true&sort=abstand');
  await expect(page.getByText(/^Aktiv: Hannover, Eigentumswohnungen, Preis gesenkt$/)).toBeVisible();
  await expect(angebote(page).first()).toContainText('Preis gesenkt um');
  await angebote(page).first().click();
  await expect(page.getByRole('heading', { name: 'Inserate und Preis' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Preis im Vergleich' })).toBeVisible();
  await axePruefen(page, 'Exposé mit Einordnung am Markt');
  await page.getByRole('link', { name: 'Neben die drei günstigsten legen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Angebote vergleichen' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Angebote im Vergleich' })).toBeVisible();
});

test('Markt: Überschuss mit eigenen Annahmen, danach sortieren und filtern, Annahmen gelten auch im Vergleich', async ({
  page,
}) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW&sort=ueberschuss');
  await expect(angebote(page).first()).toContainText(/(Zuschuss|Überschuss) [\d.]+\s€ im Monat, geschätzt/);
  await page.getByText(/^Deine Annahmen/).click();
  await page.getByLabel('Eigenkapital').fill('150.000');
  await expect(angebote(page).first()).toContainText('Überschuss');
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW&sort=ueberschuss&traegt=true');
  await expect(page.getByText(/^Aktiv: .*trägt sich selbst$/)).toBeVisible();
  await expect(page.getByText(/^Deine Annahmen: 150\.000/)).toBeVisible();
  await expect(angebote(page).first()).toContainText('Überschuss');
  await axePruefen(page, 'Markt mit Überschuss');
  for (let i = 0; i < 2; i++)
    await page
      .getByRole('button', { name: /^Merken/ })
      .nth(i)
      .click();
  await neuLaden(page);
  await page.goto('./#/spiel/aktuell/markt/merkliste');
  await page.getByRole('link', { name: '2 Angebote vergleichen' }).click();
  await expect(page.getByText(/^Annahmen für alle: 150\.000/)).toBeVisible();
  // Exposé und Kalkulator rechnen mit denselben Annahmen und kommen auf denselben Betrag.
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW&sort=ueberschuss');
  const liste = /Überschuss ([\d.]+)\s€/.exec((await angebote(page).first().textContent()) ?? '')?.[1];
  await angebote(page).first().click();
  await expect(page.getByText(`Beim Angebotspreis bleiben dir etwa ${liste}`)).toBeVisible();
  await page.getByRole('link', { name: 'Im Kalkulator rechnen' }).click();
  await expect(page.getByLabel('Eigenkapital')).toHaveValue('150.000');
  await expect(page.getByText('Herkunft: deine Annahme aus dem Markt')).toBeVisible();
});

test('Miete im Vergleich: Liste nach Abstand zum Üblichen, Exposé nennt denselben Abstand und die Folge', async ({
  page,
}) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW');
  await expect(angebote(page).first()).toBeVisible();
  // Auf dem Handy sind Filter und Sortierung eingeklappt.
  const sortierung = page.getByLabel('Sortierung');
  if (!(await sortierung.isVisible())) await page.getByText('Filter und Sortierung').click();
  await sortierung.selectOption({ label: 'Miete niedrig im Vergleich' });
  await expect(angebote(page).first()).toContainText(/\d+\s% unter dem Üblichen/);
  const abstand = /(\d+)\s% unter dem Üblichen/.exec((await angebote(page).first().textContent()) ?? '')?.[1];
  await angebote(page).first().click();
  const teil = page.getByRole('region', { name: 'Miete im Vergleich' });
  await expect(teil).toContainText(new RegExp(`${abstand}\\s% weniger als in Hannover üblich`));
  await expect(teil).toContainText(/etwa [\d.]+\s€ mehr im Monat.*höchstens (15|20)\s% in drei Jahren/);
  await expect(teil.getByRole('img', { name: /^Mieten je Quadratmeter/ })).toBeVisible();
  await axePruefen(page, 'Exposé mit Mietvergleich');
});

test('Merkliste: drei Angebote vergleichen, Annahmen ändern, nur Unterschiede, eins entfernen', async ({
  page,
}) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW');
  for (let i = 0; i < 3; i++) {
    const stern = page.getByRole('button', { name: /^Merken/ }).nth(i);
    await stern.click();
    await expect(stern).toHaveAttribute('aria-pressed', 'true');
  }
  await page.goto('./#/spiel/aktuell/markt/merkliste');
  await page.getByRole('link', { name: '3 Angebote vergleichen' }).click();
  const tabelle = page.getByRole('table', { name: 'Angebote im Vergleich' });
  await expect(tabelle).toBeVisible();
  const schmal = (page.viewportSize()?.width ?? 0) < 840;
  await expect(tabelle.getByRole('columnheader')).toHaveCount(schmal ? 2 : 3);
  const rate = tabelle.getByRole('row', { name: /^Zins und Tilgung im Monat/ });
  const vorher = await rate.textContent();
  if (!(await page.getByLabel('Sollzins').isVisible())) await page.getByText(/^Annahmen für alle/).click();
  await page.getByLabel('Sollzins').fill('6,0');
  await expect(rate).not.toHaveText(vorher ?? '');
  await expect(tabelle.getByText('bester Wert').first()).toBeVisible();
  if (schmal) {
    // Zwei Spalten, die dritte über die Auswahl.
    const dritte = await page.getByLabel('Rechte Spalte').locator('option').nth(2).textContent();
    await page.getByLabel('Rechte Spalte').selectOption('2');
    await expect(tabelle.getByRole('columnheader').nth(1)).toContainText(
      (dritte ?? '').split(', ')[0] as string,
    );
  }
  await expect(tabelle.getByRole('row', { name: /^Lage/ })).toBeVisible();
  await page.getByLabel('Nur Unterschiede zeigen').check();
  await expect(tabelle.getByRole('row', { name: /^Lage/ })).toBeHidden();
  await neuLaden(page);
  await expect(page.getByLabel('Nur Unterschiede zeigen')).toBeChecked();
  await axePruefen(page, 'Vergleich');
  await page
    .getByRole('button', { name: /^Aus dem Vergleich nehmen/ })
    .first()
    .click();
  await expect(tabelle.getByRole('columnheader')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Aus dem Vergleich nehmen/ })).toHaveCount(0);
});

test('Marktanalyse: Land wählen, sortieren, zur Region springen', async ({ page }) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt');
  await page.getByRole('link', { name: 'Marktanalyse' }).click();
  const tabelle = page.getByRole('table', { name: /^Regionen im Vergleich/ });
  await expect(tabelle.getByRole('row')).toHaveCount(26);
  await page.getByRole('button', { name: 'Weitere 25 anzeigen' }).click();
  await page.getByRole('button', { name: 'Restliche 10 anzeigen' }).click();
  await expect(tabelle.getByRole('row')).toHaveCount(61);
  await page.getByLabel('Bundesland').selectOption('BY');
  await expect(tabelle.getByRole('row')).toHaveCount(5);
  await tabelle.getByRole('button', { name: 'Preis je m²' }).click();
  await expect(tabelle.getByRole('columnheader', { name: 'Preis je m²' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await expect(tabelle.getByRole('row').last()).toContainText('München');
  await axePruefen(page, 'Marktanalyse');
  await tabelle.getByRole('link', { name: 'München' }).click();
  await expect(page.getByText('Aktiv: München')).toBeVisible();
});

test('Marktanalyse nach drei Jahren: Verlauf einer Region als Diagramm und Tabelle, Trend je Region', async ({
  page,
}) => {
  const welt = weltDerApp();
  let s = neuerStand({ profilId: 'S1', seed: SEED_A, welt });
  for (let i = 0; i < 37; i++) s = monatsSchritt(s, welt);
  await legeStandAb(page, verpacke(s).envelope);
  await page.goto('./#/spiel/aktuell/markt/analyse?sort=trend');
  const verlauf = page.getByRole('region', { name: 'Wie sich Preise und Mieten entwickeln' });
  await expect(verlauf.getByText(/^Kaufpreise in .* sind in den letzten 12\sMonaten/)).toBeVisible();
  await expect(verlauf.getByRole('img', { name: /^Veränderung von Kaufpreis und Miete/ })).toBeVisible();
  const spalte = page.getByRole('columnheader', { name: 'Preistrend' });
  await expect(spalte).toHaveAttribute('aria-sort', 'descending');
  await verlauf.getByLabel('Region').selectOption({ label: 'München' });
  await expect(verlauf.getByText(/^Kaufpreise in München/)).toBeVisible();
  await verlauf.getByRole('slider').press('End');
  await axePruefen(page, 'Marktanalyse mit Verlauf');
  await verlauf.getByRole('button', { name: 'Als Tabelle anzeigen' }).click();
  await expect(verlauf.getByRole('table', { name: /in München$/ }).getByRole('row')).not.toHaveCount(0);
  await axePruefen(page, 'Marktanalyse mit Verlauf als Tabelle');
});

test('Suchauftrag: im Markt speichern, Treffer in der Post, löschen und rückgängig', async ({ page }) => {
  await start(page);
  await page.goto('./#/spiel/aktuell/markt?region=R03&art=ETW');
  await page.getByRole('button', { name: 'Als Suchauftrag speichern' }).click();
  await page.getByRole('link', { name: 'Suchaufträge ansehen' }).click();
  await expect(page.getByRole('heading', { name: 'Eigentumswohnungen in Hannover' })).toBeVisible();
  await axePruefen(page, 'Suchaufträge mit Auftrag');
  await naechsterMonat(page);
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/post');
  await page
    .getByRole('link', { name: /Treffer: Eigentumswohnungen in Hannover/ })
    .first()
    .click();

  await expect(page.getByRole('list', { name: 'Treffer' }).getByRole('link').first()).toBeVisible();
  await page.getByRole('link', { name: 'Suchaufträge verwalten' }).click();
  await page.getByRole('button', { name: /^Löschen/ }).click();
  await expect(page.getByText('Noch kein Suchauftrag')).toBeVisible();
  await page
    .getByRole('button', { name: /^Rückgängig/ })
    .last()
    .click();
  await expect(page.getByRole('heading', { name: 'Eigentumswohnungen in Hannover' })).toBeVisible();
});
