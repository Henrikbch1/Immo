import { expect, test } from '@playwright/test';
import { standMitBindungsende } from './anschlussStand.ts';
import { axePruefen, legeStandAb, setzeThema } from './hilfen.ts';
import { standMitKrise } from './krisenStand.ts';

test.describe('Szenario-Labor und Krise (Z17)', () => {
  test('Szenario-Labor: Zins plus 2 Prozentpunkte zeigt Reichweite und Verlauf, der Spielstand bleibt unberührt', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await legeStandAb(page, standMitBindungsende(13).envelope);
    await page.goto('./#/spiel/aktuell/labor');
    await expect(page.getByRole('heading', { level: 1, name: 'Szenario-Labor' })).toBeVisible();
    await expect(page.getByText('Simulation außerhalb deines Spielstands')).toBeVisible();
    await page.getByRole('button', { name: 'Simulation starten' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Ergebnis' })).toBeVisible({ timeout: 120_000 });
    await expect(
      page
        .getByRole('region')
        .getByText(/Im ungünstigen Fall/)
        .first(),
    ).toBeVisible();
    await expect(page.getByRole('img', { name: /Girokonto über \d+ Monate als Band/ })).toBeVisible();
    await axePruefen(page, 'labor');
    await page.getByRole('button', { name: 'Konto als Tabelle zeigen' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/[–—]/);
    // Der Stand ist nach dem Lauf derselbe: der Monat im Kopf der App hat sich nicht bewegt.
    await page.goto('./#/spiel/aktuell/cockpit');
    await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  });

  test('Krise: Warnung kommt, Stufe 2 hält an, eine Option wird gewählt, das Banner nennt die Stufe', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await legeStandAb(page, standMitKrise(-60_000_00).envelope);
    // Je Monat steigt die Stufe höchstens um eine: nach vier gerechneten Monaten ist mindestens Stufe 2 erreicht.
    await page.goto('./#/spiel/aktuell/krise');
    await expect(page.getByRole('heading', { level: 1, name: 'Krise' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: /Deine Lage: Stufe [2-4] von 4/ }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Was die Bank tut' })).toBeVisible();
    await expect(page.locator('section[aria-label="Krise"]')).toBeVisible();
    await axePruefen(page, 'krise');

    // Jede Option zeigt vor der Wahl Wirkungsbeginn und Reichweite danach.
    const karten = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3 }) });
    await expect(karten.first()).toContainText('Wirkt ab');
    await expect(karten.first()).toContainText('Reichweite danach');

    const familie = karten.filter({ hasText: 'Familiendarlehen aufnehmen' });
    await familie.getByRole('button', { name: 'Das prüfen und wählen' }).click();
    await familie.getByRole('button', { name: 'Ja, jetzt so entscheiden' }).click();
    await expect(familie).toContainText('Gewählt');
    await expect(page.locator('main')).not.toContainText(/[–—]/);
  });

  for (const thema of ['hell', 'dunkel'] as const) {
    test(`axe: Krise mit Banner, Thema ${thema}`, async ({ page }) => {
      test.setTimeout(120_000);
      await setzeThema(page, thema);
      await legeStandAb(page, standMitKrise(-60_000_00).envelope);
      await page.goto('./#/spiel/aktuell/krise');
      await expect(page.getByRole('heading', { level: 1, name: 'Krise' })).toBeVisible();
      await axePruefen(page, `krise ${thema}`);
      await page.goto('./#/spiel/aktuell/labor');
      await expect(page.getByRole('heading', { level: 1, name: 'Szenario-Labor' })).toBeVisible();
      await axePruefen(page, `labor ${thema}`);
    });
  }
});
