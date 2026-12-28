import { expect, type Page, test } from '@playwright/test';
import {
  axePruefen,
  bucheSchritt,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  normal,
  SEED_A,
  setzeSeed,
  setzeThema,
} from './hilfen.ts';

/** Unterlagen selbst lesen (Sprint Z25): anfordern, lesen, anstreichen, abschließen, damit verhandeln. */
/** Wohnung mit einer vertagten Maßnahme im Protokoll; die Unterlagen kommen nach einem Monat. */
const WOHNUNG = './#/spiel/aktuell/markt/A-R02-320-3';

async function zumStapel(page: Page): Promise<void> {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto(WOHNUNG);
  await bucheSchritt(page, 'Unterlagen anfordern');
  await naechsterMonat(page);
}

const ueberlauf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const massnahme = (page: Page) => page.locator('[data-stelle="PROTOKOLL.MASSNAHME"]');

/** Öffnet ein Dokument. Am Handy liegt der Stapel auf einer eigenen Ansicht. */
async function oeffne(page: Page, name: RegExp): Promise<void> {
  const zurueck = page.getByRole('button', { name: 'Zurück zum Stapel' });
  if (await zurueck.isVisible()) await zurueck.click();
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { level: 2, name })).toBeFocused();
}

test('Post meldet die Unterlagen; lesen, anstreichen, neu laden, abschließen, Beleg im Exposé und im Gebot', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await zumStapel(page);
  await page.goto('./#/spiel/aktuell/post');
  await page.getByRole('link', { name: /Die Unterlagen sind da/ }).click();
  await page.getByRole('link', { name: 'Zu den Unterlagen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Unterlagen, Eigentumswohnung/ })).toBeVisible();

  await oeffne(page, /^Protokoll der Eigentümerversammlung/);
  await massnahme(page).getByRole('button').click();
  await expect(massnahme(page)).toContainText('angestrichen');
  // Vor dem Abschluss verrät die Seite nicht, ob die Stelle zählt.
  await expect(page.locator('main')).not.toContainText(/Wichtig\.|Harmlos\.|Mögliche Sonderumlage/);
  await expect(page.locator('main')).not.toContainText(/[–—]| · /);
  await neuLaden(page);
  await expect(massnahme(page)).toContainText('angestrichen');

  await oeffne(page, /^Wirtschaftsplan/);
  await page.locator('[data-stelle]').first().getByRole('button').click();
  expect(await ueberlauf(page)).toBe(0);

  const zurueck = page.getByRole('button', { name: 'Zurück zum Stapel' });
  if (await zurueck.isVisible()) await zurueck.click();
  await page.getByRole('button', { name: 'Stapel abschließen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Stapel abschließen' }).click();
  await expect(page.getByRole('heading', { name: 'Was deine Anstriche wert sind' })).toBeVisible();
  await expect(page.locator('main')).toContainText('Mögliche Sonderumlage für dich');
  await expect(page.locator('main')).toContainText(
    'siehst du hier nach dem Kauf oder wenn das Angebot weg ist',
  );

  await page.goto(WOHNUNG);
  await expect(page.locator('tr[data-merkmal="WEG"]')).toHaveAttribute('data-stand', 'geprueft');
  await expect(page.locator('tr[data-merkmal="GRUNDBUCH"]')).toContainText('nicht geöffnet');
  await expect(page.locator('main')).toContainText('Protokoll, Tagesordnungspunkt');
  await page.getByRole('button', { name: 'Kauf starten' }).click();
  await page.getByRole('button', { name: 'Gebot abgeben' }).click();
  expect(normal((await page.getByRole('dialog').textContent()) ?? '')).toMatch(
    /Dein Beleg: Protokoll, Tagesordnungspunkt \d/,
  );
});

test('nicht geöffnet: Einen Monat später hat die Checkliste den Stapel abgearbeitet, ohne das Hausgeld', async ({
  page,
}) => {
  await zumStapel(page);
  await expect(page.getByRole('heading', { name: 'Die Unterlagen sind da' })).toBeVisible();
  await naechsterMonat(page);
  await expect(page.getByText(/^Deine Checkliste ist sie durchgegangen/)).toBeVisible();
  await expect(page.locator('tr[data-merkmal="WEG"]')).toHaveAttribute('data-stand', 'geprueft');
  await expect(page.locator('tr[data-merkmal="HAUSGELD"]')).toContainText('nur, wer selbst liest');
});

test('Handy mit 320 px: Stapel und jedes Dokument passen in die Breite', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'schmale Breite nur im Handy-Projekt');
  test.setTimeout(90_000);
  await zumStapel(page);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await ueberlauf(page)).toBe(0);
  await page.goto(`${WOHNUNG}/unterlagen`);
  await expect(page.getByRole('heading', { name: 'Der Stapel' })).toBeVisible();
  const namen = [
    /^Anschreiben/,
    /^Protokoll der Eigentümerversammlung/,
    /^Wirtschaftsplan/,
    /^Mietvertrag/,
    /^Grundbuch/,
    /^Energieausweis/,
  ];
  for (const name of namen) {
    await oeffne(page, name);
    expect(await ueberlauf(page), String(name)).toBe(0);
  }
});

test('nur mit der Tastatur: öffnen, anstreichen, abschließen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Tastatur am Desktop');
  await zumStapel(page);
  await page.goto(`${WOHNUNG}/unterlagen`);
  await page.getByRole('button', { name: /^Protokoll der Eigentümerversammlung/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: /^Protokoll/ })).toBeFocused();
  // Der nächste Halt ist die erste Stelle im Blatt.
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-stelle]').first().getByRole('button')).toBeFocused();
  await massnahme(page).getByRole('button').focus();
  await page.keyboard.press('Space');
  await expect(massnahme(page).getByRole('button', { name: /Anstrich entfernen$/ })).toBeFocused();
  await page.getByRole('button', { name: 'Stapel abschließen' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'Stapel abschließen' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Was deine Anstriche wert sind' })).toBeVisible();
});

for (const thema of ['hell', 'dunkel', 'kontrast'] as const)
  test(`axe: Unterlagen offen und abgeschlossen, Thema ${thema}`, async ({ page }) => {
    test.setTimeout(90_000);
    await setzeThema(page, thema);
    await zumStapel(page);
    await axePruefen(page, 'Exposé mit Stapel');
    await page.goto(`${WOHNUNG}/unterlagen`);
    await oeffne(page, /^Protokoll der Eigentümerversammlung/);
    await massnahme(page).getByRole('button').click();
    await axePruefen(page, `Protokoll offen, ${thema}`);
    const zurueck = page.getByRole('button', { name: 'Zurück zum Stapel' });
    if (await zurueck.isVisible()) await zurueck.click();
    await page.getByRole('button', { name: 'Stapel abschließen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Stapel abschließen' }).click();
    await axePruefen(page, `Bilanz, ${thema}`);
    await oeffne(page, /^Protokoll der Eigentümerversammlung/);
    await axePruefen(page, `Protokoll mit Auflösung, ${thema}`);
  });
