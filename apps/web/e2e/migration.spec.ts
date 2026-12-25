import { readFileSync } from 'node:fs';
import { pruefsumme } from '@immo/sim-core';
import { expect, test } from '@playwright/test';
import { neuLaden } from './hilfen.ts';

/** Spielstand aus Z5 (Schema 1), derselbe wie im Migrationstest von `sim-core`. */
const V1 = JSON.parse(
  readFileSync(
    new URL('../../../packages/sim-core/src/speichern/fixtures/spielstand-v1.json', import.meta.url),
    'utf8',
  ),
) as { meta: { schemaVersion: number; rulesVersion: string; seed: string }; uhr: { monat: number } };

test('Spielstand aus Z5 (Schema 1) lädt weiter: Cockpit erscheint, Monat und Kontostand bleiben', async ({
  page,
}) => {
  await page.goto('./');
  // Erst wenn der Store bereit ist, hat Dexie die Datenbank `immo` mit der Tabelle `spielstaende` angelegt.
  await expect(page.getByRole('link', { name: 'Neues Spiel starten' })).toBeVisible();

  const envelope = {
    slot: 'auto',
    schemaVersion: V1.meta.schemaVersion,
    rulesVersion: V1.meta.rulesVersion,
    seed: V1.meta.seed,
    gespeichertMonat: V1.uhr.monat,
    gespeichertAm: '2026-11-20T10:00:00.000Z',
    snapshot: V1,
    pruefsumme: pruefsumme(V1),
  };
  await page.evaluate(
    (e) =>
      new Promise<void>((fertig, fehler) => {
        const anfrage = indexedDB.open('immo');
        anfrage.onerror = () => fehler(anfrage.error);
        anfrage.onsuccess = () => {
          const db = anfrage.result;
          const tx = db.transaction('spielstaende', 'readwrite');
          tx.objectStore('spielstaende').put(e);
          tx.oncomplete = () => {
            db.close();
            fertig();
          };
          tx.onerror = () => fehler(tx.error);
        };
      }),
    envelope,
  );

  await page.reload();
  await page.getByRole('link', { name: 'Weiterspielen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Februar 2027');
  await expect(page.getByRole('main')).toContainText('47.150,00');
  await expect(
    page.getByText(/ließ sich nicht laden|lässt sich nicht mehr öffnen|anderen Regelstand/),
  ).toHaveCount(0);

  // Weiterspielen: ein Monat weiter, danach liegt der Stand als aktuelles Schema im Speicher und lädt erneut.
  const weiter = page.getByRole('button', { name: /^Weiter zum nächsten Monat/ });
  await weiter.click();
  await expect(weiter).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('main')).toContainText('März 2027');
  await neuLaden(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('März 2027');
});
