import { expect, test } from '@playwright/test';
import { bucheSchritt, naechsterMonat, neuesSpiel, normal, SEED_A, SEED_B, setzeSeed } from './hilfen.ts';

test('Markt: Liste nach Monatswechsel, Filter in der URL, Link zum Exposé', async ({ page }) => {
  await neuesSpiel(page);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  for (let i = 0; i < 2; i++) {
    await weiter.click();
    await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  }
  await page.goto('./#/spiel/aktuell/markt?sort=preis');
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Angebote' }).getByRole('link').first()).toBeVisible();

  const filter = page.getByText('Filter und Sortierung');
  if (!(await page.getByLabel('Höchstpreis in Euro').isVisible())) await filter.click();
  await page.getByLabel('Höchstpreis in Euro').fill('1');
  await expect(page).toHaveURL(/preisMax=1/);
  await expect(page.getByText('Keine Angebote mit diesen Filtern')).toBeVisible();
  await page.getByRole('button', { name: 'Alle zurücksetzen' }).first().click();

  await page.getByRole('list', { name: 'Angebote' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Exposé' })).toBeVisible();
});

test('Exposé: Prüfschritt mit Folgenvorschau, Escape gibt den Fokus zurück, Rückkehr zur Karte im Markt', async ({
  page,
}) => {
  await neuesSpiel(page);
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  for (let i = 0; i < 2; i++) {
    await weiter.click();
    await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  }
  await page.goto('./#/spiel/aktuell/markt?sort=preis');
  const karte = page.getByRole('list', { name: 'Angebote' }).getByRole('link').nth(1);
  const id = await karte.getAttribute('data-angebot-id');
  await karte.click();
  await expect(page.getByRole('heading', { level: 1, name: /Exposé/ })).toBeVisible();

  const knopf = page.getByRole('button', { name: /Besichtigung buchen/ });
  await knopf.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/^Vorher und nachher, ab/)).toBeVisible();
  await expect(dialog.getByText(/Zeit: fertig/).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(knopf).toBeFocused();

  await knopf.click();
  await dialog.getByRole('button', { name: 'Besichtigung buchen' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Besichtigung gebucht' })).toBeVisible();

  await page.getByRole('link', { name: 'Zurück zum Markt' }).click();
  await expect(page).toHaveURL(/sort=preis/);
  await expect(page.locator(`a[data-angebot-id="${id}"]`)).toBeFocused();
});

test('Spielfluss: Link öffnet den Bremer Markt, Besichtigung und Unterlagen, Nachricht, geprüftes Exposé, Kalkulator vorbelegt', async ({
  page,
}) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);

  await page.goto('./#/spiel/aktuell/markt?region=R01');
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();
  const karten = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
  await expect(karten.first()).toContainText('Stadt Bremen');
  for (const text of await karten.allInnerTexts()) expect(text).toContain('Stadt Bremen');

  // Zurück-Taste des Browsers führt aus dem Exposé in den gefilterten Markt.
  const id = await karten.first().getAttribute('data-angebot-id');
  await karten.first().click();
  await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/region=R01/);
  await expect(page.getByRole('heading', { level: 1, name: 'Markt' })).toBeVisible();

  await page.locator(`a[data-angebot-id="${id}"]`).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Exposé/ })).toBeVisible();
  await expect(page.getByText('0 von 7 Merkmalen geprüft.')).toBeVisible();
  await bucheSchritt(page, 'Besichtigung buchen');
  await bucheSchritt(page, 'Unterlagen anfordern');

  await naechsterMonat(page);
  await expect(page.getByRole('heading', { name: 'Dein Termin ist diesen Monat' })).toBeVisible();
  // Mit diesem Seed kommen die Dokumente nach einem Monat. Zum nächsten Monatswechsel geht die Checkliste sie durch (Z25).
  await expect(page.getByText(/^Unterlagen erhalten\./)).toBeVisible();
  await expect(page.getByText('Bisher ist kein Mangel belegt.')).toHaveCount(0);
  // Ohne eigenen Rundgang arbeitet die Checkliste den Termin beim Monatswechsel ab (ZR).
  await naechsterMonat(page);
  await expect(page.getByText('Besichtigt, alle Stellen angesehen.')).toBeVisible();
  await expect(page.getByText(/^Unterlagen durchgegangen\./)).toBeVisible();

  await page.goto('./#/spiel/aktuell/post');
  await page
    .getByRole('link', { name: /Ergebnis deiner Besichtigung/ })
    .first()
    .click();
  await expect(
    page.getByText(/^Du hast die Wohnung mit .* laut Exposé nach deiner Checkliste besichtigt\.$/),
  ).toBeVisible();
  await page.goto('./#/spiel/aktuell/post');
  await page
    .getByRole('link', { name: /Deine Checkliste ist die Unterlagen durchgegangen/ })
    .first()
    .click();
  await expect(page.getByText(/^Wohnfläche laut Unterlagen \(Aufmaß nach WoFlV\)/)).toBeVisible();

  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  const wissen = page.getByRole('table', { name: 'Was du über die Wohnung weißt' });
  await expect(wissen.getByRole('row', { name: /^Wohnfläche/ })).toContainText('laut Aufmaß');
  await expect(wissen.getByRole('row', { name: /^Ist-Miete/ })).toContainText('laut Mietvertrag');
  await expect(wissen.getByRole('row', { name: /^Feuchte/ })).toContainText(
    /bei der Besichtigung (nichts aufgefallen|aufgefallen)|zwischen/,
  );
  await expect(wissen).not.toContainText('prüfen mit: Besichtigung');
  // Den Sanierungsbedarf belegt seit ZF nur der Gutachter; Unterlagen nennen eine Spanne (Feuchte: nur ein Eindruck).
  await expect(page.getByText('5 von 7 Merkmalen geprüft.')).toBeVisible();

  await page.getByRole('link', { name: 'Im Kalkulator rechnen' }).click();
  await expect(page).toHaveURL(new RegExp(`angebot=${id}`));
  const objekt = page.getByRole('form', { name: 'Objekt' });
  await expect(objekt.getByText(/^Herkunft: geprüft, Unterlagen \d{2}\/\d{4}$/).first()).toBeVisible();
  await expect(objekt.getByText('Herkunft: Angebotspreis').first()).toBeVisible();
});

