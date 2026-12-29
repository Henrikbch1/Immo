import { describe, expect, it } from 'vitest';
import { bestandAusHauptbuch, personVon } from '../bank/bestand.ts';
import { befehl, validieren } from '../befehle/befehle.ts';
import { cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Buchung, Spielstand } from '../speichern/spielstand.ts';
import { objektZeitbedarf } from '../spieler/zeitbudget.ts';
import { type AfaBasis, afa, afaKumuliertVor, pausenMonate } from '../steuer/afa.ts';
import { ergebnisObjektJahr } from '../steuer/ergebnis.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { erloesWasserfall } from '../verkauf/wasserfall.ts';
import { leerstandMonate } from '../versicherung/select.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { dasZuhause, ersparteMieteCent, lebenshaltungCent, mieteEntfaelltAb } from './select.ts';

const welt = weltMit(MPB_GILT);

/** Wohnung O1 in Bremen, der Mieter ist ausgezogen, und du lebst auch in Bremen. */
function leer(): Spielstand {
  const s = startMitObjekt(welt, SEED);
  const { mvId: _, ...e } = s.einheiten.E1 as Spielstand['einheiten'][string];
  return {
    ...s,
    mietvertraege: {},
    konten: { ...s.konten, treuhand: {} },
    spieler: { ...s.spieler, regionId: 'R01' },
    einheiten: { ...s.einheiten, E1: { ...e, status: 'LEER_HERRICHTUNG' } },
  };
}
const start = leer();
const ein = (s: Spielstand) => tue(s, welt, { typ: 'selbstEinziehen', einheitId: 'E1' });
const aus = (s: Spielstand) => tue(s, welt, { typ: 'ausziehen', einheitId: 'E1' });
const fehler = (s: Spielstand, typ: 'selbstEinziehen' | 'ausziehen' = 'selbstEinziehen') =>
  validieren(s, befehl(s, { typ, einheitId: 'E1' }), welt)?.code ?? null;
const summe = (b: Buchung[], art: string) => b.filter((x) => x.art === art).map((x) => x.betragCent);

describe('Einziehen', () => {
  it('geht nur in eine leere Eigentumswohnung in deiner Region und nur einmal', () => {
    expect(fehler(start)).toBeNull();
    expect(fehler(startMitObjekt(welt, SEED))).toBe('EINZUG_NICHT_LEER');
    expect(fehler({ ...start, spieler: { ...start.spieler, regionId: 'R99' } })).toBe('EINZUG_ANDERE_REGION');
    const o = start.objekte.O1 as Spielstand['objekte'][string];
    expect(fehler({ ...start, objekte: { O1: { ...o, art: 'MFH' } } })).toBe('EINZUG_NUR_WOHNUNG');
    const zweites = {
      ...start,
      objekte: { ...start.objekte, O2: { ...o, id: 'O2', eigennutzung: [{ ab: o.nlw }] } },
    };
    expect(fehler(zweites)).toBe('EINZUG_SCHON_EIGENTUM');
    expect(fehler(start, 'ausziehen')).toBe('EINHEIT_STATUS');
    expect(fehler(ein(start))).toBe('EINZUG_NICHT_LEER');
  });

  it('nach der Kündigungsfrist entfällt deine Miete, vorher zahlst du doppelt', () => {
    const s = ein(start);
    const { monat } = s.uhr;
    expect(summe(s.journal, 'UMZUG')).toEqual([-pw('player.umzug.kosten')]);
    expect(dasZuhause(s)).toMatchObject({ seit: monat });
    expect(ersparteMieteCent(s, plusMonate(monat, 2))).toBe(0);
    expect(mieteEntfaelltAb(monat)).toBe(monat + 3);
    const x = monate(s, welt, 5);
    const leben = x.journal
      .filter((b) => b.art === 'LEBENSHALTUNG' && b.monat >= monat)
      .map((b) => -b.betragCent);
    const voll = s.spieler.lebenshaltungMonatCent;
    const ohne = voll - s.spieler.finanzen.wohnkostenMonatCent;
    expect(leben).toEqual([voll, voll, voll, ohne, ohne]);
    expect(lebenshaltungCent(x)).toBe(ohne);
    expect(pruefeInvarianten(x)).toEqual([]);
  });

  it('ist kein Leerstand, bringt keine Bewerber und keine Miete', () => {
    const x = monate(ein(start), welt, 8);
    expect(x.einheiten.E1?.status).toBe('SELBST');
    expect(leerstandMonate(x, 'O1', x.uhr.monat)).toBe(0);
    expect(leerstandMonate(monate(start, welt, 8), 'O1', x.uhr.monat)).toBeGreaterThan(5);
    expect(x.journal.some((b) => b.monat >= start.uhr.monat && b.art === 'MIETE_KALT')).toBe(false);
    expect(objektZeitbedarf(x, 'O1', undefined)).toBeLessThan(objektZeitbedarf(start, 'O1', undefined));
  });

  it('die Bank setzt statt deiner Miete die laufenden Kosten deiner Wohnung an', () => {
    const s = monate(start, welt, 1);
    const x = ein(s);
    const p = personVon(x);
    expect(p.wohnkostenMonatCent).toBeLessThan(personVon(s).wohnkostenMonatCent);
    expect(p.wohnkostenMonatCent).toBeGreaterThan(0);
    expect(p.lebenshaltungIstMonatCent).toBe(personVon(s).lebenshaltungIstMonatCent);
    expect(bestandAusHauptbuch(x, welt)[0]?.nkmIstMonatCent).toBe(0);
  });

  it('nach dem Auszug zahlst du wieder Miete und kannst vermieten', () => {
    const drin = monate(ein(start), welt, 6);
    const s = aus(drin);
    expect(s.objekte.O1?.eigennutzung).toEqual([{ ab: start.uhr.monat, bis: drin.uhr.monat }]);
    expect(dasZuhause(s)).toBeNull();
    expect(lebenshaltungCent(s)).toBe(s.spieler.lebenshaltungMonatCent);
    const inserat = { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: 40_000, kanal: 'SELBST' } as const;
    expect(validieren(s, befehl(s, inserat), welt)).toBeNull();
    // Zwei Umzüge in einem Jahr: Der zweite Zeitraum steht neben dem ersten.
    expect(ein(monate(s, welt, 1)).objekte.O1?.eigennutzung).toHaveLength(2);
  });
});

