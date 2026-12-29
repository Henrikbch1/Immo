import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type BefehlDaten, validieren } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import type { RegelStatisch } from '../regeln/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { bremen, MPB_GILT, monate, SEED, startMitObjekt, tue } from '../testhelfer/bestand.ts';
import { baueWelt } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { erhoehungsMaximum, indexMieteCent, mieteAm, pruefeErhoehung, wirksamAb } from './mieterhoehung.ts';
import type { Mietvertrag } from './typen.ts';

const regel = (id: string, praefix: string, wert: number, ab = monthIndex(2024, 1)): RegelStatisch => ({
  id,
  thema: 'kappungsgrenze',
  arsPraefixe: [praefix],
  wert,
  einheit: 'bp',
  gueltigAb: ab,
  prio: 0,
  quelle: 'Testquelle § 558 Abs. 3 BGB',
  status: 'BELEGT',
  stand: '2026-12-01',
});
const WELT = baueWelt([bremen(MPB_GILT)], {
  regeln: [regel('hb-kappung', bremen().ars, 1_500)],
  bundesregeln: [regel('bund-kappung', '', 2_000, monthIndex(2000, 1))],
});

/** Ohne gesenkte Kappungsgrenze: Dort gilt der Deckel der Indexmiete nicht (Z29, geprüft in mietart.test.ts). */
const OHNE_DECKEL = baueWelt([bremen(MPB_GILT)], {
  bundesregeln: [regel('bund-kappung', '', 2_000, monthIndex(2000, 1))],
});

/** Stand mit zahlungstreuem Mieter und niedriger Miete (Spielraum bis zur Vergleichsmiete). */
function stand(mieteCent = 20_000, aenderung: Partial<Mietvertrag> = {}): Spielstand {
  const s = startMitObjekt(WELT);
  // Ohne Vorgeschichte beim Verkäufer: der Vertrag beginnt mit der Übergabe (die Vorgeschichte prüft uebernahme.test.ts).
  const { letzteErhoehung: _l, historie: _h, ...roh } = s.mietvertraege.MV1 as Mietvertrag;
  const mv: Mietvertrag = { ...roh, beginn: (s.objekte.O1 as Spielstand['objekte'][string]).nlw };
  const m = s.mieter[mv.mieterId] as Spielstand['mieter'][string];
  return {
    ...s,
    mieter: { ...s.mieter, [m.id]: { ...m, latent: { ...m.latent, zahlungsneigungBp: 10_000 as never } } },
    mietvertraege: { ...s.mietvertraege, MV1: { ...mv, kaltmieteCent: cents(mieteCent), ...aenderung } },
  };
}
const mv1 = (s: Spielstand) => s.mietvertraege.MV1 as Mietvertrag;
/** Erst nach der Wartezeit zum Indexvertrag machen: Bei Index zieht ein Mieter, der weit über der Vergleichsmiete zahlt, eher aus (Z29). */
const alsIndex = (s: Spielstand, indexBasis?: number): Spielstand => ({
  ...s,
  mietvertraege: {
    ...s.mietvertraege,
    MV1: { ...mv1(s), art: 'INDEX', ...(indexBasis !== undefined ? { indexBasis } : {}) },
  },
});
const befehlFuer = (s: Spielstand, daten: BefehlDaten) =>
  ({ ...daten, id: `${s.uhr.monat}-${s.uhr.befehlNr}`, monat: s.uhr.monat }) as Parameters<
    typeof validieren
  >[1];

describe('Goldens', () => {
  it('Index: 720 € × 125,8 / 119,8 = 756,06 €', () => {
    expect(indexMieteCent(cents(72_000), 1_258, 1_198)).toBe(75_606);
  });

  it('Kappung (03 S-22): Miete vor drei Jahren 540 €, Kappung 15 %, Vergleichsmiete 648 € ergibt 621,00 €', () => {
    const m = erhoehungsMaximum(cents(54_000), 1_500, cents(64_800));
    expect(m).toEqual({ kappungCent: 62_100, maximumCent: 62_100 });
    expect(erhoehungsMaximum(cents(54_000), 1_500, cents(60_000)).maximumCent).toBe(60_000);
    // Umlagen nach § 559 im Zeitraum zählen nicht gegen die Kappung (§ 558 Abs. 3 Satz 1 BGB).
    expect(erhoehungsMaximum(cents(54_000), 1_500, cents(80_000), 10_000).kappungCent).toBe(72_100);
  });

  it('Property (AK-S22-1, INV-27): das Maximum ist nie größer als eine der beiden Grenzen', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 500_000 }),
        fc.integer({ min: 0, max: 3_000 }),
        fc.integer({ min: 1, max: 900_000 }),
        (basis, kappung, vergleich) => {
          const m = erhoehungsMaximum(cents(basis), kappung, cents(vergleich));
          expect(m.maximumCent).toBeLessThanOrEqual(m.kappungCent);
          expect(m.maximumCent).toBeLessThanOrEqual(vergleich);
        },
      ),
    );
  });
});

