import { describe, expect, it } from 'vitest';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import type { Einheit } from '../vermietung/typen.ts';
import { kaufReview } from './kaufReview.ts';

const WELT = weltMit(MPB_GILT);

function leerStellen(s: Spielstand): Spielstand {
  const e = s.einheiten.E1 as Einheit;
  const { mvId, ...ohneMv } = e;
  const { [mvId as string]: _v, ...mvRest } = s.mietvertraege;
  const { [mvId as string]: _t, ...treuRest } = s.konten.treuhand;
  void _v;
  void _t;
  return {
    ...s,
    einheiten: { ...s.einheiten, E1: { ...ohneMv, status: 'LEER_HERRICHTUNG' } },
    mietvertraege: mvRest,
    konten: { ...s.konten, treuhand: treuRest },
  };
}

describe('kaufReview', () => {
  const s0 = startMitObjekt(WELT);
  const faellig = s0.review.O1?.faellig ?? 0;

  it('liefert null ohne Objekt', () => {
    expect(kaufReview(s0, 'O99')).toBeNull();
  });

  it('der Termin liegt review.nachMonaten nach der Übergabe', () => {
    expect(faellig - s0.uhr.monat).toBeLessThanOrEqual(pw('review.nachMonaten'));
  });

  it('Nachricht KAUF_REVIEW erscheint im Fälligkeitsmonat, einmal', () => {
    const s = monate(s0, WELT, faellig - s0.uhr.monat + 1);
    const treffer = Object.values(s.posteingang).filter((n) => n.code === 'KAUF_REVIEW');
    expect(treffer).toHaveLength(1);
    expect(treffer[0]?.params.objektId).toBe('O1');
  });

  it('AK-S42-1: jede Abweichung über der Schwelle hat eine Ursache, mit Mieter wie ohne', () => {
    for (const start of [s0, leerStellen(s0)]) {
      const s = monate(start, WELT, 13);
      const r = kaufReview(s, 'O1');
      expect(r).not.toBeNull();
      for (const z of r?.zeilen ?? []) {
        if (z.abweichungBp > pw('review.abweichung.schwelle')) {
          expect(z.ursache, `${z.posten} ohne Ursache`).toBeDefined();
        }
      }
    }
  });

  it('Leerstand: Miete fehlt, Ursache und Lernfrage nennen den Leerstand', () => {
    const r = kaufReview(monate(leerStellen(s0), WELT, 13), 'O1');
    const miete = r?.zeilen.find((z) => z.posten === 'KALTMIETE');
    expect(miete?.ist.wert).toBe(0);
    expect(miete?.ursache).toBe('LEERSTAND');
    expect(r?.lernfrage).toBe('LEERSTAND');
  });

  it('Ist kommt nur aus dem Hauptbuch: Kaltmiete = Summe der Mieten ÷ Monate', () => {
    const s = monate(s0, WELT, 13);
    const r = kaufReview(s, 'O1');
    const n = r?.monate ?? 1;
    const summe = s.journal
      .filter(
        (b) =>
          b.art === 'MIETE_KALT' &&
          b.objektId === 'O1' &&
          b.monat >= Math.max(s.objekte.O1?.nlw ?? 0, s.uhr.monat - 12) &&
          b.monat <= s.uhr.monat - 1,
      )
      .reduce((a, b) => a + b.betragCent, 0);
    expect(r?.zeilen.find((z) => z.posten === 'KALTMIETE')?.ist.wert).toBe(Math.round(summe / n));
  });

  it('Erwartung und Ist rechnen den Cashflow gleich: Kaltmiete − Hausgeld − Zins − Tilgung', () => {
    const erw = s0.deals[s0.objekte.O1?.dealId as string]?.erwartung;
    expect(erw?.hausgeldNichtUmlagefCent).toBeGreaterThan(0);
    expect(erw?.cfVorSteuernCent).toBe(
      (erw?.kaltmieteCent ?? 0) -
        (erw?.hausgeldNichtUmlagefCent ?? 0) -
        (erw?.zinsCent ?? 0) -
        (erw?.tilgungCent ?? 0),
    );
    const r = kaufReview(monate(s0, WELT, 13), 'O1');
    const wert = (p: string) => r?.zeilen.find((z) => z.posten === p)?.ist.wert ?? Number.NaN;
    expect(wert('CF_VOR_STEUERN')).toBe(
      wert('KALTMIETE') - wert('HAUSGELD') - wert('ZINS') - wert('TILGUNG'),
    );
  });

  it('Zahlungsausfall bei laufendem Vertrag ist kein Leerstand', () => {
    const mv = s0.mietvertraege.MV1;
    const mieter = s0.mieter[mv?.mieterId as string];
    if (!mv || !mieter) throw new Error('Testvoraussetzung: Bestandsmieter');
    const zahltNie: Spielstand = {
      ...s0,
      mieter: {
        ...s0.mieter,
        [mieter.id]: { ...mieter, latent: { ...mieter.latent, zahlungsneigungBp: 0 as never } },
      },
    };
    const r = kaufReview(monate(zahltNie, WELT, 13), 'O1');
    expect(r?.zeilen.find((z) => z.posten === 'LEERSTAND')?.ist.wert).toBe(0);
    expect(r?.zeilen.find((z) => z.posten === 'KALTMIETE')?.ursache).toBe('ZAHLUNGSAUSFALL');
    expect(r?.lernfrage).not.toBe('LEERSTAND');
  });
});

describe('Ursachen-Art (Z20 T8)', () => {
  it('Miete und Zins sind Entscheidungen, Leerstand Pech, Hausgeld Markt, zu deinen Gunsten Glück', async () => {
    const { ursachenArt } = await import('./kaufReview.ts');
    expect(ursachenArt('KALTMIETE', 'MIETE_NIEDRIGER', 100, 80)).toBe('ENTSCHEIDUNG');
    expect(ursachenArt('ZINS', 'ZINS_ANDERS', 100, 80)).toBe('ENTSCHEIDUNG');
    expect(ursachenArt('LEERSTAND', 'LEERSTAND', 0, 2)).toBe('PECH');
    expect(ursachenArt('HAUSGELD', 'HAUSGELD_ABWEICHEND', 100, 130)).toBe('MARKT');
    expect(ursachenArt('HAUSGELD', 'HAUSGELD_ABWEICHEND', 100, 70)).toBe('GLUECK');
    expect(ursachenArt('CF_VOR_STEUERN', 'LEERSTAND', -100, 50)).toBe('GLUECK');
  });

  it('jede Zeile mit Ursache trägt eine Art', () => {
    const s0 = startMitObjekt(WELT);
    const s = monate(s0, WELT, faelligIn(s0));
    for (const z of kaufReview(leerStellen(s), 'O1')?.zeilen ?? [])
      expect(Boolean(z.art)).toBe(Boolean(z.ursache));
  });
});

function faelligIn(s: Spielstand): number {
  return Math.max(1, (s.review.O1?.faellig ?? s.uhr.monat) - s.uhr.monat);
}
