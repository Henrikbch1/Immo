import { describe, expect, it } from 'vitest';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, reichesSpiel, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { auszeichnungen } from './auszeichnungen.ts';

const WELT = weltMit(MPB_GILT);

describe('Auszeichnungen (sparsam, nur Sorgfalt)', () => {
  it('am Start ist keine erreicht, und es gibt keine für Vermögen oder Tempo', () => {
    const a = auszeichnungen(reichesSpiel(WELT));
    expect(a.map((x) => x.id)).toEqual([
      'SORGFALT_KAEUFE',
      'NKA_FRISTGERECHT',
      'STEUER_FRISTGERECHT',
      'RESERVE_GEHALTEN',
    ]);
    expect(a.some((x) => x.erreicht)).toBe(false);
  });

  it('ein Kauf ohne Prüfung zählt nicht für Sorgfalt', () => {
    const a = auszeichnungen(startMitObjekt(WELT));
    expect(a.find((x) => x.id === 'SORGFALT_KAEUFE')?.ist).toBe(0);
  });

  it('Reserve: Monate über der Schwelle zählen insgesamt, ein Monat darunter setzt nichts zurück', () => {
    const s = startMitObjekt(WELT);
    const erstes = Math.min(...Object.values(s.objekte).map((o) => o.nlw));
    const schwelle = s.einstellungen.reserveSchwelleCent;
    const historie = Array.from({ length: 14 }, (_, i) => ({
      monat: erstes - 1 + i,
      kontostandCent: i === 6 ? schwelle - 1 : schwelle,
    }));
    const mit = { ...s, historie } as never as Spielstand;
    const r = auszeichnungen(mit).find((x) => x.id === 'RESERVE_GEHALTEN');
    expect(r).toEqual({ id: 'RESERVE_GEHALTEN', erreicht: true, ist: 12, ziel: 12 });
    const kurz = { ...mit, historie: historie.slice(0, 12) } as never as Spielstand;
    expect(auszeichnungen(kurz).find((x) => x.id === 'RESERVE_GEHALTEN')).toMatchObject({
      erreicht: false,
      ist: 10,
    });
  });
});