describe('Steuer', () => {
  const basis: AfaBasis = {
    gebaeudeAkCent: 12_000_000 as AfaBasis['gebaeudeAkCent'],
    bodenAkCent: 0 as AfaBasis['bodenAkCent'],
    satzBp: 200 as AfaBasis['satzBp'],
    methode: 'LINEAR',
    start: monthIndex(2027, 4),
    quelleAufteilung: 'REFERENZ',
    tranchen: [],
  };

  it('AfA läuft in den Monaten der Eigennutzung nicht', () => {
    const b = { ...basis, pausen: [{ ab: monthIndex(2027, 7), bis: monthIndex(2028, 3) }] };
    // 2.400 € im Jahr, 200 € im Monat: 2027 bleiben April bis Juni, 2028 April bis Dezember.
    expect([2027, 2028, 2029].map((j) => afa(b, j))).toEqual([60_000, 180_000, 240_000]);
    expect(pausenMonate(b, b.start, 2027)).toBe(6);
    expect(afaKumuliertVor(b, 2029)).toBe(240_000);
    expect(afa({ ...basis, pausen: [{ ab: monthIndex(2027, 1) }] }, 2028)).toBe(0);
    const verkauft = { ...basis, ende: monthIndex(2028, 6), pausen: [{ ab: monthIndex(2028, 5) }] };
    expect(afa(verkauft, 2028)).toBe(80_000);
  });

  it('wer das ganze Jahr selbst dort wohnt, hat weder Werbungskosten noch AfA', () => {
    const jahr = 2028;
    let s = ein(start);
    while (s.uhr.monat <= monthIndex(jahr, 12)) s = monate(s, welt, 1);
    const e = ergebnisObjektJahr(s, 'O1', jahr);
    expect(e).toMatchObject({
      einnahmenCent: 0,
      werbungskostenCent: 0,
      afaCent: 0,
      ergebnisCent: 0,
      afaMonate: 0,
    });
    expect(e?.selbstgenutzt?.monate).toBe(12);
    expect(e?.selbstgenutzt?.kostenCent).toBeGreaterThan(0);
    // Dieselbe Wohnung leer und zu vermieten: Kosten und AfA zählen.
    let v = start;
    while (v.uhr.monat <= monthIndex(jahr, 12)) v = monate(v, welt, 1);
    expect(ergebnisObjektJahr(v, 'O1', jahr)?.ergebnisCent).toBeLessThan(0);
  });

  it('Golden: kaufen, drei Jahre wohnen, verkaufen: kein Steuerfall, vermietet schon', () => {
    const preis = cents(roundHalfAwayFromZero((start.objekte.O1?.kaufpreisCent ?? 0) * 1.5));
    const nach = (s: Spielstand) => {
      const x = monate(s, welt, 40);
      const e = erloesWasserfall(x, 'O1', preis, plusMonate(x.uhr.monat, 3), 'PRIVAT');
      if (!e) throw new Error('kein Wasserfall');
      return e;
    };
    const gewohnt = nach(ein(start));
    const leerstand = nach(start);
    expect(gewohnt.spekulation).toMatchObject({ grund: 'EIGENNUTZUNG', steuerbar: false });
    expect(gewohnt.wasserfall.steuerCent).toBe(0);
    expect(leerstand.spekulation.steuerbar).toBe(true);
    expect(leerstand.wasserfall.steuerCent).toBeGreaterThan(0);
    // Ohne AfA ist auch der rechnerische Gewinn kleiner: Abgezogen wird nur, was die Steuer schon gemindert hat.
    expect(gewohnt.spekulation.gewinnCent).toBeLessThan(leerstand.spekulation.gewinnCent);
    // Wer nach einem Jahr wieder vermietet, zahlt.
    const kurz = nach(aus(monate(ein(start), welt, 12)));
    expect(kurz.spekulation.steuerbar).toBe(true);
  });
});
