import { monthIndex, type Spielstand, type Weg } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { monate, tue } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { abrechnungsAnsicht, saldoText, wegPruefung } from './ansicht.ts';
import { imJanuar, TEST_WELT } from './testHilfe.ts';

const ID = 'NKA-MV1-2027';

describe('Abrechnungs-Ansicht', () => {
  it('Saldo als Wort: Nachzahlung, Guthaben, ausgeglichen, verpasste Frist', () => {
    expect(saldoText(12_000, false)).toMatch(/^Nachzahlung 120/);
    expect(saldoText(-8_000, false)).toMatch(/^Guthaben 80/);
    expect(saldoText(0, false)).toMatch(/^ausgeglichen/);
    expect(saldoText(12_000, true)).toMatch(/entfällt/);
  });

  it('unbekanntes Objekt oder Jahr ohne Abrechnung ergibt keine Ansicht', () => {
    const s = imJanuar();
    expect(abrechnungsAnsicht(s, 'O9', 2027)).toBeNull();
    expect(abrechnungsAnsicht(s, 'O1', 2019)).toBeNull();
  });

  it('noch nicht erstellt: vorläufige Zahlen, Positionen mit Prüfergebnis und Regelverweis, Frist', () => {
    const s = imJanuar();
    const a = abrechnungsAnsicht(s, 'O1', 2027);
    const x = a?.abrechnungen[0];
    expect(x?.status).toBe('OFFEN');
    expect(x?.zeile.vorlaeufig).toBe(true);
    expect(x?.kannErstellen).toBe(true);
    expect(x?.zeile.fristText).toMatch(/^bis .*2028/);
    expect(x?.positionen.length).toBeGreaterThan(5);
    const verwaltung = x?.positionen.find((p) => p.art === 'VERWALTUNG');
    expect(verwaltung?.betragCent).toBe(0);
    expect(verwaltung?.hinweis).toMatch(/§ 2 BetrKV/);
    expect(verwaltung?.regel?.quelle).toBeTruthy();
    const wasser = x?.positionen.find((p) => p.art === 'WASSER');
    expect(wasser?.nummer).toBe('Nr. 2 BetrKV');
    // Wasserfall: Vorauszahlung minus Kosten ergibt den Saldo des Mieters (Guthaben positiv).
    const [vz, kosten, saldo] = x?.wasserfall ?? [];
    expect((vz?.wertCent ?? 0) + (kosten?.wertCent ?? 0)).toBe(saldo?.wertCent);
    expect(x?.zeile.saldoCent).toBe(-(saldo?.wertCent ?? 0));
    // Erklär-Karte: der Rechenweg ergibt denselben Saldo wie Tabelle und Wasserfall.
    expect(x?.kennzahlen['nka.umlage']?.wert).toBe(-(kosten?.wertCent ?? 0));
    expect(x?.kennzahlen['nka.saldo']?.wert).toBe(x?.zeile.saldoCent);
  });

  it('gekürzte Positionen nennen ihren Grund mit Prozentsatz (Hauswart, Heizung)', () => {
    const x = abrechnungsAnsicht(imJanuar(), 'O1', 2027)?.abrechnungen[0];
    const hauswart = x?.positionen.find((p) => p.art === 'HAUSWART');
    if (hauswart) expect(hauswart.hinweis).toMatch(/Abzug von 35\u00a0%/);
    const heizung = x?.positionen.find((p) => p.art === 'HEIZUNG');
    const co2 = x?.positionen.find((p) => p.art === 'CO2_VERMIETER');
    if (heizung && co2 && co2.kostenCent > 0) expect(heizung.hinweis).toMatch(/CO₂-Kosten ist abgezogen/);
    expect(hauswart ?? heizung).toBeTruthy();
  });

  it('erstellt: zeigt Forderung, nie versteckte Fehler (INV-09)', () => {
    let s = imJanuar();
    s = tue(s, TEST_WELT, { typ: 'nkaErstellen', abrechnungId: ID, modus: 'EINSZUEINS' });
    const echt = s.abrechnungen[ID];
    expect(echt?.fehler.length).toBeGreaterThan(0);
    const x = abrechnungsAnsicht(s, 'O1', 2027)?.abrechnungen[0];
    expect(x?.status).toBe('ERSTELLT');
    expect(x?.zeile.vorlaeufig).toBe(false);
    expect(x?.fehlerEntdeckt).toEqual([]);
    expect(x?.modus).toBe('EINSZUEINS');
    // Keine zu hoch geforderte Position verrät sich durch ein Prüfergebnis.
    for (const p of echt?.positionen ?? []) {
      if (p.gefordertCent > p.umlageCent) {
        expect(x?.positionen.find((z) => z.id === p.id)?.hinweis).toBeNull();
      }
    }
    expect(JSON.stringify(x)).not.toMatch(/zuVielCent":[1-9]/);
    expect(JSON.stringify(x)).not.toMatch(/fehlerhaft|WEG_UEBERNAHME/);
    expect(x?.kannErstellen).toBe(false);
    expect(x?.kannVersenden).toBe(true);
  });

  it('Versand vormerken, danach Zugang im Folgemonat und gebuchter Saldo', () => {
    let s = imJanuar();
    s = tue(s, TEST_WELT, { typ: 'nkaErstellen', abrechnungId: ID, modus: 'PRUEFEN' });
    s = tue(s, TEST_WELT, { typ: 'nkaVersenden', abrechnungId: ID });
    const vorgemerkt = abrechnungsAnsicht(s, 'O1', 2027)?.abrechnungen[0];
    expect(vorgemerkt?.versandText).toMatch(/Versand vorgemerkt/);
    expect(vorgemerkt?.kannVersenden).toBe(false);
    s = monate(s, TEST_WELT, 2);
    const x = abrechnungsAnsicht(s, 'O1', 2027)?.abrechnungen[0];
    expect(x?.status).toBe('ZUGEGANGEN');
    expect(x?.zugangText).toMatch(/Der Betrag ist gebucht/);
    expect(x?.vorauszahlungVorschlagCent).not.toBeNull();
  });

  it('Frist verpasst: Nachzahlung entfällt', () => {
    let s = imJanuar();
    const frist = s.abrechnungen[ID]?.frist as number;
    while (s.uhr.monat <= frist) s = monate(s, TEST_WELT, 1);
    const x = abrechnungsAnsicht(s, 'O1', 2027)?.abrechnungen[0];
    expect(x?.status).toBe('FRIST_VERSTRICHEN');
    expect(x?.fristVerpasst).toBe(true);
    expect(x?.kannErstellen).toBe(false);
  });

  it('Leerstand: Monate ohne Mieter trägt der Eigentümer und stehen in der Sicht', () => {
    const s = imJanuar();
    const mv = s.mietvertraege.MV1;
    if (!mv) throw new Error('kein Mietvertrag');
    const gekuerzt: Spielstand = {
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv, ende: monthIndex(2027, 7) } },
    };
    const x = abrechnungsAnsicht(gekuerzt, 'O1', 2027)?.abrechnungen[0];
    expect(x?.leerstandCent).toBeGreaterThan(0);
    expect(x?.mietmonate).toBeLessThan(12);
    expect(x?.eigentuemerCent).toBeGreaterThanOrEqual(x?.leerstandCent ?? 0);
  });
});

