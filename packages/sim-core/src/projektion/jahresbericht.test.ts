import { describe, expect, it } from 'vitest';
import { jahrVon, monthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { muss as mussBasis } from '../steuer/testhelfer.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { LETZTE_KARTE } from '../zeit/debrief.ts';
import { jahresabschlussOrNull } from '../zeit/jahresabschluss.ts';
import {
  chronikDesJahres,
  kernkennzahlen,
  RASTER_IDS,
  raster,
  vermoegenswasserfall,
} from './jahresbericht.ts';

/** Wert oder Fehler, auch für `null` (die Projektionen liefern `null` ohne Abschluss). */
function muss<T>(x: T | null | undefined): T {
  return mussBasis(x ?? undefined);
}

const welt = weltMit(MPB_GILT);
const start = startMitObjekt(welt);
const nlwJahr = jahrVon(muss(start.objekte.O1).nlw);

function bisMonat(s: Spielstand, ziel: number): Spielstand {
  let x = s;
  while (x.uhr.monat < ziel) x = monate(x, welt, 1);
  return x;
}
const folgejahr = bisMonat(start, monthIndex(nlwJahr + 2, 1));

describe('Vermögens-Wasserfall', () => {
  for (const jahr of [nlwJahr, nlwJahr + 1]) {
    it(`die Posten ${jahr} addieren sich zum Endvermögen`, () => {
      const w = muss(vermoegenswasserfall(folgejahr, jahr));
      const deltas = w.posten.filter((p) => p.art === 'delta').reduce((x, p) => x + p.cent, 0);
      expect(w.anfangCent + deltas).toBe(w.endeCent);
      expect(w.posten.map((p) => p.id)).toEqual([
        'anfang',
        'tilgung',
        'wertaenderung',
        'cashflow',
        'sonstiges',
        'ende',
      ]);
    });
  }

  it('das Anfangsvermögen eines Jahres ist das Endvermögen des Vorjahres', () => {
    const erstes = muss(vermoegenswasserfall(folgejahr, nlwJahr));
    const zweites = muss(vermoegenswasserfall(folgejahr, nlwJahr + 1));
    expect(zweites.anfangCent).toBe(erstes.endeCent);
  });

  it('ohne Abschluss kein Wasserfall', () => {
    expect(vermoegenswasserfall(start, nlwJahr)).toBeNull();
    expect(kernkennzahlen(start, nlwJahr)).toBeNull();
    expect(raster(start, nlwJahr)).toBeNull();
  });
});

describe('Kernkennzahlen', () => {
  it('vier Kennzahlen mit Herleitung; die Veränderung des Vermögens ist Ende minus Anfang', () => {
    const k = muss(kernkennzahlen(folgejahr, nlwJahr + 1));
    expect(k.map((x) => x.id)).toEqual(['VERMOEGEN', 'CASHFLOW_MONAT', 'RESTSCHULD', 'MARKTWERT']);
    const w = muss(vermoegenswasserfall(folgejahr, nlwJahr + 1));
    const v = muss(k[0]);
    expect(v.deltaCent).toBe(w.endeCent - w.anfangCent);
    expect(v.kennzahl.wert).toBe(w.endeCent);
    for (const x of k) expect(x.kennzahl.herleitung.length).toBeGreaterThan(0);
  });

  it('der Cashflow je Monat vergleicht mit dem Vorjahr, sobald es einen Abschluss davor gibt', () => {
    const zweites = muss(kernkennzahlen(folgejahr, nlwJahr + 1))[1];
    expect(zweites?.vorjahrCent).not.toBeNull();
    expect(zweites?.deltaCent).toBe((zweites?.kennzahl.wert ?? 0) - (zweites?.vorjahrCent ?? 0));
  });
});

describe('Raster der Bewertung (keine Gesamtpunktzahl)', () => {
  it('fünf Dimensionen mit Stufe und Zahlen', () => {
    const r = muss(raster(folgejahr, nlwJahr + 1));
    expect(r.map((x) => x.id)).toEqual([...RASTER_IDS]);
    for (const z of r) {
      expect(['GUT', 'MITTEL', 'SCHWACH', 'OFFEN']).toContain(z.stufe);
      for (const v of Object.values(z.params)) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('Prüfung ist offen ohne Kauf im Jahr und bewertet im Kaufjahr', () => {
    const kauf = muss(raster(folgejahr, nlwJahr)).find((z) => z.id === 'PRUEFUNG');
    const danach = muss(raster(folgejahr, nlwJahr + 1)).find((z) => z.id === 'PRUEFUNG');
    expect(kauf?.params.kaeufe).toBe(1);
    expect(kauf?.stufe).not.toBe('OFFEN');
    expect(danach?.stufe).toBe('OFFEN');
  });

  it('ein Objekt ist Streuung „mittel“ und kein Urteil über die Person', () => {
    const s = muss(raster(folgejahr, nlwJahr + 1)).find((z) => z.id === 'STREUUNG');
    expect(s?.stufe).toBe('MITTEL');
    expect(s?.params).toEqual({ objekte: 1, regionen: 1 });
  });
});

describe('Chronik des Jahres', () => {
  it('zeigt deine Entscheidungen nach Monat und lässt leise Befehle weg', () => {
    const c = chronikDesJahres(folgejahr, nlwJahr);
    expect(c.some((e) => e.befehl === 'beurkunden' && e.wichtig)).toBe(true);
    expect(c.some((e) => e.befehl === 'dealStarten' || e.befehl === 'nachrichtLesen')).toBe(false);
    for (let i = 1; i < c.length; i++) expect((c[i]?.monat ?? 0) >= (c[i - 1]?.monat ?? 0)).toBe(true);
  });
});

describe('Debrief-Befehle', () => {
  const jahr = nlwJahr;
  it('später fortsetzen merkt die Karte, überspringen bestraft nicht und bleibt fortsetzbar', () => {
    const a = tue(folgejahr, welt, { typ: 'debriefPausieren', jahr, karte: 2 });
    expect(jahresabschlussOrNull(a, jahr)?.karte).toBe(2);
    expect(jahresabschlussOrNull(a, jahr)?.debrief).toBe('OFFEN');
    const b = tue(a, welt, { typ: 'debriefUeberspringen', jahr });
    expect(jahresabschlussOrNull(b, jahr)?.debrief).toBe('UEBERSPRUNGEN');
    expect(jahresabschlussOrNull(b, jahr)?.karte).toBe(2);
    const c = tue(b, welt, { typ: 'debriefPausieren', jahr, karte: 1 });
    expect(jahresabschlussOrNull(c, jahr)?.debrief).toBe('OFFEN');
  });

  it('der Vorsatz schließt den Debrief ab und wird gekürzt gespeichert', () => {
    const a = tue(folgejahr, welt, { typ: 'vorsatzSpeichern', jahr, vorsatz: '  Reserve aufbauen  ' });
    const z = muss(jahresabschlussOrNull(a, jahr));
    expect(z.debrief).toBe('ABGESCHLOSSEN');
    expect(z.vorsatz).toBe('Reserve aufbauen');
    expect(z.karte).toBe(LETZTE_KARTE);
    expect(z.vorsatzMonat).toBe(folgejahr.uhr.monat);
  });

  it('ein abgeschlossener Rückblick bleibt es: erneutes Pausieren oder Überspringen ändert nichts', () => {
    const fertig = tue(folgejahr, welt, { typ: 'vorsatzSpeichern', jahr, vorsatz: 'Reserve aufbauen' });
    const pause = tue(fertig, welt, { typ: 'debriefPausieren', jahr, karte: 1 });
    const skip = tue(fertig, welt, { typ: 'debriefUeberspringen', jahr });
    for (const x of [pause, skip]) {
      expect(jahresabschlussOrNull(x, jahr)?.debrief).toBe('ABGESCHLOSSEN');
      expect(jahresabschlussOrNull(x, jahr)?.vorsatz).toBe('Reserve aufbauen');
    }
  });

  it('ein Vorsatz, der kein Text ist, wird abgewiesen statt zu stürzen', () => {
    const roh = { typ: 'vorsatzSpeichern', jahr, vorsatz: undefined } as unknown as Parameters<typeof tue>[2];
    expect(() => tue(folgejahr, welt, roh)).toThrow(/VORSATZ_UNGUELTIG/);
  });

  it('ungültige Eingaben werden benannt abgewiesen', () => {
    const fehler = (daten: Parameters<typeof tue>[2]) => {
      try {
        tue(folgejahr, welt, daten);
        return null;
      } catch (e) {
        return (e as { fehler?: { code: string } }).fehler?.code ?? String(e);
      }
    };
    expect(fehler({ typ: 'debriefPausieren', jahr: 1999, karte: 0 })).toBe('JAHRESABSCHLUSS_UNBEKANNT');
    expect(fehler({ typ: 'debriefPausieren', jahr, karte: 9 })).toBe('KARTE_UNGUELTIG');
    expect(fehler({ typ: 'vorsatzSpeichern', jahr, vorsatz: '   ' })).toBe('VORSATZ_UNGUELTIG');
    expect(fehler({ typ: 'vorsatzSpeichern', jahr, vorsatz: 'x'.repeat(201) })).toBe('VORSATZ_UNGUELTIG');
  });

  it('der Abschluss des Vorjahres ist erst ab Januar abrufbar', () => {
    expect(() => tue(start, welt, { typ: 'debriefUeberspringen', jahr: nlwJahr })).toThrow();
  });
});
