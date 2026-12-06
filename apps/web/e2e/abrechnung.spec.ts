import { jahrVon } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { standVorJahreswechsel } from './bestandStand.ts';
import { legeStandAb, naechsterMonat } from './hilfen.ts';

test('Abrechnungsjahr: erstellen, versenden, Mieter reagiert; Kalender; Versammlung und Sonderumlage', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { stand, envelope } = standVorJahreswechsel();
  const jahr = jahrVon(stand.uhr.monat);
  await legeStandAb(page, envelope);

  // Kalender vor dem Jahreswechsel: Versammlung und Sperrfristen stehen drin.
  await page.goto('./#/spiel/aktuell/kalender');
  await expect(page.getByRole('heading', { level: 1, name: 'Demnächst' })).toBeVisible();
  await expect(page.getByText('Eigentümerversammlung', { exact: true }).first()).toBeVisible();

  // Jahreswechsel: Aufgabe zur Abrechnung des Vorjahres.
  await naechsterMonat(page);
  await page.goto(`./#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Nebenkostenabrechnung ${jahr}` })).toBeVisible();
  await page.getByRole('button', { name: `Abrechnung ${jahr} erstellen` }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /^Posten prüfen/ }).check();
  await dialog.getByRole('button', { name: 'Geprüfte Abrechnung erstellen' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('status').filter({ hasText: new RegExp(`^Abrechnung ${jahr} erstellt`) }),
  ).toBeVisible();

  // Der Kalender kennt die Frist der Abrechnung, solange sie nicht beim Mieter ist.
  await page.goto('./#/spiel/aktuell/kalender');
  await expect(page.getByText(`Abrechnung ${jahr} muss beim Mieter sein`).first()).toBeVisible();
  await page.goto(`./#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`);

  // Versenden: vorgemerkt, im Monatswechsel raus, im Folgemonat beim Mieter.
  await page.getByRole('button', { name: `Abrechnung ${jahr} an den Mieter schicken` }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Versand vorgemerkt/ })).toBeVisible();
  await naechsterMonat(page);
  await page.goto(`./#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`);
  await expect(page.getByRole('button', { name: `Abrechnung ${jahr} an den Mieter schicken` })).toHaveCount(
    0,
  );

  // Danach darfst du die Vorauszahlung anpassen; sie gilt ab dem Folgemonat.
  const anpassen = page.getByRole('button', { name: /^Vorauszahlung auf .* anpassen$/ });
  if (await anpassen.count()) {
    await anpassen.click();
    await expect(
      page.getByRole('status').filter({ hasText: /^Vorauszahlung auf .* angepasst/ }),
    ).toBeVisible();
  }

  // Versammlung: Antrag zur Sonderumlage, Stimme abgeben.
  await page.goto('./#/spiel/aktuell/bestand/O1/weg');
  await expect(page.getByRole('heading', { level: 1, name: 'Eigentümergemeinschaft' })).toBeVisible();
  await page.getByRole('button', { name: 'Abstimmen' }).click();
  await dialog.getByRole('radio', { name: /^Dafür stimmen/ }).check();
  await dialog.getByRole('button', { name: /^Dafür stimmen/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /^Deine Stimme ist abgegeben/ })).toBeVisible();
  await expect(page.getByText(/^Deine Stimme: /)).toBeVisible();

  // Versammlung im Februar: Ergebnis erst jetzt.
  await naechsterMonat(page);
  await page.goto('./#/spiel/aktuell/bestand/O1/weg');
  await expect(page.getByRole('heading', { level: 1, name: 'Eigentümergemeinschaft' })).toBeVisible();
  await expect(page.getByText(/Sonderumlage/).first()).toBeVisible();

  // Die Sonderumlage der WEG gehört nicht in die Nebenkostenabrechnung des Mieters.
  await page.goto(`./#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`);
  await expect(page.getByRole('heading', { level: 1, name: `Nebenkostenabrechnung ${jahr}` })).toBeVisible();
  await expect(page.getByText('Sonderumlage')).toHaveCount(0);
});

test('Schmales Handy (320 px): Abrechnung und Eigentümergemeinschaft scrollen nicht seitwärts', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { stand, envelope } = standVorJahreswechsel();
  const jahr = jahrVon(stand.uhr.monat);
  await page.setViewportSize({ width: 320, height: 640 });
  await legeStandAb(page, envelope);
  await naechsterMonat(page);
  for (const [route, h1] of [
    [`./#/spiel/aktuell/bestand/O1/abrechnung/${jahr}`, `Nebenkostenabrechnung ${jahr}`],
    ['./#/spiel/aktuell/bestand/O1/weg', 'Eigentümergemeinschaft'],
    ['./#/spiel/aktuell/kalender', 'Demnächst'],
  ] as const) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    const breiter = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(breiter, route).toBe(false);
  }
});
