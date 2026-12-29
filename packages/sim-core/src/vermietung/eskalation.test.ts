import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type BefehlDaten, validieren } from '../befehle/befehle.ts';
import { KATALOG } from '../befehle/katalog.ts';
import { cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { ESKALATIONS_BEFEHLE, kuendigungsSchwelleCent, stufeVon } from './eskalation.ts';
import { ERLAUBTE_UEBERGAENGE, uebergangErlaubt } from './lebenszyklus.ts';
import { mieterSicht } from './select.ts';
import type { Einheit, Mietvertrag } from './typen.ts';
import { stoerungBp, stundungsPlan, ursacheAusfall, zahlungswurf } from './zahlung.ts';

const WELT = weltMit(MPB_GILT);
const EINS = 10_000;

/** Spiel mit einem Mieter fester Zahlungsmerkmale. */
function mitMieter(neigung: number, faehigkeit: number, seed = SEED): Spielstand {
  const s = startMitObjekt(WELT, seed);
  const mv = s.mietvertraege.MV1 as Mietvertrag;
  const m = s.mieter[mv.mieterId] as Spielstand['mieter'][string];
  return {
    ...s,
    mieter: {
      ...s.mieter,
      [m.id]: {
        ...m,
        latent: {
          ...m.latent,
          zahlungsneigungBp: neigung as never,
          zahlungsfaehigkeitBp: faehigkeit as never,
        },
      },
    },
  };
}

/** Läuft Monat für Monat, bis der Mieter im Verzug ist (höchstens `max` Monate). */
function bisVerzug(s: Spielstand, max = 24): Spielstand {
  let x = s;
  for (let i = 0; i < max && (x.mietvertraege.MV1 as Mietvertrag).rueckstandCent === 0; i++)
    x = monate(x, WELT, 1);
  return x;
}

const mv1 = (s: Spielstand): Mietvertrag => s.mietvertraege.MV1 as Mietvertrag;
const e1 = (s: Spielstand): Einheit => s.einheiten.E1 as Einheit;

describe('Zahlungswurf, Ursache und Stundungsplan', () => {
  it('Stundungsplan: Rückstand durch Rückzahlungsmonate, aufgerundet', () => {
    expect(stundungsPlan(cents(300_000), 3).zusatzrateCent).toBe(100_000);
    expect(stundungsPlan(cents(100_001), 3).zusatzrateCent).toBe(33_334);
    expect(() => stundungsPlan(cents(100), 0)).toThrow(RangeError);
  });

  it('Ursache: unter der Schwelle UNFAEHIG, sonst UNWILLIG', () => {
    const schwelle = pw('lease.eskalation.faehigkeitSchwelle');
    expect(ursacheAusfall({ zahlungsfaehigkeitBp: (schwelle - 1) as never })).toBe('UNFAEHIG');
    expect(ursacheAusfall({ zahlungsfaehigkeitBp: schwelle as never })).toBe('UNWILLIG');
  });

  it('Stundung senkt die Störung nur bei Unvermögen', () => {
    const unfaehig = { zahlungsneigungBp: 5_000 as never, zahlungsfaehigkeitBp: 2_000 as never };
    const unwillig = { zahlungsneigungBp: 5_000 as never, zahlungsfaehigkeitBp: 9_000 as never };
    expect(stoerungBp(unfaehig, true)).toBeLessThan(stoerungBp(unfaehig, false));
    expect(stoerungBp(unwillig, true)).toBe(stoerungBp(unwillig, false));
  });

  it('Property: bessere Zahlungsfähigkeit zahlt bei Teilzahlung nie weniger', () => {
    const mv = { kaltmieteCent: cents(50_000), bkVorauszahlungCent: cents(10_000) };
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 9_999 }), fc.integer({ min: 0, max: 100 }), (a, k) => {
        const z = (f: number) =>
          zahlungswurf(
            mv,
            { zahlungsneigungBp: 0 as never, zahlungsfaehigkeitBp: f as never, quelle: 'ARBEIT' },
            strom(SEED, 'PAYMENT', 'p', k),
          );
        expect(z(a + 1).betragCent).toBeGreaterThanOrEqual(z(a).betragCent);
      }),
    );
  });

  it('Determinismus: gleicher Wurf je (Vertrag, Monat)', () => {
    const mv = { kaltmieteCent: cents(50_000), bkVorauszahlungCent: cents(10_000) };
    const latent = {
      zahlungsneigungBp: 2_000 as never,
      zahlungsfaehigkeitBp: 4_000 as never,
      quelle: 'ARBEIT' as const,
    };
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), (m) => {
        expect(zahlungswurf(mv, latent, strom(SEED, 'PAYMENT', 'MV1', m))).toEqual(
          zahlungswurf(mv, latent, strom(SEED, 'PAYMENT', 'MV1', m)),
        );
      }),
    );
  });
});

