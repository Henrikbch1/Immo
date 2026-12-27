import { expect, type Page, test } from '@playwright/test';
import {
  axePruefen,
  bucheSchritt,
  naechsterMonat,
  neuesSpiel,
  neuLaden,
  SEED_KAUF_S1,
  setzeSeed,
  setzeThema,
} from './hilfen.ts';

/** Rundgang (Sprint ZR): Termin buchen, selbst durchgehen, anstreichen, beenden. */
async function zumTermin(page: Page, art: 'ETW' | 'MFH' = 'ETW'): Promise<string> {
  await setzeSeed(page, SEED_KAUF_S1);
  await neuesSpiel(page);
  await page.goto(`./#/spiel/aktuell/markt?region=R01&sort=preis${art === 'MFH' ? '&art=MFH' : ''}`);
  await page.getByRole('list', { name: 'Angebote' }).getByRole('link').first().click();
  await bucheSchritt(page, 'Besichtigung buchen');
  await expect(page.getByText(/^Termin gebucht für/)).toBeVisible();
  const adresse = page.url();
  await naechsterMonat(page);
  return adresse;
}

const ueberlauf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Klickt alle Knöpfe mit diesem Namen, bis keiner mehr da ist. */
async function alle(page: Page, name: RegExp): Promise<void> {
  const knoepfe = page.getByRole('button', { name });
  for (let n = await knoepfe.count(); n > 0; n--) {
    await knoepfe.first().click();
    await expect(knoepfe).toHaveCount(n - 1);
  }
}

test('Post meldet den Termin; alle 14 Stellen ansehen, anstreichen, neu laden, beenden', async ({ page }) => {
  test.setTimeout(120_000);
  const adresse = await zumTermin(page);
  await page.goto('./#/spiel/aktuell/post');
  await page.getByRole('link', { name: /Dein Termin ist diesen Monat/ }).click();
  await page.getByRole('link', { name: 'Zur Besichtigung' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /^Besichtigung, Eigentumswohnung/ }),
  ).toBeVisible();
  await expect(page.getByText('0 von 14 Stellen angesehen', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /^In der Wohnung/ }).click();
  await page.getByRole('button', { name: 'Sicherungskasten ansehen' }).click();
  await expect(page.getByText('1 von 14 Stellen angesehen', { exact: true })).toBeVisible();
  // Der Knopf ist weg, der Fokus bleibt auf der Stelle.
  await expect(page.getByRole('heading', { level: 3, name: /^Sicherungskasten/ })).toBeFocused();
  // Ungesehene Stellen verraten nichts.
  await expect(page.locator('li[data-stelle="BAD"]')).toHaveText('BadAnsehen');

  for (const station of [/^Draußen/, /^Im Haus/, /^In der Wohnung/]) {
    await page.getByRole('button', { name: station }).click();
    await alle(page, / ansehen$/);
    await alle(page, /: genauer hinsehen$/);
    await alle(page, /: anstreichen$/);
  }
  await expect(page.getByText('14 von 14 Stellen angesehen', { exact: true })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/[–—]| · /);
  const vorher = await page.locator('main li[data-stelle]').allTextContents();
  await neuLaden(page);
  await page.getByRole('button', { name: /^In der Wohnung/ }).click();
  await expect(page.locator('main li[data-stelle]')).toHaveText(vorher);
  expect(await ueberlauf(page)).toBe(0);

  await page.getByRole('button', { name: 'Rundgang beenden' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Deine Besichtigung/ })).toBeFocused();
  await page.goto(adresse);
  await expect(page.getByText('Besichtigt, alle Stellen angesehen.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('nicht angesehen');
});

test('früh beendet: Der Mentor fragt nach, der Rest bleibt „nicht angesehen“', async ({ page }) => {
  test.setTimeout(90_000);
  const adresse = await zumTermin(page);
  await page.goto(`${adresse}/besichtigung`);
  await expect(page.getByText('0 von 14 Stellen angesehen', { exact: true })).toBeVisible();
  await alle(page, / ansehen$/);
  await page.getByRole('button', { name: 'Rundgang beenden' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Noch nicht angesehen');
  await expect(dialog).toContainText('Keller');
  await dialog.getByRole('button', { name: 'Rundgang beenden' }).click();
  await page.goto(adresse);
  await expect(page.getByText('Besichtigt, 11 Stellen nicht angesehen.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('kein Verdacht');
  await expect(page.locator('tr[data-merkmal="FEUCHTE"]')).toContainText('nicht alles angesehen');
});

test('Mehrfamilienhaus: Dach auf der Hausansicht antippen, der Text steht in der Liste', async ({ page }) => {
  test.setTimeout(90_000);
  const adresse = await zumTermin(page, 'MFH');
  await page.goto(`${adresse}/besichtigung`);
  const marke = page.locator('g[data-stelle="DACH"]');
  await expect(marke).toHaveAttribute('data-stand', 'OFFEN');
  const b = await marke.boundingBox();
  if (!b) throw new Error('keine Marke');
  expect(b.width).toBeGreaterThanOrEqual(43.5);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect(marke).toHaveAttribute('data-stand', 'GESEHEN');
  await expect(page.getByRole('heading', { level: 3, name: /^Dach/ })).toBeFocused();
  expect(await ueberlauf(page)).toBe(0);
});

test('nur mit der Tastatur: ansehen, weiter zur nächsten Station, beenden', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Tastatur am Desktop');
  test.setTimeout(90_000);
  const adresse = await zumTermin(page);
  await page.goto(`${adresse}/besichtigung`);
  await page.getByRole('button', { name: 'Dach ansehen' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 3, name: /^Dach/ })).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'Dach:' })).toContainText('1 von 14');
  await page.getByRole('button', { name: 'Weiter ins Haus' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Im Haus' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Keller ansehen' })).toBeFocused();
});

for (const thema of ['hell', 'dunkel', 'kontrast'] as const)
  test(`axe: Rundgang offen und beendet, Thema ${thema}`, async ({ page }) => {
    test.setTimeout(90_000);
    await setzeThema(page, thema);
    const adresse = await zumTermin(page);
    await page.goto(adresse);
    await expect(page.getByRole('link', { name: 'Rundgang beginnen' })).toBeVisible();
    await axePruefen(page, 'Exposé mit Termin');
    await page.goto(`${adresse}/besichtigung`);
    await page.getByRole('button', { name: /^In der Wohnung/ }).click();
    await alle(page, / ansehen$/);
    await alle(page, /: anstreichen$/);
    await axePruefen(page, `Rundgang offen, ${thema}`);
    await page.getByRole('button', { name: 'Rundgang beenden' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Rundgang beenden' }).click();
    await axePruefen(page, `Rundgang beendet, ${thema}`);
  });
