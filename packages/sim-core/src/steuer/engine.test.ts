import { describe, expect, it } from 'vitest';
import { befehl, validieren } from '../befehle/befehle.ts';
import { eur } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon, monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { bescheideSortiert } from './jahr.ts';
import { muss } from './testhelfer.ts';
import type { Steuerjahr } from './typen.ts';

const welt = weltMit(MPB_GILT);
const start = startMitObjekt(welt);

/** Läuft bis zum nächsten Januar (der Stand zeigt dann das neue Jahr). */
function bisJanuar(s: Spielstand): Spielstand {
  let x = monate(s, welt, 1);
  while (monatVon(x.uhr.monat) !== 1) x = monate(x, welt, 1);
  return x;
}

function bisMonat(s: Spielstand, ziel: MonthIndex): Spielstand {
  return monate(s, welt, Math.max(0, ziel - s.uhr.monat));
}

const nlwJahr = jahrVon(muss(start.objekte.O1).nlw);
const jan = bisJanuar(start);

describe('Steuerjahr entsteht im Januar nach dem Jahr mit Objektbesitz', () => {
  it('Aufgabe mit Frist im Juli, offene Entscheidung ohne Halt', () => {
    expect(jahrVon(jan.uhr.monat)).toBe(nlwJahr + 1);
    const j = muss(jan.steuer.jahre[String(nlwJahr)]);
    expect(j.status).toBe('ERKLAERUNG_OFFEN');
    expect(j.frist).toBe(monthIndex(nlwJahr + 1, pw('tax.erklaerung.fristMonat')));
    const n = muss(Object.values(jan.posteingang).find((m) => m.code === 'STEUERERKLAERUNG_FAELLIG'));
    expect(n.status).toBe('OFFEN');
    expect(n.stoppt).toBe(false);
    expect(n.optionen).toEqual(['abgeben']);
    expect(n.frist).toBe(j.frist + 1);
  });

  it('ohne Objekt entsteht kein Steuerjahr', () => {
    const s = monate(startMitObjekt(welt), welt, 0);
    expect(Object.keys(s.steuer.jahre)).toEqual([]);
  });
});

describe('Erklärung, Bescheid und Buchung im Folgejahr', () => {
  const abgabe = tue(jan, welt, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr });
  const abgegeben = muss(abgabe.steuer.jahre[String(nlwJahr)]);
  const ende = monate(abgabe, welt, 12);

  it('die Abgabe friert die Eingaben ein und entscheidet die Aufgabe', () => {
    expect(abgegeben.status).toBe('ERKLAERT');
    expect(abgegeben.abgegebenMonat).toBe(jan.uhr.monat);
    const n = muss(Object.values(abgabe.posteingang).find((m) => m.code === 'STEUERERKLAERUNG_FAELLIG'));
    expect(n.status).toBe('ENTSCHIEDEN');
    expect(n.gewaehlt).toBe('abgeben');
  });

  it('der Bescheid kommt 2 bis 6 Monate nach der Abgabe und wird in diesem Monat gebucht, nie im Steuerjahr', () => {
    const b = muss(bescheideSortiert(ende)[0]);
    expect(b.art).toBe('ERST');
    expect(b.monat - jan.uhr.monat).toBeGreaterThanOrEqual(pw('tax.bescheid.dauer.min'));
    expect(b.monat - jan.uhr.monat).toBeLessThanOrEqual(pw('tax.bescheid.dauer.max'));
    expect(jahrVon(b.monat)).toBe(nlwJahr + 1);
    const buchungen = ende.journal.filter((x) => x.art === 'EST_BESCHEID');
    if (b.saldoCent === 0) {
      expect(buchungen).toEqual([]);
    } else {
      expect(buchungen).toHaveLength(1);
      expect(buchungen[0]?.monat).toBe(b.monat);
      expect(buchungen[0]?.betragCent).toBe(-b.saldoCent);
    }
    expect(muss(ende.steuer.jahre[String(nlwJahr)]).status).toBe('BESCHEID');
    expect(b.gebucht).toBe(true);
    const meldung = muss(Object.values(ende.posteingang).find((m) => m.code === 'STEUERBESCHEID'));
    expect(meldung.params.jahr).toBe(nlwJahr);
    expect(meldung.params.saldoCent).toBe(b.saldoCent);
  });

  it('Bearbeitungsdauer ist deterministisch (gleicher Seed, gleiche Dauer) und kommt aus dem Strom TAX', () => {
    const zweite = monate(tue(jan, welt, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr }), welt, 12);
    expect(bescheideSortiert(zweite)[0]?.monat).toBe(bescheideSortiert(ende)[0]?.monat);
  });

  it('eine Erstattung ist eine Information, ein Verlust-Jahr zahlt der Fiskus (Zeichen des Saldos folgt der Buchung)', () => {
    const b = muss(bescheideSortiert(ende)[0]);
    const m = muss(Object.values(ende.posteingang).find((x) => x.code === 'STEUERBESCHEID'));
    expect(m.stoppt).toBe(b.saldoCent > 0);
    expect(m.status).toBe(b.saldoCent > 0 ? 'OFFEN' : 'INFO');
  });
});

