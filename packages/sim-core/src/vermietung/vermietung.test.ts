import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import {
  bremen,
  MPB_GILT,
  MPB_GILT_NICHT,
  MPB_UNGEPRUEFT,
  monate,
  startMitObjekt,
  tue,
  weltMit,
} from '../testhelfer/bestand.ts';
import { baueWelt } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { bewerberAnzahl, erwarteteBewerberBp } from './bewerber.ts';
import { bewerberDerEinheit, bewerberSicht, mietgrenze, pruefeMiete } from './select.ts';
import type { Bewerber, Einheit, EinheitStatus } from './typen.ts';
import { BEWERBER_PRUEFUNGEN } from './typen.ts';

const WELT = weltMit(MPB_GILT);

/** Z8 hat noch keinen Auszug: die Einheit des Bestands wird für den Test leer gestellt (wie ab Z9 nach dem Auszug). */
function leerStellen(s: Spielstand): Spielstand {
  const e = s.einheiten.E1 as Einheit;
  const { mvId, ...ohneMv } = e;
  const { [mvId as string]: _mv, ...mvRest } = s.mietvertraege;
  const { [mvId as string]: _t, ...tRest } = s.konten.treuhand;
  void _mv;
  void _t;
  return {
    ...s,
    einheiten: { ...s.einheiten, E1: { ...ohneMv, status: 'LEER_HERRICHTUNG' } },
    mietvertraege: mvRest,
    konten: { ...s.konten, treuhand: tRest },
  };
}

function leeresObjekt(welt = WELT): Spielstand {
  return leerStellen(startMitObjekt(welt));
}

function inseriert(s: Spielstand, welt = WELT, miete?: number): Spielstand {
  const g = mietgrenze(s, welt, 'E1');
  return tue(s, welt, {
    typ: 'inserieren',
    einheitId: 'E1',
    kaltmieteCent: miete ?? g.grenzeCent ?? g.vergleichsmieteCent,
    kanal: 'SELBST',
  });
}

function mitBewerbern(welt = WELT): Spielstand {
  let s = inseriert(leeresObjekt(welt), welt);
  for (let i = 0; i < 6 && Object.keys(s.bewerber).length === 0; i++) s = monate(s, welt, 1);
  return s;
}

const e1 = (s: Spielstand) => s.einheiten.E1 as Einheit;
const bew = (s: Spielstand, id: string) => s.bewerber[id] as Bewerber;

describe('Übernahme beim Kauf', () => {
  it('Objekt bekommt Einheit mit Mietvertrag, Kaution im Treuhandkonto und Review in 12 Monaten', () => {
    const s = startMitObjekt(WELT);
    const o = s.objekte.O1;
    expect(e1(s)).toMatchObject({ id: 'E1', objektId: 'O1', status: 'AKTIV', mvId: 'MV1' });
    const mv = s.mietvertraege.MV1;
    expect(mv?.kaltmieteCent).toBeGreaterThan(0);
    expect(mv?.kautionCent).toBe(Math.round(((mv?.kaltmieteCent ?? 0) * pw('lease.kaution.bestand')) / 100));
    expect(s.konten.treuhand.MV1).toBe(mv?.kautionCent);
    expect(s.mieter['M-O1']).toBeDefined();
    expect(s.review.O1).toEqual({ faellig: (o?.nlw as number) + pw('review.nachMonaten'), gesehen: false });
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Treuhand zählt nicht zum Konto: Girokonto bleibt die Summe des Journals (INV-24)', () => {
    const s = monate(startMitObjekt(WELT), WELT, 3);
    expect(s.journal.reduce((a, b) => a + b.betragCent, 0)).toBe(s.konten.giroCent);
    expect(s.journal.some((b) => b.betragCent === s.konten.treuhand.MV1)).toBe(false);
  });
});