describe('Mahnwesen', () => {
  it('Befehlsweg: Mahnung, Abmahnung (nach Frist), Kündigung (ab Schwelle), Räumungsklage; Kosten nicht umlagefähig', () => {
    let s = bisVerzug(mitMieter(0, 2_000));
    expect(mv1(s).rueckstandCent).toBeGreaterThan(0);
    expect(mieterSicht(s, 'MV1').zahlung).not.toBe('REGULAER');
    expect(stufeVon(mv1(s))).toBe('KEINE');
    expect(validieren(s, { ...befehlFuer(s, { typ: 'abmahnen', mvId: 'MV1' }) })?.code).toBe(
      'ESKALATION_STUFE',
    );
    const giro0 = s.konten.giroCent;
    s = tue(s, WELT, { typ: 'mahnen', mvId: 'MV1' });
    expect(stufeVon(mv1(s))).toBe('MAHNUNG');
    expect(s.konten.giroCent).toBe(giro0 - pw('lease.eskalation.kosten.mahnung'));
    const kosten = s.journal.filter((b) => b.art === 'RECHTSKOSTEN_MIETER');
    expect(kosten).toHaveLength(1);
    expect(kosten[0]?.betragCent).toBe(-pw('lease.eskalation.kosten.mahnung'));
    // Frist: Abmahnung im selben Monat nicht möglich.
    expect(validieren(s, befehlFuer(s, { typ: 'abmahnen', mvId: 'MV1' }))?.code).toBe('FRIST_NICHT_ERREICHT');
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Kündigung verlangt den Mindestrückstand und überschreitet ihn nie knapp', () => {
    const s = bisVerzug(mitMieter(0, 2_000));
    const schwelle = kuendigungsSchwelleCent(mv1(s));
    const knapp = {
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv1(s), rueckstandCent: cents(schwelle - 1) } },
    };
    expect(validieren(knapp, befehlFuer(knapp, { typ: 'kuendigenWegenVerzug', mvId: 'MV1' }))?.code).toBe(
      'RUECKSTAND_ZU_GERING',
    );
    const genug = {
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv1(s), rueckstandCent: cents(schwelle) } },
    };
    expect(validieren(genug, befehlFuer(genug, { typ: 'kuendigenWegenVerzug', mvId: 'MV1' }))).toBeNull();
    const k = tue(genug, WELT, { typ: 'kuendigenWegenVerzug', mvId: 'MV1' });
    expect(e1(k).status).toBe('KUENDIGUNG');
    expect(k.konten.treuhand.MV1).toBe(genug.konten.treuhand.MV1);
  });

  it('Stundung: Ratenplan wirkt, Rate kommt zum Soll, Rückstand sinkt', () => {
    let s = mitMieter(9_900, 2_000);
    const vor = cents(300_000);
    s = {
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv1(s), rueckstandCent: vor, unter: 'VERZUG' } },
    };
    s = tue(s, WELT, { typ: 'stunden', mvId: 'MV1', monate: 3 });
    expect(mv1(s).unter).toBe('STUNDUNG');
    expect(mv1(s).stundung?.zusatzrateCent).toBe(Math.ceil(vor / 3));
    expect(validieren(s, befehlFuer(s, { typ: 'stunden', mvId: 'MV1', monate: 3 }))?.code).toBe(
      'ESKALATION_STUFE',
    );
    s = monate(s, WELT, 4);
    expect(mv1(s).stundung).toBeUndefined();
    expect(mv1(s).rueckstandCent).toBeLessThan(vor);
  });

  it('es gibt keinen Befehl für Eigenmacht', () => {
    const typen = [...ESKALATIONS_BEFEHLE, ...Object.keys(KATALOG)];
    for (const t of typen) expect(t).not.toMatch(/eigenmacht|raeumen$|schloss|aussperren|selbstraeumung/i);
    expect(ESKALATIONS_BEFEHLE).toEqual([
      'mahnen',
      'abmahnen',
      'stunden',
      'kuendigenWegenVerzug',
      'raeumungsklage',
    ]);
  });
});

