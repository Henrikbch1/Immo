import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { monthIndex, plusMonate } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import type { Weg } from '../weg/typen.ts';
import { naechsterVersammlungsMonat } from '../weg/versammlung.ts';
import { FRIST_ART, type Frist, type FristCode, fristen } from './fristen.ts';

const WELT = weltMit(MPB_GILT);
const code = (f: readonly Frist[], c: FristCode) => f.filter((x) => x.code === c);

function imJanuar(): Spielstand {
  let s = startMitObjekt(WELT);
  for (let i = 0; i < 14 && s.uhr.monat < monthIndex(2028, 1); i++) s = monate(s, WELT, 1);
  return s;
}

describe('Fristen (S-40)', () => {
  it('ohne Bestand nur nichts: keine Fristen im frischen Spiel', () => {
    expect(fristen(startMitObjekt(WELT)).filter((f) => f.art === 'ABRECHNUNG')).toEqual([]);
  });

  it('AK-S40-1: jede Frist genau einmal, sortiert nach Monat, nichts aus der Vergangenheit', () => {
    const s = imJanuar();
    const f = fristen(s);
    expect(new Set(f.map((x) => x.id)).size).toBe(f.length);
    for (let i = 1; i < f.length; i++)
      expect((f[i] as Frist).monat).toBeGreaterThanOrEqual((f[i - 1] as Frist).monat);
    expect(f.every((x) => x.monat >= s.uhr.monat)).toBe(true);
    expect(f.every((x) => x.art === FRIST_ART[x.code])).toBe(true);
  });

  it('Abrechnung: die Frist der offenen Abrechnung erscheint, nach dem Versand nicht mehr', () => {
    let s = imJanuar();
    const a = s.abrechnungen['NKA-MV1-2027'];
    expect(a?.status).toBe('OFFEN');
    const nka = code(fristen(s), 'NKA_FRIST');
    expect(nka).toHaveLength(1);
    expect(nka[0]).toMatchObject({ monat: a?.frist, bekannt: true, objektId: 'O1', einheitId: 'E1' });
    s = tue(s, WELT, { typ: 'nkaErstellen', abrechnungId: 'NKA-MV1-2027', modus: 'PRUEFEN' });
    expect(code(fristen(s), 'NKA_FRIST')).toHaveLength(1);
    s = tue(s, WELT, { typ: 'nkaVersenden', abrechnungId: 'NKA-MV1-2027' });
    expect(code(fristen(s), 'NKA_FRIST')).toHaveLength(0);
  });

  it('Vorauszahlung: die Anpassung erscheint im Monat, in dem sie wirkt', () => {
    let s = imJanuar();
    s = tue(s, WELT, { typ: 'nkaErstellen', abrechnungId: 'NKA-MV1-2027', modus: 'PRUEFEN' });
    s = tue(s, WELT, { typ: 'nkaVersenden', abrechnungId: 'NKA-MV1-2027' });
    s = monate(s, WELT, 2);
    s = tue(s, WELT, { typ: 'vorauszahlungAnpassen', mvId: 'MV1', betragCent: 5_000 });
    expect(code(fristen(s), 'VORAUSZAHLUNG_WIRKT')[0]?.monat).toBe(plusMonate(s.uhr.monat, 1));
  });

  it('WEG: Versammlung als fester Termin, offener Antrag als bedingte Fälligkeit, beschlossener als feste', () => {
    const s = imJanuar();
    const weg = Object.values(s.weg)[0] as Weg;
    const f = fristen(s);
    expect(code(f, 'WEG_VERSAMMLUNG')).toHaveLength(1);
    expect(code(f, 'WEG_VERSAMMLUNG')[0]?.monat).toBe(naechsterVersammlungsMonat(weg, s.uhr.monat));
    expect(code(f, 'WEG_SONDERUMLAGE_MOEGLICH')).toHaveLength(0);
    const versammlung = plusMonate(s.uhr.monat, 1);
    const mit = (ergebnis?: 'ANGENOMMEN'): Spielstand => ({
      ...s,
      weg: {
        ...s.weg,
        [weg.id]: {
          ...weg,
          beschluesse: [
            {
              id: 'B-2028',
              art: 'SONDERUMLAGE',
              betragGesamtCent: cents(900_000),
              versammlung,
              faelligMonat: plusMonate(versammlung, 2),
              ...(ergebnis ? { ergebnis } : {}),
            },
          ],
        },
      },
    });
    const offen = fristen(mit());
    expect(code(offen, 'WEG_SONDERUMLAGE_MOEGLICH')).toMatchObject([
      { bekannt: false, monat: plusMonate(versammlung, 2) },
    ]);
    expect(code(offen, 'WEG_VERSAMMLUNG')[0]?.monat).toBe(versammlung);
    const fest = fristen(mit('ANGENOMMEN'));
    expect(code(fest, 'WEG_SONDERUMLAGE_FAELLIG')).toMatchObject([{ bekannt: true }]);
    expect(code(fest, 'WEG_SONDERUMLAGE_MOEGLICH')).toHaveLength(0);
  });

  it('Vermietung: Sperrfrist der nächsten Mieterhöhung, Staffel und Auszug', () => {
    const s = imJanuar();
    const mv = s.mietvertraege.MV1;
    if (!mv) throw new Error('kein Vertrag');
    const spaeter = plusMonate(s.uhr.monat, 4);
    const mit = (m: Partial<typeof mv>): Spielstand => ({
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv, ...m } },
    });
    const gesperrt = fristen(mit({ letzteErhoehung: plusMonate(s.uhr.monat, -8) }));
    expect(code(gesperrt, 'MIETE_ERHOEHUNG_MOEGLICH')).toHaveLength(1);
    expect(code(gesperrt, 'MIETE_ERHOEHUNG_MOEGLICH')[0]?.monat).toBeGreaterThan(s.uhr.monat);
    expect(
      code(fristen(mit({ letzteErhoehung: plusMonate(s.uhr.monat, -40) })), 'MIETE_ERHOEHUNG_MOEGLICH'),
    ).toHaveLength(0);
    const staffel = fristen(mit({ staffel: [{ ab: spaeter, kaltmieteCent: cents(70_000) }] }));
    expect(code(staffel, 'MIETE_STAFFEL')).toMatchObject([
      { monat: spaeter, params: { kaltmieteCent: 70_000 } },
    ]);
    const auszug = fristen(mit({ kuendigung: { durch: 'MIETER', auszug: spaeter } }));
    expect(code(auszug, 'MIETE_AUSZUG')).toMatchObject([{ monat: spaeter, params: { durch: 'MIETER' } }]);
  });

  it('Darlehen: Ende der Zinsbindung nur bei ausgezahltem Darlehen', () => {
    const s = imJanuar();
    const d = {
      id: 'DL1',
      bankId: 'B1',
      dealId: 'D1',
      objektId: 'O1',
      ursprungCent: cents(10_000_000),
      restschuldCent: cents(9_000_000),
      sollzinsBp: 380,
      anfTilgungBp: 200,
      rateCent: cents(50_000),
      bindungEnde: plusMonate(s.uhr.monat, 60),
      status: 'AUSGEZAHLT' as const,
    };
    const f = fristen({ ...s, darlehen: { DL1: d as never } });
    expect(code(f, 'DARLEHEN_ZINSBINDUNG_ENDE')).toMatchObject([{ monat: d.bindungEnde, objektId: 'O1' }]);
    expect(
      code(
        fristen({ ...s, darlehen: { DL1: { ...d, status: 'ZUGESAGT' } as never } }),
        'DARLEHEN_ZINSBINDUNG_ENDE',
      ),
    ).toHaveLength(0);
  });

  it('regulatorische Stichtage nur, solange sie noch kommen, und nur mit Mietverträgen', () => {
    const s = imJanuar();
    const f = fristen(s);
    expect(code(f, 'REGEL_CO2_5A')).toHaveLength(1);
    expect(code(f, 'REGEL_FERNABLESUNG')).toHaveLength(0); // Stichtag 01.01.2027 liegt vor dem Spielmonat
    expect(fristen({ ...s, mietvertraege: {} }).filter((x) => x.art === 'REGEL')).toEqual([]);
  });

  it('ändert den Spielstand nicht (INV-08)', () => {
    const s = imJanuar();
    const vorher = JSON.stringify(s);
    fristen(s);
    expect(JSON.stringify(s)).toBe(vorher);
  });
});