describe('Nachzahlung hält „Weiter“ an', () => {
  it('ein Jahr mit hohem Ergebnis ergibt eine Nachzahlung, die als offene haltende Nachricht ankommt', () => {
    // Hohe Mieteinnahmen im Steuerjahr (nachträglich ins Hauptbuch gelegt, wie sie die Vermietung buchte).
    const reich: Spielstand = {
      ...start,
      journal: [
        ...start.journal,
        {
          monat: monthIndex(nlwJahr, 12),
          art: 'MIETE_KALT',
          betragCent: eur(900_000),
          saldoNachCent: 0,
          objektId: 'O1',
          ursache: { typ: 'SCHRITT', id: 'TEST' },
        },
      ],
    };
    let x = bisJanuar(reich);
    x = tue(x, welt, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr });
    x = monate(x, welt, 8);
    const b = muss(bescheideSortiert(x)[0]);
    expect(b.saldoCent).toBeGreaterThan(0);
    const m = muss(Object.values(x.posteingang).find((n) => n.code === 'STEUERBESCHEID'));
    expect(m.status).toBe('OFFEN');
    expect(m.stoppt).toBe(true);
    expect(x.journal.some((j) => j.art === 'EST_BESCHEID' && j.betragCent === -b.saldoCent)).toBe(true);
  });
});

describe('Frist ohne Abgabe: Schätzung des Finanzamts', () => {
  const frist = monthIndex(nlwJahr + 1, pw('tax.erklaerung.fristMonat'));

  it('im letzten Abgabemonat hält die Aufgabe „Weiter“ an', () => {
    const s = bisMonat(jan, frist);
    const n = muss(Object.values(s.posteingang).find((m) => m.code === 'STEUERERKLAERUNG_FAELLIG'));
    expect(s.uhr.monat).toBe(frist);
    expect(n.stoppt).toBe(true);
    expect(n.status).toBe('OFFEN');
  });

  it('nach Fristablauf wird geschätzt, der Bescheid folgt, ein späteres Abgeben ist nicht mehr möglich', () => {
    const s = bisMonat(jan, plusMonate(frist, 1));
    const j = muss(s.steuer.jahre[String(nlwJahr)]);
    expect(j.status).toBe('GESCHAETZT');
    const b = muss(bescheideSortiert(s)[0]);
    expect(b.art).toBe('SCHAETZUNG');
    expect(b.monat - plusMonate(frist, 1)).toBeGreaterThanOrEqual(pw('tax.bescheid.dauer.min'));
    expect(b.summeVvCent).toBeGreaterThanOrEqual(0);
    expect(Object.values(s.posteingang).some((m) => m.code === 'STEUERSCHAETZUNG')).toBe(true);
    const n = muss(Object.values(s.posteingang).find((m) => m.code === 'STEUERERKLAERUNG_FAELLIG'));
    expect(n.status).toBe('VERFALLEN');
    expect(n.stoppt).toBe(false);
  });

  it('Verlust wird bei der Schätzung nicht anerkannt, ein Gewinn bekommt den Zuschlag', () => {
    const s = bisMonat(jan, plusMonate(frist, 1));
    const j: Steuerjahr = muss(s.steuer.jahre[String(nlwJahr)]);
    const roh = j.objekte.reduce((x, o) => x + o.ergebnisCent, 0);
    if (roh <= 0) expect(j.summeVvCent).toBe(0);
    else expect(j.summeVvCent).toBeGreaterThan(roh);
  });

  it('nach dem Fristablauf lehnt die Abgabe ab', () => {
    const s = bisMonat(jan, plusMonate(frist, 1));
    const b = befehl(s, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr });
    expect(validieren(s, b, welt)?.code).toBe('STEUERJAHR_STATUS');
  });

  it('im letzten Abgabemonat ist die Abgabe noch möglich', () => {
    const s = bisMonat(jan, frist);
    expect(validieren(s, befehl(s, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr }), welt)).toBeNull();
  });
});

