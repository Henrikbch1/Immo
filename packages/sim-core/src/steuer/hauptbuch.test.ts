import { describe, expect, it } from 'vitest';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { ergebnisJahr, summeVv } from './ergebnis.ts';
import { STEUER_KLASSE } from './klassen.ts';

describe('Steuer liest das echte Hauptbuch (INV-04)', () => {
  const welt = weltMit(MPB_GILT);
  const s = monate(startMitObjekt(welt), welt, 16);

  it('jede Buchung der Klassen Einnahme, Werbungskosten, Erhaltung und Rücklage gehört zu einem Objekt', () => {
    const ohne = s.journal.filter(
      (b) =>
        ['EINNAHME', 'WK_SOFORT', 'ERHALTUNG', 'NICHT_SOFORT'].includes(STEUER_KLASSE[b.art]) && !b.objektId,
    );
    expect(ohne.map((b) => b.art)).toEqual([]);
  });

  it('das Ergebnis eines gespielten Jahres hat Einnahmen, Werbungskosten und AfA und stimmt mit der Summe überein', () => {
    const jahr = Math.floor(s.uhr.monat / 12) + 2000;
    const alle = [jahr - 1, jahr].flatMap((j) => ergebnisJahr(s, j));
    const mitMiete = alle.find((e) => e.einnahmenCent > 0);
    expect(mitMiete).toBeDefined();
    expect(mitMiete?.afaCent).toBeGreaterThan(0);
    expect(mitMiete?.werbungskostenCent).toBeGreaterThan(0);
    for (const e of alle) expect(e.ergebnisCent).toBe(e.einnahmenCent - e.werbungskostenCent - e.afaCent);
    expect(summeVv(alle)).toBe(alle.reduce((x, e) => x + e.ergebnisCent, 0));
  });
});
