import { expect, type Page, test } from '@playwright/test';
import { standMitSchaeden } from './bestandStand.ts';
import { legeStandAb, neuesSpiel } from './hilfen.ts';

/** Schmale Bildschirme (Nachtlauf 22.12.2026, B-08, B-09, B-11, B-15): nichts läuft über, nichts liegt übereinander. */
const ueberlauf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.skip(({ isMobile }) => !isMobile, 'Die Breite setzt der Test selbst.');

for (const breite of [320, 360]) {
  test(`Monatsbericht und Datenquellen passen in ${breite} px`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: 740 });
    await legeStandAb(page, standMitSchaeden().envelope);
    await page.goto('./#/spiel/aktuell/bericht');
    await expect(
      page.getByRole('table', { name: 'Veränderte Kennzahlen gegenüber dem Vormonat' }),
    ).toBeVisible();
    expect(await ueberlauf(page)).toBe(0);
    await page.getByRole('button', { name: 'Tabelle' }).click();
    expect(await ueberlauf(page)).toBe(0);

    await page.goto('./#/quellen');
    await expect(page.getByRole('heading', { level: 1, name: /Datenquellen/ })).toBeVisible();
    expect(await ueberlauf(page)).toBe(0);
  });

  test(`Angebotskarte bei ${breite} px: „Merken“ liegt auf keinem Text`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: 740 });
    await neuesSpiel(page);
    await page.goto('./#/spiel/aktuell/markt');
    await expect(page.getByRole('list', { name: 'Angebote' }).getByRole('listitem').first()).toBeVisible();
    const treffer = await page.evaluate(() => {
      const funde: string[] = [];
      for (const li of document.querySelectorAll('ul[aria-label="Angebote"] > li')) {
        const knopf = li.querySelector('button')?.getBoundingClientRect();
        const link = li.querySelector('a');
        if (!knopf || !link) continue;
        const lauf = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
        while (lauf.nextNode()) {
          const bereich = document.createRange();
          bereich.selectNodeContents(lauf.currentNode);
          for (const r of bereich.getClientRects())
            if (r.right > knopf.left && r.left < knopf.right && r.bottom > knopf.top && r.top < knopf.bottom)
              funde.push(lauf.currentNode.textContent ?? '');
        }
      }
      return funde;
    });
    expect(treffer).toEqual([]);
  });
}

test('Post: jede Nachricht hat auf dem Handy eine h1, auch eine unbekannte', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/post/N999');
  await expect(page.getByText('Diese Nachricht gibt es in deinem Spiel nicht.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Posteingang' })).toHaveCount(1);
});