test('Nach Besichtigung und Unterlagen weicht bei mindestens einem Angebot Fläche oder Miete vom Exposé ab, mit Erklärung', async ({
  page,
}) => {
  await setzeSeed(page, SEED_A);
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt?region=R01');
  // Erst lesen, wenn die Liste gerendert ist (auf dem CI-Runner dauert das länger).
  const karten = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
  await expect(karten.first()).toBeVisible();
  // Zeitbudget (Z13, INV-31): 12 Aktionspunkte reichen für die Unterlagen von 6 Angeboten und 2 Besichtigungen zu je 3 Punkten (ZR).
  const ids = (await karten.evaluateAll((a) => a.map((e) => e.getAttribute('data-angebot-id') ?? ''))).slice(
    0,
    6,
  );
  expect(ids.length).toBe(6);
  for (const [i, id] of ids.entries()) {
    await page.goto(`./#/spiel/aktuell/markt/${id}`);
    if (i < 2) await bucheSchritt(page, 'Besichtigung buchen');
    await bucheSchritt(page, 'Unterlagen anfordern');
  }
  // Unterlagen brauchen ein bis zwei Monate, die Checkliste einen weiteren (Z25); manche Angebote kauft vorher jemand anderes.
  await naechsterMonat(page);
  await naechsterMonat(page);
  await naechsterMonat(page);

  // Seit Z14 stehen auch Mehrfamilienhäuser in der Liste; ihre Tabelle heißt „das Haus“.
  const wissen = page.getByRole('table', { name: /^Was du über (die Wohnung|das Haus) weißt$/ });
  let abweichend: string | null = null;
  for (const id of ids) {
    await page.goto(`./#/spiel/aktuell/markt/${id}`);
    await expect(wissen).toBeVisible();
    const zeilen = wissen.getByRole('row', { name: /^(Wohnfläche|Ist-Miete)/ });
    const texte = (await zeilen.allTextContents()).map(normal);
    if (texte.some((t) => / statt [\d.,]+ (m²|€) im Exposé/.test(t))) {
      abweichend = id;
      // Erklärt: Wert mit Beleg, Quelle und Monat.
      await expect(zeilen.filter({ hasText: 'im Exposé' }).first()).toContainText(/Unterlagen, \S+ 20\d\d/);
      break;
    }
  }
  expect(abweichend, 'kein Angebot mit Abweichung vom Exposé').not.toBeNull();

  // Die Nachricht mit den Unterlagen nennt die Abweichung in Worten. Jede Nachricht frisch geladen, damit kein
  // Text der vorigen Nachricht mitgelesen wird. Die Liste ist virtualisiert: hohes Fenster, damit alle Zeilen da sind.
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 1280, height: 6000 });
  await page.goto('./#/spiel/aktuell/post');
  const links = page.getByRole('link', { name: /Deine Checkliste ist die Unterlagen durchgegangen/ });
  await expect(links.first()).toBeVisible();
  const adressen = await links.evaluateAll((a) => a.map((e) => (e as HTMLAnchorElement).href));
  expect(adressen.length).toBeGreaterThan(2);
  let erklaert = false;
  for (const adresse of adressen) {
    await page.goto(adresse);
    await page.reload();
    const nachricht = page.getByRole('article', {
      name: 'Deine Checkliste ist die Unterlagen durchgegangen',
    });
    await expect(nachricht).toContainText(/Es geht um (die Wohnung|das Haus)/);
    const text = normal((await nachricht.textContent()) ?? '');
    if (/(Wohnfläche laut Unterlagen|Ist-Miete laut Mietvertrag)[^.]* statt [^.]+ im Exposé\./.test(text)) {
      erklaert = true;
      break;
    }
  }
  expect(erklaert).toBe(true);
});

