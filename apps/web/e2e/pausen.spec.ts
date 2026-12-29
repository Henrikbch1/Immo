import { expect, test } from '@playwright/test';
import { standMitMieter } from './bestandStand.ts';
import { axePruefen, legeStandAb, naechsterMonat } from './hilfen.ts';

/** Rund um Pausen (Z26 T6): „Wo du warst“ nach mehreren Stunden, weg mit der ersten Handlung, abschaltbar. */
test('Nach einer Pause sagt das Cockpit, wo du warst', async ({ page }) => {
  const stand = standMitMieter().envelope;
  await legeStandAb(page, { ...stand, gespeichertAm: '2026-01-05T18:00:00.000Z' });
  await page.goto('./#/spiel/aktuell/cockpit');
  const bereich = page.getByRole('region', { name: 'Wo du warst' });
  await expect(bereich).toContainText('5. Januar');
  await expect(bereich.getByRole('listitem')).toHaveCount(2);
  await axePruefen(page, 'Cockpit nach einer Pause');

  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/cockpit');
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(bereich).toHaveCount(0);
});

test('Der Rückblick nach einer Pause lässt sich abschalten', async ({ page }) => {
  await legeStandAb(page, { ...standMitMieter().envelope, gespeichertAm: '2026-01-05T18:00:00.000Z' });
  await page.goto('./#/einstellungen');
  await page.getByRole('checkbox', { name: /wo du warst/ }).uncheck();
  await page.goto('./#/spiel/aktuell/cockpit');
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Wo du warst' })).toHaveCount(0);
});
