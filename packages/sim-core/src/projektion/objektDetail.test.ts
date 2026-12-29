import { describe, expect, it } from 'vitest';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { objektDetail, objektIds } from './objektDetail.ts';

const WELT = weltMit(MPB_GILT);

describe('objektDetail', () => {
  const s = monate(startMitObjekt(WELT), WELT, 3);
  const id = objektIds(s)[0] as string;
  const d = objektDetail(s, WELT, id);

  it('Marktwert ist ein Band um den Modellwert mit Stand, nie ein Punkt (AK-S21-1)', () => {
    expect(d.marktwert.vonCent).toBeLessThan(d.marktwert.bisCent);
    const breite = (d.marktwert.bisCent - d.marktwert.vonCent) / (d.marktwert.bisCent + d.marktwert.vonCent);
    expect(breite).toBeCloseTo(pw('bewertung.modellband') / 10_000, 2);
    expect(d.marktwert.stand).toBe(s.uhr.monat);
  });

  it('Miete je m² einer Einheit ist Kaltmiete durch Fläche in Cent (Z14-Review: nicht um 100 zu groß)', () => {
    for (const e of d.einheiten) {
      if (e.kaltmieteCent === null) continue;
      expect(e.jeM2Cent).toBe(Math.round((e.kaltmieteCent * 100) / e.flaecheM2x100));
      expect(e.jeM2Cent).toBeLessThan(10_000);
    }
  });

  it('Restschuld ist die Summe der Darlehen, Beleihung bezieht sich auf die Bandmitte', () => {
    expect(d.restschuldCent).toBe(d.darlehen.reduce((a, x) => a + x.restschuldCent, 0));
    if (d.restschuldCent > 0) expect(d.beleihungBp).not.toBeNull();
  });

  it('eine vermietete Einheit zählt als AKTIV, Rendite ergibt sich aus Vertragsmiete mal zwölf', () => {
    expect(d.status.AKTIV).toBe(1);
    const miete = d.einheiten[0]?.kaltmieteCent ?? 0;
    expect(d.bruttorenditeBp).toBe(Math.round((miete * 12 * 10_000) / d.kaufpreisCent));
    expect(d.leerstand).toBeNull();
  });

  it('ein beendeter Vertrag zählt nicht mehr in der Rendite, auch nicht neben dem des Nachmieters', () => {
    const [mvId, mv] =
      Object.entries(s.mietvertraege).find(([, v]) => v.einheitId === d.einheiten[0]?.id) ?? [];
    if (!mvId || !mv) throw new Error('kein Mietvertrag');
    const beendet = { ...mv, ende: s.uhr.monat };
    const allein = { ...s, mietvertraege: { ...s.mietvertraege, [mvId]: beendet } };
    expect(objektDetail(allein, WELT, id).bruttorenditeBp).toBe(0);
    const nachmieter = { ...s.mietvertraege, [mvId]: beendet, MV99: { ...mv, id: 'MV99' } };
    expect(objektDetail({ ...s, mietvertraege: nachmieter }, WELT, id).bruttorenditeBp).toBe(
      d.bruttorenditeBp,
    );
  });

  it('Cashflow Ist enthält Mieten, Hausgeld, Zinsen und Tilgung des letzten Monats', () => {
    const monat = s.uhr.monat - 1;
    const erwartet = s.journal
      .filter(
        (b) =>
          b.monat === monat &&
          [
            'MIETE_KALT',
            'BK_VORAUSZAHLUNG',
            'HAUSGELD_UMLAGEF',
            'HAUSGELD_NICHT_UMLAGEF',
            'HAUSGELD_RUECKLAGE_ZUFUEHRUNG',
            'HAUSGELD_SPITZE',
            'GRUNDSTEUER',
            'SONDERUMLAGE',
            'NKA_SALDO',
            'ZINS_DARLEHEN',
            'TILGUNG',
          ].includes(b.art) &&
          (b.objektId === id ||
            (b.darlehenId !== undefined && s.objekte[id]?.darlehenIds.includes(b.darlehenId))),
      )
      .reduce((a, b) => a + b.betragCent, 0);
    expect(d.cashflowIst.nachFinanzierungCent).toBe(erwartet);
    const c = d.cashflowIst;
    expect(c.mietenCent + c.hausgeldCent + c.zinsenCent + c.tilgungCent).toBe(c.nachFinanzierungCent);
  });

  it('unbekanntes Objekt wirft', () => {
    expect(() => objektDetail(s, WELT, 'O99')).toThrow(RangeError);
  });
});