describe('Prüfung der Erhöhung (pruefeErhoehung)', () => {
  it('Sperrfristen: 14 Monate unverändert bis Wirksamkeit reichen nicht, 15 schon', () => {
    const s = stand();
    const u = mv1(s).beginn;
    const vor = pruefeErhoehung(s, WELT, 'MV1', plusMonate(u, 11));
    expect(vor.wege[0]).toMatchObject({ weg: 'VERGLEICHSMIETE_558', zulaessig: false, grund: 'SPERRFRIST' });
    expect(vor.fruehesterVersand).toBe(plusMonate(u, 12));
    expect(vor.wirksamAb).toBe(plusMonate(u, 15));
    const ab = pruefeErhoehung(s, WELT, 'MV1', plusMonate(u, 12));
    expect(ab.wege[0]).toMatchObject({ weg: 'VERGLEICHSMIETE_558', zulaessig: true });
  });

  it('Sperrfristen: 11 Monate seit letzter Erhöhung reichen nicht, 12 schon', () => {
    const l = monthIndex(2025, 3);
    const s = stand(20_000, { beginn: monthIndex(2023, 1), letzteErhoehung: l });
    const p = pruefeErhoehung(s, WELT, 'MV1', plusMonate(l, 11));
    expect(p.sperrfristen.seitLetzter12ErfuelltAb).toBe(plusMonate(l, 12));
    expect(p.wege[0]?.zulaessig).toBe(false);
    expect(pruefeErhoehung(s, WELT, 'MV1', plusMonate(l, 12)).wege[0]?.zulaessig).toBe(true);
  });

  it('Wirksamkeit: Zugang t ergibt t+3 bei Vergleichsmiete, t+2 beim Index', () => {
    const t = monthIndex(2026, 12);
    expect(wirksamAb(t)).toBe(plusMonate(t, 3));
    expect(wirksamAb(t, 'INDEX_557B')).toBe(plusMonate(t, 2));
  });

  it('Staffel sperrt § 558, Index sperrt § 558; der Grund steht dabei', () => {
    const spaet = monthIndex(2030, 1);
    const staffel = pruefeErhoehung(stand(20_000, { art: 'STAFFEL' }), WELT, 'MV1', spaet);
    expect(staffel.wege.find((w) => w.weg === 'VERGLEICHSMIETE_558')).toMatchObject({
      zulaessig: false,
      grund: 'STAFFEL_VEREINBART',
    });
    const index = pruefeErhoehung(stand(20_000, { art: 'INDEX' }), WELT, 'MV1', spaet);
    expect(index.wege.find((w) => w.weg === 'VERGLEICHSMIETE_558')).toMatchObject({
      zulaessig: false,
      grund: 'INDEX_VEREINBART',
    });
    expect(index.wege.find((w) => w.weg === 'MODERNISIERUNG_559')?.zulaessig).toBe(false);
  });

  it('Grenzen tragen die Regel mit Quelle und Stand; Bremen 15 %, ohne Regel 20 %', () => {
    const s = stand(54_000);
    const p = pruefeErhoehung(s, WELT, 'MV1', plusMonate(mv1(s).beginn, 12));
    expect(p.grenzen?.kappung).toMatchObject({ wert: 1_500, regelId: 'hb-kappung', stand: '2026-12-01' });
    expect(p.grenzen?.kappung.quelle).toContain('§ 558');
    expect(p.grenzen?.kappungCent).toBe(62_100);
    const ohne = baueWelt([bremen(MPB_GILT)]);
    const q = pruefeErhoehung(s, ohne, 'MV1', plusMonate(mv1(s).beginn, 12));
    expect(q.grenzen?.kappung).toMatchObject({ wert: 2_000, herkunft: 'DEFAULT', status: 'BELEGT' });
  });

  it('Miete vor drei Jahren kommt aus der Historie', () => {
    const mv = {
      ...mv1(stand()),
      beginn: monthIndex(2020, 1),
      kaltmieteCent: cents(70_000),
      historie: [
        { ab: monthIndex(2020, 1), kaltmieteCent: cents(54_000) },
        { ab: monthIndex(2025, 1), kaltmieteCent: cents(70_000) },
      ],
    };
    expect(mieteAm(mv, monthIndex(2023, 6))).toBe(54_000);
    expect(mieteAm(mv, monthIndex(2025, 1))).toBe(70_000);
  });
});