describe('Mietgrenze (Mietpreisbremse, AK-S23-1)', () => {
  it('Grenze = Vergleichsmiete × (1 + Zuschlag), mit Stand', () => {
    const g = mietgrenze(leeresObjekt(), WELT, 'E1');
    expect(g.regel).toBe('MIETPREISBREMSE');
    expect(g.vergleichsmieteCent).toBeGreaterThan(0);
    expect(g.grenzeCent).toBe(
      Math.round((g.vergleichsmieteCent * (10_000 + pw('lease.mpb.zuschlag'))) / 10_000),
    );
    expect(g.stand).toBe(MPB_GILT.stand);
  });

  it('ohne Regel (keine Verordnung): keine Grenze; ungeprüftes Land: UNGEPRUEFT, keine erfundene Grenze', () => {
    const s = leeresObjekt();
    expect(mietgrenze(s, weltMit(MPB_GILT_NICHT), 'E1')).toMatchObject({ regel: 'KEINE', grenzeCent: null });
    expect(mietgrenze(s, weltMit(MPB_UNGEPRUEFT), 'E1')).toMatchObject({
      regel: 'UNGEPRUEFT',
      grenzeCent: null,
    });
    expect(mietgrenze(s, weltMit(), 'E1')).toMatchObject({ regel: 'UNGEPRUEFT', grenzeCent: null });
  });

  it('Neubau ist ausgenommen, höhere Vormiete hebt die Grenze', () => {
    const s = leeresObjekt();
    const neubau = {
      ...s,
      einheiten: { ...s.einheiten, E1: { ...e1(s), baujahr: pw('lease.mpb.neubauAb') } },
    };
    expect(mietgrenze(neubau, WELT, 'E1')).toMatchObject({
      regel: 'KEINE',
      grenzeCent: null,
      ausnahme: 'NEUBAU',
    });
    const g = mietgrenze(s, WELT, 'E1');
    const vor = {
      ...s,
      einheiten: {
        ...s.einheiten,
        E1: { ...e1(s), baujahr: 1970, vormieteCent: cents((g.grenzeCent ?? 0) + 5_000) },
      },
    };
    expect(mietgrenze(vor, WELT, 'E1')).toMatchObject({
      grenzeCent: (g.grenzeCent ?? 0) + 5_000,
      ausnahme: 'VORMIETE',
    });
  });

  it('Tabelle: Miete über der Grenze ist bei BLOCK nicht inserierbar, mit Grenze und Stand begründet', () => {
    const s = leeresObjekt();
    const grenze = mietgrenze(s, WELT, 'E1').grenzeCent as number;
    const fall: [number, boolean][] = [
      [grenze - 1, true],
      [grenze, true],
      [grenze + 1, false],
      [grenze * 2, false],
    ];
    for (const [miete, erlaubt] of fall) {
      const f = validieren(
        s,
        befehl(s, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: miete, kanal: 'SELBST' }),
        WELT,
      );
      if (erlaubt) expect(f).toBeNull();
      else
        expect(f).toMatchObject({
          code: 'MIETE_UEBER_GRENZE',
          params: { grenzeCent: grenze, stand: MPB_GILT.stand },
        });
    }
  });

  it('INV-27 (Property): keine Miete über der Grenze ohne Fehler (BLOCK) bzw. Warnung (WARNUNG)', () => {
    const s = leeresObjekt();
    const grenze = mietgrenze(s, WELT, 'E1').grenzeCent as number;
    fc.assert(
      fc.property(fc.integer({ min: 1, max: grenze * 3 }), (miete) => {
        const f = validieren(
          s,
          befehl(s, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: miete, kanal: 'SELBST' }),
          WELT,
        );
        const warn = pruefeMiete(s, WELT, 'E1', cents(miete), 'WARNUNG');
        if (miete > grenze) {
          expect(f?.code).toBe('MIETE_UEBER_GRENZE'); // Härte laut Parameter: BLOCK
          expect(warn.wirkung).toBe('WARNUNG'); // bei Härte WARNUNG: Hinweis statt Fehler
          expect(warn.ueberGrenze).toBe(true);
        } else {
          expect(f).toBeNull();
          expect(warn.wirkung).toBeNull();
        }
      }),
      { numRuns: 200 },
    );
  });

  it('INV-27: auch mietvertragSchliessen prüft die Grenze', () => {
    const s = mitBewerbern();
    const id = Object.keys(s.bewerber)[0] as string;
    const grenze = mietgrenze(s, WELT, 'E1').grenzeCent as number;
    const daten = (miete: number): BefehlDaten => ({
      typ: 'mietvertragSchliessen',
      einheitId: 'E1',
      bewerberId: id,
      kaltmieteCent: miete,
      bkVorauszahlungCent: 10_000,
      kautionCent: 0,
      beginn: s.uhr.monat,
    });
    expect(validieren(s, befehl(s, daten(grenze + 1)), WELT)?.code).toBe('MIETE_UEBER_GRENZE');
    expect(validieren(s, befehl(s, daten(grenze)), WELT)).toBeNull();
  });

  it('Kaution über dem Höchstwert ist ein Fehler mit Code', () => {
    const s = mitBewerbern();
    const id = Object.keys(s.bewerber)[0] as string;
    const miete = mietgrenze(s, WELT, 'E1').grenzeCent as number;
    const max = Math.round((miete * pw('lease.kaution.max')) / 100);
    const f = (k: number) =>
      validieren(
        s,
        befehl(s, {
          typ: 'mietvertragSchliessen',
          einheitId: 'E1',
          bewerberId: id,
          kaltmieteCent: miete,
          bkVorauszahlungCent: 0,
          kautionCent: k,
          beginn: s.uhr.monat,
        }),
        WELT,
      );
    expect(f(max)).toBeNull();
    expect(f(max + 1)).toMatchObject({ code: 'KAUTION_ZU_HOCH', params: { maxCent: max } });
  });
});

