import { describe, expect, it } from 'vitest';
import { befehl, validieren } from '../befehle/befehle.ts';
import { jahrVon, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { aufteilungVon } from './select.ts';
import { muss } from './testhelfer.ts';

const welt = weltMit(MPB_GILT);
const start = startMitObjekt(welt);

describe('kaufpreisaufteilungSetzen', () => {
  it('ersetzt die Referenz durch deine Aufteilung und ändert Bemessungsgrundlage der AfA', () => {
    const vorher = muss(aufteilungVon(start, 'O1'));
    expect(vorher.quelle).toBe('REFERENZ');
    const x = tue(start, welt, { typ: 'kaufpreisaufteilungSetzen', objektId: 'O1', bodenanteilBp: 1_000 });
    const nachher = muss(aufteilungVon(x, 'O1'));
    expect(nachher.quelle).toBe('VERTRAG');
    expect(nachher.gebaeudeAkCent).toBeGreaterThan(vorher.gebaeudeAkCent);
    expect(x.steuer.objekte.O1?.gesetztMonat).toBe(start.uhr.monat);
  });

  it('lehnt unbekanntes Objekt und unmögliche Bodenanteile ab', () => {
    const f = (objektId: string, bodenanteilBp: number) =>
      validieren(start, befehl(start, { typ: 'kaufpreisaufteilungSetzen', objektId, bodenanteilBp }), welt);
    expect(f('O9', 2_000)?.code).toBe('OBJEKT_UNBEKANNT');
    expect(f('O1', pw('tax.aufteilung.bodenanteil.min') - 1)?.code).toBe('BODENANTEIL_UNGUELTIG');
    expect(f('O1', pw('tax.aufteilung.bodenanteil.max') + 1)?.code).toBe('BODENANTEIL_UNGUELTIG');
    expect(f('O1', 1.5)?.code).toBe('BODENANTEIL_UNGUELTIG');
    expect(f('O1', 2_000)).toBeNull();
  });

  it('ist gesperrt, sobald eine abgegebene Erklärung das Objekt enthält, vorher nicht', () => {
    let x = monate(start, welt, 1);
    while (monatVon(x.uhr.monat) !== 1) x = monate(x, welt, 1);
    const jahr = jahrVon(start.objekte.O1?.nlw ?? x.uhr.monat);
    const f = (s: typeof x) =>
      validieren(
        s,
        befehl(s, { typ: 'kaufpreisaufteilungSetzen', objektId: 'O1', bodenanteilBp: 1_500 }),
        welt,
      );
    expect(f(x)).toBeNull();
    const y = tue(x, welt, { typ: 'steuererklaerungAbgeben', jahr });
    expect(f(y)?.code).toBe('AUFTEILUNG_GESPERRT');
  });
});

describe('grenzsteuersatzSetzen', () => {
  const b = (variante: 'A_GRENZSTEUERSATZ' | 'TARIF', grenzsteuersatzBp: number) =>
    befehl(start, { typ: 'grenzsteuersatzSetzen', variante, grenzsteuersatzBp });

  it('setzt Variante und Satz im Spielerprofil', () => {
    const x = tue(start, welt, { typ: 'grenzsteuersatzSetzen', variante: 'TARIF', grenzsteuersatzBp: 3_500 });
    expect(x.spieler.steuer.variante).toBe('TARIF');
    expect(x.spieler.steuer.grenzsteuersatzBp).toBe(3_500);
  });

  it('hält den Korridor ein und kennt nur die zwei Varianten', () => {
    expect(validieren(start, b('A_GRENZSTEUERSATZ', pw('tax.est.grenzsteuersatz.min') - 1), welt)?.code).toBe(
      'GRENZSTEUERSATZ_UNGUELTIG',
    );
    expect(validieren(start, b('A_GRENZSTEUERSATZ', pw('tax.est.grenzsteuersatz.max') + 1), welt)?.code).toBe(
      'GRENZSTEUERSATZ_UNGUELTIG',
    );
    expect(validieren(start, b('A_GRENZSTEUERSATZ', pw('tax.est.grenzsteuersatz.min')), welt)).toBeNull();
    const kaputt = befehl(start, {
      typ: 'grenzsteuersatzSetzen',
      variante: 'X' as 'TARIF',
      grenzsteuersatzBp: 3_500,
    });
    expect(validieren(start, kaputt, welt)?.code).toBe('MODUS_UNGUELTIG');
  });
});

describe('steuererklaerungAbgeben', () => {
  it('lehnt ein unbekanntes Jahr ab', () => {
    const f = validieren(start, befehl(start, { typ: 'steuererklaerungAbgeben', jahr: 2_030 }), welt);
    expect(f?.code).toBe('STEUERJAHR_UNBEKANNT');
  });
});