describe('Befehl und Ablauf', () => {
  const frei = (s: Spielstand) => monate(s, WELT, 12);

  it('über dem Maximum wird verweigert, nicht gekappt; genau am Maximum geht', () => {
    const s = frei(stand());
    const p = pruefeErhoehung(s, WELT, 'MV1', s.uhr.monat);
    const max = p.grenzen?.maximumCent as number;
    expect(max).toBeGreaterThan(mv1(s).kaltmieteCent);
    const zuHoch = befehlFuer(s, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: max + 1,
      grundlage: 'VERGLEICHSMIETE_558',
    });
    expect(validieren(s, zuHoch, WELT)?.code).toBe('BETRAG_UEBER_MAXIMUM');
    const passt = befehlFuer(s, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: max,
      grundlage: 'VERGLEICHSMIETE_558',
    });
    expect(validieren(s, passt, WELT)).toBeNull();
    const index = befehlFuer(s, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: max,
      grundlage: 'INDEX_557B',
    });
    expect(validieren(s, index, WELT)?.code).toBe('ERHOEHUNG_UNZULAESSIG');
  });

  it('vor Ablauf der Sperrfrist nicht möglich, mit Hinweis auf den frühesten Versand', () => {
    const s = stand();
    const b = befehlFuer(s, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: 21_000,
      grundlage: 'VERGLEICHSMIETE_558',
    });
    const f = validieren(s, b, WELT);
    expect(f?.code).toBe('ERHOEHUNG_UNZULAESSIG');
    expect(f?.params.grund).toBe('SPERRFRIST');
  });

  it('Vormerken, Versand mit dem Monatswechsel, Wirksamkeit nach drei Monaten, Miete steigt', () => {
    let gesehen = false;
    for (const x of 'abcdefgh') {
      let s = frei(stand());
      s = { ...s, meta: { ...s.meta, seed: s.meta.seed.slice(0, -1) + x } };
      const t = s.uhr.monat;
      const max = pruefeErhoehung(s, WELT, 'MV1', t).grenzen?.maximumCent as number;
      s = tue(s, WELT, {
        typ: 'mieterhoehungVormerken',
        mvId: 'MV1',
        betragCent: max,
        grundlage: 'VERGLEICHSMIETE_558',
      });
      expect(mv1(s).vormerkung).toMatchObject({
        stand: 'VORGEMERKT',
        versandMonat: t,
        wirksamAb: plusMonate(t, 3),
      });
      s = monate(s, WELT, 1);
      if (mv1(s).vormerkung?.stand !== 'ZUGESTIMMT') continue;
      gesehen = true;
      const alt = mv1(s).kaltmieteCent;
      s = monate(s, WELT, 1);
      expect(mv1(s).kaltmieteCent).toBe(alt);
      s = monate(s, WELT, 1);
      expect(mv1(s).kaltmieteCent).toBe(max);
      expect(mv1(s).letzteErhoehung).toBe(plusMonate(t, 3));
      expect(mv1(s).vormerkung).toBeUndefined();
      expect(pruefeInvarianten(s)).toEqual([]);
      s = monate(s, WELT, 1);
      const gebucht = s.journal.filter((b) => b.art === 'MIETE_KALT' && b.monat === plusMonate(t, 3));
      expect(gebucht.map((b) => b.betragCent)).toEqual([max]);
      break;
    }
    expect(gesehen).toBe(true);
  });

  it('Ablehnung: Entscheidung mit Klage oder Verzicht; Klage kostet, nicht umlagefähig', () => {
    let gesehen = false;
    for (const x of 'abcdefghijkl') {
      let s = frei(stand());
      s = { ...s, meta: { ...s.meta, seed: s.meta.seed.slice(0, -1) + x } };
      const max = pruefeErhoehung(s, WELT, 'MV1', s.uhr.monat).grenzen?.maximumCent as number;
      s = tue(s, WELT, {
        typ: 'mieterhoehungVormerken',
        mvId: 'MV1',
        betragCent: max,
        grundlage: 'VERGLEICHSMIETE_558',
      });
      s = monate(s, WELT, 1);
      const n = Object.values(s.posteingang).find((m) => m.code === 'MIETERHOEHUNG_ABGELEHNT');
      if (!n) continue;
      gesehen = true;
      expect(n).toMatchObject({ status: 'OFFEN', optionen: ['klage', 'verzichten'] });
      const giro = s.konten.giroCent;
      s = tue(s, WELT, { typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'klage' });
      expect(mv1(s).vormerkung?.stand).toBe('KLAGE');
      expect(s.konten.giroCent).toBeLessThan(giro);
      expect(s.posteingang[n.id]?.status).toBe('ENTSCHIEDEN');
      expect(s.journal.some((b) => b.art === 'RECHTSKOSTEN_MIETER')).toBe(true);
      break;
    }
    expect(gesehen).toBe(true);
  });

  it('Staffel: die Stufe greift im Monat ihres Beginns (B06)', () => {
    const t = monthIndex(2027, 6);
    let s = stand(50_000, { art: 'STAFFEL', staffel: [{ ab: t, kaltmieteCent: cents(52_000) }] });
    for (let i = 0; i < 12 && s.uhr.monat < t; i++) s = monate(s, WELT, 1);
    s = monate(s, WELT, 1);
    expect(mv1(s).kaltmieteCent).toBe(52_000);
    expect(mv1(s).letzteErhoehung).toBe(t);
    expect(SEED.length).toBeGreaterThan(0);
    expect(monthIndex(2026, 1) as MonthIndex).toBeLessThan(t);
  });

  it('Index (§ 557b): Anpassung aus dem VPI-Verhältnis, ohne Zustimmung, wirksam nach zwei Monaten, neue Basis', () => {
    const basis = 1_000_000;
    let s = alsIndex(frei(stand(72_000)), basis);
    s = { ...s, makro: { ...(s.makro as NonNullable<Spielstand['makro']>), vpiIdx: 1_050_000 } };
    const t = s.uhr.monat;
    const p = pruefeErhoehung(s, OHNE_DECKEL, 'MV1', t);
    expect(p.wege.find((w) => w.weg === 'INDEX_557B')).toEqual({ weg: 'INDEX_557B', zulaessig: true });
    expect(p.index).toMatchObject({
      basis,
      aktuell: 1_050_000,
      mieteCent: 75_600,
      wirksamAb: plusMonate(t, 2),
    });
    const zuViel = befehlFuer(s, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: 75_601,
      grundlage: 'INDEX_557B',
    });
    expect(validieren(s, zuViel, OHNE_DECKEL)?.code).toBe('BETRAG_UEBER_MAXIMUM');
    s = tue(s, OHNE_DECKEL, {
      typ: 'mieterhoehungVormerken',
      mvId: 'MV1',
      betragCent: 75_600,
      grundlage: 'INDEX_557B',
    });
    expect(mv1(s).vormerkung).toMatchObject({ vpiIdx: 1_050_000, wirksamAb: plusMonate(t, 2) });
    s = monate(s, OHNE_DECKEL, 1);
    expect(mv1(s).vormerkung?.stand).toBe('ZUGESTIMMT');
    s = monate(s, OHNE_DECKEL, 1);
    expect(mv1(s).kaltmieteCent).toBe(75_600);
    expect(mv1(s).indexBasis).toBe(1_050_000);
    expect(mv1(s).letzteErhoehung).toBe(plusMonate(t, 2));
    // Danach bleibt die Miete ein Jahr unverändert (§ 557b Abs. 2).
    const danach = pruefeErhoehung(s, OHNE_DECKEL, 'MV1', s.uhr.monat);
    expect(danach.wege.find((w) => w.weg === 'INDEX_557B')?.grund).toBe('SPERRFRIST');
    expect(danach.index?.fruehesterVersand).toBe(plusMonate(t, 12));
  });

  it('Index ohne Basis bleibt gesperrt (VPI_FEHLT); ohne Anstieg kein Spielraum', () => {
    const ohne = pruefeErhoehung(alsIndex(frei(stand(72_000))), WELT, 'MV1', monthIndex(2030, 1));
    expect(ohne.wege.find((w) => w.weg === 'INDEX_557B')?.grund).toBe('VPI_FEHLT');
    const s = alsIndex(frei(stand(72_000)), 2_000_000);
    const flach = pruefeErhoehung(s, WELT, 'MV1', s.uhr.monat);
    expect(flach.wege.find((w) => w.weg === 'INDEX_557B')?.grund).toBe('KEIN_SPIELRAUM');
  });
});