describe('Lebenszyklus', () => {
  it('Zustandsautomat: erlaubte Übergänge als Tabelle, unerlaubte werden verweigert', () => {
    expect(ERLAUBTE_UEBERGAENGE).toEqual({
      LEER_HERRICHTUNG: ['INSERIERT', 'SELBST'],
      SELBST: ['LEER_HERRICHTUNG'],
      INSERIERT: ['AUSWAHL', 'LEER_HERRICHTUNG'],
      AUSWAHL: ['INSERIERT', 'VERTRAG', 'AKTIV'],
      VERTRAG: ['AKTIV'],
      AKTIV: ['KUENDIGUNG'],
      KUENDIGUNG: ['AKTIV', 'RAEUMUNG', 'AUSZUG'],
      RAEUMUNG: ['AUSZUG'],
      AUSZUG: ['LEER_HERRICHTUNG'],
    });
    expect(uebergangErlaubt('AKTIV', 'AUSZUG')).toBe(false);
    expect(uebergangErlaubt('LEER_HERRICHTUNG', 'AKTIV')).toBe(false);
    expect(uebergangErlaubt('RAEUMUNG', 'AKTIV')).toBe(false);
  });

  it('Langzeitrate der Mieterkündigungen liegt im Band der Jahresrate', () => {
    let kuendigungen = 0;
    let monateGesamt = 0;
    for (let i = 0; i < 4_000; i++) {
      const p = Math.floor(pw('lease.fluktuation.jahrBp') / 12);
      if (strom(SEED, 'TURNOVER', `MV${i % 40}`, Math.floor(i / 40)).zahl(0) * EINS < p) kuendigungen++;
      monateGesamt++;
    }
    const jahrBp = (kuendigungen * 12 * EINS) / monateGesamt;
    expect(Math.abs(jahrBp - pw('lease.fluktuation.jahrBp'))).toBeLessThan(250);
  });

  it('Mieterwechsel über 24 Monate sichtbar; Kaution wird bei Auszug abgerechnet (INV-24)', () => {
    let gesehen = false;
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((x) => SEED.slice(0, -1) + x)) {
      let s = startMitObjekt(WELT, seed);
      s = monate(s, WELT, 60);
      const auszug = Object.values(s.posteingang).find((n) => n.code === 'MIETER_AUSZUG');
      if (!auszug) continue;
      gesehen = true;
      expect(auszug.params.grund).toBe('MIETER');
      const alt = s.mietvertraege.MV1 as Mietvertrag;
      expect(alt.ende).toBeDefined();
      expect(Object.hasOwn(s.konten.treuhand, 'MV1')).toBe(false);
      expect(pruefeInvarianten(s)).toEqual([]);
      expect(s.journal.reduce((x, b) => x + b.betragCent, 0)).toBe(s.konten.giroCent);
      break;
    }
    expect(gesehen).toBe(true);
  });

  it('Leerstand: Eigentümer trägt das volle Hausgeld, keine Betriebskosten-Vorauszahlung (INV-36)', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((x) => SEED.slice(0, -1) + x)) {
      const s = monate(startMitObjekt(WELT, seed), WELT, 60);
      const e = e1(s);
      if (e.status !== 'LEER_HERRICHTUNG') continue;
      const ab = e.seit;
      const nach = monate(s, WELT, 3);
      const spaeter = nach.journal.filter((b) => b.monat >= ab + 1);
      expect(spaeter.some((b) => b.art === 'BK_VORAUSZAHLUNG' || b.art === 'MIETE_KALT')).toBe(false);
      const hausgeld = spaeter.filter((b) => b.art.startsWith('HAUSGELD') && b.art !== 'HAUSGELD_SPITZE');
      expect(hausgeld.length).toBeGreaterThan(0);
      expect(hausgeld.every((b) => b.betragCent < 0)).toBe(true);
      return;
    }
    throw new Error('kein Seed mit Auszug gefunden');
  });
});

describe('Eskalation endet immer (Property über zufällige Befehlsfolgen)', () => {
  it('Kündigung und Räumung dauern höchstens Geduld plus Räumungsdauer; Treuhand und Hauptbuch bleiben stimmig', () => {
    const grenze = pw('lease.eskalation.geduld') + pw('lease.raeumung.dauerMax') + 2;
    const wahl: BefehlDaten['typ'][] = [
      'mahnen',
      'abmahnen',
      'stunden',
      'kuendigenWegenVerzug',
      'raeumungsklage',
    ];
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 40, maxLength: 40 }),
        fc.integer({ min: 0, max: 5 }),
        (folge, sn) => {
          let s = mitMieter(0, sn % 2 === 0 ? 2_000 : 8_000, SEED.slice(0, -1) + 'abcdef'[sn]);
          let imVerfahren = 0;
          for (const w of folge) {
            const typ = w < wahl.length ? wahl[w] : undefined;
            if (typ !== undefined) {
              const daten = { typ, mvId: 'MV1', ...(typ === 'stunden' ? { monate: 3 } : {}) } as BefehlDaten;
              const b = befehlFuer(s, daten);
              if (validieren(s, b, WELT) === null) s = tue(s, WELT, daten);
            }
            s = monate(s, WELT, 1);
            const st = e1(s).status;
            imVerfahren = st === 'KUENDIGUNG' || st === 'RAEUMUNG' ? imVerfahren + 1 : 0;
            expect(imVerfahren).toBeLessThanOrEqual(grenze);
          }
          expect(pruefeInvarianten(s)).toEqual([]);
          expect(s.journal.reduce((x, b) => x + b.betragCent, 0)).toBe(s.konten.giroCent);
          expect(monthIndex(2026, 1)).toBeLessThan(s.uhr.monat);
        },
      ),
      { numRuns: 12 },
    );
  });
});

function befehlFuer(s: Spielstand, daten: BefehlDaten) {
  return { ...daten, id: `${s.uhr.monat}-${s.uhr.befehlNr}`, monat: s.uhr.monat } as Parameters<
    typeof validieren
  >[1];
}