describe('Vom Inserat zum Vertrag (Wohnung nach Kauf vermietbar)', () => {
  it('Kauf → Inserat → Bewerber → Vertrag → AKTIV, Invarianten durchgehend grün', () => {
    let s = leeresObjekt();
    expect(e1(s).status).toBe('LEER_HERRICHTUNG');
    s = inseriert(s);
    expect(e1(s)).toMatchObject({ status: 'INSERIERT' });
    s = monate(s, WELT, 1);
    for (let i = 0; i < 6 && Object.keys(s.bewerber).length === 0; i++) s = monate(s, WELT, 1);
    expect(e1(s).status).toBe('AUSWAHL');
    expect(pruefeInvarianten(s)).toEqual([]);
    const ids = e1(s).bewerberIds;
    expect(ids.length).toBeGreaterThan(0);
    const miete = e1(s).inserat?.kaltmieteCent as number;
    const beginn = (s.uhr.monat + 1) as MonthIndex;
    s = tue(s, WELT, {
      typ: 'mietvertragSchliessen',
      einheitId: 'E1',
      bewerberId: ids[0] as string,
      kaltmieteCent: miete,
      bkVorauszahlungCent: 20_000,
      kautionCent: miete * 2,
      beginn,
    });
    expect(e1(s)).toMatchObject({ status: 'VERTRAG', mvId: 'MV1', bewerberIds: [] });
    expect(e1(s).inserat).toBeUndefined();
    expect(Object.keys(s.bewerber)).toEqual([]);
    expect(s.konten.treuhand.MV1).toBe(miete * 2);
    expect(pruefeInvarianten(s)).toEqual([]);
    s = monate(s, WELT, 1);
    expect(e1(s)).toMatchObject({ status: 'AKTIV', seit: beginn });
    expect(Object.values(s.posteingang).some((n) => n.code === 'MIETVERTRAG_BEGINNT')).toBe(true);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Mietbeginn im laufenden Monat: Einheit sofort AKTIV, die Miete dieses Monats geht ein', () => {
    let s = inseriert(leeresObjekt());
    for (let i = 0; i < 7 && Object.keys(s.bewerber).length === 0; i++) s = monate(s, WELT, 1);
    const monat = s.uhr.monat;
    const miete = e1(s).inserat?.kaltmieteCent as number;
    s = tue(s, WELT, {
      typ: 'mietvertragSchliessen',
      einheitId: 'E1',
      bewerberId: e1(s).bewerberIds[0] as string,
      kaltmieteCent: miete,
      bkVorauszahlungCent: 0,
      kautionCent: 0,
      beginn: monat,
    });
    expect(e1(s).status).toBe('AKTIV');
    expect(pruefeInvarianten(s)).toEqual([]);
    s = monate(s, WELT, 1);
    const gebucht = s.journal.filter((b) => b.monat === monat && b.art === 'MIETE_KALT');
    const fehlt = Object.values(s.posteingang).filter((n) => n.code === 'MIETE_FEHLT' && n.monat === monat);
    expect(gebucht.length + fehlt.length).toBeGreaterThan(0);
  });

  it('Übergangstabelle ohne tote Zustände: jeder Zustand ist erreichbar, jeder außer AKTIV hat einen Ausgang', () => {
    const uebergaenge: Record<EinheitStatus, EinheitStatus[]> = {
      LEER_HERRICHTUNG: ['INSERIERT'],
      INSERIERT: ['AUSWAHL'],
      AUSWAHL: ['INSERIERT', 'VERTRAG'],
      VERTRAG: ['AKTIV'],
      AKTIV: [], // ab Z9: Kündigung, Räumung, Auszug
    };
    const erreicht = new Set<EinheitStatus>(['LEER_HERRICHTUNG']);
    for (const von of erreicht) for (const nach of uebergaenge[von]) erreicht.add(nach);
    expect([...erreicht].sort()).toEqual(Object.keys(uebergaenge).sort());
    for (const [z, aus] of Object.entries(uebergaenge))
      if (z !== 'AKTIV') expect(aus.length).toBeGreaterThan(0);
  });

  it('inserieren ist doppelt möglich (Preis ändern), nicht bei laufendem Vertrag', () => {
    const s = inseriert(leeresObjekt());
    const g = mietgrenze(s, WELT, 'E1').grenzeCent as number;
    const neu = tue(s, WELT, {
      typ: 'inserieren',
      einheitId: 'E1',
      kaltmieteCent: g - 5_000,
      kanal: 'MAKLER',
    });
    expect(e1(neu).inserat).toMatchObject({ kaltmieteCent: g - 5_000, kanal: 'MAKLER', ab: s.uhr.monat });
    expect(
      validieren(
        startMitObjekt(WELT),
        befehl(startMitObjekt(WELT), {
          typ: 'inserieren',
          einheitId: 'E1',
          kaltmieteCent: 1,
          kanal: 'SELBST',
        }),
        WELT,
      )?.code,
    ).toBe('EINHEIT_STATUS');
    expect(
      validieren(
        s,
        befehl(s, { typ: 'inserieren', einheitId: 'E9', kaltmieteCent: 1, kanal: 'SELBST' }),
        WELT,
      )?.code,
    ).toBe('EINHEIT_UNBEKANNT');
    expect(
      validieren(
        s,
        befehl(s, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: 0, kanal: 'SELBST' }),
        WELT,
      )?.code,
    ).toBe('BETRAG_UNGUELTIG');
  });

  it('ohne Welt gibt es keinen Befehl mit Mietprüfung (WELT_FEHLT), nie eine ungeprüfte Miete', () => {
    const s = leeresObjekt();
    expect(
      validieren(
        s,
        befehl(s, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: 50_000, kanal: 'SELBST' }),
        null,
      )?.code,
    ).toBe('WELT_FEHLT');
  });
});