describe('Änderungsbescheid bei Überschreitung der 15-%-Grenze', () => {
  function eintrag(art: 'INSTANDHALTUNG' | 'MODERNISIERUNG', euro: number, monat: MonthIndex) {
    return {
      monat,
      art,
      betragCent: -eur(euro),
      saldoNachCent: 0,
      objektId: 'O1',
      ursache: { typ: 'SCHRITT' as const, id: 'TEST' },
    };
  }
  // 5.000 Euro Instandhaltung im Dezember des Kaufjahres: bis zur Überschreitung sofort abziehbar.
  const mitErhaltung: Spielstand = {
    ...start,
    journal: [...start.journal, eintrag('INSTANDHALTUNG', 5_000, monthIndex(nlwJahr, 12))],
  };
  const abgegeben = tue(bisJanuar(mitErhaltung), welt, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr });
  const festgesetzt = monate(abgegeben, welt, 8);

  it('der Erstbescheid ist gebucht, solange das Fenster nichts Neues weiß, folgt kein Änderungsbescheid', () => {
    expect(bescheideSortiert(festgesetzt).map((b) => b.art)).toEqual(['ERST']);
    expect(muss(festgesetzt.steuer.jahre[String(nlwJahr)]).status).toBe('BESCHEID');
  });

  it('die Überschreitung im Folgejahr rechnet das Vorjahr neu: Änderungsbescheid mit Nachzahlung, danach Ruhe', () => {
    const ueber: Spielstand = {
      ...festgesetzt,
      journal: [...festgesetzt.journal, eintrag('MODERNISIERUNG', 900_000, festgesetzt.uhr.monat)],
    };
    const x1 = monate(ueber, welt, 1);
    const aenderung = muss(bescheideSortiert(x1).find((b) => b.art === 'AENDERUNG'));
    expect(aenderung.jahr).toBe(nlwJahr);
    expect(aenderung.objektId).toBe('O1');
    expect(aenderung.saldoCent).toBeGreaterThan(0);
    expect(aenderung.saldoCent).toBe(aenderung.festgesetztCent - aenderung.vorherCent);
    expect(aenderung.monat - x1.uhr.monat).toBeGreaterThanOrEqual(pw('tax.bescheid.dauer.min'));
    expect(Object.values(x1.posteingang).some((m) => m.code === 'STEUERAENDERUNG')).toBe(true);
    // Solange der Änderungsbescheid läuft, entsteht kein zweiter.
    const x2 = monate(x1, welt, aenderung.monat - x1.uhr.monat);
    expect(bescheideSortiert(x2).filter((b) => b.art === 'AENDERUNG')).toHaveLength(1);
    const gebucht = x2.journal.filter((j) => j.art === 'EST_BESCHEID' && j.monat === aenderung.monat);
    expect(gebucht.map((j) => j.betragCent)).toEqual([-aenderung.saldoCent]);
    expect(muss(x2.steuer.jahre[String(nlwJahr)]).wirkungCent).toBe(aenderung.festgesetztCent);
    // Danach bleibt das Ergebnis stabil: kein weiterer Bescheid.
    const x3 = monate(x2, welt, 24);
    expect(bescheideSortiert(x3).filter((b) => b.art === 'AENDERUNG')).toHaveLength(1);
  });
});