test('Hilfestufe: Lernmodus zeigt Hinweise im Exposé, Profi keine', async ({ page }) => {
  await neuesSpiel(page);
  await page.goto('./#/spiel/aktuell/markt');
  const id = await page
    .getByRole('list', { name: 'Angebote' })
    .getByRole('link')
    .first()
    .getAttribute('data-angebot-id');

  await page.goto('./#/einstellungen');
  await page.getByRole('radio', { name: /Lernmodus/ }).check();
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  // Das erste Angebot kann je nach Seed auch ein Mehrfamilienhaus sein.
  const wissen = page.getByRole('table', { name: /^Was du über (die Wohnung|das Haus) weißt$/ });
  await expect(wissen.getByText(/^noch nicht geprüft/).first()).toBeVisible();
  await expect(wissen.getByText(/prüfen mit: /).first()).toBeVisible();
  await expect(
    page.getByText('Alles andere sind Angaben des Verkäufers oder unbekannt.', { exact: false }),
  ).toBeVisible();

  await page.goto('./#/einstellungen');
  await page.getByRole('radio', { name: /Profi/ }).check();
  await page.goto(`./#/spiel/aktuell/markt/${id}`);
  await expect(wissen).toBeVisible();
  await expect(wissen).not.toContainText('geprüft');
  await expect(wissen).not.toContainText('prüfen mit');
  await expect(page.getByText('Alles andere sind Angaben des Verkäufers', { exact: false })).toHaveCount(0);
});

test('Seed: zwei Spiele mit gleichem Seed zeigen dieselben ersten fünf Angebote, ein anderer Seed andere', async ({
  page,
}) => {
  async function ersteFuenf(): Promise<string[]> {
    await page.goto('./#/spiel/aktuell/markt');
    const karten = page.getByRole('list', { name: 'Angebote' }).getByRole('link');
    // Die kleinen Pläne entstehen nacheinander. Erst mit Zimmerzahl oder Geschossen ist eine Zeile vollständig.
    for (let i = 0; i < 5; i++) await expect(karten.nth(i)).toContainText(/\d+\s(Zimmer|Geschosse?)/);
    return (await karten.allInnerTexts()).slice(0, 5);
  }
  async function neuStarten(seed: string): Promise<void> {
    await page.evaluate((s) => localStorage.setItem('immo.e2e.seed', s), seed);
    await page.goto('./#/neu');
    await page.getByRole('button', { name: 'Mit Standardwerten starten' }).click();
    await page.getByRole('button', { name: 'Altes Spiel löschen und neu starten' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  }

  // Seed über den Speicher statt Init-Skript, damit der Wechsel auf SEED_B nicht beim nächsten Laden überschrieben wird.
  await page.goto('./');
  await page.evaluate((s) => localStorage.setItem('immo.e2e.seed', s), SEED_A);
  await neuesSpiel(page);
  const erstes = await ersteFuenf();
  expect(erstes).toHaveLength(5);

  await neuStarten(SEED_A);
  expect(await ersteFuenf()).toEqual(erstes);

  await neuStarten(SEED_B);
  expect(await ersteFuenf()).not.toEqual(erstes);
});