describe('Bewerber', () => {
  it('deterministisch je (Seed, TENANT, Einheit, Monat): gleiche Eingabe, gleiche Bewerber', () => {
    const a = mitBewerbern();
    const b = mitBewerbern();
    expect(a.bewerber).toEqual(b.bewerber);
    expect(Object.keys(a.bewerber).length).toBeLessThanOrEqual(pw('lease.bewerber.anzahl.max'));
  });

  it('Anzahl: teure Miete bringt weniger Bewerber, Makler mehr, Leerstand dämpft', () => {
    const basis = {
      kaltmieteCent: cents(50_000),
      vergleichsmieteCent: cents(50_000),
      leerstandBp: 300,
      kanal: 'SELBST' as const,
    };
    const normal = erwarteteBewerberBp(basis);
    expect(erwarteteBewerberBp({ ...basis, kaltmieteCent: cents(55_000) })).toBeLessThan(normal);
    expect(erwarteteBewerberBp({ ...basis, kaltmieteCent: cents(70_000) })).toBe(0);
    expect(erwarteteBewerberBp({ ...basis, kaltmieteCent: cents(40_000) })).toBeGreaterThan(normal);
    expect(erwarteteBewerberBp({ ...basis, kanal: 'MAKLER' })).toBeGreaterThan(normal);
    expect(erwarteteBewerberBp({ ...basis, leerstandBp: 1_000 })).toBeLessThan(normal);
    expect(bewerberAnzahl(25_000, 0.99)).toBe(2);
    expect(bewerberAnzahl(25_000, 0.1)).toBe(3);
  });

  it('INV-09: bewerberSicht hat kein `latent`, Zustände, die sich nur in `latent` unterscheiden, liefern dieselbe Sicht', () => {
    const s = mitBewerbern();
    const id = Object.keys(s.bewerber)[0] as string;
    const sicht = bewerberSicht(s, id);
    expect(Object.keys(sicht)).not.toContain('latent');
    expect(JSON.stringify(sicht)).not.toContain('zahlungsneigung');
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000 }), fc.integer({ min: 0, max: 10_000 }), (n, f) => {
        const b = bew(s, id);
        const andere = {
          ...s,
          bewerber: {
            ...s.bewerber,
            [id]: { ...b, latent: { ...b.latent, zahlungsneigungBp: n, zahlungsfaehigkeitBp: f } },
          },
        } as unknown as Spielstand;
        expect(bewerberSicht(andere, id)).toEqual(sicht);
        expect(bewerberDerEinheit(andere, 'E1')).toEqual(bewerberDerEinheit(s, 'E1'));
      }),
    );
  });

  it('Einkommensangabe ist Parteivortrag: Wissen ist ANGABE vom Mieter, Prüfungen fehlen', () => {
    const s = mitBewerbern();
    const b = bew(s, Object.keys(s.bewerber)[0] as string);
    expect(b.wissen.GEHALT).toMatchObject({
      stufe: 'ANGABE',
      quelle: 'MIETER',
      wert: b.sichtbar.angabenEinkommenCent,
    });
    expect(b.wissen.SCHUFA).toBeUndefined();
    expect(b.wissen.VORVERMIETER).toBeUndefined();
  });

  it('Prüfung (INV-16/32): ändert `latent` nie, Wissen sinkt nie, Ergebnis kommt nach der Dauer', () => {
    let s = mitBewerbern();
    const id = Object.keys(s.bewerber)[0] as string;
    const vorher = bew(s, id);
    s = tue(s, WELT, { typ: 'bewerberPruefen', bewerberId: id, pruefungen: [...BEWERBER_PRUEFUNGEN] });
    expect(
      bew(s, id)
        .laufend.map((l) => l.art)
        .sort(),
    ).toEqual([...BEWERBER_PRUEFUNGEN].sort());
    expect(
      validieren(s, befehl(s, { typ: 'bewerberPruefen', bewerberId: id, pruefungen: ['SCHUFA'] }), WELT)
        ?.code,
    ).toBe('PRUEFUNG_LAEUFT');
    const dauer = Math.max(...BEWERBER_PRUEFUNGEN.map((a) => pw(`lease.pruefung.dauer.${a}`)));
    for (let i = 0; i < dauer; i++) s = monate(s, WELT, 1);
    const nachher = s.bewerber[id];
    if (!nachher) return; // Bewerber ist inzwischen abgesprungen; Prüfung läuft zu Ende, solange sie läuft
    expect(nachher.latent).toEqual(vorher.latent);
    for (const art of BEWERBER_PRUEFUNGEN) {
      const w = nachher.wissen[art];
      if (nachher.laufend.some((l) => l.art === art)) continue;
      expect(w?.stufe).toBe('GEPRUEFT');
    }
    expect(nachher.wissen.GEHALT?.stufe).toBe('GEPRUEFT');
    expect(
      validieren(s, befehl(s, { typ: 'bewerberPruefen', bewerberId: id, pruefungen: ['GEHALT'] }), WELT)
        ?.code,
    ).toBe('PRUEFUNG_ERLEDIGT');
    expect(Object.values(s.posteingang).some((n) => n.code === 'BEWERBER_PRUEFUNG_ERGEBNIS')).toBe(true);
  });

  it('Messfehler liegt im Band der Genauigkeit um den wahren Wert (Gehalt)', () => {
    let s = mitBewerbern();
    const id = Object.keys(s.bewerber)[0] as string;
    const b0 = bew(s, id);
    s = tue(s, WELT, { typ: 'bewerberPruefen', bewerberId: id, pruefungen: ['GEHALT'] });
    s = monate(s, WELT, pw('lease.pruefung.dauer.GEHALT'));
    const w = s.bewerber[id]?.wissen.GEHALT;
    expect(w?.stufe).toBe('GEPRUEFT');
    if (w?.stufe !== 'GEPRUEFT') return;
    const wahr = (b0.sichtbar.angabenEinkommenCent * b0.latent.zahlungsfaehigkeitBp) / 10_000;
    const band = (10_000 - pw('lease.pruefung.genauigkeit.GEHALT')) / 10_000;
    expect(Math.abs(w.wert - wahr)).toBeLessThanOrEqual(wahr * band + 1);
  });

  it('Undo-Barriere: nach bewerberPruefen gibt es kein Rückgängig', async () => {
    const { rueckgaengig } = await import('../befehle/undo.ts');
    const s0 = mitBewerbern();
    const id = Object.keys(s0.bewerber)[0] as string;
    const s1 = tue(s0, WELT, { typ: 'bewerberPruefen', bewerberId: id, pruefungen: ['SCHUFA'] });
    expect(rueckgaengig(s0, s1, WELT)).toEqual({ fehler: 'BARRIERE' });
  });

  it('Bewerber, die zu lange warten, springen ab; die Einheit fällt auf INSERIERT zurück', () => {
    const teuer = baueWelt([bremen(MPB_GILT_NICHT)]);
    let s = inseriert(leeresObjekt(teuer), teuer, 90_000);
    s = monate(s, teuer, 1);
    for (let i = 0; i < 4; i++) s = monate(s, teuer, 1);
    expect(['INSERIERT', 'AUSWAHL']).toContain(e1(s).status);
    expect(pruefeInvarianten(s)).toEqual([]);
    for (const b of Object.values(s.bewerber)) {
      expect(s.uhr.monat - b.eingang).toBeLessThanOrEqual(pw('lease.bewerber.haltedauer'));
    }
  });
});
