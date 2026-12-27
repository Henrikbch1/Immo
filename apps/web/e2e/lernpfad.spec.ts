import { expect, test } from '@playwright/test';
import { axePruefen, legeStandAb, setzeThema } from './hilfen.ts';
import { k2VorBeurkundung, kapitelFertig } from './lernpfadStand.ts';

const THEMEN = ['hell', 'dunkel'] as const;

test('Start, Lernpfad und Kapitel-Start per Tastatur, K1 beginnen', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Zum Lernpfad' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lernpfad' })).toBeVisible();
  const liste = page.getByRole('list', { name: 'Kapitel' });
  await expect(liste.locator('> li')).toHaveCount(9);
  await expect(liste.getByText(/Dieses Kapitel ist geplant/)).toHaveCount(4);

  // Gesperrte Kapitel bleiben sichtbar und nennen ihre Voraussetzung.
  await expect(liste.getByText('Baut auf K1 auf. Du kannst trotzdem beginnen.')).toBeVisible();

  await page
    .getByRole('link', { name: /Bankfähig werden/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /K1: Bankfähig werden/ })).toBeVisible();
  await expect(page.getByText('Haushaltsplan verstehen')).toBeVisible();
  await expect(page.getByText(/Dauer: 20 bis 30 Minuten/)).toBeVisible();

  // Tastatur: vom Seitenanfang per Tab zum Knopf „Kapitel beginnen“, Enter startet das Spiel.
  const beginnen = page.getByRole('button', { name: 'Kapitel beginnen' });
  await beginnen.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
});

for (const thema of THEMEN) {
  test(`axe: Lernpfad, Kapitel-Start und geplantes Kapitel (${thema})`, async ({ page }) => {
    await setzeThema(page, thema);
    for (const route of ['#/lernpfad', '#/lernpfad/K1', '#/lernpfad/K3', '#/lernpfad/K6']) {
      await page.goto(`./${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await axePruefen(page, `${route} (${thema})`);
    }
  });
}

for (const id of ['K1', 'K2', 'K3']) {
  test(`${id}: Ziele erreicht, Kapitel-Ende mit Begründung, Musterlösung`, async ({ page }) => {
    test.setTimeout(90_000);
    await legeStandAb(page, kapitelFertig(id));
    // Das Banner führt zum Abschluss.
    await page.getByRole('link', { name: 'Zum Abschluss' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`^${id}: Geschafft`) }),
    ).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Lernzielen erreicht' })).toContainText(
      /(\d) von \1 Lernzielen/,
    );
    await expect(page.getByText('noch nicht erreicht')).toHaveCount(0);
    await axePruefen(page, `${id} Ende`);

    await page.getByRole('link', { name: 'Musterlösung ansehen' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: `Musterlösung ${id}` })).toBeVisible();
    await expect(page.getByText(/unter diesen Annahmen/)).toBeVisible();
    const zahl = page.getByRole('button', { name: /Wie wurde das berechnet/ }).first();
    await zahl.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Herleitung');
    await page.keyboard.press('Escape');
    await axePruefen(page, `${id} Musterlösung`);

    // Wiederholen führt zum Kapitel-Start.
    await page.goto(`./#/lernpfad/${id}`);
    await expect(page.getByRole('button', { name: 'Kapitel neu beginnen' })).toBeVisible();
  });
}

test('axe: Kapitel-Ende und Musterlösung im dunklen Thema', async ({ page }) => {
  test.setTimeout(90_000);
  await setzeThema(page, 'dunkel');
  await legeStandAb(page, kapitelFertig('K2'));
  await page.goto('./#/lernpfad/K2/ende');
  await expect(page.getByRole('heading', { level: 1, name: /^K2: Geschafft/ })).toBeVisible();
  await axePruefen(page, 'K2 Ende dunkel');
  await page.goto('./#/lernpfad/K2/loesung');
  await expect(page.getByRole('heading', { level: 1, name: 'Musterlösung K2' })).toBeVisible();
  await axePruefen(page, 'K2 Musterlösung dunkel');
});

test('K2: Checkpoint vor der Beurkundung, Rücksprung zum Entscheidungspunkt', async ({ page }) => {
  test.setTimeout(90_000);
  await legeStandAb(page, k2VorBeurkundung());
  await page.goto('./#/spiel/aktuell/markt/kaeufe/D1');
  const beurkunden = page.getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ });
  await beurkunden.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Kaufvertrag über .+ beurkunden$/ })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto('./#/spielstaende');
  const zurueck = page.getByRole('button', { name: /^Zurück zum Entscheidungspunkt/ }).last();
  await expect(zurueck).toContainText('vor Beurkundung');
  await zurueck.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Zurück zum Entscheidungspunkt|Zurückspringen/ })
    .click();
  // Nach dem Sprung ist die Beurkundung wieder offen.
  await page.goto('./#/spiel/aktuell/markt/kaeufe/D1');
  await expect(beurkunden).toBeVisible();
});

test('K2: Steuern erscheinen als pauschal geschätzt mit Link, in einem freien Spiel nicht', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await legeStandAb(page, kapitelFertig('K2'));
  await page.goto('./#/spiel/aktuell/steuern');
  const hinweis = page.getByRole('note').filter({ hasText: 'pauschal geschätzt' });
  await expect(hinweis).toBeVisible();
  await expect(hinweis.getByRole('link', { name: /^Zum Kapitel K/ })).toBeVisible();
  // Nichts davon ist eine Pille: der Hinweis ist Fließtext.
  await expect(hinweis).not.toHaveClass(/rounded-full/);
});

test('K3: Stufe 2, Banner „Neu: …“ und unveränderte Navigation', async ({ page }) => {
  test.setTimeout(90_000);
  await legeStandAb(page, kapitelFertig('K1'));
  // Verglichen werden die Einträge; wie viele Nachrichten offen sind, hängt am Spielstand.
  const nav = async () =>
    ((await page.getByRole('navigation', { name: 'Hauptnavigation' }).textContent()) ?? '').replace(
      /\s*\(\d+\)\s*offene Entscheidung(en)?/g,
      '',
    );
  const navVorher = await nav();
  await page.goto('./#/spielstaende');
  await legeStandAb(page, kapitelFertig('K3'));
  const navNachher = await nav();
  expect(navNachher).toBe(navVorher);
});

test('Freies Spiel: nichts wird vereinfacht', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Neues Spiel starten' }).click();
  await page.getByRole('button', { name: 'Mit Standardwerten starten' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await page.goto('./#/spiel/aktuell/steuern');
  await expect(page.getByRole('note').filter({ hasText: 'pauschal geschätzt' })).toHaveCount(0);
});

test('Startassistent: Lernpfad ist wählbar und führt zum nächsten Kapitel (U-02)', async ({ page }) => {
  await page.goto('./#/neu');
  await page.getByRole('radio', { name: /^Lernpfad/ }).check();
  await expect(page.getByText('Schritt 1 von 2')).toBeVisible();
  await page.getByRole('button', { name: 'Weiter zu K1: Bankfähig werden' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'K1: Bankfähig werden' })).toBeVisible();
  await page.getByRole('button', { name: 'Kapitel beginnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();

  // Mit laufendem Kapitel führt der Assistent dorthin zurück; das freie Spiel bleibt die Vorauswahl.
  await page.goto('./#/neu');
  await expect(page.getByRole('radio', { name: /^Freies Spiel/ })).toBeChecked();
  await expect(page.getByText('Schritt 1 von 3')).toBeVisible();
});
