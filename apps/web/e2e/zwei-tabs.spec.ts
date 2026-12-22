import { expect, type Page, test } from '@playwright/test';
import { naechsterMonat, neuesSpiel } from './hilfen.ts';

/**
 * Zwei Tabs, ein Autosave-Slot (B-04): Kein Tab überschreibt den Stand des anderen, ohne dass du es entscheidest.
 * `ohneAbgleich` schaltet den Abgleich zwischen Tabs aus (alter Browser, Nachricht noch unterwegs); dann muss die
 * Prüfung beim Speichern greifen.
 */
const cockpit = './#/spiel/aktuell/cockpit';
const inhalt = (p: Page) => p.getByRole('main');

async function ohneAbgleich(p: Page): Promise<void> {
  await p.addInitScript(() => {
    // @ts-expect-error Für den Test gibt es den Kanal nicht.
    delete globalThis.BroadcastChannel;
    const horche = document.addEventListener.bind(document);
    document.addEventListener = ((typ: string, ...rest: unknown[]) =>
      typ === 'visibilitychange' ? undefined : horche(typ as 'click', ...(rest as [never]))) as never;
  });
}

test('Zwei Tabs: Tab B folgt dem Stand aus Tab A und spielt von dort weiter', async ({ page, context }) => {
  await neuesSpiel(page);
  const b = await context.newPage();
  await b.goto(cockpit);
  await expect(inhalt(b)).toContainText('November 2026');
  for (let i = 0; i < 4; i++) await naechsterMonat(page);
  await expect(inhalt(page)).toContainText('März 2027');
  await expect(inhalt(b)).toContainText('März 2027');
  await expect(b.getByText(/In einem anderen Tab ging es weiter/).first()).toBeVisible();
  await naechsterMonat(b);
  await expect(inhalt(b)).toContainText('April 2027');
  await b.waitForTimeout(300);
  await page.reload();
  await expect(inhalt(page)).toContainText('April 2027');
});

for (const wahl of ['ANDERER', 'DIESER'] as const)
  test(`Zwei Tabs ohne Abgleich: Konflikt wird gemeldet, beide Stände bleiben (${wahl})`, async ({
    page,
    context,
  }) => {
    await neuesSpiel(page);
    const b = await context.newPage();
    await ohneAbgleich(b);
    await b.goto(cockpit);
    await expect(inhalt(b)).toContainText('November 2026');
    for (let i = 0; i < 4; i++) await naechsterMonat(page);
    await expect(inhalt(page)).toContainText('März 2027');

    await b.getByRole('button', { name: /^Weiter zum nächsten Monat/ }).click();
    const dialog = b.getByRole('dialog', { name: 'In einem anderen Tab weitergespielt' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('März 2027');
    await expect(dialog).toContainText('Dezember 2026');

    // Bis zur Entscheidung bleibt der Stand aus Tab A der gespeicherte.
    const c = await context.newPage();
    await c.goto(cockpit);
    await expect(inhalt(c)).toContainText('März 2027');
    await c.close();

    await dialog
      .getByRole('button', {
        name: wahl === 'ANDERER' ? 'Stand März 2027 übernehmen' : 'Mit Dezember 2026 weiterspielen',
      })
      .click();
    await expect(dialog).toBeHidden();
    await expect(inhalt(b)).toContainText(wahl === 'ANDERER' ? 'März 2027' : 'Dezember 2026');
    await b.goto('./#/spielstaende');
    const liste = b.getByRole('list').filter({ hasText: 'Autosave' }).first();
    await expect(liste).toContainText(
      wahl === 'ANDERER' ? 'Aus dem zweiten Tab: Dezember 2026' : 'Aus dem anderen Tab: März 2027',
    );
    await b.reload();
    await b.goto(cockpit);
    await expect(inhalt(b)).toContainText(wahl === 'ANDERER' ? 'März 2027' : 'Dezember 2026');
  });