describe('WEG-Abrechnung gegen Plan', () => {
  const weg = (planCent: number, istCent: number): Weg =>
    ({
      id: 'W-O1',
      objektId: 'O1',
      abrechnungen: {
        '2027': { jahr: 2027, posten: [{ id: 'WASSER', art: 'WASSER', planCent, istCent }] },
      },
    }) as unknown as Weg;

  it('markiert Abweichungen über zehn Prozent, nach oben und nach unten', () => {
    expect(wegPruefung(weg(100_000, 105_000), 2027)?.[0]?.auffaellig).toBe(false);
    expect(wegPruefung(weg(100_000, 111_000), 2027)?.[0]).toMatchObject({
      auffaellig: true,
      abweichungBp: 1_100,
    });
    expect(wegPruefung(weg(100_000, 80_000), 2027)?.[0]?.auffaellig).toBe(true);
    expect(wegPruefung(weg(100_000, 111_000), 2027)?.[0]?.text).toMatch(/prüfe die Position/);
  });

  it('ohne Abrechnung des Jahres keine Zeilen; Plan 0 teilt nicht durch null', () => {
    expect(wegPruefung(weg(1, 1), 2030)).toBeNull();
    expect(wegPruefung(undefined, 2027)).toBeNull();
    expect(wegPruefung(weg(0, 5_000), 2027)?.[0]?.abweichungBp).toBe(0);
  });

  it('kommt im Spiel nach dem Dezember in die Ansicht', () => {
    const s = imJanuar();
    const a = abrechnungsAnsicht(s, 'O1', 2027);
    expect(a?.weg?.length).toBeGreaterThan(3);
    expect(a?.weg?.every((z) => z.planCent > 0)).toBe(true);
  });
});
